import { useEffect, useState } from 'react'
import { useStore } from '../data/store'
import { Card, Chip, ModuleChip, Checkbox, PageTitle, btn, inputCls, useToast } from './ui'
import { tone } from '../lib/colors'
import { SEED_INFO } from '../lib/seed'
import { isoDate, fmtDay, fmtClock, fmtTime, daysBetween, pad } from '../lib/dates'

function sortKey(a) {
  if (a.kind === 'exam') {
    if (a.exam_date) return new Date(`${a.exam_date}T${fmtClock(a.start_time) || '09:00'}`).getTime()
    return new Date(`${SEED_INFO.examPeriod?.start || '2027-01-11'}T00:00`).getTime() + 1
  }
  return a.due_at ? new Date(a.due_at).getTime() : Infinity
}

function whenLabel(a) {
  if (a.kind === 'exam') {
    if (!a.exam_date) return a.due_note || 'Date TBC'
    return `${fmtDay(a.exam_date)}${a.start_time ? `, ${fmtClock(a.start_time)}` : ''}`
  }
  if (!a.due_at) return a.due_note || 'No date'
  return `${fmtDay(isoDate(new Date(a.due_at)))}, ${fmtTime(a.due_at)}`
}

function localInputValue(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  return `${isoDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function Deadlines({ urgencyDays = 14 }) {
  const { data, index } = useStore()
  const [today, setToday] = useState(isoDate)
  useEffect(() => {
    const id = setInterval(() => setToday(isoDate()), 60000)
    return () => clearInterval(id)
  }, [])

  const rows = data.assessments
    .map((a) => ({ ...a, module: index.moduleById.get(a.module_id) }))
    .sort((a, b) => sortKey(a) - sortKey(b))

  return (
    <div>
      <PageTitle>Deadlines &amp; exams</PageTitle>
      <p className="text-xs text-gray-500 mb-4">
        Highlighted in red when due within {urgencyDays} days (change this in Settings). Exam dates on my.wbs show "n/a" –
        only trust the University exam timetable.
      </p>
      <div className="space-y-2">
        {rows.map((a) => (
          <DeadlineRow key={a.id} a={a} today={today} urgencyDays={urgencyDays} />
        ))}
      </div>
    </div>
  )
}

function DeadlineRow({ a, today, urgencyDays }) {
  const { update, applyExamShift } = useStore()
  const toast = useToast()
  const [editing, setEditing] = useState(false)
  const done = a.status === 'done'
  const target = a.kind === 'exam' ? (a.exam_date ? a.exam_date : SEED_INFO.examPeriod?.start) : a.due_at ? isoDate(new Date(a.due_at)) : null
  const days = target ? daysBetween(today, target) : null
  const tbc = a.kind === 'exam' && !a.exam_date
  const passed = a.kind === 'exam' ? days != null && days < 0 : a.due_at && new Date(a.due_at) < new Date()
  const urgent = !done && !passed && days != null && days <= urgencyDays

  let status
  if (done) status = <Chip colour="emerald">Done{a.mark != null ? ` · ${a.mark}%` : ''}</Chip>
  else if (passed) status = <Chip colour="gray">Passed</Chip>
  else if (days != null)
    status = (
      <Chip colour={urgent ? 'red' : 'gray'}>
        {tbc ? '~' : ''}
        {days === 0 ? 'Today' : `${days} day${days === 1 ? '' : 's'}`}
      </Chip>
    )

  return (
    <Card
      style={tone(urgent ? 'red' : a.module?.colour)}
      className={`px-4 py-3 ${urgent ? 'tone-border bg-red-950/20' : ''} ${done || passed ? 'opacity-60' : ''}`}
    >
      <div className="flex items-start gap-3">
        <div className="pt-0.5">
          <Checkbox
            checked={done}
            colour={a.module?.colour || 'emerald'}
            onChange={(v) => update('assessments', a.id, { status: v ? 'done' : 'todo' })}
            label="Done"
          />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <ModuleChip module={a.module} />
            <span className={`text-sm font-semibold ${done ? 'text-gray-400 line-through' : 'text-white'}`}>{a.name}</span>
            {a.weight != null && <span className="text-xs text-gray-400 font-medium">{Math.round(a.weight * 100)}%</span>}
          </div>
          <p className="text-xs text-gray-400 mt-1">
            <span className="capitalize">{a.kind}</span> · {whenLabel(a)}
            {a.kind === 'exam' && a.room && ` · ${a.room}`}
            {a.kind === 'exam' && a.duration_minutes && ` · ${a.duration_minutes} mins`}
          </p>
          {a.note && <p className="text-xs text-gray-500 mt-0.5">{a.note}</p>}
          {tbc && a.due_note && <p className="text-xs text-gray-500 mt-0.5">{a.due_note}</p>}
        </div>
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          {status}
          <button onClick={() => setEditing((v) => !v)} className="text-gray-600 hover:text-indigo-400 cursor-pointer text-sm" title="Edit">
            ✎
          </button>
        </div>
      </div>
      {editing && (
        <Editor
          a={a}
          onClose={() => setEditing(false)}
          onSaved={async (examChanged) => {
            setEditing(false)
            if (examChanged) {
              const n = await applyExamShift()
              if (n) toast.show(`Plan updated: ${n} exam-week session${n === 1 ? '' : 's'} rewritten.`, { tone: 'emerald' })
            }
          }}
          update={update}
        />
      )}
    </Card>
  )
}

function Editor({ a, onClose, onSaved, update }) {
  const [f, setF] = useState({
    due: localInputValue(a.due_at),
    exam_date: a.exam_date || '',
    start_time: fmtClock(a.start_time),
    duration_minutes: a.duration_minutes || '',
    room: a.room || '',
    mark: a.mark ?? '',
    note: a.note || '',
  })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function save(e) {
    e.preventDefault()
    const patch = { mark: f.mark === '' ? null : Number(f.mark), note: f.note.trim() || null }
    let examChanged = false
    if (a.kind === 'exam') {
      Object.assign(patch, {
        exam_date: f.exam_date || null,
        start_time: f.start_time || null,
        duration_minutes: f.duration_minutes ? Number(f.duration_minutes) : null,
        room: f.room.trim() || null,
      })
      examChanged = (patch.exam_date || null) !== (a.exam_date || null) || (patch.start_time || '') !== fmtClock(a.start_time)
    } else {
      patch.due_at = f.due ? new Date(f.due).toISOString() : null
    }
    const ok = await update('assessments', a.id, patch)
    if (ok) onSaved(examChanged)
  }

  return (
    <form onSubmit={save} className="mt-3 pt-3 border-t border-gray-800 space-y-2">
      <div className="flex flex-wrap gap-2">
        {a.kind === 'exam' ? (
          <>
            <input type="date" value={f.exam_date} onChange={set('exam_date')} className={inputCls} aria-label="Exam date" />
            <input type="time" value={f.start_time} onChange={set('start_time')} className={`${inputCls} w-28`} aria-label="Start time" />
            <input type="number" min="1" value={f.duration_minutes} onChange={set('duration_minutes')} placeholder="Mins" className={`${inputCls} w-20`} />
            <input value={f.room} onChange={set('room')} placeholder="Room" className={`${inputCls} w-40`} />
          </>
        ) : (
          <input type="datetime-local" value={f.due} onChange={set('due')} className={inputCls} aria-label="Due" />
        )}
        <input type="number" min="0" max="100" step="0.1" value={f.mark} onChange={set('mark')} placeholder="Mark %" className={`${inputCls} w-24`} />
      </div>
      <input value={f.note} onChange={set('note')} placeholder="Note" className={`${inputCls} w-full`} />
      <div className="flex gap-2">
        <button className={btn.primary}>Save</button>
        <button type="button" onClick={onClose} className={btn.ghost}>
          Cancel
        </button>
      </div>
      {a.kind === 'exam' && <p className="text-[11px] text-gray-500">Saving a new exam date also re-orders the exam-prep rows in your Plan.</p>}
    </form>
  )
}
