import { useEffect, useState } from 'react'
import { useStore } from '../data/store'
import { Card, Chip, ModuleChip, Checkbox, PageHeader, IconButton, Icon, btn, inputCls, useToast } from './ui'
import { tone } from '../lib/colors'
import { SEED_INFO } from '../lib/seed'
import { isoDate, fmtDay, fmtClock, fmtTime, daysBetween, pad, parseDate } from '../lib/dates'

function sortKey(a) {
  if (a.kind === 'exam') {
    if (a.exam_date) return new Date(`${a.exam_date}T${fmtClock(a.start_time) || '09:00'}`).getTime()
    return new Date(`${SEED_INFO.examPeriod?.start || '2027-01-11'}T00:00`).getTime() + 1
  }
  return a.due_at ? new Date(a.due_at).getTime() : Infinity
}

function targetDate(a) {
  if (a.kind === 'exam') return a.exam_date || SEED_INFO.examPeriod?.start || null
  return a.due_at ? isoDate(new Date(a.due_at)) : null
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

const KIND_LABEL = { exam: 'Exam', coursework: 'Coursework', participation: 'Participation', quiz: 'Quizzes' }

export default function Deadlines({ urgencyDays = 14 }) {
  const { data, index } = useStore()
  const [today, setToday] = useState(isoDate)
  useEffect(() => {
    const id = setInterval(() => setToday(isoDate()), 60000)
    return () => clearInterval(id)
  }, [])

  const rows = data.assessments.map((a) => ({ ...a, module: index.moduleById.get(a.module_id) })).sort((a, b) => sortKey(a) - sortKey(b))
  const isClosed = (a) => a.status === 'done' || (targetDate(a) && targetDate(a) < today && (a.kind !== 'exam' || a.exam_date))
  const open = rows.filter((a) => !isClosed(a))
  const closed = rows.filter(isClosed)
  const soon = open.filter((a) => {
    const t = targetDate(a)
    return t && daysBetween(today, t) <= urgencyDays
  })
  const later = open.filter((a) => !soon.includes(a))

  const groups = [
    { title: `Next ${urgencyDays} days`, items: soon, urgent: true },
    { title: 'Later', items: later },
    { title: 'Done or passed', items: closed },
  ].filter((g) => g.items.length)

  const examWeight = data.assessments.filter((a) => a.kind === 'exam').length

  return (
    <div>
      <PageHeader
        eyebrow={`${open.length} still to do · ${examWeight} exams`}
        title="Deadlines & exams"
        subtitle={`Everything that counts towards your marks, in date order. Red means due within ${urgencyDays} days. For exam dates, only trust the University timetable – my.wbs shows "n/a".`}
      />
      <div className="space-y-12">
        {groups.map((g) => (
          <section key={g.title}>
            <p className="text-[12px] uppercase tracking-[0.09em] font-semibold text-subtle mb-4" data-reveal="">
              {g.title}
            </p>
            <div className="relative space-y-3 md:pl-8">
              <span className="hidden md:block absolute left-[11px] top-3 bottom-3 w-px bg-line-strong" />
              {g.items.map((a, i) => (
                <DeadlineRow key={a.id} a={a} i={i} today={today} urgencyDays={urgencyDays} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}

function DeadlineRow({ a, i, today, urgencyDays }) {
  const { update, applyExamShift } = useStore()
  const toast = useToast()
  const [editing, setEditing] = useState(false)
  const done = a.status === 'done'
  const t = targetDate(a)
  const days = t ? daysBetween(today, t) : null
  const tbc = a.kind === 'exam' && !a.exam_date
  const passed = a.kind === 'exam' ? a.exam_date && days < 0 : a.due_at && new Date(a.due_at) < new Date()
  const urgent = !done && !passed && days != null && days <= urgencyDays
  const colour = a.module?.colour || 'gray'
  const d = t ? parseDate(t) : null

  return (
    <div className="relative" data-reveal="" style={{ '--d': `${Math.min(i, 8) * 55}ms` }}>
      <span
        style={tone(urgent ? 'red' : colour)}
        className={`hidden md:block absolute -left-[27px] top-6 w-3 h-3 rounded-full tone-fill ring-4 ring-bg ${done || passed ? 'opacity-40' : ''}`}
      />
      <Card glow className={`p-4 sm:p-5 transition-opacity ${done || passed ? 'opacity-60' : ''}`} style={tone(urgent ? 'red' : colour)}>
        <div className="flex items-start gap-4">
          <div className={`w-14 shrink-0 text-center rounded-2xl py-2 ${urgent ? 'tone-chip' : 'bg-surface-2 border border-line'}`}>
            {d ? (
              <>
                <p className={`text-[10.5px] font-semibold uppercase tracking-wider ${urgent ? '' : 'text-subtle'}`}>
                  {d.toLocaleDateString('en-GB', { month: 'short' })}
                </p>
                <p className={`font-display text-2xl font-bold leading-tight ${urgent ? '' : 'text-ink'}`}>{tbc ? '?' : d.getDate()}</p>
              </>
            ) : (
              <p className="text-subtle text-sm py-2">—</p>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <ModuleChip module={a.module} />
              <span className="text-[12px] text-muted">{KIND_LABEL[a.kind]}</span>
            </div>
            <p className={`font-display text-[17px] font-semibold mt-1.5 leading-snug ${done ? 'line-through text-subtle' : 'text-ink'}`}>
              {a.name}
              {a.weight != null && <span className="ml-2 text-[14px] font-semibold text-muted">{Math.round(a.weight * 100)}%</span>}
            </p>
            <p className="text-[13px] text-muted mt-1">
              {whenLabel(a)}
              {a.kind === 'exam' && a.room && ` · ${a.room}`}
              {a.kind === 'exam' && a.duration_minutes && ` · ${a.duration_minutes} mins`}
            </p>
            {a.note && <p className="text-[13px] text-subtle mt-1">{a.note}</p>}
            {tbc && a.due_note && <p className="text-[13px] text-subtle mt-1">{a.due_note}</p>}
          </div>
          <div className="flex flex-col items-end gap-2 shrink-0">
            {done ? (
              <Chip colour="emerald" icon="check">
                Done{a.mark != null ? ` · ${a.mark}%` : ''}
              </Chip>
            ) : passed ? (
              <Chip colour="gray">Passed</Chip>
            ) : (
              days != null && (
                <span className="text-right">
                  <span className={`font-display text-2xl font-bold tabular-nums ${urgent ? 'tone-text' : 'text-ink'}`}>
                    {tbc ? '~' : ''}
                    {days}
                  </span>
                  <span className="block text-[11px] text-muted -mt-0.5">{days === 1 ? 'day' : 'days'}</span>
                </span>
              )
            )}
            <div className="flex items-center gap-1">
              <IconButton icon="pencil" label="Edit" size={15} onClick={() => setEditing((v) => !v)} />
              <Checkbox checked={done} onChange={(v) => update('assessments', a.id, { status: v ? 'done' : 'todo' })} label="Done" size={24} />
            </div>
          </div>
        </div>
        {editing && (
          <Editor
            a={a}
            update={update}
            onClose={() => setEditing(false)}
            onSaved={async (examChanged) => {
              setEditing(false)
              if (examChanged) {
                const n = await applyExamShift()
                if (n) toast.show(`Plan updated: ${n} exam-week session${n === 1 ? '' : 's'} rewritten.`, { tone: 'emerald' })
              }
            }}
          />
        )}
      </Card>
    </div>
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
    <form onSubmit={save} className="pop-in mt-4 pt-4 border-t border-line space-y-3">
      <div className="flex flex-wrap gap-2">
        {a.kind === 'exam' ? (
          <>
            <input type="date" value={f.exam_date} onChange={set('exam_date')} className={inputCls} aria-label="Exam date" />
            <input type="time" value={f.start_time} onChange={set('start_time')} className={`${inputCls} w-32`} aria-label="Start time" />
            <input type="number" min="1" value={f.duration_minutes} onChange={set('duration_minutes')} placeholder="Mins" className={`${inputCls} w-24`} />
            <input value={f.room} onChange={set('room')} placeholder="Room" className={`${inputCls} w-40`} />
          </>
        ) : (
          <input type="datetime-local" value={f.due} onChange={set('due')} className={inputCls} aria-label="Due" />
        )}
        <input type="number" min="0" max="100" step="0.1" value={f.mark} onChange={set('mark')} placeholder="Mark %" className={`${inputCls} w-28`} />
      </div>
      <input value={f.note} onChange={set('note')} placeholder="Note" className={`${inputCls} w-full`} />
      <div className="flex flex-wrap items-center gap-2">
        <button className={btn.primary}>Save</button>
        <button type="button" onClick={onClose} className={btn.ghost}>
          Cancel
        </button>
        {a.kind === 'exam' && (
          <span className="text-[12px] text-subtle flex items-center gap-1.5">
            <Icon name="sparkle" size={13} /> A new exam date also re-orders the exam-prep rows in your plan.
          </span>
        )}
      </div>
    </form>
  )
}
