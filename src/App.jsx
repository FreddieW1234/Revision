import { useState, useEffect, useMemo } from 'react'
import { supabaseConfigured } from './supabaseClient'
import { LOCAL_MODE } from './lib/db'
import { StoreProvider, useStore } from './data/store'
import { ThemeCtx, ToastProvider, Loading, Card, Icon, Segmented, btn } from './components/ui'
import { TimerProvider, TimerOverlay } from './components/Timer'
import { SignIn, SetupScreen } from './components/Auth'
import { useAuthUser } from './lib/auth'
import { initSmooth, scrollToTop } from './lib/smooth'
import { SEED_INFO } from './lib/seed'
import { isoDate, daysBetween } from './lib/dates'
import Today from './components/Today'
import Plan from './components/Plan'
import Topics from './components/Topics'
import PastPapers from './components/PastPapers'
import Deadlines from './components/Deadlines'
import Sessions from './components/Sessions'
import Analytics from './components/Analytics'
import Settings from './components/Settings'

const TABS = [
  { id: 'today', label: 'Today', icon: 'today', mobile: true },
  { id: 'plan', label: 'Plan', icon: 'plan', mobile: true },
  { id: 'topics', label: 'Topics', icon: 'topics', mobile: true },
  { id: 'papers', label: 'Past papers', short: 'Papers', icon: 'papers', mobile: true },
  { id: 'deadlines', label: 'Deadlines & exams', short: 'Deadlines', icon: 'deadlines' },
  { id: 'sessions', label: 'Sessions', icon: 'sessions' },
  { id: 'analytics', label: 'Analytics', icon: 'analytics' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
]

const DEFAULT_SETTINGS = {
  themeMode: 'auto',
  lightStart: 7,
  lightEnd: 20,
  examUrgencyDays: 14,
}

function loadSettings() {
  try {
    const stored = localStorage.getItem('revision-settings')
    if (stored) return { ...DEFAULT_SETTINGS, ...JSON.parse(stored) }
  } catch {
    /* ignore */
  }
  return { ...DEFAULT_SETTINGS }
}

function resolveTheme(settings) {
  if (settings.themeMode === 'dark') return 'dark'
  if (settings.themeMode === 'light') return 'light'
  const hour = new Date().getHours()
  return hour >= settings.lightStart && hour < settings.lightEnd ? 'light' : 'dark'
}

function tabFromHash() {
  const id = window.location.hash.replace('#', '')
  return TABS.some((t) => t.id === id) ? id : 'today'
}

export default function App() {
  const [settings, setSettings] = useState(loadSettings)
  const [tick, setTick] = useState(0)
  const theme = useMemo(() => resolveTheme(settings), [settings, tick]) // eslint-disable-line react-hooks/exhaustive-deps

  function updateSettings(patch) {
    setSettings((prev) => {
      const next = { ...prev, ...patch }
      localStorage.setItem('revision-settings', JSON.stringify(next))
      return next
    })
  }

  useEffect(() => {
    if (settings.themeMode !== 'auto') return
    const interval = setInterval(() => setTick((t) => t + 1), 60000)
    return () => clearInterval(interval)
  }, [settings.themeMode])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#060b15' : '#f4f7fb')
  }, [theme])

  useEffect(() => {
    initSmooth()
  }, [])

  if (!supabaseConfigured && !LOCAL_MODE) return <SetupScreen />

  return (
    <ThemeCtx.Provider value={theme}>
      <ToastProvider>
        <div className="bg-glow" aria-hidden="true">
          <span className="g1" />
          <span className="g2" />
        </div>
        <AuthGate settings={settings} onUpdateSettings={updateSettings} />
      </ToastProvider>
    </ThemeCtx.Provider>
  )
}

function AuthGate(props) {
  const user = useAuthUser()
  if (user === undefined) return <div className="min-h-screen" />
  if (!user) return <SignIn />
  return (
    <StoreProvider user={user}>
      <TimerProvider>
        <Shell {...props} />
      </TimerProvider>
    </StoreProvider>
  )
}

function BrandMark({ size = 36 }) {
  return (
    <span
      className="inline-flex items-center justify-center rounded-[11px] text-white shrink-0"
      style={{
        width: size,
        height: size,
        background: 'linear-gradient(135deg, #4d9bff, #1b5fc4)',
        boxShadow: '0 8px 20px -8px rgba(43,120,228,.6), inset 0 1px 0 rgba(255,255,255,.3)',
      }}
    >
      <Icon name="book" size={size * 0.56} strokeWidth={2.2} />
    </span>
  )
}

function ExamCountdownMini() {
  const { index } = useStore()
  if (!index) return null
  const today = isoDate()
  const dated = index.exams.filter((e) => e.exam_date && e.exam_date >= today).sort((a, b) => a.exam_date.localeCompare(b.exam_date))
  const next = dated[0]
  const target = next ? next.exam_date : SEED_INFO.examPeriod?.start
  if (!target) return null
  const days = daysBetween(today, target)
  if (days < 0) return null
  return (
    <div className="rounded-2xl p-4 bg-accent-soft border border-line">
      <p className="text-[11px] uppercase tracking-[0.09em] font-semibold text-accent">{next ? `Next exam · ${next.module.key === 'ST' ? 'Stats' : next.module.key}` : 'Exam week'}</p>
      <p className="font-display text-3xl font-bold text-ink mt-1 tabular-nums">
        {days}
        <span className="text-base font-semibold text-muted ml-1.5">day{days === 1 ? '' : 's'}</span>
      </p>
    </div>
  )
}

function Shell({ settings, onUpdateSettings }) {
  const [activeTab, setActiveTab] = useState(tabFromHash)
  const [moreOpen, setMoreOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const store = useStore()

  useEffect(() => {
    const onHash = () => {
      setActiveTab(tabFromHash())
      scrollToTop()
    }
    const onScroll = () => setScrolled(window.scrollY > 12)
    window.addEventListener('hashchange', onHash)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('hashchange', onHash)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  function go(id) {
    setMoreOpen(false)
    if (window.location.hash !== `#${id}`) window.history.pushState(null, '', `#${id}`)
    setActiveTab(id)
    scrollToTop()
  }

  const current = TABS.find((t) => t.id === activeTab)
  const moreActive = !current?.mobile

  return (
    <div className="relative z-[1] min-h-screen text-ink flex">
      {/* Sidebar */}
      <aside className="hidden md:flex w-[264px] shrink-0 flex-col sticky top-0 h-screen px-5 py-6 border-r border-line glass">
        <button onClick={() => go('today')} className="flex items-center gap-3 px-2 mb-9 cursor-pointer text-left">
          <BrandMark />
          <span className="leading-tight">
            <span className="block font-display font-bold text-[17px] tracking-tight text-ink">
              Revision <span className="text-accent">Tracker</span>
            </span>
            <span className="block text-[12px] text-muted">January 2027 exams</span>
          </span>
        </button>
        <nav className="flex flex-col gap-1">
          {TABS.map((tab) => {
            const on = activeTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => go(tab.id)}
                className={`group relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left text-[14px] font-medium transition-all duration-300 cursor-pointer ${
                  on ? 'bg-surface text-ink shadow-card border border-line' : 'text-muted hover:text-ink hover:bg-surface-3 border border-transparent'
                }`}
              >
                <span className={`transition-colors ${on ? 'text-accent' : 'text-subtle group-hover:text-ink'}`}>
                  <Icon name={tab.icon} size={19} />
                </span>
                {tab.label}
                {on && <span className="absolute right-3 w-1.5 h-1.5 rounded-full bg-accent" />}
              </button>
            )
          })}
        </nav>
        <div className="mt-auto space-y-4">
          <ExamCountdownMini />
          <Segmented
            value={settings.themeMode}
            onChange={(m) => onUpdateSettings({ themeMode: m })}
            options={[
              { value: 'auto', icon: 'auto', label: '' },
              { value: 'light', icon: 'sun', label: '' },
              { value: 'dark', icon: 'moon', label: '' },
            ]}
            className="w-full justify-between [&>button]:flex-1 [&>button]:justify-center"
          />
          {LOCAL_MODE && <p className="text-[11px] text-amber-500 px-1">Local test data (not Supabase)</p>}
        </div>
      </aside>

      {/* Mobile top bar */}
      <div
        className={`md:hidden fixed top-0 inset-x-0 z-40 pt-[env(safe-area-inset-top)] transition-all duration-300 ${
          scrolled ? 'glass border-b border-line' : 'border-b border-transparent'
        }`}
      >
        <div className="h-14 px-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandMark size={30} />
            <span
              className={`font-display font-bold text-[15px] tracking-tight transition-opacity duration-300 ${scrolled ? 'opacity-100' : 'opacity-0'}`}
            >
              {current?.label}
            </span>
          </div>
        </div>
      </div>

      {/* Mobile bottom tabs */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-50 glass border-t border-line pb-[env(safe-area-inset-bottom)]">
        <div className="flex px-2 pt-1.5 pb-1">
          {TABS.filter((t) => t.mobile).map((tab) => {
            const on = activeTab === tab.id && !moreOpen
            return (
              <button
                key={tab.id}
                onClick={() => go(tab.id)}
                className={`flex-1 flex flex-col items-center gap-1 py-1.5 text-[10.5px] font-semibold cursor-pointer transition-colors ${
                  on ? 'text-accent' : 'text-subtle'
                }`}
              >
                <span className={`px-4 py-1 rounded-full transition-all duration-300 ${on ? 'bg-accent-soft' : ''}`}>
                  <Icon name={tab.icon} size={21} />
                </span>
                {tab.short || tab.label}
              </button>
            )
          })}
          <button
            onClick={() => setMoreOpen((o) => !o)}
            className={`flex-1 flex flex-col items-center gap-1 py-1.5 text-[10.5px] font-semibold cursor-pointer ${
              moreOpen || moreActive ? 'text-accent' : 'text-subtle'
            }`}
          >
            <span className={`px-4 py-1 rounded-full transition-all duration-300 ${moreOpen || moreActive ? 'bg-accent-soft' : ''}`}>
              <Icon name="more" size={21} />
            </span>
            More
          </button>
        </div>
      </nav>
      {moreOpen && (
        <div className="md:hidden fixed inset-0 z-40 bg-black/30 fade-in" onClick={() => setMoreOpen(false)}>
          <div
            className="pop-in absolute bottom-[calc(5rem+env(safe-area-inset-bottom))] left-3 right-3 card p-2 shadow-float"
            onClick={(e) => e.stopPropagation()}
          >
            {TABS.filter((t) => !t.mobile).map((tab) => (
              <button
                key={tab.id}
                onClick={() => go(tab.id)}
                className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl text-left text-[15px] font-medium cursor-pointer transition-colors ${
                  activeTab === tab.id ? 'bg-accent-soft text-accent' : 'text-ink hover:bg-surface-3'
                }`}
              >
                <Icon name={tab.icon} size={20} />
                {tab.label}
                <Icon name="right" size={16} className="ml-auto text-subtle" />
              </button>
            ))}
            <div className="px-3 pt-2 pb-1">
              <Segmented
                value={settings.themeMode}
                onChange={(m) => onUpdateSettings({ themeMode: m })}
                options={[
                  { value: 'auto', icon: 'auto', label: 'Auto' },
                  { value: 'light', icon: 'sun', label: 'Light' },
                  { value: 'dark', icon: 'moon', label: 'Dark' },
                ]}
                className="w-full [&>button]:flex-1 [&>button]:justify-center"
              />
            </div>
          </div>
        </div>
      )}

      {/* Main content */}
      <main className="flex-1 min-w-0 px-4 pt-[calc(4.5rem+env(safe-area-inset-top))] md:pt-12 pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-16 md:px-10 lg:px-14">
        <div key={activeTab} className="w-full max-w-[1120px] mx-auto">
          {store.error ? (
            <Card className="p-6">
              <p className="text-red-500 text-sm mb-4">Couldn't load your data: {store.error}</p>
              <button onClick={store.reload} className={btn.primary}>
                Try again
              </button>
            </Card>
          ) : !store.data ? (
            <Loading />
          ) : store.isEmpty && activeTab !== 'settings' ? (
            <EmptyState onGo={() => go('settings')} />
          ) : (
            <>
              {activeTab === 'today' && <Today onGo={go} />}
              {activeTab === 'plan' && <Plan />}
              {activeTab === 'topics' && <Topics />}
              {activeTab === 'papers' && <PastPapers />}
              {activeTab === 'deadlines' && <Deadlines urgencyDays={settings.examUrgencyDays} />}
              {activeTab === 'sessions' && <Sessions />}
              {activeTab === 'analytics' && <Analytics />}
              {activeTab === 'settings' && <Settings settings={settings} onUpdate={onUpdateSettings} />}
            </>
          )}
        </div>
      </main>
      <TimerOverlay />
    </div>
  )
}

function EmptyState({ onGo }) {
  return (
    <div className="max-w-xl" data-reveal="">
      <p className="eyebrow mb-3">Getting started</p>
      <h1 className="font-display text-4xl font-bold mb-3">Let's load your revision plan.</h1>
      <p className="text-muted mb-6">
        Your account is empty. Load the starting data – your modules and deadlines, 49 topics, the day-by-day plan and 11 past
        papers – from Settings.
      </p>
      <button onClick={onGo} className={btn.primary}>
        Go to Settings <Icon name="arrow" size={16} />
      </button>
    </div>
  )
}
