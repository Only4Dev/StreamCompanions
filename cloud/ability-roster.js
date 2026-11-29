export async function readAbilityRoster(db, community) {
  const row = await db.prepare('SELECT roster FROM community_ability_rosters WHERE community_id = ?').bind(community).first()
  return row ? JSON.parse(row.roster) : undefined
}
