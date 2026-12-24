import { backup, DatabaseSync } from 'node:sqlite'
import { level, xpAtLevel } from '../ui/levels.js'

const levelValue = xp => xpAtLevel(level(xp))

function compactChanges(previous, next, earnedWhileSummoned) {
  if (!previous.collection || !previous.metrics || !previous.balls || !Array.isArray(previous.heldItems)) return null
  const { collection: beforeCollection, metrics: beforeMetrics, pokeDollars: beforeMoney, rareCandies: beforeCandy,
    balls: { master: beforeMaster = 0, ...beforeBalls }, ...before } = previous
  const { collection, metrics, pokeDollars, rareCandies, balls: { master = 0, ...balls }, ...after } = next
  if (JSON.stringify(beforeBalls) !== JSON.stringify(balls) || JSON.stringify(before) !== JSON.stringify(after) ||
      Object.keys(beforeCollection).length !== Object.keys(collection).length) return null
  const levels = Object.create(null)
  for (const [name, value] of Object.entries(collection)) {
    if (!Object.hasOwn(beforeCollection, name)) return null
    if (levelValue(beforeCollection[name]) !== value) levels[name] = value
  }
  if (Object.keys(levels).length > 64) return null
  const changes = [
    ['pokeDollars', beforeMoney, pokeDollars],
    ['rareCandies', beforeCandy, rareCandies],
    ['master', beforeMaster, master]
  ].filter(([, previousValue, nextValue]) => previousValue !== nextValue)
  const fields = Object.fromEntries(changes.map(([key, , value]) => [key, value]))
  const summary = Object.fromEntries(Object.entries(metrics).filter(([key, value]) => beforeMetrics[key] !== value))
  if (Object.keys(levels).length) fields.collection = levels
  if (Object.keys(summary).length) fields.metrics = summary
  if (fields.collection || fields.metrics) return { fields, windowed: false }
  const earned = earnedWhileSummoned && changes.every(([, previousValue, nextValue]) => nextValue > previousValue)
  return changes.length && !earned ? null : { fields, windowed: earned }
}

export function openProgress(path, { passiveWindowMs = 0 } = {}) {
  const database = new DatabaseSync(path)
  database.exec('PRAGMA secure_delete = ON')
  database.exec(`
    CREATE TABLE IF NOT EXISTS progress (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      snapshot TEXT NOT NULL
    )
  `)
  database.exec(`
    CREATE TABLE IF NOT EXISTS viewer_sync (
      id TEXT PRIMARY KEY,
      revision INTEGER NOT NULL,
      acknowledged INTEGER NOT NULL DEFAULT 0,
      payload TEXT NOT NULL
    )
  `)
  const viewerColumns = new Set(database.prepare('PRAGMA table_info(viewer_sync)').all().map(column => column.name))
  if (!viewerColumns.has('passive_patch')) {
    database.exec('ALTER TABLE viewer_sync ADD COLUMN passive_patch TEXT')
  }
  if (!viewerColumns.has('reward_minute')) database.exec('ALTER TABLE viewer_sync ADD COLUMN reward_minute INTEGER')
  database.exec('CREATE INDEX IF NOT EXISTS viewer_sync_pending ON viewer_sync (acknowledged, id) WHERE revision > acknowledged')
  const listeners = new Set()
  const urgent = new Map()
  const queue = database.prepare(`
    INSERT INTO viewer_sync (id, revision, payload, passive_patch, reward_minute) VALUES (?, 1, ?, ?, ?)
    ON CONFLICT (id) DO UPDATE SET revision = viewer_sync.revision + 1, payload = excluded.payload,
      passive_patch = excluded.passive_patch, reward_minute = excluded.reward_minute
    WHERE viewer_sync.payload != excluded.payload
  `)
  const readViewer = database.prepare('SELECT id, revision, acknowledged, payload, passive_patch, reward_minute FROM viewer_sync WHERE id = ?')
  const pending = database.prepare('SELECT id, revision, payload FROM viewer_sync WHERE revision > acknowledged ORDER BY acknowledged, id LIMIT ?')
  const hasPending = database.prepare('SELECT 1 FROM viewer_sync WHERE revision > acknowledged LIMIT 1')
  const acknowledge = database.prepare("UPDATE viewer_sync SET acknowledged = max(acknowledged, ?) WHERE id = ? AND revision >= ? AND COALESCE(json_extract(payload, '$.generation'), 0) = ? AND acknowledged < ?")
  const erasePrevious = database.prepare("DELETE FROM viewer_sync WHERE id = ? AND COALESCE(json_extract(payload, '$.generation'), 0) != ?")
  const erase = database.prepare('DELETE FROM viewer_sync WHERE id = ?')
  function transaction(action) {
    database.exec('BEGIN IMMEDIATE')
    try {
      action()
      database.exec('COMMIT')
    } catch (error) {
      database.exec('ROLLBACK')
      throw error
    }
  }
  const read = database.prepare('SELECT snapshot FROM progress WHERE id = 1')
  const write = database.prepare(`
    INSERT INTO progress (id, snapshot) VALUES (1, ?)
    ON CONFLICT (id) DO UPDATE SET snapshot = excluded.snapshot
    WHERE progress.snapshot != excluded.snapshot
  `)
  let initialized = false
  let summaryPublished = false
  let last = read.get()?.snapshot
  let passiveTimer
  const store = {
    backup: destination => backup(database, destination),
    load: () => last === undefined ? undefined : JSON.parse(last),
    save(progress, { clearQueue = false, publishPassive = false, publishSummary = false, urgentViewers } = {}) {
      const snapshot = JSON.stringify(progress)
      const updateSummary = publishSummary && !summaryPublished
      if (snapshot === last && initialized && !clearQueue && !publishPassive && !updateSummary && !urgentViewers?.size) return
      let changed = false
      let deferred = false
      transaction(() => {
        if (clearQueue) database.exec('DELETE FROM viewer_sync')
        write.run(snapshot)
        for (const [id, generation] of Object.entries(progress.viewerGenerations ?? {})) erasePrevious.run(id, generation)
        for (const id of progress.erasedViewers ?? []) erase.run(id)
        for (const [id, viewer] of Object.entries(progress.viewers ?? {})) {
          if (!/^(twitch|kick|tiktok-chat):\d{1,24}$/.test(id)) continue
          const row = readViewer.get(id)
          const previous = row && JSON.parse(row.payload)
          const collection = Object.fromEntries(Object.entries(viewer.collection).map(([name, xp]) => [name, levelValue(xp)]))
          const { wins = 0, losses = 0, summonSeconds = 0 } = viewer.metrics ?? {}
          const summonMinutes = Math.floor(summonSeconds / 60)
          const rewardMinute = row?.reward_minute ?? previous?.metrics?.summonMinutes ?? 0
          const changedRun = (viewer.trainer?.run ?? 0) !== (previous?.trainer?.run ?? 0)
          const newHourGoal = viewer.trainer?.dates?.['hours' + Math.floor(summonMinutes / 60)] &&
            Math.floor(summonMinutes / 60) > Math.floor((previous?.metrics?.summonMinutes ?? 0) / 60)
          const metrics = !changedRun && !newHourGoal && !updateSummary && previous?.metrics ? previous.metrics : { wins, losses, summonMinutes }
          const publicViewer = { ...(progress.viewerGenerations?.[id] ? { generation: progress.viewerGenerations[id] } : {}), displayName: viewer.displayName ?? '', balls: viewer.balls, collection, metrics, ...(viewer.trainer ? {trainer:viewer.trainer} : {}),
            heldItems: viewer.heldItems ?? [], rareCandies: viewer.rareCandies ?? 0, ...(viewer.legendaryTrackers ? { legendaryTrackers: viewer.legendaryTrackers } : {}), ...(viewer.shinyDust ? { shinyDust: viewer.shinyDust } : {}), ...(viewer.vitamins ? { vitamins: viewer.vitamins } : {}), ...(viewer.training ? { training: viewer.training } : {}), pokeDollars: viewer.pokeDollars ?? 0,
            dnaBoosters: viewer.dnaBoosters ?? {}, tmDisks: viewer.tmDisks, tmFragments: viewer.tmFragments, tmMoves: viewer.tmMoves,
            abilityCapsules: viewer.abilityCapsules, selectedAbilities: viewer.selectedAbilities, challengeTickets: viewer.challengeTickets,
            expShare: viewer.expShare, megaBracelet: viewer.megaBracelet, materials: viewer.materials, luckyBall: viewer.luckyBall,
            ...(viewer.eggPity ? { eggPity: viewer.eggPity } : {}), ...(viewer.dexAcquired ? { dexAcquired: viewer.dexAcquired } : {}),
            ...(viewer.shinyCaptures ? { shinyCaptures: viewer.shinyCaptures } : {}), ...(viewer.log?.length ? { log: viewer.log.slice(-8).map(({at,platform,action,result})=>({at,platform,action,result})) } : {}) }
          const payload = JSON.stringify(publicViewer)
          if (row?.payload === payload) continue
          const next = JSON.parse(payload)
          const compact = previous && compactChanges(previous, next, summonMinutes > rewardMinute)
          if (compact && !Object.keys(compact.fields).length) continue
          if (compact?.windowed && passiveWindowMs > 0 && !publishPassive && !urgentViewers?.has(id)) {
            deferred = true
            continue
          }
          const patch = compact && row.acknowledged === row.revision
            ? JSON.stringify(compact.fields)
            : null
          const result = queue.run(id, payload, patch, summonMinutes)
          if (result.changes) {
            changed = true
            if (urgentViewers?.has(id) || urgent.has(id)) urgent.set(id, (row?.revision ?? 0) + 1)
          }
        }
      })
      last = snapshot
      initialized = true
      if (updateSummary) summaryPublished = true
      if (deferred && !passiveTimer) {
        passiveTimer = setTimeout(() => {
          passiveTimer = undefined
          store.save(JSON.parse(last), { publishPassive: true })
        }, passiveWindowMs)
      }
      if (changed) for (const listener of listeners) listener(Boolean(urgentViewers?.size))
    },
    onPending(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    viewer(id) {
      const row = readViewer.get(id)
      return row && { id: row.id, revision: row.revision, ...JSON.parse(row.payload) }
    },
    passivePatch({ id, revision, generation = 0 }) {
      const row = readViewer.get(id)
      if (row?.revision !== revision || !row.passive_patch) return null
      return { id, generation, revision, fields: JSON.parse(row.passive_patch) }
    },
    hasPending: () => Boolean(hasPending.get()),
    urgentIds: batch => batch.filter(({ id, revision }) => urgent.get(id) === revision).map(({ id }) => id),
    pending: (limit = 10) => pending.all(limit).map(row => ({ id: row.id, revision: row.revision, ...JSON.parse(row.payload) })),
    acknowledge(batch) {
      transaction(() => {
        for (const { id, revision, generation = 0 } of batch) {
          acknowledge.run(revision, id, revision, generation, revision)
          if (urgent.get(id) === revision) urgent.delete(id)
        }
      })
    },
    close() {
      clearTimeout(passiveTimer)
      database.close()
    }
  }
  return store
}
