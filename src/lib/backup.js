// Export everything as one JSON file, and restore from such a file.
import { db, TABLES } from './db'
import { WRITE_ORDER } from './merge'

export const EXPORT_FORMAT = 'revision-tracker-export'

export function buildExport(state) {
  const tables = {}
  for (const t of TABLES) tables[t] = (state[t] || []).map(({ user_id, ...rest }) => rest) // eslint-disable-line no-unused-vars
  return { format: EXPORT_FORMAT, version: 1, exported_at: new Date().toISOString(), tables }
}

export function isExport(obj) {
  return obj && obj.format === EXPORT_FORMAT && obj.tables && typeof obj.tables === 'object'
}

export function downloadJson(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// study_sessions sits after plan_sessions/topics because it points at them.
const RESTORE_ORDER = [...WRITE_ORDER.slice(0, 5), 'study_sessions', ...WRITE_ORDER.slice(5)]

/** Replace ALL of this user's data with the contents of an export file. */
export async function restoreExport(exp, userId) {
  for (const t of [...RESTORE_ORDER].reverse()) await db.remove(t, { user_id: userId })
  for (const t of RESTORE_ORDER) {
    const rows = (exp.tables[t] || []).map((r) => ({ ...r, user_id: userId }))
    if (rows.length) await db.insert(t, rows)
  }
}
