/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { tone } from '../lib/colors'
import { stagger } from '../lib/smooth'

// ── theme ──
export const ThemeCtx = createContext('light')
export const useTheme = () => useContext(ThemeCtx)

// ── class names ──
export const inputCls = 'field'
export const btn = {
  primary: 'btn btn-primary',
  secondary: 'btn btn-secondary',
  ghost: 'btn btn-ghost',
  danger: 'btn btn-danger',
  small: 'btn btn-secondary btn-sm',
  start: 'btn btn-primary btn-sm',
}

// ── icons (24px grid, 1.8 stroke) ──
const P = {
  today: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
    </>
  ),
  plan: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path d="M8 3v4M16 3v4M3.5 10.5h17M8 14.5h2.5M13.5 14.5H16M8 17.5h2.5" />
    </>
  ),
  topics: (
    <>
      <path d="M4.5 5.5A2.5 2.5 0 0 1 7 3h12.5v14.5H7a2.5 2.5 0 0 0-2.5 2.5V5.5Z" />
      <path d="M4.5 20A2 2 0 0 0 6.5 22h13M9 7.5h6.5M9 11h4" />
    </>
  ),
  papers: (
    <>
      <path d="M14 3H7.5A2.5 2.5 0 0 0 5 5.5v13A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V8l-5-5Z" />
      <path d="M14 3v5h5M9 13h6M9 16.5h4" />
    </>
  ),
  deadlines: (
    <>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4.2l2.6 1.8M4.5 3.5 2 6M19.5 3.5 22 6" />
    </>
  ),
  sessions: (
    <>
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M12 10v3.5l2 1.5M9.5 2.5h5M12 2.5V6" />
    </>
  ),
  analytics: (
    <>
      <path d="M3.5 20.5h17" />
      <rect x="5" y="12" width="3.2" height="6" rx="1" />
      <rect x="10.4" y="6" width="3.2" height="12" rx="1" />
      <rect x="15.8" y="9" width="3.2" height="9" rx="1" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="17" cy="17" r="2" />
    </>
  ),
  more: (
    <>
      <circle cx="5.5" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="18.5" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
  play: <path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4l-11-6.8A.8.8 0 0 0 8 5.2Z" fill="currentColor" stroke="none" />,
  pause: (
    <>
      <rect x="6.5" y="5" width="3.6" height="14" rx="1.2" fill="currentColor" stroke="none" />
      <rect x="13.9" y="5" width="3.6" height="14" rx="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  stop: <rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" stroke="none" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  left: <path d="m15 5-7 7 7 7" />,
  right: <path d="m9 5 7 7-7 7" />,
  down: <path d="m5 9 7 7 7-7" />,
  up: <path d="m5 15 7-7 7 7" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  pencil: <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4ZM13.5 6.5l4 4" />,
  trash: <path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" />,
  external: <path d="M14 4h6v6M20 4l-9 9M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10" />,
  star: <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5Z" fill="currentColor" stroke="none" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
    </>
  ),
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />,
  auto: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5v17A8.5 8.5 0 0 0 12 3.5Z" fill="currentColor" stroke="none" />
    </>
  ),
  logout: <path d="M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14M10 16l-4-4 4-4M6 12h10" />,
  download: <path d="M12 4v11M7 10l5 5 5-5M4.5 19.5h15" />,
  upload: <path d="M12 15V4M7 9l5-5 5 5M4.5 19.5h15" />,
  sparkle: <path d="M12 3c.6 4.4 2.6 6.4 7 7-4.4.6-6.4 2.6-7 7-.6-4.4-2.6-6.4-7-7 4.4-.6 6.4-2.6 7-7Z" />,
  leaf: <path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15M5 19l7-7" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  minimise: <path d="M6 9l6 6 6-6" />,
  // The Ledger mark: an L with a tick (same geometry as public/favicon.svg, on a 24px grid)
  ledger: (
    <>
      <path d="M7.9 5.6v12h8.25" strokeWidth="2.6" />
      <path d="M11.6 10.9l1.9 1.9 3.75-4.5" strokeWidth="1.9" strokeOpacity=".75" />
    </>
  ),
  book: (
    <>
      <path d="M12 6.5c-2-1.5-4.5-2-8-2v13c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2v-13c-3.5 0-6 .5-8 2Z" />
      <path d="M12 6.5v13" />
    </>
  ),
}

export function Icon({ name, size = 20, className = '', strokeWidth = 1.8 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {P[name]}
    </svg>
  )
}

// ── layout primitives ──
export function Card({ className = '', glow = false, lift = false, reveal = false, i = 0, style, children, as = 'div', ...rest }) {
  const Tag = as
  return (
    <Tag
      data-reveal={reveal ? '' : undefined}
      style={reveal ? { ...stagger(i), ...style } : style}
      className={`card ${glow ? 'card-glow' : ''} ${lift ? 'card-lift' : ''} ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  )
}

export function PageHeader({ eyebrow, title, subtitle, actions }) {
  return (
    <header className="mb-8 md:mb-10 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0" data-reveal="">
        {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
        <h1 className="font-display text-[2.1rem] md:text-[2.9rem] leading-[1.04] font-bold text-ink">{title}</h1>
        {subtitle && <p className="text-muted mt-3 text-[15px] max-w-2xl">{subtitle}</p>}
      </div>
      {actions && (
        <div className="flex items-center gap-2" data-reveal="" style={stagger(1)}>
          {actions}
        </div>
      )}
    </header>
  )
}

/** Old name kept for compatibility. */
export function PageTitle({ children, right, eyebrow, subtitle }) {
  return <PageHeader title={children} actions={right} eyebrow={eyebrow} subtitle={subtitle} />
}

export function SectionTitle({ children, right, className = '' }) {
  return (
    <div className={`flex items-end justify-between gap-3 mb-4 ${className}`} data-reveal="">
      <h2 className="font-display text-lg font-semibold text-ink">{children}</h2>
      {right}
    </div>
  )
}

/** Coloured pill. `colour` is a PALETTE name. */
export function Chip({ colour = 'gray', children, onClick, title, className = '', icon }) {
  const Tag = onClick ? 'button' : 'span'
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      title={title}
      style={tone(colour)}
      className={`tone-chip inline-flex items-center gap-1 rounded-full px-2.5 py-[3px] text-[11.5px] font-semibold whitespace-nowrap transition-transform ${
        onClick ? 'cursor-pointer hover:scale-[1.04] active:scale-95' : ''
      } ${className}`}
    >
      {icon && <Icon name={icon} size={11} strokeWidth={2.4} />}
      {children}
    </Tag>
  )
}

export function ModuleChip({ module, short = true }) {
  if (!module) return <Chip colour="gray">General</Chip>
  return (
    <Chip colour={module.colour} title={module.name}>
      {short ? (module.key === 'ST' ? 'Stats' : module.key) : `${module.key} · ${module.name}`}
    </Chip>
  )
}

export function Dot({ colour, className = '' }) {
  return <span style={tone(colour)} className={`tone-dot inline-block w-2 h-2 rounded-full shrink-0 ${className}`} />
}

export function Bar({ value, colour = 'sky', label, right }) {
  const pct = Math.max(0, Math.min(100, Math.round((value || 0) * 100)))
  return (
    <div style={tone(colour)}>
      {(label || right) && (
        <div className="flex justify-between text-[12px] text-muted mb-1.5">
          <span>{label}</span>
          <span className="font-semibold text-ink tabular-nums">{right ?? `${pct}%`}</span>
        </div>
      )}
      <div className="h-[7px] bg-surface-3 rounded-full overflow-hidden">
        <div style={{ width: `${pct}%` }} className="tone-bar h-full rounded-full transition-[width] duration-700 ease-out" />
      </div>
    </div>
  )
}

export function Ring({ value, size = 56, stroke = 6, colour = 'sky', children }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = Math.max(0, Math.min(1, value || 0))
  return (
    <div style={{ ...tone(colour), width: size, height: size }} className="relative shrink-0">
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--c)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          style={{ transition: 'stroke-dashoffset 0.9s cubic-bezier(0.22,1,0.36,1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  )
}

export function Empty({ children, icon = 'sparkle' }) {
  return (
    <div className="text-center py-10 px-4">
      <div className="mx-auto mb-3 w-11 h-11 rounded-2xl bg-accent-soft text-accent flex items-center justify-center">
        <Icon name={icon} size={20} />
      </div>
      <p className="text-muted text-sm max-w-sm mx-auto">{children}</p>
    </div>
  )
}

export function Loading() {
  return (
    <div className="space-y-5">
      <div className="skeleton h-4 w-40" />
      <div className="skeleton h-12 w-72" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-28" />
        ))}
      </div>
      <div className="skeleton h-52" />
    </div>
  )
}

export function Checkbox({ checked, onChange, colour, label, size = 26 }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={!!checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation()
        onChange(!checked)
      }}
      style={{ ...(colour ? tone(colour) : {}), width: size, height: size }}
      className="check"
    >
      <Icon name="check" size={size * 0.55} strokeWidth={3} className="text-white" />
    </button>
  )
}

/** Pill-style segmented control. options: [{value, label, icon?}] */
export function Segmented({ value, onChange, options, className = '' }) {
  return (
    <div className={`inline-flex p-1 rounded-full bg-surface-3 border border-line ${className}`}>
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13px] font-semibold transition-all duration-300 cursor-pointer ${
              on ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink'
            }`}
          >
            {o.icon && <Icon name={o.icon} size={15} />}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/** Toggleable filter pill. */
export function FilterPill({ active, onClick, children, colour }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={colour ? tone(colour) : undefined}
      className={`px-3.5 py-1.5 rounded-full text-[13px] font-semibold border transition-all duration-300 cursor-pointer ${
        active
          ? colour
            ? 'tone-chip border-transparent'
            : 'bg-ink text-bg border-ink'
          : 'border-line-strong text-muted hover:text-ink hover:border-ink/30 bg-surface'
      }`}
    >
      {children}
    </button>
  )
}

export function IconButton({ icon, label, onClick, className = '', size = 18 }) {
  return (
    <button type="button" onClick={onClick} title={label} aria-label={label} className={`btn btn-ghost btn-icon ${className}`}>
      <Icon name={icon} size={size} />
    </button>
  )
}

// ── toasts ──
const ToastCtx = createContext(null)
export const useToast = () => useContext(ToastCtx)

const TOAST_ICON = { emerald: 'check', red: 'x', amber: 'clock' }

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
      <div className="fixed z-[200] bottom-[calc(5.75rem+env(safe-area-inset-bottom))] md:bottom-8 left-1/2 -translate-x-1/2 flex flex-col gap-2 w-[min(92vw,440px)]">
        {toasts.map((t) => (
          <div
            key={t.id}
            style={tone(t.colour)}
            className="pop-in glass border border-line-strong text-ink text-sm rounded-2xl pl-3 pr-2 py-2.5 shadow-float flex items-center gap-3"
          >
            <span className="tone-chip w-7 h-7 rounded-full flex items-center justify-center shrink-0">
              <Icon name={TOAST_ICON[t.colour] || 'sparkle'} size={14} strokeWidth={2.4} />
            </span>
            <span className="flex-1 leading-snug">{t.message}</span>
            {t.action && (
              <button
                onClick={() => {
                  t.action()
                  dismiss(t.id)
                }}
                className="text-accent font-semibold text-sm cursor-pointer px-2 py-1 rounded-lg hover:bg-accent-soft"
              >
                {t.actionLabel || 'Undo'}
              </button>
            )}
            <button onClick={() => dismiss(t.id)} className="text-subtle hover:text-ink cursor-pointer p-1.5" aria-label="Dismiss">
              <Icon name="x" size={15} />
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}
