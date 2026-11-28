import { useState } from 'react'
import { useStore } from '../data/store'
import { useTimer, tagLabel } from './Timer'
import { Card, ModuleChip, PageHeader, SectionTitle, Empty, IconButton, Icon, btn, inputCls } from './ui'
import { ModuleSelect } from './Plan'
import { tone } from '../lib/colors'
import { isoDate, fmtDay, fmtTime, fmtMinutes, pad } from '../lib/dates'
import { moduleLabel } from '../lib/examShift'
import { stagger } from '../lib/smooth'

function TopicSelect({ moduleId, value, onChange, className = '' }) {
  const { data } = useStore()
  const topics = data.topics.filter((t) => t.module_id === moduleId)
  if (!moduleId || !topics.length) return null
  return (
    <select value={value || ''} onChange={(e) => onChange(e.target.value)} className={`${inputCls} max-w-full ${className}`}>
      <option value="">Any topic</option>
      {topics.map((t) => (
        <option key={t.id} value={t.id}>
          wk {t.week} · {t.name.length > 50 ? t.name.slice(0, 48) + '…' : t.name}
        </option>
      ))}
    </select>
  )
}

function DurationInputs({ hours, mins, setHours, setMins }) {
  return (
    <div className="flex items-center gap-2">
      <input type="number" min="0" max="23" value={hours} onChange={(e) => setHours(e.target.value)} placeholder="0" className={`${inputCls} w-16 text-center`} aria-label="Hours" />
      <span className="text-[13px] text-muted">h</span>
      <select value={mins} onChange={(e) => setMins(e.target.value)} className={`${inputCls} w-20`} aria-label="Minutes">
        {['0', '15', '30', '45'].map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
      <span className="text-[13px] text-muted">m</span>
    </div>
  )
}

export default function Sessions() {
  const { data, index, insert } = useStore()
  const timer = useTimer()
  const [moduleId, setModuleId] = useState('')
  const [topicId, setTopicId] = useState('')
  const [hours, setHours] = useState('')
  const [mins, setMins] = useState('0')
  const [date, setDate] = useState(isoDate)
  const [note, setNote] = useState('')

  const total = (parseInt(hours, 10) || 0) * 60 + (parseInt(mins, 10) || 0)
  const sessions = [...data.study_sessions].sort((a, b) => new Date(b.started_at) - new Date(a.started_at))
  const totalMins = sessions.reduce((s, x) => s + x.duration_minutes, 0)

  async function log(e) {
    e.preventDefault()
    if (total <= 0) return
    const now = new Date()
    const started = date === isoDate(now) ? new Date(now.getTime() - total * 60000) : new Date(`${date}T12:00`)
    const row = await insert('study_sessions', {
      module_id: moduleId || null,
      topic_id: topicId || null,
      plan_session_id: null,
      duration_minutes: total,
      note: note.trim() || null,
      started_at: started.toISOString(),
    })
    if (row) {
      setHours('')
      setMins('0')
      setNote('')
    }
  }

  const byModule = index.modules
    .map((m) => ({ m, mins: data.study_sessions.filter((s) => s.module_id === m.id).reduce((s, x) => s + x.duration_minutes, 0) }))
    .filter((x) => x.mins > 0)

  // group history by day
  const days = []
  for (const s of sessions) {
    const d = isoDate(new Date(s.started_at))
    if (!days.length || days.at(-1).date !== d) days.push({ date: d, items: [] })
    days.at(-1).items.push(s)
  }

  const pickModule = (v) => {
    setModuleId(v)
    setTopicId('')
  }

  return (
    <div>
      <PageHeader
        eyebrow={`${sessions.length} sessions · ${fmtMinutes(totalMins)} total`}
        title="Study sessions"
        subtitle="Time a focused session, or log one you did away from the app. Each session can be tagged with a module and topic."
      />

      <div className="grid lg:grid-cols-2 gap-4 mb-12">
        {/* Stopwatch */}
        <Card reveal glow className="p-6 overflow-hidden">
          <div
            className="absolute -right-20 -bottom-24 w-72 h-72 rounded-full pointer-events-none"
            style={{ background: 'radial-gradient(circle, var(--accent-soft), transparent 70%)' }}
          />
          <p className="eyebrow mb-3">Focus timer</p>
          <h3 className="font-display text-xl font-bold text-ink mb-5">Time a session</h3>
          {timer.status === 'idle' ? (
            <div className="relative space-y-3">
              <ModuleSelect value={moduleId} onChange={pickModule} className="w-full" />
              <TopicSelect moduleId={moduleId} value={topicId} onChange={setTopicId} className="w-full" />
              <button onClick={() => timer.start({ module_id: moduleId || null, topic_id: topicId || null })} className={`${btn.primary} w-full py-3.5 text-[15px]`}>
                <Icon name="play" size={15} /> Start timer
              </button>
            </div>
          ) : (
            <div className="relative flex items-center justify-between gap-3 rounded-2xl bg-surface-2 border border-line p-4">
              <p className="text-[14px] text-ink truncate flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${timer.status === 'running' ? 'bg-emerald-500 pulse-dot' : 'bg-amber-500'}`} />
                {timer.status === 'running' ? 'Running' : 'Paused'} · {tagLabel(timer.tag, index)}
              </p>
              <button onClick={() => timer.setOpen(true)} className={btn.primary + ' btn-sm'}>
                Open
              </button>
            </div>
          )}
        </Card>

        {/* Manual log */}
        <Card reveal i={1} as="form" onSubmit={log} className="p-6">
          <p className="eyebrow mb-3">By hand</p>
          <h3 className="font-display text-xl font-bold text-ink mb-5">Log a session</h3>
          <div className="space-y-3">
            <div className="grid sm:grid-cols-2 gap-3">
              <ModuleSelect value={moduleId} onChange={pickModule} className="w-full" />
              <TopicSelect moduleId={moduleId} value={topicId} onChange={setTopicId} className="w-full" />
            </div>
            <div className="flex flex-wrap gap-3 items-center">
              <DurationInputs hours={hours} mins={mins} setHours={setHours} setMins={setMins} />
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`${inputCls} flex-1`} aria-label="Date" />
            </div>
            <div className="flex gap-3">
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" className={`${inputCls} flex-1`} />
              <button disabled={total <= 0} className={btn.primary}>
                Log
              </button>
            </div>
          </div>
        </Card>
      </div>

      {byModule.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-12">
          {byModule.map(({ m, mins }, i) => (
            <Card key={m.id} reveal i={i} className="p-4" style={tone(m.colour)}>
              <p className="flex items-center gap-2 text-[13px] text-muted">
                <span className="tone-dot w-2 h-2 rounded-full" /> {moduleLabel(m)}
              </p>
              <p className="font-display text-2xl font-bold text-ink mt-1 tabular-nums">{fmtMinutes(mins)}</p>
            </Card>
          ))}
        </div>
      )}

      <SectionTitle>History</SectionTitle>
      {!sessions.length && (
        <Card>
          <Empty icon="sessions">No sessions yet. Press Start on a plan session in Today, or use the timer above.</Empty>
        </Card>
      )}
      <div className="space-y-8">
        {days.map((d) => (
          <div key={d.date}>
            <p className="text-[12px] uppercase tracking-[0.09em] font-semibold text-subtle mb-3 flex justify-between" data-reveal="">
              <span>{d.date === isoDate() ? 'Today' : fmtDay(d.date)}</span>
              <span className="normal-case tracking-normal font-medium">{fmtMinutes(d.items.reduce((s, x) => s + x.duration_minutes, 0))}</span>
            </p>
            <div className="space-y-2">
              {d.items.map((s, i) => (
                <SessionItem key={s.id} s={s} i={i} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function SessionItem({ s, i }) {
  const { index, data, update, remove } = useStore()
  const [editing, setEditing] = useState(false)
  const mod = s.module_id ? index.moduleById.get(s.module_id) : null
  const topic = s.topic_id ? index.topicById.get(s.topic_id) : null
  const plan = s.plan_session_id ? data.plan_sessions.find((p) => p.id === s.plan_session_id) : null

  if (editing) return <SessionEditor s={s} onClose={() => setEditing(false)} update={update} />

  return (
    <div data-reveal="" style={{ ...stagger(i, 40), ...tone(mod?.colour || 'gray') }} className="card tone-edge px-4 sm:px-5 py-3.5 flex items-center gap-4">
      <div className="w-16 shrink-0">
        <p className="font-display text-lg font-bold text-ink tabular-nums leading-tight">{fmtMinutes(s.duration_minutes)}</p>
        <p className="text-[12px] text-subtle">{fmtTime(s.started_at)}</p>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <ModuleChip module={mod} />
          {topic && <span className="text-[13px] text-muted truncate">{topic.name}</span>}
        </div>
        {plan && <p className="text-[12.5px] text-subtle mt-1 truncate">Plan · {plan.text}</p>}
        {s.note && <p className="text-[13px] text-muted mt-1 break-words">{s.note}</p>}
      </div>
      <div className="flex items-center shrink-0">
        <IconButton icon="pencil" label="Edit" size={15} onClick={() => setEditing(true)} />
        <IconButton icon="trash" label="Delete" size={15} onClick={() => window.confirm('Delete this session?') && remove('study_sessions', s.id)} />
      </div>
    </div>
  )
}

function SessionEditor({ s, onClose, update }) {
  const d = new Date(s.started_at)
  const [moduleId, setModuleId] = useState(s.module_id || '')
  const [topicId, setTopicId] = useState(s.topic_id || '')
  const [hours, setHours] = useState(String(Math.floor(s.duration_minutes / 60) || ''))
  const [mins, setMins] = useState(String((s.duration_minutes % 60) - ((s.duration_minutes % 60) % 15)))
  const [date, setDate] = useState(isoDate(d))
  const [time, setTime] = useState(`${pad(d.getHours())}:${pad(d.getMinutes())}`)
  const [note, setNote] = useState(s.note || '')
  const total = (parseInt(hours, 10) || 0) * 60 + (parseInt(mins, 10) || 0)

  async function save(e) {
    e.preventDefault()
    if (total <= 0) return
    const ok = await update('study_sessions', s.id, {
      module_id: moduleId || null,
      topic_id: topicId || null,
      duration_minutes: total,
      note: note.trim() || null,
      started_at: new Date(`${date}T${time || '00:00'}`).toISOString(),
    })
    if (ok) onClose()
  }

  return (
    <form onSubmit={save} className="pop-in card ring-2 ring-accent/40 px-4 sm:px-5 py-4 space-y-3">
      <div className="flex flex-wrap gap-2">
        <ModuleSelect
          value={moduleId}
          onChange={(v) => {
            setModuleId(v)
            setTopicId('')
          }}
        />
        <TopicSelect moduleId={moduleId} value={topicId} onChange={setTopicId} className="flex-1 min-w-[10rem]" />
      </div>
      <div className="flex flex-wrap gap-2 items-center">
        <DurationInputs hours={hours} mins={mins} setHours={setHours} setMins={setMins} />
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
        <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputCls} />
      </div>
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" className={`${inputCls} w-full`} />
      <div className="flex gap-2">
        <button disabled={total <= 0} className={btn.primary}>
          Save
        </button>
        <button type="button" onClick={onClose} className={btn.ghost}>
          Cancel
        </button>
      </div>
    </form>
  )
}
