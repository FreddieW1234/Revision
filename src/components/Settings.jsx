import { useState } from 'react'
import { useStore } from '../data/store'
import { Card, PageTitle, btn, inputCls, useToast } from './ui'
import { SEED, SEED_INFO } from '../lib/seed'
import { planMerge, applyMerge, normaliseSeed, isEmptySeed, TABLE_LABELS } from '../lib/merge'
import { buildExport, isExport, downloadJson, restoreExport } from '../lib/backup'
import { signOut } from '../lib/auth'
import { LOCAL_MODE, TABLES } from '../lib/db'
import { isoDate } from '../lib/dates'

const HOURS = Array.from({ length: 24 }, (_, i) => i)
const formatHour = (h) => `${String(h).padStart(2, '0')}:00`

function Section({ title, children }) {
  return (
    <Card className="p-5">
      <h3 className="text-sm font-semibold text-gray-300 mb-4">{title}</h3>
      {children}
    </Card>
  )
}

export default function Settings({ settings, onUpdate }) {
  const store = useStore()
  return (
    <div>
      <PageTitle>Settings</PageTitle>
      <div className="space-y-5">
        <Section title="Theme">
          <div className="flex flex-wrap gap-2 mb-4">
            {['auto', 'dark', 'light'].map((mode) => (
              <button
                key={mode}
                onClick={() => onUpdate({ themeMode: mode })}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  settings.themeMode === mode ? 'bg-indigo-600 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-gray-200'
                }`}
              >
                {mode === 'auto' ? 'Schedule' : mode === 'dark' ? 'Always dark' : 'Always light'}
              </button>
            ))}
          </div>
          {settings.themeMode === 'auto' && (
            <div className="flex flex-wrap gap-4">
              {[
                ['lightStart', 'Light theme starts at'],
                ['lightEnd', 'Dark theme starts at'],
              ].map(([k, label]) => (
                <label key={k} className="text-xs text-gray-400 font-medium">
                  <span className="block mb-1.5">{label}</span>
                  <select value={settings[k]} onChange={(e) => onUpdate({ [k]: parseInt(e.target.value, 10) })} className={`${inputCls} cursor-pointer`}>
                    {HOURS.map((h) => (
                      <option key={h} value={h}>
                        {formatHour(h)}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          )}
        </Section>

        <Section title="Deadlines">
          <label className="text-xs text-gray-400 font-medium block">
            <span className="block mb-1">Urgency threshold (days)</span>
            <span className="block text-gray-500 font-normal mb-2">Deadlines and exams within this many days are highlighted in red.</span>
            <input
              type="number"
              min="1"
              max="90"
              value={settings.examUrgencyDays}
              onChange={(e) => onUpdate({ examUrgencyDays: parseInt(e.target.value, 10) || 14 })}
              className={`w-24 ${inputCls}`}
            />
          </label>
        </Section>

        <DataSection />

        <Section title="Account">
          <p className="text-sm text-gray-400 mb-3">
            Signed in as <span className="text-gray-200">{store.user.email}</span>
            {LOCAL_MODE && ' (local test mode)'}
          </p>
          <button onClick={signOut} className={btn.ghost}>
            Sign out
          </button>
        </Section>
      </div>
    </div>
  )
}

function Counts({ counts }) {
  const rows = Object.entries(counts).filter(([, c]) => c.added || c.updated)
  if (!rows.length) return <p className="text-sm text-gray-400">Nothing to change – everything already matches.</p>
  return (
    <table className="text-xs w-full mb-2">
      <tbody>
        {rows.map(([t, c]) => (
          <tr key={t} className="border-b border-gray-800">
            <td className="py-1 text-gray-300">{TABLE_LABELS[t] || t}</td>
            <td className="py-1 text-emerald-400 text-right">{c.added ? `+${c.added} new` : ''}</td>
            <td className="py-1 text-amber-400 text-right">{c.updated ? `${c.updated} updated` : ''}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function DataSection() {
  const store = useStore()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [seedFailed, setSeedFailed] = useState(false)
  const [text, setText] = useState('')
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState(null)

  async function loadSeed() {
    setBusy(true)
    try {
      const plan = planMerge(store.data, SEED, store.user.id)
      await applyMerge(plan)
      setSeedFailed(false)
      toast.show('Starting data loaded.', { tone: 'emerald' })
    } catch (e) {
      setSeedFailed(true)
      toast.show(`Loading stopped part-way: ${e.message}. Press the button again to finish – nothing will be duplicated.`, { tone: 'red', ms: 12000 })
    }
    await store.reload()
    setBusy(false)
  }

  function exportNow() {
    downloadJson(buildExport(store.data), `revision-backup-${isoDate()}.json`)
  }

  async function readFile(e) {
    const f = e.target.files?.[0]
    if (!f) return
    setText(await f.text())
    setPreview(null)
    e.target.value = ''
  }

  function check() {
    setError(null)
    setPreview(null)
    let obj
    try {
      obj = JSON.parse(text)
    } catch (e) {
      setError(`That isn't valid JSON: ${e.message}`)
      return
    }
    if (isExport(obj)) {
      const n = TABLES.reduce((s, t) => s + (obj.tables[t]?.length || 0), 0)
      setPreview({ kind: 'restore', obj, n, when: obj.exported_at })
      return
    }
    const seed = normaliseSeed(obj)
    if (isEmptySeed(seed)) {
      setError('Didn\'t recognise this. Paste a backup from "Export JSON", or data shaped like the files in seed/ (with "modules", "topics", "days" or "papers").')
      return
    }
    setPreview({ kind: 'merge', plan: planMerge(store.data, seed, store.user.id) })
  }

  async function apply() {
    setBusy(true)
    try {
      if (preview.kind === 'restore') await restoreExport(preview.obj, store.user.id)
      else await applyMerge(preview.plan)
      toast.show(preview.kind === 'restore' ? 'Backup restored.' : 'Import done.', { tone: 'emerald' })
      setPreview(null)
      setText('')
    } catch (e) {
      toast.show(`Import stopped part-way: ${e.message}`, { tone: 'red', ms: 12000 })
    }
    await store.reload()
    setBusy(false)
  }

  return (
    <Section title="Data">
      {(store.isEmpty || seedFailed) && (
        <div className="bg-indigo-900/30 border border-indigo-800/50 rounded-lg p-4 mb-5">
          <p className="text-sm text-gray-200 font-medium mb-1">Load starting data</p>
          <p className="text-xs text-gray-400 mb-3">
            Adds the 4 modules and their deadlines, {SEED.topics.length} topics, the {SEED.days.length}-day plan and {SEED.papers.length}{' '}
            past papers (as at {SEED_INFO.exported}). Safe to press twice – it never makes duplicates.
          </p>
          <button onClick={loadSeed} disabled={busy} className={btn.primary}>
            {busy ? 'Loading…' : 'Load starting data'}
          </button>
        </div>
      )}

      <div className="mb-5">
        <p className="text-sm text-gray-200 font-medium mb-1">Export JSON</p>
        <p className="text-xs text-gray-400 mb-2">Downloads a backup of everything in the app.</p>
        <button onClick={exportNow} className={btn.ghost}>
          Export JSON
        </button>
      </div>

      <div>
        <p className="text-sm text-gray-200 font-medium mb-1">Import JSON</p>
        <p className="text-xs text-gray-400 mb-2">
          Paste or choose a file. A backup from Export replaces everything. Updates in the seed-file format (e.g. new topics
          or exam times from Claude) are merged in: new rows are added and changed details updated, and your ticks, ratings
          and marks are kept. You'll see what will change before anything is saved.
        </p>
        <textarea
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setPreview(null)
          }}
          rows={4}
          placeholder='{"topics": [ … ]}'
          className={`${inputCls} w-full font-mono text-xs`}
        />
        <div className="flex flex-wrap gap-2 mt-2 items-center">
          <label className={`${btn.ghost} inline-block`}>
            Choose file…
            <input type="file" accept="application/json,.json" onChange={readFile} className="hidden" />
          </label>
          <button onClick={check} disabled={!text.trim() || busy} className={btn.primary}>
            Check what will change
          </button>
        </div>
        {error && <p className="text-xs text-red-400 mt-2">{error}</p>}

        {preview && (
          <div className="mt-4 bg-gray-800/50 border border-gray-700 rounded-lg p-4">
            {preview.kind === 'restore' ? (
              <p className="text-sm text-amber-400 mb-3">
                Full backup from {preview.when ? new Date(preview.when).toLocaleString('en-GB') : 'an unknown date'} ({preview.n} rows).
                Restoring <b>deletes everything currently in the app</b> and replaces it with this backup.
              </p>
            ) : (
              <>
                <Counts counts={preview.plan.counts} />
                {preview.plan.details.length > 0 && (
                  <ul className="text-xs text-gray-400 space-y-0.5 max-h-48 overflow-y-auto mb-2">
                    {preview.plan.details.map((d, i) => (
                      <li key={i}>• {d}</li>
                    ))}
                  </ul>
                )}
                {preview.plan.warnings.map((w, i) => (
                  <p key={i} className="text-xs text-amber-400">
                    {w}
                  </p>
                ))}
              </>
            )}
            {(preview.kind === 'restore' || preview.plan.total > 0) && (
              <div className="flex gap-2 mt-3">
                <button onClick={apply} disabled={busy} className={btn.primary}>
                  {busy ? 'Saving…' : preview.kind === 'restore' ? 'Replace everything' : 'Apply these changes'}
                </button>
                <button onClick={() => setPreview(null)} className={btn.ghost}>
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </Section>
  )
}
