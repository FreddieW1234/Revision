/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useStore } from '../data/store'
import { useTheme, useToast } from './ui'
import { hex } from '../lib/colors'
import { isoDate, fmtMinutes, pad } from '../lib/dates'

const LS_KEY = 'revision-timer'
const IDLE = { status: 'idle', accumulated: 0, segmentStart: null, firstStart: null, tag: null, open: false }

function loadTimer() {
  try {
    const t = JSON.parse(localStorage.getItem(LS_KEY))
    if (t && t.status) return { ...IDLE, ...t }
  } catch {
    /* ignore */
  }
  return IDLE
}

export function roundTo15(totalMins) {
  const rounded = Math.round(totalMins / 15) * 15
  return rounded < 15 && totalMins > 0 ? 15 : rounded
}

const TimerCtx = createContext(null)
export const useTimer = () => useContext(TimerCtx)

export function elapsedOf(t, now = Date.now()) {
  return t.accumulated + (t.status === 'running' ? now - t.segmentStart : 0)
}

export function TimerProvider({ children }) {
  const [t, setT] = useState(loadTimer)
  const [now, setNow] = useState(() => Date.now())
  const store = useStore()
  const toast = useToast()

  useEffect(() => {
    localStorage.setItem(LS_KEY, JSON.stringify(t))
  }, [t])

  useEffect(() => {
    if (t.status !== 'running') return
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [t.status])

  const start = useCallback(
    (tag) => {
      if (t.status !== 'idle') {
        setT((x) => ({ ...x, open: true }))
        toast.show('A timer is already going – stop it first.', { tone: 'amber' })
        return
      }
      const n = Date.now()
      setNow(n)
      setT({ status: 'running', accumulated: 0, segmentStart: n, firstStart: n, tag: tag || null, open: true })
    },
    [t.status, toast]
  )

  const pause = useCallback(() => {
    setT((x) =>
      x.status === 'running' ? { ...x, status: 'paused', accumulated: elapsedOf(x), segmentStart: null } : x
    )
  }, [])

  const resume = useCallback(() => {
    const n = Date.now()
    setNow(n)
    setT((x) => (x.status === 'paused' ? { ...x, status: 'running', segmentStart: n } : x))
  }, [])

  const discard = useCallback(() => setT(IDLE), [])
  const setOpen = useCallback((open) => setT((x) => ({ ...x, open })), [])
  const setTag = useCallback((tag) => setT((x) => ({ ...x, tag })), [])

  const stopAndLog = useCallback(async () => {
    const minutes = roundTo15(Math.floor(elapsedOf(t) / 60000))
    const tag = t.tag || {}
    if (minutes <= 0) {
      setT(IDLE)
      toast.show('Under a minute, so nothing was logged.', { tone: 'amber' })
      return
    }
    setT(IDLE)
    const session = await store.insert('study_sessions', {
      module_id: tag.module_id || null,
      topic_id: tag.topic_id || null,
      plan_session_id: tag.plan_session_id || null,
      duration_minutes: minutes,
      note: null,
      started_at: new Date(t.firstStart || Date.now()).toISOString(),
    })
    if (!session) return
    const plan = tag.plan_session_id ? store.data.plan_sessions.find((p) => p.id === tag.plan_session_id) : null
    const wasDone = plan?.done
    if (plan && !plan.done) await store.setPlanDone(plan, true)
    const topic = tag.topic_id ? store.index.topicById.get(tag.topic_id) : null
    const prevReviewed = topic?.last_reviewed ?? null
    if (topic) await store.update('topics', topic.id, { last_reviewed: isoDate() })
    toast.show(`Logged ${fmtMinutes(minutes)}${plan && !wasDone ? ' and ticked the session' : ''}.`, {
      tone: 'emerald',
      action: async () => {
        await store.remove('study_sessions', session.id)
        if (plan && !wasDone) await store.setPlanDone(plan, false)
        if (topic) await store.update('topics', topic.id, { last_reviewed: prevReviewed })
      },
    })
  }, [t, store, toast])

  const value = useMemo(
    () => ({ ...t, elapsed: elapsedOf(t, now), start, pause, resume, discard, stopAndLog, setOpen, setTag }),
    [t, now, start, pause, resume, discard, stopAndLog, setOpen, setTag]
  )
  return <TimerCtx.Provider value={value}>{children}</TimerCtx.Provider>
}

function clock(ms) {
  const s = Math.floor(ms / 1000)
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
}

const timerFont = { fontFamily: '"Outfit", sans-serif', fontWeight: 300, letterSpacing: '0.05em' }

function TimerRing({ elapsed, colour, track }) {
  const radius = 182
  const cx = 208
  const circumference = 2 * Math.PI * radius
  const progress = (elapsed / 60000 / 60) % 1
  const rad = ((progress * 360 - 90) * Math.PI) / 180
  return (
    <svg width="416" height="416" viewBox="0 0 416 416" className="max-w-[70vmin] max-h-[70vmin]">
      <circle cx={cx} cy={cx} r={radius} fill="none" stroke={track} strokeWidth="15" />
      <circle
        cx={cx}
        cy={cx}
        r={radius}
        fill="none"
        stroke={colour}
        strokeWidth="15"
        strokeDasharray={circumference}
        strokeDashoffset={circumference - progress * circumference}
        strokeLinecap="round"
        transform={`rotate(-90 ${cx} ${cx})`}
        className="transition-[stroke-dashoffset] duration-200"
      />
      {elapsed > 0 && (
        <circle cx={cx + radius * Math.cos(rad)} cy={cx + radius * Math.sin(rad)} r="7.5" fill={colour} />
      )}
    </svg>
  )
}

export function tagLabel(tag, index) {
  if (!tag) return 'Untagged session'
  const mod = tag.module_id ? index?.moduleById.get(tag.module_id) : null
  const topic = tag.topic_id ? index?.topicById.get(tag.topic_id) : null
  return tag.label || [mod?.key, topic?.name].filter(Boolean).join(' · ') || 'Untagged session'
}

/** Fullscreen timer + the small "timer running" bar shown on every tab. */
export function TimerOverlay() {
  const timer = useTimer()
  const { index } = useStore()
  const theme = useTheme()
  const mod = timer.tag?.module_id ? index?.moduleById.get(timer.tag.module_id) : null
  const colour = hex(mod?.colour || 'indigo', theme)
  const { status, open, elapsed, pause, resume, stopAndLog, discard, setOpen } = timer

  useEffect(() => {
    if (!open) return
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false)
      if (e.key === ' ' && !['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(e.target.tagName)) {
        e.preventDefault()
        if (status === 'running') pause()
        else if (status === 'paused') resume()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, status, pause, resume, setOpen])

  if (status === 'idle') return null
  const minutes = roundTo15(Math.floor(elapsed / 60000))

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="fixed z-[60] right-3 bottom-[4.75rem] md:bottom-6 md:right-6 bg-gray-900 border border-gray-700 rounded-full pl-3 pr-4 py-2 shadow-xl flex items-center gap-2 cursor-pointer"
      >
        <span className="w-2.5 h-2.5 rounded-full" style={{ background: status === 'running' ? colour : '#9ca3af' }} />
        <span className="text-sm tabular-nums text-white" style={timerFont}>
          {clock(elapsed)}
        </span>
        <span className="text-xs text-gray-400 max-w-[9rem] truncate">{tagLabel(timer.tag, index)}</span>
      </button>
    )
  }

  return (
    <div className="fixed inset-0 z-[100] bg-gray-950 flex flex-col items-center justify-center px-6">
      <button
        onClick={() => setOpen(false)}
        className="absolute top-5 right-5 text-gray-500 hover:text-gray-300 transition-colors cursor-pointer text-sm"
        title="Minimise (the timer keeps going)"
      >
        Minimise ▾
      </button>
      <p className="text-sm text-gray-400 mb-4 text-center max-w-md">{tagLabel(timer.tag, index)}</p>
      <div className="relative flex items-center justify-center">
        <TimerRing elapsed={elapsed} colour={colour} track={theme === 'light' ? '#e2e8f0' : '#1f2937'} />
        <span
          className={`absolute text-5xl sm:text-7xl tabular-nums ${status === 'running' ? 'text-white' : 'text-amber-400'}`}
          style={timerFont}
        >
          {clock(elapsed)}
        </span>
      </div>
      <div className="flex flex-wrap justify-center gap-3 mt-10">
        {status === 'running' ? (
          <button onClick={pause} className="bg-gray-700 hover:bg-gray-600 text-gray-100 px-6 py-3 rounded-full text-sm font-semibold cursor-pointer">
            Pause
          </button>
        ) : (
          <button onClick={resume} className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-3 rounded-full text-sm font-semibold cursor-pointer">
            Resume
          </button>
        )}
        <button onClick={stopAndLog} className="bg-red-600 hover:bg-red-500 text-white px-6 py-3 rounded-full text-sm font-semibold cursor-pointer">
          Stop &amp; log {minutes > 0 ? fmtMinutes(minutes) : ''}
        </button>
        {status === 'paused' && (
          <button
            onClick={() => window.confirm('Throw this session away without logging it?') && discard()}
            className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-6 py-3 rounded-full text-sm font-medium cursor-pointer"
          >
            Discard
          </button>
        )}
      </div>
      <p className="text-xs text-gray-500 mt-6">Logged time is rounded to the nearest 15 minutes.</p>
    </div>
  )
}
