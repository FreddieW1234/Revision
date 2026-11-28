import { useState } from 'react'
import { useStore } from '../data/store'
import { Card, Chip, ModuleChip, Checkbox, PageHeader, Icon, IconButton, btn, inputCls, useToast } from './ui'
import { isoDate, mondayOf, fmtDay, fmtClock, parseDate } from '../lib/dates'
import { phaseColour, tone } from '../lib/colors'
import { moduleLabel } from '../lib/examShift'
import { scrollToEl, stagger } from '../lib/smooth'

export default function Plan() {
  const { index, data } = useStore()
  const [showPast, setShowPast] = useState(false)
  const [showShift, setShowShift] = useState(false)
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

  // phases as one continuous timeline
  const phases = []
  for (const d of index.days) {
    if (!phases.length || phases.at(-1).phase !== d.phase) phases.push({ phase: d.phase, start: d.date, count: 0 })
    phases.at(-1).count++
  }
  const total = index.days.length || 1
  const todayIdx = index.days.findIndex((d) => d.date >= today)
  const planned = data.plan_sessions.length
  const done = data.plan_sessions.filter((s) => s.done).length
  const first = index.days[0]?.date
  const last = index.days.at(-1)?.date

  function jumpTo(date) {
    if (date < thisWeek && !showPast) setShowPast(true)
    setTimeout(() => scrollToEl(document.getElementById(`day-${date}`)), 60)
  }

  return (
    <div>
      <PageHeader
        eyebrow={first && `${fmtDay(first, { weekday: false })} → ${fmtDay(last, { weekday: false })}`}
        title="The plan"
        subtitle={`${index.days.length} days · ${done} of ${planned} sessions done. Tap a session to edit it or move it to another day.`}
        actions={
          <button onClick={() => setShowShift((v) => !v)} className={showShift ? btn.secondary : btn.primary}>
            <Icon name={showShift ? 'x' : 'sparkle'} size={16} />
            {showShift ? 'Close' : 'Shift exam week'}
          </button>
        }
      />

      {showShift && <ExamShiftPanel onDone={() => setShowShift(false)} />}

      {/* Phase timeline */}
      <Card reveal className="p-5 mb-10">
        <div className="relative flex gap-1 h-2.5">
          {phases.map((p) => (
            <button
              key={p.start}
              onClick={() => jumpTo(p.start)}
              title={`${p.phase} – from ${fmtDay(p.start)}`}
              style={{ ...tone(phaseColour(p.phase)), flexGrow: p.count }}
              className="tone-fill rounded-full cursor-pointer hover:opacity-80 transition-opacity basis-0"
            />
          ))}
          {todayIdx >= 0 && (
            <span
              className="absolute -top-1.5 w-1 h-5.5 rounded-full bg-ink shadow-card"
              style={{ left: `calc(${((todayIdx + 0.5) / total) * 100}% - 2px)` }}
              title="Today"
            />
          )}
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2 mt-4">
          {phases.map((p) => (
            <button
              key={p.start}
              onClick={() => jumpTo(p.start)}
              style={tone(phaseColour(p.phase))}
              className="flex items-center gap-2 text-[12.5px] text-muted hover:text-ink cursor-pointer transition-colors"
            >
              <span className="tone-dot w-2 h-2 rounded-full" />
              {p.phase}
              <span className="text-subtle">{fmtDay(p.start, { weekday: false })}</span>
            </button>
          ))}
        </div>
      </Card>

      {pastWeeks.length > 0 && (
        <button onClick={() => setShowPast((v) => !v)} className="btn btn-ghost btn-sm -ml-3 mb-6">
          <Icon name={showPast ? 'up' : 'down'} size={15} />
          {showPast ? 'Hide earlier weeks' : `Show ${pastWeeks.length} earlier week${pastWeeks.length === 1 ? '' : 's'}`}
        </button>
      )}

      <div className="space-y-14">
        {visible.map((w) => {
          const ids = new Set(w.days.map((d) => d.id))
          const wkSessions = data.plan_sessions.filter((s) => ids.has(s.day_id))
          const wkDone = wkSessions.filter((s) => s.done).length
          return (
            <section key={w.monday} className="md:grid md:grid-cols-[170px_1fr] md:gap-8">
              <div className="mb-4 md:mb-0">
                <div className="md:sticky md:top-10" data-reveal="">
                  <p className="eyebrow plain text-subtle!">{w.monday === thisWeek ? 'This week' : 'Week of'}</p>
                  <p className="font-display text-2xl font-bold text-ink mt-1">{fmtDay(w.monday, { weekday: false })}</p>
                  {wkSessions.length > 0 && (
                    <p className="text-[13px] text-muted mt-1">
                      {wkDone}/{wkSessions.length} done
                    </p>
                  )}
                </div>
              </div>
              <div className="space-y-3">
                {w.days.map((d, i) => (
                  <DayCard key={d.id} day={d} i={i} isToday={d.date === today} isPast={d.date < today} />
                ))}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}

function DayCard({ day, isToday, isPast, i }) {
  const { index, insert } = useStore()
  const sessions = index.sessionsByDay.get(day.id) || []
  const colour = phaseColour(day.phase)
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')
  const [moduleId, setModuleId] = useState('')
  const d = parseDate(day.date)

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
      reveal
      i={i}
      id={`day-${day.date}`}
      style={tone(colour)}
      className={`p-4 sm:p-5 scroll-mt-24 transition-opacity ${isToday ? 'ring-2 ring-accent/50' : ''} ${isPast ? 'opacity-65' : ''}`}
    >
      <div className="flex gap-4">
        <div className="w-12 shrink-0 text-center pt-0.5">
          <p className={`text-[11px] font-semibold uppercase tracking-wider ${isToday ? 'text-accent' : 'text-subtle'}`}>
            {d.toLocaleDateString('en-GB', { weekday: 'short' })}
          </p>
          <p className={`font-display text-[1.7rem] leading-tight font-bold ${isToday ? 'text-accent' : 'text-ink'}`}>{d.getDate()}</p>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              {isToday && <Chip colour="sky">Today</Chip>}
              {day.phase && <Chip colour={colour}>{day.phase}</Chip>}
            </div>
            <IconButton icon="plus" label="Add a session" onClick={() => setAdding((v) => !v)} size={16} />
          </div>
          <div className="space-y-1">
            {sessions.map((s) => (
              <SessionRow key={s.id} session={s} day={day} />
            ))}
            {!sessions.length && !adding && <p className="text-[13px] text-subtle py-1">Nothing planned</p>}
          </div>
          {adding && (
            <form onSubmit={add} className="flex flex-wrap gap-2 mt-3 pop-in">
              <input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="What will you do?" className={`${inputCls} flex-1 min-w-[12rem]`} />
              <ModuleSelect value={moduleId} onChange={setModuleId} />
              <button className={btn.primary}>Add</button>
            </form>
          )}
        </div>
      </div>
    </Card>
  )
}

export function ModuleSelect({ value, onChange, allowNone = true, className = '' }) {
  const { index } = useStore()
  return (
    <select value={value || ''} onChange={(e) => onChange(e.target.value)} className={`${inputCls} ${className}`}>
      {allowNone && <option value="">General</option>}
      {index.modules.map((m) => (
        <option key={m.id} value={m.id}>
          {moduleLabel(m)} – {m.name}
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
      <form onSubmit={save} className="pop-in rounded-2xl bg-surface-2 border border-line p-3 space-y-2.5 my-1.5">
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} className={`${inputCls} w-full`} />
        <div className="flex flex-wrap gap-2 items-center">
          <ModuleSelect value={moduleId} onChange={setModuleId} />
          <label className="text-[13px] text-muted flex items-center gap-2">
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
            <Icon name="trash" size={15} /> Delete
          </button>
        </div>
      </form>
    )
  }

  return (
    <div className="group flex items-start gap-3 rounded-xl -mx-2 px-2 py-1.5 hover:bg-surface-3/70 transition-colors" style={tone(mod?.colour || 'sky')}>
      <Checkbox checked={session.done} onChange={(v) => setPlanDone(session, v)} label="Done" size={22} />
      <button onClick={open} className="flex-1 min-w-0 text-left cursor-pointer" title="Edit">
        <span className={`text-[14px] leading-snug ${session.done ? 'line-through text-subtle' : 'text-ink'}`}>{session.text}</span>
        {mod && (
          <span className="ml-2 align-middle">
            <ModuleChip module={mod} />
          </span>
        )}
      </button>
      <Icon name="pencil" size={14} className="mt-1 text-subtle opacity-0 group-hover:opacity-100 transition-opacity hidden sm:block" />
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
    <Card className="pop-in p-5 sm:p-6 mb-10 overflow-hidden">
      <p className="eyebrow mb-2">Exam timetable</p>
      <h3 className="font-display text-xl font-bold text-ink">Shift exam week</h3>
      <p className="text-[14px] text-muted mt-1.5 mb-5 max-w-2xl">
        Enter each exam's date from your personalised timetable. The 4–15 Jan rows ("your 1st exam" etc.) are rewritten in
        exam order with real module names. Run it again any time the dates change.
      </p>
      <div className="space-y-3">
        {rows.map((r, i) => (
          <div
            key={r.id}
            style={{ ...tone(r.module.colour), ...stagger(i) }}
            data-reveal=""
            className="tone-soft rounded-2xl border border-line p-3 grid grid-cols-2 sm:grid-cols-[5rem_11rem_8rem_1fr_6rem] items-center gap-2"
          >
            <span className="col-span-2 sm:col-span-1 flex items-center gap-2 text-sm font-semibold text-ink">
              <span className="tone-dot w-2 h-2 rounded-full" />
              {moduleLabel(r.module)}
            </span>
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
      <div className="flex flex-wrap items-center gap-3 mt-5">
        <button onClick={save} disabled={busy} className={btn.primary}>
          {busy ? 'Updating…' : 'Save dates & update plan'}
          {!busy && <Icon name="arrow" size={16} />}
        </button>
        {dated < rows.length && <span className="text-[13px] text-muted">Rows for exams without a date stay as placeholders.</span>}
      </div>
    </Card>
  )
}
