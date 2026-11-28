// Thin database layer. Talks to Supabase normally. With `npm run dev:local`
// it uses an in-browser store instead, for trying the UI without a Supabase
// project – that mode only exists on the dev server, never in the deployed site.
import { supabase } from '../supabaseClient'

export const TABLES = [
  'modules',
  'assessments',
  'topics',
  'plan_days',
  'plan_sessions',
  'study_sessions',
  'past_papers',
  'paper_questions',
  'paper_question_topics',
]

export const LOCAL_MODE = import.meta.env.DEV && import.meta.env.MODE === 'localdb'

export function newId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

function applyMatch(q, match) {
  for (const [k, v] of Object.entries(match)) {
    if (Array.isArray(v)) q = q.in(k, v)
    else if (v === null) q = q.is(k, null)
    else q = q.eq(k, v)
  }
  return q
}

function check({ error }) {
  if (error) throw new Error(error.message)
}

const remote = {
  async selectAll(table) {
    const out = []
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from(table).select('*').range(from, from + 999)
      if (error) throw new Error(`${table}: ${error.message}`)
      out.push(...data)
      if (data.length < 1000) break
    }
    return out
  },
  async insert(table, rows) {
    for (let i = 0; i < rows.length; i += 500) {
      check(await supabase.from(table).insert(rows.slice(i, i + 500)))
    }
  },
  async update(table, match, patch) {
    check(await applyMatch(supabase.from(table).update(patch), match))
  },
  async remove(table, match) {
    check(await applyMatch(supabase.from(table).delete(), match))
  },
}

// ── local (dev only) ──
const LS_KEY = 'revision-localdb'
function readLocal() {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY)) || {}
  } catch {
    return {}
  }
}
function writeLocal(db) {
  localStorage.setItem(LS_KEY, JSON.stringify(db))
}
function matches(row, match) {
  return Object.entries(match).every(([k, v]) =>
    Array.isArray(v) ? v.includes(row[k]) : v === null ? row[k] == null : row[k] === v
  )
}
const local = {
  async selectAll(table) {
    return readLocal()[table] || []
  },
  async insert(table, rows) {
    const db = readLocal()
    db[table] = [...(db[table] || []), ...rows.map((r) => ({ created_at: new Date().toISOString(), ...r }))]
    writeLocal(db)
  },
  async update(table, match, patch) {
    const db = readLocal()
    db[table] = (db[table] || []).map((r) => (matches(r, match) ? { ...r, ...patch } : r))
    writeLocal(db)
  },
  async remove(table, match) {
    const db = readLocal()
    db[table] = (db[table] || []).filter((r) => !matches(r, match))
    writeLocal(db)
  },
}

export const db = LOCAL_MODE ? local : remote

export async function loadAll() {
  const results = await Promise.all(TABLES.map((t) => db.selectAll(t)))
  return Object.fromEntries(TABLES.map((t, i) => [t, results[i]]))
}
