import { useEffect, useRef, useState } from 'react'
import { useStore } from '../data/store'
import { Card, Chip, ModuleChip, Checkbox, PageTitle, btn, inputCls, useToast } from './ui'
import { isoDate, mondayOf, fmtDay, fmtClock } from '../lib/dates'
import { phaseColour, tone } from '../lib/colors'
import { moduleLabel } from '../lib/examShift'

export default function Plan() {
  const { index } = useStore()
  const [showPast, setShowPast] = useState(false)
  const [showShift, setShowShift] = useState(false)
  const todayRef = useRef(null)
  const today = isoDate()
  const thisWeek = mondayOf(today)

  const weeks = []
  for (const d of index.days) {
    const wk = mondayOf(d.date)
    if (!weeks.length || weeks.at(-1).monday !== wk) weeks.push({ monday: wk, days: [] })
    weeks.at(-1).days.push(d)
  }
  const pastWeeks = weeks.filter((w) => w.monday < thisWeek)
  const visible = showPast ? weeks : weeks.filter((w) => w.monday >= thisWeek)

  useEffect(() => {
    todayRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [])

  return (
    <div>
      <PageTitle
        right={
          <button onClick={() => setShowShift((v) => !v)} className={btn.ghost}>
            {showShift ? 'Close' : 'Shift exam week'}
          </button>
        }
      >
        Plan
      </PageTitle>

      {showShift && <ExamShiftPanel onDone={() => setShowShift(false)} />}

      {pastWeeks.length > 0 && (
        <button onClick={() => setShowPast((v) => !v)} className="text-sm text-gray-400 hover:text-gray-200 mb-4 cursor-pointer">
          {showPast ? '▾ Hide earlier weeks' : `▸ Show ${pastWeeks.length} earlier week${pastWeeks.length === 1 ? '' : 's'}`}
        </button>
      )}

      <div className="space-y-8">
        {visible.map((w) => (
          <section key={w.monday}>
            <h3 className="text-xs uppercase tracking-wide font-semibold text-gray-500 mb-2">
              Week of {fmtDay(w.monday)}
            </h3>
            <div className="space-y-2">
              {w.days.map((d) => (
                <div key={d.id} ref={d.date === today ? todayRef : undefined} className="scroll-mt-4">
                  <DayCard day={d} isToday={d.date === today} isPast={d.date < today} />
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}

function DayCard({ day, isToday, isPast }) {
  const { index, insert } = useStore()
  const sessions = index.sessionsByDay.get(day.id) || []
  const colour = phaseColour(day.phase)
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')
  const [moduleId, setModuleId] = useState('')

  async function add(e) {
    e.preventDefault()
    if (!text.trim()) return
    const slot = Math.max(0, ...sessions.map((s) => s.slot)) + 1
    await insert('plan_sessions', { day_id: day.id, slot, module_id: moduleId || null, text: text.trim(), done: false, done_at: null, template: null })
    setText('')
    setAdding(false)
  }

  return (
    <Card
      style={tone(colour)}
      className={`tone-edge border-l-4 px-4 py-3 ${isToday ? 'ring-2 ring-indigo-500/60' : ''} ${isPast ? 'opacity-70' : ''}`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-semibold text-white">{fmtDay(day.date)}</span>
          {isToday && <Chip colour="indigo">Today</Chip>}
          {day.phase && <Chip colour={colour}>{day.phase}</Chip>}
        </div>
        <button onClick={() => setAdding((v) => !v)} className="text-gray-500 hover:text-gray-200 text-lg leading-none cursor-pointer px-1" title="Add a session">
          +
        </button>
      </div>
      <div className="space-y-1.5">
        {sessions.map((s) => (
          <SessionRow key={s.id} session={s} day={day} />
        ))}
        {!sessions.length && !adding && <p className="text-xs text-gray-500">Nothing planned</p>}
      </div>
      {adding && (
        <form onSubmit={add} className="flex flex-wrap gap-2 mt-2">
          <input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="What will you do?" className={`${inputCls} flex-1 min-w-[12rem]`} />
          <ModuleSelect value={moduleId} onChange={setModuleId} />
          <button className={btn.primary}>Add</button>
        </form>
      )}
    </Card>
  )
}

export function ModuleSelect({ value, onChange, allowNone = true, className = '' }) {
  const { index } = useStore()
  return (
    <select value={value || ''} onChange={(e) => onChange(e.target.value)} className={`${inputCls} cursor-pointer ${className}`}>
      {allowNone && <option value="">General</option>}
      {index.modules.map((m) => (
        <option key={m.id} value={m.id}>
          {m.key} – {m.name}
        </option>
      ))}
    </select>
  )
}

function SessionRow({ session, day }) {
  const { index, update, remove, setPlanDone, ensureDay } = useStore()
  const mod = session.module_id ? index.moduleById.get(session.module_id) : null
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(session.text)
  const [moduleId, setModuleId] = useState(session.module_id || '')
  const [date, setDate] = useState(day.date)

  function open() {
    setText(session.text)
    setModuleId(session.module_id || '')
    setDate(day.date)
    setEditing(true)
  }

  async function save(e) {
    e.preventDefault()
    const patch = {}
    if (text.trim() && text.trim() !== session.text) patch.text = text.trim()
    if ((moduleId || null) !== session.module_id) patch.module_id = moduleId || null
    if (date && date !== day.date) {
      const target = await ensureDay(date)
      if (!target) return
      patch.day_id = target.id
      patch.slot = Math.max(0, ...(index.sessionsByDay.get(target.id) || []).map((x) => x.slot)) + 1
    }
    if (Object.keys(patch).length) await update('plan_sessions', session.id, patch)
    setEditing(false)
  }

  if (editing) {
    return (
      <form onSubmit={save} className="bg-gray-800/50 rounded-lg p-2 space-y-2">
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} className={`${inputCls} w-full`} />
        <div className="flex flex-wrap gap-2 items-center">
          <ModuleSelect value={moduleId} onChange={setModuleId} />
          <label className="text-xs text-gray-400 flex items-center gap-1.5">
            Move to
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
          </label>
        </div>
        <div className="flex gap-2">
          <button className={btn.primary}>Save</button>
          <button type="button" onClick={() => setEditing(false)} className={btn.ghost}>
            Cancel
          </button>
          <button
            type="button"
            onClick={() => window.confirm('Delete this session?') && remove('plan_sessions', session.id)}
            className={`${btn.danger} ml-auto`}
          >
            Delete
          </button>
        </div>
      </form>
    )
  }

  return (
    <div className="flex items-start gap-2.5 group">
      <Checkbox checked={session.done} colour={mod?.colour || 'emerald'} onChange={(v) => setPlanDone(session, v)} label="Done" />
      <button onClick={open} className="flex-1 min-w-0 text-left cursor-pointer" title="Edit">
        <span className={`text-sm leading-snug ${session.done ? 'line-through text-gray-500' : 'text-gray-200'}`}>{session.text}</span>{' '}
        {mod && <ModuleChip module={mod} />}
      </button>
    </div>
  )
}

function ExamShiftPanel({ onDone }) {
  const { index, update, applyExamShift } = useStore()
  const toast = useToast()
  const [rows, setRows] = useState(() =>
    index.exams.map((e) => ({
      id: e.id,
      module: e.module,
      exam_date: e.exam_date || '',
      start_time: fmtClock(e.start_time),
      room: e.room || '',
      duration_minutes: e.duration_minutes || '',
    }))
  )
  const [busy, setBusy] = useState(false)

  const set = (id, k, v) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, [k]: v } : r)))
  const dated = rows.filter((r) => r.exam_date).length

  async function save() {
    setBusy(true)
    for (const r of rows) {
      const ex = index.exams.find((e) => e.id === r.id)
      const patch = {}
      if ((r.exam_date || null) !== (ex.exam_date || null)) patch.exam_date = r.exam_date || null
      if ((r.start_time || null) !== (fmtClock(ex.start_time) || null)) patch.start_time = r.start_time || null
      if ((r.room.trim() || null) !== (ex.room || null)) patch.room = r.room.trim() || null
      const dur = r.duration_minutes ? Number(r.duration_minutes) : null
      if (dur !== (ex.duration_minutes || null)) patch.duration_minutes = dur
      if (Object.keys(patch).length) await update('assessments', r.id, patch)
    }
    const n = await applyExamShift()
    setBusy(false)
    toast.show(n ? `Updated ${n} plan session${n === 1 ? '' : 's'} for the exam order.` : 'Exam dates saved – the plan already matches.', {
      tone: 'emerald',
    })
    onDone()
  }

  return (
    <Card className="p-4 mb-6">
      <h3 className="text-sm font-semibold text-white mb-1">Shift exam week</h3>
      <p className="text-xs text-gray-400 mb-4">
        Enter each exam's date from your personalised timetable. The 4–15 Jan rows ("your 1st exam" etc.) are then
        rewritten in exam order with real module names. You can run this again if the dates change.
      </p>
      <div className="space-y-3">
        {rows.map((r) => (
          <div key={r.id} className="grid grid-cols-2 sm:grid-cols-[4rem_10rem_7rem_1fr_5rem] items-center gap-2" style={tone(r.module.colour)}>
            <span className="tone-text text-sm font-semibold col-span-2 sm:col-span-1">{moduleLabel(r.module)}</span>
            <input type="date" value={r.exam_date} onChange={(e) => set(r.id, 'exam_date', e.target.value)} className={inputCls} aria-label="Exam date" />
            <input type="time" value={r.start_time} onChange={(e) => set(r.id, 'start_time', e.target.value)} className={inputCls} aria-label="Start time" />
            <input value={r.room} onChange={(e) => set(r.id, 'room', e.target.value)} placeholder="Room" className={inputCls} />
            <input
              type="number"
              min="1"
              value={r.duration_minutes}
              onChange={(e) => set(r.id, 'duration_minutes', e.target.value)}
              placeholder="Mins"
              className={inputCls}
              aria-label="Duration in minutes"
            />
          </div>
        ))}
      </div>
      <div className="flex items-center gap-3 mt-4">
        <button onClick={save} disabled={busy} className={btn.primary}>
          {busy ? 'Updating…' : 'Save dates & update plan'}
        </button>
        {dated < rows.length && <span className="text-xs text-gray-500">Rows for exams without a date stay as placeholders.</span>}
      </div>
    </Card>
  )
}
