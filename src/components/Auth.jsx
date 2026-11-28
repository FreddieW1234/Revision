import { useState } from 'react'
import { supabase } from '../supabaseClient'
import { inputCls, btn, Icon } from './ui'

function Shell({ children }) {
  return (
    <div className="relative z-[1] min-h-screen flex items-center justify-center p-6">
      <div className="pop-in max-w-md w-full card shadow-float p-8 sm:p-10">
        <span
          className="inline-flex items-center justify-center w-12 h-12 rounded-2xl text-white mb-6"
          style={{ background: 'linear-gradient(135deg, #4d9bff, #1b5fc4)', boxShadow: '0 10px 24px -10px rgba(43,120,228,.6)' }}
        >
          <Icon name="book" size={26} strokeWidth={2.1} />
        </span>
        {children}
      </div>
    </div>
  )
}

export function SignIn() {
  const [email, setEmail] = useState(() => localStorage.getItem('revision-email') || '')
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function sendLink(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    localStorage.setItem('revision-email', email.trim())
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin },
    })
    setBusy(false)
    if (error) setError(error.message)
    else setSent(true)
  }

  async function verifyCode(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' })
    setBusy(false)
    if (error) setError(error.message)
  }

  return (
    <Shell>
      <p className="eyebrow mb-3">January 2027 exams</p>
      <h1 className="font-display text-3xl font-bold text-ink mb-2">Revision Tracker</h1>
      <p className="text-muted text-[14.5px] mb-7">Sign in with a link sent to your email. No password needed.</p>
      {!sent ? (
        <form onSubmit={sendLink} className="space-y-3">
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className={`${inputCls} w-full py-3`}
          />
          <button disabled={busy || !email.trim()} className={`${btn.primary} w-full py-3.5`}>
            {busy ? 'Sending…' : 'Email me a sign-in link'}
          </button>
        </form>
      ) : (
        <div className="space-y-4">
          <p className="text-[14px] text-emerald-600 dark:text-emerald-400 font-medium">
            Link sent to {email}. Open it on this device to sign in.
          </p>
          <form onSubmit={verifyCode} className="space-y-2">
            <label className="text-[13px] text-muted block">Or, if the email has a 6-digit code, type it here:</label>
            <div className="flex gap-2">
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
                className={`${inputCls} flex-1`}
              />
              <button disabled={busy || code.trim().length < 6} className={btn.primary}>
                Sign in
              </button>
            </div>
          </form>
          <button onClick={() => setSent(false)} className="text-[13px] text-subtle hover:text-ink underline cursor-pointer">
            Use a different email
          </button>
        </div>
      )}
      {error && <p className="text-[14px] text-red-500 mt-4">{error}</p>}
    </Shell>
  )
}

export function SetupScreen() {
  return (
    <Shell>
      <h1 className="font-display text-3xl font-bold text-ink mb-2">Revision Tracker</h1>
      <p className="text-muted text-[14px] mb-4">
        The app isn't connected to a database yet. Add these two lines to a file called{' '}
        <code className="bg-surface-3 text-accent px-1.5 py-0.5 rounded">.env</code> in the project folder (or to
        Render's environment settings), then restart:
      </p>
      <pre className="bg-surface-2 border border-line rounded-xl p-4 text-xs text-ink overflow-x-auto mb-4">
        {`VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key`}
      </pre>
      <p className="text-subtle text-xs">Step-by-step instructions are in README.md.</p>
    </Shell>
  )
}
