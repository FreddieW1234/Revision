import { useState } from 'react'
import { useStore } from '../data/store'
import { Card, PageHeader, Segmented, Icon, btn, inputCls, useToast } from './ui'
import { SEED, SEED_INFO } from '../lib/seed'
import { planMerge, applyMerge, normaliseSeed, isEmptySeed, TABLE_LABELS } from '../lib/merge'
import { buildExport, isExport, downloadJson, restoreExport } from '../lib/backup'
import { signOut } from '../lib/auth'
import { LOCAL_MODE, TABLES } from '../lib/db'
import { isoDate } from '../lib/dates'

const HOURS = Array.from({ length: 24 }, (_, i) => i)
const formatHour = (h) => `${String(h).padStart(2, '0')}:00`

function Section({ eyebrow, title, description, children, i = 0 }) {
  return (
    <Card reveal i={i} className="p-6 sm:p-7 md:grid md:grid-cols-[240px_1fr] md:gap-10">
      <div className="mb-5 md:mb-0">
        {eyebrow && <p className="eyebrow plain text-subtle! mb-2">{eyebrow}</p>}
        <h2 className="font-display text-lg font-bold text-ink">{title}</h2>
        {description && <p className="text-[13.5px] text-muted mt-1.5 leading-relaxed">{description}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </Card>
  )
}

function Label({ children }) {
  return <span className="block text-[13px] font-medium text-ink mb-2">{children}</span>
}

export default function Settings({ settings, onUpdate }) {
  const store = useStore()
  return (
    <div>
      <PageHeader eyebrow="Preferences & data" title="Settings" />
      <div className="space-y-5">
        <Section i={0} eyebrow="Look" title="Theme" description="Schedule switches to light in the day and dark in the evening.">
          <Segmented
            value={settings.themeMode}
            onChange={(m) => onUpdate({ themeMode: m })}
            options={[
              { value: 'auto', icon: 'auto', label: 'Schedule' },
              { value: 'light', icon: 'sun', label: 'Light' },
              { value: 'dark', icon: 'moon', label: 'Dark' },
            ]}
          />
          {settings.themeMode === 'auto' && (
            <div className="flex flex-wrap gap-4 mt-5">
              {[
                ['lightStart', 'Light from'],
                ['lightEnd', 'Dark from'],
              ].map(([k, label]) => (
                <label key={k}>
                  <Label>{label}</Label>
                  <select value={settings[k]} onChange={(e) => onUpdate({ [k]: parseInt(e.target.value, 10) })} className={inputCls}>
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

        <Section i={1} eyebrow="Deadlines" title="Urgency" description="Deadlines and exams within this many days are highlighted in red.">
          <label className="flex items-center gap-3">
            <input
              type="number"
              min="1"
              max="90"
              value={settings.examUrgencyDays}
              onChange={(e) => onUpdate({ examUrgencyDays: parseInt(e.target.value, 10) || 14 })}
              className={`w-24 ${inputCls} text-center font-semibold`}
            />
            <span className="text-[14px] text-muted">days</span>
          </label>
        </Section>

        <DataSection />

        <Section i={3} eyebrow="Account" title="Signed in" description="Sign-in uses a one-time link sent to your email.">
          <p className="text-[14px] text-muted mb-4">
            <span className="text-ink font-medium">{store.user.email}</span>
            {LOCAL_MODE && ' (local test mode)'}
          </p>
          <button onClick={signOut} className={btn.secondary}>
            <Icon name="logout" size={16} /> Sign out
          </button>
        </Section>
      </div>
    </div>
  )
}

function Counts({ counts }) {
  const rows = Object.entries(counts).filter(([, c]) => c.added || c.updated)
  if (!rows.length) return <p className="text-[14px] text-muted">Nothing to change – everything already matches.</p>
  return (
    <div className="divide-y divide-line mb-3">
      {rows.map(([t, c]) => (
        <div key={t} className="flex items-center justify-between py-2 text-[13.5px]">
          <span className="text-ink">{TABLE_LABELS[t] || t}</span>
          <span className="flex gap-3">
            {c.added > 0 && <span className="text-emerald-600 dark:text-emerald-400 font-semibold">+{c.added} new</span>}
            {c.updated > 0 && <span className="text-amber-600 font-semibold">{c.updated} updated</span>}
          </span>
        </div>
      ))}
    </div>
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
    <Section
      i={2}
      eyebrow="Data"
      title="Backup & import"
      description="Export everything as a file, restore a backup, or merge in updates in the seed-file format."
    >
      {(store.isEmpty || seedFailed) && (
        <div className="rounded-2xl p-5 mb-6 bg-accent-soft border border-line">
          <p className="font-display font-semibold text-ink mb-1">Load starting data</p>
          <p className="text-[13.5px] text-muted mb-4">
            Adds the 4 modules and their deadlines, {SEED.topics.length} topics, the {SEED.days.length}-day plan and {SEED.papers.length} past papers (as
            at {SEED_INFO.exported}). Safe to press twice – it never makes duplicates.
          </p>
          <button onClick={loadSeed} disabled={busy} className={btn.primary}>
            {busy ? 'Loading…' : 'Load starting data'}
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 mb-6">
        <button onClick={exportNow} className={btn.secondary}>
          <Icon name="download" size={16} /> Export JSON
        </button>
        <span className="text-[13px] text-muted">Downloads a backup of everything in the app.</span>
      </div>

      <Label>Import JSON</Label>
      <p className="text-[13px] text-muted mb-3 leading-relaxed">
        A backup from Export replaces everything. Updates in the seed-file format (new topics or exam times from Claude, say) are merged in:
        new rows are added and changed details updated, and your ticks, ratings and marks are kept. You'll see what changes before
        anything is saved.
      </p>
      <textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          setPreview(null)
        }}
        rows={4}
        placeholder='{"topics": [ … ]}'
        className={`${inputCls} w-full font-mono text-[12.5px]`}
        data-lenis-prevent
      />
      <div className="flex flex-wrap gap-2 mt-3 items-center">
        <label className={btn.secondary}>
          <Icon name="upload" size={16} /> Choose file
          <input type="file" accept="application/json,.json" onChange={readFile} className="hidden" />
        </label>
        <button onClick={check} disabled={!text.trim() || busy} className={btn.primary}>
          Check what will change
        </button>
      </div>
      {error && <p className="text-[13px] text-red-500 mt-3">{error}</p>}

      {preview && (
        <div className="pop-in mt-5 rounded-2xl bg-surface-2 border border-line p-5">
          {preview.kind === 'restore' ? (
            <p className="text-[14px] text-amber-600 mb-3">
              Full backup from {preview.when ? new Date(preview.when).toLocaleString('en-GB') : 'an unknown date'} ({preview.n} rows). Restoring{' '}
              <b>deletes everything currently in the app</b> and replaces it with this backup.
            </p>
          ) : (
            <>
              <Counts counts={preview.plan.counts} />
              {preview.plan.details.length > 0 && (
                <ul data-lenis-prevent className="scroll-thin text-[12.5px] text-muted space-y-1 max-h-48 overflow-y-auto mb-3">
                  {preview.plan.details.map((d, i) => (
                    <li key={i}>• {d}</li>
                  ))}
                </ul>
              )}
              {preview.plan.warnings.map((w, i) => (
                <p key={i} className="text-[12.5px] text-amber-600">
                  {w}
                </p>
              ))}
            </>
          )}
          {(preview.kind === 'restore' || preview.plan.total > 0) && (
            <div className="flex gap-2 mt-4">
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
    </Section>
  )
}
