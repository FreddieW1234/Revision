/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { tone } from '../lib/colors'

// ── theme ──
export const ThemeCtx = createContext('dark')
export const useTheme = () => useContext(ThemeCtx)

// ── shared class names ──
export const inputCls =
  'bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 [color-scheme:dark]'
export const btn = {
  primary:
    'bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer',
  ghost:
    'bg-gray-800 hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed text-gray-200 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer',
  small:
    'bg-gray-800 hover:bg-gray-700 text-gray-300 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer',
  start:
    'bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
  danger:
    'bg-gray-800 hover:bg-red-900/50 text-red-400 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer',
}

export function Card({ className = '', children, ...rest }) {
  return (
    <div className={`bg-gray-900 border border-gray-800 rounded-xl ${className}`} {...rest}>
      {children}
    </div>
  )
}

export function PageTitle({ children, right }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-5">
      <h2 className="text-2xl font-bold text-white">{children}</h2>
      {right}
    </div>
  )
}

/** Coloured pill. `colour` is a PALETTE name. */
export function Chip({ colour = 'gray', children, onClick, title, className = '' }) {
  const Tag = onClick ? 'button' : 'span'
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      title={title}
      style={tone(colour)}
      className={`tone-chip inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
        onClick ? 'cursor-pointer hover:brightness-110' : ''
      } ${className}`}
    >
      {children}
    </Tag>
  )
}

export function ModuleChip({ module, short = true }) {
  if (!module) return <Chip colour="gray">General</Chip>
  return (
    <Chip colour={module.colour} title={module.name}>
      {short ? module.key : `${module.key} · ${module.name}`}
    </Chip>
  )
}

export function Dot({ colour }) {
  return <span style={tone(colour)} className="tone-dot inline-block w-2.5 h-2.5 rounded-full shrink-0" />
}

export function Bar({ value, colour = 'indigo', label }) {
  const pct = Math.max(0, Math.min(100, Math.round(value * 100)))
  return (
    <div>
      {label && (
        <div className="flex justify-between text-[11px] text-gray-400 mb-1">
          <span>{label}</span>
          <span>{pct}%</span>
        </div>
      )}
      <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
        <div style={{ ...tone(colour), width: `${pct}%` }} className="tone-dot h-full rounded-full transition-all" />
      </div>
    </div>
  )
}

export function Empty({ children }) {
  return <p className="text-gray-500 text-sm text-center py-8">{children}</p>
}

export function Loading() {
  return (
    <div className="animate-pulse space-y-4">
      <div className="h-8 bg-gray-800 rounded w-48 mb-6" />
      <div className="h-24 bg-gray-800 rounded-xl" />
      <div className="h-40 bg-gray-800 rounded-xl" />
    </div>
  )
}

export function Checkbox({ checked, onChange, colour = 'emerald', label }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      style={tone(colour)}
      className={`w-6 h-6 shrink-0 rounded-md border-2 flex items-center justify-center cursor-pointer transition-colors ${
        checked ? 'tone-fill border-transparent' : 'border-gray-700 hover:border-gray-500'
      }`}
    >
      {checked && <span className="text-white text-sm leading-none">✓</span>}
    </button>
  )
}

// ── toasts ──
const ToastCtx = createContext(null)
export const useToast = () => useContext(ToastCtx)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const timers = useRef({})

  const dismiss = useCallback((id) => {
    setToasts((t) => t.filter((x) => x.id !== id))
    clearTimeout(timers.current[id])
  }, [])

  const show = useCallback(
    (message, { tone: colour = 'gray', action, actionLabel, ms = 6000 } = {}) => {
      const id = Math.random().toString(36).slice(2)
      setToasts((t) => [...t.slice(-2), { id, message, colour, action, actionLabel }])
      timers.current[id] = setTimeout(() => dismiss(id), ms)
    },
    [dismiss]
  )

  const value = useMemo(() => ({ show }), [show])
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="fixed z-[200] bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 flex flex-col gap-2 w-[min(92vw,420px)]">
        {toasts.map((t) => (
          <div
            key={t.id}
            style={tone(t.colour)}
            className="tone-border bg-gray-900 border text-gray-100 text-sm rounded-xl px-4 py-3 shadow-xl flex items-center gap-3"
          >
            <span className="flex-1">{t.message}</span>
            {t.action && (
              <button
                onClick={() => {
                  t.action()
                  dismiss(t.id)
                }}
                className="text-indigo-400 font-semibold text-sm cursor-pointer"
              >
                {t.actionLabel || 'Undo'}
              </button>
            )}
            <button onClick={() => dismiss(t.id)} className="text-gray-500 cursor-pointer" aria-label="Dismiss">
              ✕
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}
