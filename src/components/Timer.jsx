/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useStore } from '../data/store'
import { useTheme, useToast, Icon } from './ui'
import { lockScroll } from '../lib/smooth'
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

function TimerRing({ elapsed, colour, track }) {
  const radius = 182
  const cx = 208
  const circumference = 2 * Math.PI * radius
  const progress = (elapsed / 60000 / 60) % 1
  const rad = ((progress * 360 - 90) * Math.PI) / 180
  const offset = circumference - progress * circumference
  return (
    <svg width="416" height="416" viewBox="0 0 416 416" className="w-[78vw] h-[78vw] max-w-[400px] max-h-[400px]">
      <defs>
        <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={colour} stopOpacity="0.55" />
          <stop offset="1" stopColor={colour} />
        </linearGradient>
        <filter id="ringGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>
      <circle cx={cx} cy={cx} r={radius} fill="none" stroke={track} strokeWidth="10" />
      <circle
        cx={cx}
        cy={cx}
        r={radius}
        fill="none"
        stroke={colour}
        strokeOpacity="0.35"
        strokeWidth="10"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform={`rotate(-90 ${cx} ${cx})`}
        filter="url(#ringGlow)"
      />
      <circle
        cx={cx}
        cy={cx}
        r={radius}
        fill="none"
        stroke="url(#ringGrad)"
        strokeWidth="10"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform={`rotate(-90 ${cx} ${cx})`}
        style={{ transition: 'stroke-dashoffset 0.25s linear' }}
      />
      {elapsed > 0 && (
        <circle cx={cx + radius * Math.cos(rad)} cy={cx + radius * Math.sin(rad)} r="9" fill={colour} stroke="var(--bg)" strokeWidth="4" />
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

/** Fullscreen focus timer + the floating "timer running" pill shown on every tab. */
export function TimerOverlay() {
  const timer = useTimer()
  const { index } = useStore()
  const theme = useTheme()
  const mod = timer.tag?.module_id ? index?.moduleById.get(timer.tag.module_id) : null
  const colour = hex(mod?.colour || 'sky', theme)
  const { status, open, elapsed, pause, resume, stopAndLog, discard, setOpen } = timer
  const fullscreen = status !== 'idle' && open

  useEffect(() => {
    lockScroll(fullscreen)
    return () => lockScroll(false)
  }, [fullscreen])

  useEffect(() => {
    if (!fullscreen) return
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
  }, [fullscreen, status, pause, resume, setOpen])

  if (status === 'idle') return null
  const minutes = roundTo15(Math.floor(elapsed / 60000))
  const modLabel = mod ? (mod.key === 'ST' ? 'Stats' : mod.key) : null

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="pop-in fixed z-[60] right-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] md:bottom-8 md:right-8 glass border border-line-strong rounded-full pl-3.5 pr-4 py-2.5 shadow-float flex items-center gap-2.5 cursor-pointer"
      >
        <span
          className={`w-2.5 h-2.5 rounded-full ${status === 'running' ? 'pulse-dot' : ''}`}
          style={{ background: status === 'running' ? colour : 'var(--subtle)' }}
        />
        <span className="font-display text-[15px] font-semibold tabular-nums text-ink">{clock(elapsed)}</span>
        <span className="text-xs text-muted max-w-[9rem] truncate">{tagLabel(timer.tag, index)}</span>
      </button>
    )
  }

  return (
    <div className="fade-in fixed inset-0 z-[100] bg-bg flex flex-col items-center justify-center px-6 overflow-hidden">
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: `radial-gradient(60vmax circle at 50% 42%, ${colour}24, transparent 60%)` }}
      />
      <button
        onClick={() => setOpen(false)}
        className="btn btn-ghost btn-sm absolute top-[calc(1rem+env(safe-area-inset-top))] right-4"
        title="Minimise (the timer keeps going)"
      >
        Minimise <Icon name="minimise" size={15} />
      </button>
      <div className="relative text-center mb-6 max-w-md pop-in">
        <p className="eyebrow plain justify-center mb-2" style={{ color: colour }}>
          {status === 'running' ? 'Focus session' : 'Paused'}
          {modLabel ? ` · ${modLabel}` : ''}
        </p>
        <p className="text-[15px] text-muted leading-snug">{tagLabel(timer.tag, index)}</p>
      </div>
      <div className="relative flex items-center justify-center pop-in">
        <TimerRing elapsed={elapsed} colour={colour} track={theme === 'light' ? 'rgba(15,27,46,.06)' : 'rgba(148,170,210,.1)'} />
        <div className="absolute text-center">
          <span
            className={`block font-display font-light tabular-nums text-[3.3rem] sm:text-[4.6rem] leading-none tracking-tight ${
              status === 'running' ? 'text-ink' : 'text-muted'
            }`}
          >
            {clock(elapsed)}
          </span>
          <span className="block text-xs text-subtle mt-3">{minutes > 0 ? `Logs as ${fmtMinutes(minutes)}` : 'Under a minute so far'}</span>
        </div>
      </div>
      <div className="relative flex flex-wrap justify-center gap-3 mt-10 pop-in">
        {status === 'running' ? (
          <button onClick={pause} className="btn btn-secondary px-6 py-3.5 text-[15px]">
            <Icon name="pause" size={16} /> Pause
          </button>
        ) : (
          <button onClick={resume} className="btn btn-primary px-6 py-3.5 text-[15px]">
            <Icon name="play" size={16} /> Resume
          </button>
        )}
        <button
          onClick={stopAndLog}
          className="btn btn-primary px-6 py-3.5 text-[15px]"
          style={{ background: `linear-gradient(135deg, ${colour}, ${colour}cc)` }}
        >
          <Icon name="stop" size={15} /> Stop &amp; log
        </button>
        {status === 'paused' && (
          <button
            onClick={() => window.confirm('Throw this session away without logging it?') && discard()}
            className="btn btn-ghost px-5 py-3.5 text-[15px]"
          >
            Discard
          </button>
        )}
      </div>
      <p className="relative hidden sm:block text-xs text-subtle mt-8 text-center">Space to pause · Esc to minimise · rounded to the nearest 15 minutes</p>
    </div>
  )
}
