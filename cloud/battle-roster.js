import {activeSlots,parseLoadout} from './movesets.js'

// Shared by the two write statements. Linked identities share one preset book.
export const rosterGuard = ` AND NOT EXISTS (
  SELECT 1 FROM battle_rosters r CROSS JOIN json_each(r.viewers) v
  JOIN account_identities i ON i.viewer_id=v.value
  WHERE r.community_id=? AND r.expires_at>? AND i.account_id=? AND i.detached_at IS NULL
) `
export const leaseMs=180000

export async function battleRoster(db,community,body){
  const {battle,part,teams,operation}=body
  if(!/^[a-f0-9]{32}$/.test(battle))return null
  if(operation==='release'||operation==='renew'){
    const now=Date.now()
    const statement=operation==='release'
      ?db.prepare('DELETE FROM battle_rosters WHERE community_id=? AND battle=?').bind(community,battle)
      :db.prepare('UPDATE battle_rosters SET expires_at=? WHERE community_id=? AND battle=? AND expires_at>?').bind(now+leaseMs,community,battle,now)
    return {changed:(await statement.run()).meta.changes}
  }
  if(operation!=='prepare'||!Number.isInteger(part)||part<0||part>1023||
     !Array.isArray(teams)||!teams.length||teams.length>48||
     !teams.every(id=>typeof id==='string'&&/^(twitch|kick|tiktok-chat):\d{1,24}$/.test(id)))return null
  const ids=JSON.stringify(teams)
  // Take the lock and read the active team in the same D1 transaction.
  const [,rows]=await db.batch([
    db.prepare(`INSERT INTO battle_rosters(community_id,part,battle,expires_at,viewers) VALUES(?,?,?,?,?)
      ON CONFLICT(community_id,part) DO UPDATE SET battle=excluded.battle,expires_at=excluded.expires_at,viewers=excluded.viewers`)
      .bind(community,part,battle,Date.now()+leaseMs,ids),
    db.prepare(`SELECT i.viewer_id,t.slots FROM account_identities i
      JOIN viewer_battle_teams t ON t.account_id=i.account_id
      WHERE i.viewer_id IN (${teams.map(()=>'?').join(',')}) AND i.detached_at IS NULL AND t.community_id=?`).bind(...teams,community)
  ])
  const saved={},missing=[]
  for(const row of rows.results){
    const slots=saved[row.viewer_id]=activeSlots(JSON.parse(row.slots))
    for(const slot of slots)if(slot.pokemon&&(!slot.loadout?.moves||!Object.hasOwn(slot,'heldItem'))){
      missing.push({viewerId:row.viewer_id,speciesKey:slot.pokemon,slot})
    }
  }
  // D1 charges rows visited by json_each. Use indexed lookups with at most 97 bindings.
  const byKey=Map.groupBy(missing,e=>e.viewerId+":"+e.speciesKey)
  const tasks=[]
  for(const field of ['moves','item']){
    const moves=field==='moves'
    const keys=new Map()
    for(const {slot,viewerId,speciesKey} of missing){
      if(moves?slot.loadout?.moves:Object.hasOwn(slot,'heldItem'))continue
      keys.set(viewerId+':'+speciesKey,[viewerId,speciesKey])
    }
    const values=[...keys.values()]
    const source=moves?'viewer_movesets':'viewer_held_items'
    for(let n=0;n<values.length;n+=48){
      const batch=values.slice(n,n+48)
      const terms=batch.map(()=>'(viewer_id=? AND species_key=?)').join(' OR ')
      tasks.push(db.prepare(`SELECT viewer_id,species_key,${field} FROM ${source}
        WHERE community_id=? AND (${terms})`).bind(community,...batch.flat()))
    }
  }
  if(tasks.length)for(const {results} of await db.batch(tasks)){
    for(const {viewer_id,species_key,moves,item} of results){
      for(const {slot} of byKey.get(viewer_id+':'+species_key)){
        if(item&&!Object.hasOwn(slot,'heldItem'))slot.heldItem=item
        if(moves&&!slot.loadout?.moves){
          const loadout=parseLoadout(moves)
          if(loadout.moves)slot.loadout=loadout
        }
      }
    }
  }
  return {battle,saved}
}
