import { useState } from 'react'
import { supabase } from '../supabaseClient'
import { inputCls, btn } from './ui'

function Shell({ children }) {
  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-gray-900 border border-gray-800 rounded-2xl p-8">{children}</div>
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
      <h1 className="text-2xl font-bold text-white mb-1">Revision Tracker</h1>
      <p className="text-gray-400 text-sm mb-6">Sign in with a link sent to your email. No password needed.</p>
      {!sent ? (
        <form onSubmit={sendLink} className="space-y-3">
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className={`${inputCls} w-full py-2.5`}
          />
          <button disabled={busy || !email.trim()} className={`${btn.primary} w-full py-2.5`}>
            {busy ? 'Sending…' : 'Email me a sign-in link'}
          </button>
        </form>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-emerald-400">
            Link sent to {email}. Open it on this device to sign in.
          </p>
          <form onSubmit={verifyCode} className="space-y-2">
            <label className="text-xs text-gray-400 block">Or, if the email has a 6-digit code, type it here:</label>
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
          <button onClick={() => setSent(false)} className="text-xs text-gray-500 underline cursor-pointer">
            Use a different email
          </button>
        </div>
      )}
      {error && <p className="text-sm text-red-400 mt-4">{error}</p>}
    </Shell>
  )
}

export function SetupScreen() {
  return (
    <Shell>
      <h1 className="text-2xl font-bold text-white mb-2">Revision Tracker</h1>
      <p className="text-gray-400 text-sm mb-4">
        The app isn't connected to a database yet. Add these two lines to a file called{' '}
        <code className="bg-gray-800 text-indigo-400 px-1.5 py-0.5 rounded">.env</code> in the project folder (or to
        Render's environment settings), then restart:
      </p>
      <pre className="bg-gray-800 border border-gray-700 rounded-lg p-4 text-xs text-gray-300 overflow-x-auto mb-4">
        {`VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key`}
      </pre>
      <p className="text-gray-500 text-xs">Step-by-step instructions are in README.md.</p>
    </Shell>
  )
}
