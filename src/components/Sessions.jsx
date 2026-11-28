import { useState } from 'react'
import { useStore } from '../data/store'
import { useTimer, tagLabel } from './Timer'
import { Card, ModuleChip, PageTitle, Empty, btn, inputCls } from './ui'
import { ModuleSelect } from './Plan'
import { tone } from '../lib/colors'
import { isoDate, fmtDay, fmtTime, fmtMinutes, pad } from '../lib/dates'

function TopicSelect({ moduleId, value, onChange, className = '' }) {
  const { data } = useStore()
  const topics = data.topics.filter((t) => t.module_id === moduleId)
  if (!moduleId || !topics.length) return null
  return (
    <select value={value || ''} onChange={(e) => onChange(e.target.value)} className={`${inputCls} cursor-pointer max-w-full ${className}`}>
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
      <input type="number" min="0" max="23" value={hours} onChange={(e) => setHours(e.target.value)} placeholder="0" className={`${inputCls} w-16`} aria-label="Hours" />
      <span className="text-sm text-gray-400">h</span>
      <select value={mins} onChange={(e) => setMins(e.target.value)} className={`${inputCls} w-20 cursor-pointer`} aria-label="Minutes">
        {['0', '15', '30', '45'].map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
      <span className="text-sm text-gray-400">m</span>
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

  return (
    <div>
      <PageTitle>Study sessions</PageTitle>

      {/* Stopwatch */}
      <Card className="p-4 mb-4">
        <h3 className="text-sm font-semibold text-gray-300 mb-3">Time a session</h3>
        {timer.status === 'idle' ? (
          <div className="flex flex-wrap gap-2 items-center">
            <ModuleSelect
              value={moduleId}
              onChange={(v) => {
                setModuleId(v)
                setTopicId('')
              }}
            />
            <TopicSelect moduleId={moduleId} value={topicId} onChange={setTopicId} className="flex-1 min-w-[10rem]" />
            <button onClick={() => timer.start({ module_id: moduleId || null, topic_id: topicId || null })} className={`${btn.start} px-5 py-2 text-sm`}>
              Start
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-gray-300 truncate">
              {timer.status === 'running' ? 'Running' : 'Paused'}: {tagLabel(timer.tag, index)}
            </p>
            <button onClick={() => timer.setOpen(true)} className={btn.primary}>
              Open timer
            </button>
          </div>
        )}
      </Card>

      {/* Manual log */}
      <form onSubmit={log} className="bg-gray-900 border border-gray-800 rounded-xl p-4 mb-6">
        <h3 className="text-sm font-semibold text-gray-300 mb-3">Log a session by hand</h3>
        <div className="flex flex-wrap gap-2 items-center">
          <ModuleSelect
            value={moduleId}
            onChange={(v) => {
              setModuleId(v)
              setTopicId('')
            }}
          />
          <TopicSelect moduleId={moduleId} value={topicId} onChange={setTopicId} className="flex-1 min-w-[10rem]" />
        </div>
        <div className="flex flex-wrap gap-2 items-center mt-2">
          <DurationInputs hours={hours} mins={mins} setHours={setHours} setMins={setMins} />
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} aria-label="Date" />
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" className={`${inputCls} flex-1 min-w-[10rem]`} />
          <button disabled={total <= 0} className={btn.primary}>
            Log
          </button>
        </div>
      </form>

      {byModule.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-4">
          {byModule.map(({ m, mins }) => (
            <span key={m.id} style={tone(m.colour)} className="tone-chip rounded-lg px-3 py-1.5 text-xs font-semibold">
              {m.key} {fmtMinutes(mins)}
            </span>
          ))}
        </div>
      )}

      <h3 className="text-sm font-semibold text-gray-300 mb-3">History</h3>
      {!sessions.length && <Empty>No sessions yet. Press Start on a plan session in Today, or use the timer above.</Empty>}
      <div className="space-y-2">
        {sessions.map((s) => (
          <SessionItem key={s.id} s={s} />
        ))}
      </div>
    </div>
  )
}

function SessionItem({ s }) {
  const { index, data, update, remove } = useStore()
  const [editing, setEditing] = useState(false)
  const mod = s.module_id ? index.moduleById.get(s.module_id) : null
  const topic = s.topic_id ? index.topicById.get(s.topic_id) : null
  const plan = s.plan_session_id ? data.plan_sessions.find((p) => p.id === s.plan_session_id) : null

  if (editing) return <SessionEditor s={s} onClose={() => setEditing(false)} update={update} />

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg px-4 py-3 flex items-start justify-between gap-2">
      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <ModuleChip module={mod} />
          <span className="text-sm font-semibold text-white">{fmtMinutes(s.duration_minutes)}</span>
          <span className="text-xs text-gray-500">
            {fmtDay(isoDate(new Date(s.started_at)))} at {fmtTime(s.started_at)}
          </span>
        </div>
        {topic && <p className="text-xs text-gray-400 mt-1">{topic.name}</p>}
        {plan && <p className="text-xs text-gray-500 mt-1">Plan: {plan.text}</p>}
        {s.note && <p className="text-xs text-gray-400 mt-1 break-words">{s.note}</p>}
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <button onClick={() => setEditing(true)} className="text-gray-600 hover:text-indigo-400 cursor-pointer p-1" title="Edit">
          ✎
        </button>
        <button onClick={() => window.confirm('Delete this session?') && remove('study_sessions', s.id)} className="text-gray-600 hover:text-red-400 cursor-pointer p-1" title="Delete">
          ✕
        </button>
      </div>
    </div>
  )
}

function SessionEditor({ s, onClose, update }) {
  const d = new Date(s.started_at)
  const [moduleId, setModuleId] = useState(s.module_id || '')
  const [topicId, setTopicId] = useState(s.topic_id || '')
  const [hours, setHours] = useState(String(Math.floor(s.duration_minutes / 60) || ''))
  const [mins, setMins] = useState(String(s.duration_minutes % 60 - (s.duration_minutes % 60) % 15))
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
    <form onSubmit={save} className="bg-gray-900 border border-indigo-500/50 rounded-lg px-4 py-3 space-y-2">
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
