/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { db, loadAll, newId, TABLES } from '../lib/db'
import { useToast } from '../components/ui'
import { planExamShift } from '../lib/examShift'

const StoreCtx = createContext(null)

const MODULE_ORDER = ['FM', 'FA', 'ST', 'CORE']

function buildIndex(data) {
  const modules = [...data.modules].sort(
    (a, b) =>
      (MODULE_ORDER.indexOf(a.key) + 1 || 99) - (MODULE_ORDER.indexOf(b.key) + 1 || 99) ||
      a.name.localeCompare(b.name)
  )
  const moduleById = new Map(modules.map((m) => [m.id, m]))
  const moduleByKey = new Map(modules.map((m) => [m.key, m]))
  const topicById = new Map(data.topics.map((t) => [t.id, t]))

  const days = [...data.plan_days]
    .map((d) => ({ ...d, date: String(d.date).slice(0, 10) }))
    .sort((a, b) => a.date.localeCompare(b.date))
  const dayById = new Map(days.map((d) => [d.id, d]))
  const dayByDate = new Map(days.map((d) => [d.date, d]))
  const sessionsByDay = new Map()
  for (const s of data.plan_sessions) {
    if (!sessionsByDay.has(s.day_id)) sessionsByDay.set(s.day_id, [])
    sessionsByDay.get(s.day_id).push(s)
  }
  for (const list of sessionsByDay.values()) list.sort((a, b) => a.slot - b.slot)

  const questionsByPaper = new Map()
  for (const q of data.paper_questions) {
    if (!questionsByPaper.has(q.paper_id)) questionsByPaper.set(q.paper_id, [])
    questionsByPaper.get(q.paper_id).push(q)
  }
  for (const list of questionsByPaper.values())
    list.sort((a, b) => a.position - b.position || a.label.localeCompare(b.label))
  const questionById = new Map(data.paper_questions.map((q) => [q.id, q]))

  const topicIdsByQuestion = new Map()
  const papersByTopic = new Map()
  for (const l of data.paper_question_topics) {
    if (!topicIdsByQuestion.has(l.question_id)) topicIdsByQuestion.set(l.question_id, [])
    topicIdsByQuestion.get(l.question_id).push(l.topic_id)
    const q = questionById.get(l.question_id)
    if (q) {
      if (!papersByTopic.has(l.topic_id)) papersByTopic.set(l.topic_id, new Set())
      papersByTopic.get(l.topic_id).add(q.paper_id)
    }
  }

  const minutesByPlanSession = new Map()
  for (const s of data.study_sessions)
    if (s.plan_session_id)
      minutesByPlanSession.set(s.plan_session_id, (minutesByPlanSession.get(s.plan_session_id) || 0) + s.duration_minutes)

  const exams = data.assessments
    .filter((a) => a.kind === 'exam')
    .map((a) => ({ ...a, module: moduleById.get(a.module_id) }))
    .filter((a) => a.module)
    .sort((a, b) => MODULE_ORDER.indexOf(a.module.key) - MODULE_ORDER.indexOf(b.module.key))

  return {
    modules,
    moduleById,
    moduleByKey,
    topicById,
    days,
    dayById,
    dayByDate,
    sessionsByDay,
    questionsByPaper,
    topicIdsByQuestion,
    papersByTopic,
    minutesByPlanSession,
    exams,
  }
}

export function StoreProvider({ user, children }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const dataRef = useRef(null)
  // Apply a change to the ref straight away (so later steps in the same
  // action see it) and then to React state.
  const commit = useCallback((fn) => {
    dataRef.current = fn(dataRef.current)
    setData(dataRef.current)
  }, [])
  const toast = useToast()

  const reload = useCallback(async () => {
    setError(null)
    try {
      const loaded = await loadAll()
      commit(() => loaded)
    } catch (e) {
      setError(e.message)
    }
  }, [commit])

  useEffect(() => {
    let live = true
    loadAll()
      .then((loaded) => live && commit(() => loaded))
      .catch((e) => live && setError(e.message))
    return () => {
      live = false
    }
  }, [commit, user.id])

  const actions = useMemo(() => {
    const fail = (e) => toast.show(`Couldn't save: ${e.message}`, { tone: 'red' })

    async function update(table, id, patch) {
      const prev = dataRef.current?.[table].find((r) => r.id === id)
      commit((d) => ({ ...d, [table]: d[table].map((r) => (r.id === id ? { ...r, ...patch } : r)) }))
      try {
        await db.update(table, { id }, patch)
        return true
      } catch (e) {
        if (prev) commit((d) => ({ ...d, [table]: d[table].map((r) => (r.id === id ? prev : r)) }))
        fail(e)
        return false
      }
    }

    async function insert(table, rowOrRows) {
      const rows = (Array.isArray(rowOrRows) ? rowOrRows : [rowOrRows]).map((r) => ({
        id: newId(),
        user_id: user.id,
        created_at: new Date().toISOString(),
        ...r,
      }))
      const ids = new Set(rows.map((r) => r.id))
      commit((d) => ({ ...d, [table]: [...d[table], ...rows] }))
      try {
        // created_at is filled in by the database
        await db.insert(table, rows.map(({ created_at, ...r }) => r)) // eslint-disable-line no-unused-vars
        return Array.isArray(rowOrRows) ? rows : rows[0]
      } catch (e) {
        commit((d) => ({ ...d, [table]: d[table].filter((r) => !ids.has(r.id)) }))
        fail(e)
        return null
      }
    }

    async function remove(table, id) {
      const prev = dataRef.current?.[table]
      commit((d) => ({ ...d, [table]: d[table].filter((r) => r.id !== id) }))
      try {
        await db.remove(table, { id })
        // mirror the database's cascades / set-nulls closely enough for the UI
        await reload()
        return true
      } catch (e) {
        if (prev) commit((d) => ({ ...d, [table]: prev }))
        fail(e)
        return false
      }
    }

    async function setQuestionTopics(questionId, topicIds) {
      const current = dataRef.current.paper_question_topics.filter((l) => l.question_id === questionId)
      const want = new Set(topicIds)
      const have = new Set(current.map((l) => l.topic_id))
      try {
        const toRemove = [...have].filter((t) => !want.has(t))
        const toAdd = [...want].filter((t) => !have.has(t))
        if (toRemove.length) await db.remove('paper_question_topics', { question_id: questionId, topic_id: toRemove })
        if (toAdd.length)
          await db.insert(
            'paper_question_topics',
            toAdd.map((t) => ({ user_id: user.id, question_id: questionId, topic_id: t }))
          )
        commit((d) => ({
          ...d,
          paper_question_topics: [
            ...d.paper_question_topics.filter((l) => l.question_id !== questionId),
            ...topicIds.map((t) => ({ user_id: user.id, question_id: questionId, topic_id: t })),
          ],
        }))
      } catch (e) {
        fail(e)
      }
    }

    /** Make sure a plan day exists for a date; returns the day row. */
    async function ensureDay(date) {
      const existing = dataRef.current.plan_days.find((d) => String(d.date).slice(0, 10) === date)
      if (existing) return existing
      return insert('plan_days', { date, phase: null })
    }

    async function setPlanDone(session, done) {
      return update('plan_sessions', session.id, { done, done_at: done ? new Date().toISOString() : null })
    }

    async function applyExamShift() {
      const d = dataRef.current
      const idx = buildIndex(d)
      const patches = planExamShift({
        exams: idx.exams,
        days: d.plan_days,
        sessions: d.plan_sessions,
        coreModule: idx.moduleByKey.get('CORE'),
      })
      for (const p of patches) await update('plan_sessions', p.id, { text: p.text, module_id: p.module_id })
      return patches.length
    }

    return { update, insert, remove, setQuestionTopics, ensureDay, setPlanDone, applyExamShift, reload }
  }, [user.id, toast, reload, commit])

  const index = useMemo(() => (data ? buildIndex(data) : null), [data])
  const isEmpty = data ? TABLES.every((t) => data[t].length === 0) : false

  const value = useMemo(
    () => ({ data, index, error, isEmpty, user, ...actions }),
    [data, index, error, isEmpty, user, actions]
  )
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>
}

export function useStore() {
  return useContext(StoreCtx)
}
