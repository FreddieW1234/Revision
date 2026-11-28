// Merges data in the seed-file format (modules / topics / days / papers) into
// what's already in the database. Used by "Load starting data" and by
// "Import JSON". It only ever adds rows or updates content fields, never
// deletes, and it matches on natural keys, so running it twice is harmless.
import { db, newId } from './db'
import { londonToISO } from './dates'

export const WRITE_ORDER = [
  'modules',
  'assessments',
  'topics',
  'plan_days',
  'plan_sessions',
  'past_papers',
  'paper_questions',
  'paper_question_topics',
]

const TEMPLATE_RE = /your (1st|2nd|3rd) exam|^Exam week|^Day before each exam/i

/** Pull modules/topics/days/papers arrays out of one seed file, several pasted together, or an array of them. */
export function normaliseSeed(input) {
  const parts = Array.isArray(input) ? input : [input]
  const out = { modules: [], topics: [], days: [], papers: [] }
  for (const p of parts) {
    if (!p || typeof p !== 'object') continue
    for (const k of Object.keys(out)) if (Array.isArray(p[k])) out[k].push(...p[k])
  }
  return out
}

export function isEmptySeed(s) {
  return !s.modules.length && !s.topics.length && !s.days.length && !s.papers.length
}

function same(a, b) {
  if (a == null || b == null) return a == b
  if (typeof a === 'number' || typeof b === 'number') return Number(a) === Number(b)
  if (typeof a === 'string' && typeof b === 'string' && /^\d{4}-\d\d-\d\dT/.test(a) && /^\d{4}-\d\d-\d\dT/.test(b))
    return new Date(a).getTime() === new Date(b).getTime()
  if (typeof a === 'string' && typeof b === 'string' && /^\d\d:\d\d/.test(a) && /^\d\d:\d\d/.test(b))
    return a.slice(0, 5) === b.slice(0, 5)
  return a === b
}

/** Fields in `candidate` that are set (not null/undefined) and differ from `existing`. */
function diff(existing, candidate) {
  const patch = {}
  for (const [k, v] of Object.entries(candidate)) {
    if (v === undefined || v === null) continue
    if (!same(existing[k], v)) patch[k] = v
  }
  return patch
}

function show(v) {
  if (v == null || v === '') return '—'
  const s = String(v)
  return s.length > 40 ? s.slice(0, 37) + '…' : s
}

/**
 * Work out what a merge would do, without writing anything.
 * Returns { writes: {table: {insert: [], update: [{id, patch}]}}, counts, details, warnings }.
 */
export function planMerge(state, seedInput, userId) {
  const seed = normaliseSeed(seedInput)
  const writes = Object.fromEntries(WRITE_ORDER.map((t) => [t, { insert: [], update: [] }]))
  const counts = {}
  const details = []
  const warnings = []

  const bump = (table, kind) => {
    counts[table] = counts[table] || { added: 0, updated: 0 }
    counts[table][kind]++
  }
  const add = (table, row) => {
    const full = { id: newId(), user_id: userId, ...row }
    writes[table].insert.push(full)
    bump(table, 'added')
    return full
  }
  const upd = (table, existing, candidate, label) => {
    const patch = diff(existing, candidate)
    if (!Object.keys(patch).length) return
    writes[table].update.push({ id: existing.id, patch })
    bump(table, 'updated')
    details.push(
      `${label}: ` + Object.entries(patch).map(([k, v]) => `${k} ${show(existing[k])} → ${show(v)}`).join('; ')
    )
  }

  // ── modules + assessments ──
  const moduleByKey = new Map(state.modules.map((m) => [m.key, m]))
  const assessmentsByModule = new Map()
  for (const a of state.assessments) {
    if (!assessmentsByModule.has(a.module_id)) assessmentsByModule.set(a.module_id, new Map())
    assessmentsByModule.get(a.module_id).set(a.name, a)
  }

  for (const m of seed.modules) {
    if (!m.key) continue
    const row = {
      key: m.key,
      code: m.code ?? null,
      name: m.name ?? m.key,
      leader: m.leader ?? null,
      mywbs_url: m.mywbs_url ?? null,
      colour: m.colour ?? m.color ?? 'indigo',
      exam_format: m.exam_format ?? null,
    }
    let mod = moduleByKey.get(m.key)
    if (!mod) {
      mod = add('modules', row)
      moduleByKey.set(m.key, mod)
      details.push(`New module: ${m.key} ${row.name}`)
    } else {
      upd('modules', mod, { ...row, key: undefined }, `Module ${m.key}`)
    }

    const existingA = assessmentsByModule.get(mod.id) || new Map()
    for (const a of m.assessments || []) {
      if (!a.name) continue
      const due = a.due_at ?? a.due
      const cand = {
        kind: a.kind,
        weight: a.weight ?? null,
        due_at: due ? londonToISO(due) : null,
        due_note: a.due_note ?? null,
        note: a.note ?? null,
        exam_date: a.exam_date ?? null,
        start_time: a.start_time ?? null,
        duration_minutes: a.duration_minutes ?? null,
        room: a.room ?? null,
        mark: a.mark ?? null,
      }
      const ex = existingA.get(a.name)
      if (!ex) {
        add('assessments', { module_id: mod.id, name: a.name, status: a.status || 'todo', ...cand })
        details.push(`New assessment: ${m.key} ${a.name}`)
      } else {
        upd(
          'assessments',
          ex,
          { ...cand, status: a.status === 'done' ? 'done' : undefined },
          `${m.key} ${a.name}`
        )
      }
    }
  }

  // ── topics ──
  const topicByKey = new Map(state.topics.map((t) => [t.key, t]))
  for (const t of seed.topics) {
    if (!t.key) continue
    const mod = moduleByKey.get(t.module)
    if (!mod) {
      warnings.push(`Topic ${t.key} skipped: unknown module "${t.module}"`)
      continue
    }
    const content = {
      module_id: mod.id,
      week: t.week != null ? String(t.week) : null,
      name: t.name,
      notes_coverage: t.notes_coverage,
      gap_note: t.gap_note ?? null,
    }
    const ex = topicByKey.get(t.key)
    if (!ex) {
      const row = add('topics', {
        key: t.key,
        ...content,
        notes_coverage: t.notes_coverage || 'Missing',
        confidence: t.confidence ?? null,
        practised: !!t.practised,
        last_reviewed: t.last_reviewed ?? null,
      })
      topicByKey.set(t.key, row)
      if (state.topics.length) details.push(`New topic: ${t.key} – ${t.name}`)
    } else {
      upd(
        'topics',
        ex,
        {
          ...content,
          confidence: t.confidence ?? undefined,
          practised: t.practised === true ? true : undefined,
          last_reviewed: t.last_reviewed ?? undefined,
        },
        `Topic ${t.key}`
      )
    }
  }

  // ── plan ──
  const dayByDate = new Map(state.plan_days.map((d) => [String(d.date).slice(0, 10), d]))
  const sessionCountByDay = new Map()
  for (const s of state.plan_sessions) sessionCountByDay.set(s.day_id, (sessionCountByDay.get(s.day_id) || 0) + 1)
  let keptDays = 0
  for (const d of seed.days) {
    if (!d.date) continue
    let day = dayByDate.get(d.date)
    if (!day) {
      day = add('plan_days', { date: d.date, phase: d.phase ?? null })
      dayByDate.set(d.date, day)
    } else {
      upd('plan_days', day, { phase: d.phase ?? null }, `Plan ${d.date}`)
    }
    if (sessionCountByDay.get(day.id)) {
      keptDays++
      continue
    }
    ;(d.sessions || []).forEach((s, i) => {
      const mod = s.module ? moduleByKey.get(s.module) : null
      add('plan_sessions', {
        day_id: day.id,
        slot: s.slot ?? i + 1,
        module_id: mod ? mod.id : null,
        text: s.text,
        template: TEMPLATE_RE.test(s.text) ? s.text : null,
        done: !!s.done,
        done_at: s.done ? new Date().toISOString() : null,
      })
    })
    sessionCountByDay.set(day.id, (d.sessions || []).length)
  }
  if (keptDays && seed.days.length)
    warnings.push(`${keptDays} plan day(s) already have sessions, so their sessions were left as they are.`)

  // ── past papers ──
  const paperByKey = new Map(state.past_papers.map((p) => [`${p.code}|${p.year}`, p]))
  const qByPaper = new Map()
  for (const q of state.paper_questions) {
    if (!qByPaper.has(q.paper_id)) qByPaper.set(q.paper_id, new Map())
    qByPaper.get(q.paper_id).set(q.label, q)
  }
  const linkSet = new Set(state.paper_question_topics.map((l) => `${l.question_id}|${l.topic_id}`))

  for (const p of seed.papers) {
    const mod = moduleByKey.get(p.module)
    if (!mod || !p.code || !p.year) {
      warnings.push(`Paper ${p.title || p.code} skipped: missing module, code or year`)
      continue
    }
    const key = `${p.code}|${p.year}`
    const content = { module_id: mod.id, title: p.title, url: p.url ?? null, rubric: p.rubric ?? null }
    let paper = paperByKey.get(key)
    if (!paper) {
      paper = add('past_papers', { code: p.code, year: p.year, status: 'not started', timed: false, ...content })
      paperByKey.set(key, paper)
      if (state.past_papers.length) details.push(`New past paper: ${p.title}`)
    } else {
      upd('past_papers', paper, content, `Paper ${p.code} ${p.year}`)
    }

    const existingQ = qByPaper.get(paper.id) || new Map()
    ;(p.questions || []).forEach((q, i) => {
      if (!q.label) return
      const cand = { position: i, marks_available: q.marks ?? q.marks_available ?? null, description: q.desc ?? q.description ?? null }
      let row = existingQ.get(q.label)
      if (!row) {
        row = add('paper_questions', { paper_id: paper.id, label: q.label, ...cand })
        existingQ.set(q.label, row)
        if (state.paper_questions.length) details.push(`New question: ${p.code} ${p.year} ${q.label}`)
      } else {
        upd('paper_questions', row, cand, `${p.code} ${p.year} ${q.label}`)
      }
      for (const tk of q.topics || []) {
        const topic = topicByKey.get(tk)
        if (!topic) {
          warnings.push(`${p.code} ${p.year} ${q.label}: unknown topic "${tk}"`)
          continue
        }
        const lk = `${row.id}|${topic.id}`
        if (linkSet.has(lk)) continue
        linkSet.add(lk)
        writes.paper_question_topics.insert.push({ user_id: userId, question_id: row.id, topic_id: topic.id })
        bump('paper_question_topics', 'added')
      }
    })
    qByPaper.set(paper.id, existingQ)
  }

  const total = Object.values(counts).reduce((s, c) => s + c.added + c.updated, 0)
  return { writes, counts, details, warnings, total }
}

export async function applyMerge(plan) {
  for (const table of WRITE_ORDER) {
    const { insert, update } = plan.writes[table]
    if (insert.length) await db.insert(table, insert)
    for (const u of update) await db.update(table, { id: u.id }, u.patch)
  }
}

export const TABLE_LABELS = {
  modules: 'Modules',
  assessments: 'Deadlines & exams',
  topics: 'Topics',
  plan_days: 'Plan days',
  plan_sessions: 'Plan sessions',
  study_sessions: 'Study sessions',
  past_papers: 'Past papers',
  paper_questions: 'Paper questions',
  paper_question_topics: 'Question–topic links',
}
