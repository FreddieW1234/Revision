import { useState, useEffect, useMemo } from 'react'
import { supabaseConfigured } from './supabaseClient'
import { LOCAL_MODE } from './lib/db'
import { StoreProvider, useStore } from './data/store'
import { ThemeCtx, ToastProvider, Loading, Card, btn } from './components/ui'
import { TimerProvider, TimerOverlay } from './components/Timer'
import { SignIn, SetupScreen } from './components/Auth'
import { useAuthUser } from './lib/auth'
import Today from './components/Today'
import Plan from './components/Plan'
import Topics from './components/Topics'
import PastPapers from './components/PastPapers'
import Deadlines from './components/Deadlines'
import Sessions from './components/Sessions'
import Analytics from './components/Analytics'
import Settings from './components/Settings'

const TABS = [
  { id: 'today', label: 'Today', icon: '☀️', mobile: true },
  { id: 'plan', label: 'Plan', icon: '🗓️', mobile: true },
  { id: 'topics', label: 'Topics', icon: '📚', mobile: true },
  { id: 'papers', label: 'Past papers', short: 'Papers', icon: '📝', mobile: true },
  { id: 'deadlines', label: 'Deadlines & exams', short: 'Deadlines', icon: '⏰' },
  { id: 'sessions', label: 'Sessions', icon: '⏱️' },
  { id: 'analytics', label: 'Analytics', icon: '📊' },
  { id: 'settings', label: 'Settings', icon: '⚙️' },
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
    const root = document.documentElement
    const meta = document.querySelector('meta[name="theme-color"]')
    const bg = theme === 'light' ? '#f8fafc' : '#030712'
    root.classList.toggle('light-theme', theme === 'light')
    document.body.style.backgroundColor = bg
    if (meta) meta.setAttribute('content', bg)
  }, [theme])

  if (!supabaseConfigured && !LOCAL_MODE) return <SetupScreen />

  return (
    <ThemeCtx.Provider value={theme}>
      <ToastProvider>
        <AuthGate settings={settings} onUpdateSettings={updateSettings} />
      </ToastProvider>
    </ThemeCtx.Provider>
  )
}

function AuthGate(props) {
  const user = useAuthUser()
  if (user === undefined) return <div className="min-h-screen bg-gray-950" />
  if (!user) return <SignIn />
  return (
    <StoreProvider user={user}>
      <TimerProvider>
        <Shell {...props} />
      </TimerProvider>
    </StoreProvider>
  )
}

function Shell({ settings, onUpdateSettings }) {
  const [activeTab, setActiveTab] = useState(tabFromHash)
  const [moreOpen, setMoreOpen] = useState(false)
  const store = useStore()

  useEffect(() => {
    const onHash = () => setActiveTab(tabFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  function go(id) {
    setMoreOpen(false)
    if (window.location.hash !== `#${id}`) window.history.pushState(null, '', `#${id}`)
    setActiveTab(id)
    window.scrollTo(0, 0)
  }

  const moreActive = !TABS.find((t) => t.id === activeTab)?.mobile

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 flex">
      {/* Sidebar */}
      <aside className="hidden md:flex w-60 flex-col bg-gray-900 border-r border-gray-800 p-5 gap-2 shrink-0 sticky top-0 h-screen">
        <h1 className="text-xl font-bold text-white mb-6 tracking-tight px-2">Revision Tracker</h1>
        <nav className="flex flex-col gap-1">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => go(tab.id)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-left text-sm font-medium transition-colors cursor-pointer ${
                activeTab === tab.id ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:bg-gray-800 hover:text-gray-200'
              }`}
            >
              <span className="text-lg">{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </nav>
        {LOCAL_MODE && <p className="mt-auto text-[11px] text-amber-400 px-2">Local test data (not Supabase)</p>}
      </aside>

      {/* Mobile tabs */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-gray-900 border-t border-gray-800 flex z-50 pb-[env(safe-area-inset-bottom)]">
        {TABS.filter((t) => t.mobile).map((tab) => (
          <button
            key={tab.id}
            onClick={() => go(tab.id)}
            className={`flex-1 flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
              activeTab === tab.id && !moreOpen ? 'text-indigo-400' : 'text-gray-500'
            }`}
          >
            <span className="text-xl">{tab.icon}</span>
            {tab.short || tab.label}
          </button>
        ))}
        <button
          onClick={() => setMoreOpen((o) => !o)}
          className={`flex-1 flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium cursor-pointer ${
            moreOpen || moreActive ? 'text-indigo-400' : 'text-gray-500'
          }`}
        >
          <span className="text-xl">☰</span>
          More
        </button>
      </div>
      {moreOpen && (
        <div className="md:hidden fixed inset-0 z-40 bg-black/40" onClick={() => setMoreOpen(false)}>
          <div
            className="absolute bottom-[4.25rem] left-3 right-3 bg-gray-900 border border-gray-800 rounded-2xl p-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {TABS.filter((t) => !t.mobile).map((tab) => (
              <button
                key={tab.id}
                onClick={() => go(tab.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left text-sm font-medium cursor-pointer ${
                  activeTab === tab.id ? 'bg-indigo-600 text-white' : 'text-gray-300 hover:bg-gray-800'
                }`}
              >
                <span className="text-lg">{tab.icon}</span>
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main content */}
      <main className="flex-1 min-w-0 px-4 py-5 md:px-8 md:py-8 pb-28 md:pb-10">
        <div className="w-full max-w-5xl">
          {store.error ? (
            <Card className="p-6">
              <p className="text-red-400 text-sm mb-3">Couldn't load your data: {store.error}</p>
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
    <Card className="p-6 max-w-lg">
      <h2 className="text-lg font-bold text-white mb-2">Nothing here yet</h2>
      <p className="text-sm text-gray-400 mb-4">
        Your account is empty. Load the starting data (modules, 49 topics, the day-by-day plan and 11 past papers) from
        Settings.
      </p>
      <button onClick={onGo} className={btn.primary}>
        Go to Settings
      </button>
    </Card>
  )
}
