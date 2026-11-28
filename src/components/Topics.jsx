import { useState } from 'react'
import { useStore } from '../data/store'
import { Card, Chip, Checkbox, PageTitle, Bar, Empty, btn, inputCls } from './ui'
import { COVERAGE_COLOURS, CONFIDENCE_COLOURS, tone } from '../lib/colors'
import { isoDate, fmtDay } from '../lib/dates'

const COVERAGE = ['Full', 'Partial', 'Missing', 'Not taught yet']
const CONFIDENCE = [null, 'Low', 'OK', 'Strong']

const FILTERS = [
  { id: 'gaps', label: 'Missing / Partial', test: (t) => t.notes_coverage === 'Missing' || t.notes_coverage === 'Partial' },
  { id: 'low', label: 'Low confidence', test: (t) => t.confidence === 'Low' },
  { id: 'unrated', label: 'Not rated', test: (t) => !t.confidence },
  { id: 'priority', label: 'High priority', test: (t, n) => n >= 2 },
]

const next = (list, v) => list[(list.indexOf(v) + 1) % list.length]

function weekSort(a, b) {
  const n = (w) => parseFloat(String(w).replace(/[^\d.].*$/, '')) || 99
  return n(a) - n(b) || String(a).localeCompare(String(b))
}

export default function Topics() {
  const { data, index } = useStore()
  const [active, setActive] = useState([])
  const [moduleFilter, setModuleFilter] = useState('all')

  const paperCount = (t) => index.papersByTopic.get(t.id)?.size || 0
  const pass = (t) => active.every((id) => FILTERS.find((f) => f.id === id).test(t, paperCount(t)))
  const toggle = (id) => setActive((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]))

  const modules = index.modules.filter((m) => data.topics.some((t) => t.module_id === m.id))

  return (
    <div>
      <PageTitle>Topics</PageTitle>

      <div className="flex flex-wrap gap-2 mb-3">
        {['all', ...modules.map((m) => m.id)].map((id) => {
          const m = index.moduleById.get(id)
          const on = moduleFilter === id
          return (
            <button
              key={id}
              onClick={() => setModuleFilter(id)}
              style={tone(m?.colour || 'indigo')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer border ${
                on ? 'tone-chip tone-border' : 'border-gray-800 text-gray-400 hover:text-gray-200'
              }`}
            >
              {m ? m.key : 'All modules'}
            </button>
          )
        })}
      </div>
      <div className="flex flex-wrap gap-2 mb-6">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => toggle(f.id)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer border ${
              active.includes(f.id) ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-gray-700 text-gray-400 hover:text-gray-200'
            }`}
          >
            {f.label}
          </button>
        ))}
        {active.length > 0 && (
          <button onClick={() => setActive([])} className="text-xs text-gray-500 underline cursor-pointer">
            Clear
          </button>
        )}
      </div>

      <div className="space-y-8">
        {modules
          .filter((m) => moduleFilter === 'all' || m.id === moduleFilter)
          .map((m) => {
            const all = data.topics.filter((t) => t.module_id === m.id)
            const shown = all.filter(pass)
            const weeks = [...new Set(shown.map((t) => t.week || '—'))].sort(weekSort)
            const full = all.filter((t) => t.notes_coverage === 'Full').length
            const strong = all.filter((t) => t.confidence === 'Strong').length
            return (
              <section key={m.id} style={tone(m.colour)}>
                <div className="flex items-baseline justify-between gap-2 mb-2">
                  <h3 className="tone-text text-lg font-bold">
                    {m.key} <span className="text-sm text-gray-400 font-medium">{m.name}</span>
                  </h3>
                  <span className="text-xs text-gray-500">{all.length} topics</span>
                </div>
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <Bar value={full / (all.length || 1)} colour="emerald" label={`Notes full · ${full}/${all.length}`} />
                  <Bar value={strong / (all.length || 1)} colour={m.colour} label={`Strong · ${strong}/${all.length}`} />
                </div>
                {!shown.length && <Empty>No topics match these filters.</Empty>}
                <div className="space-y-4">
                  {weeks.map((w) => (
                    <div key={w}>
                      <p className="text-[11px] uppercase tracking-wide font-semibold text-gray-500 mb-1.5">Week {w}</p>
                      <div className="space-y-2">
                        {shown
                          .filter((t) => (t.week || '—') === w)
                          .map((t) => (
                            <TopicRow key={t.id} topic={t} papers={paperCount(t)} />
                          ))}
                      </div>
                    </div>
                  ))}
                </div>
                <AddTopic module={m} />
              </section>
            )
          })}
      </div>
    </div>
  )
}

function TopicRow({ topic, papers }) {
  const { update, remove } = useStore()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(topic)
  const today = isoDate()

  if (editing) {
    return (
      <Card className="p-3 space-y-2">
        <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={`${inputCls} w-full`} />
        <div className="flex gap-2">
          <input value={draft.week || ''} onChange={(e) => setDraft({ ...draft, week: e.target.value })} placeholder="Week" className={`${inputCls} w-24`} />
          <input
            value={draft.gap_note || ''}
            onChange={(e) => setDraft({ ...draft, gap_note: e.target.value })}
            placeholder="Gap note / next action"
            className={`${inputCls} flex-1`}
          />
        </div>
        <div className="flex gap-2">
          <button
            onClick={async () => {
              await update('topics', topic.id, { name: draft.name.trim() || topic.name, week: draft.week || null, gap_note: draft.gap_note?.trim() || null })
              setEditing(false)
            }}
            className={btn.primary}
          >
            Save
          </button>
          <button onClick={() => setEditing(false)} className={btn.ghost}>
            Cancel
          </button>
          <button
            onClick={() => window.confirm(`Delete "${topic.name}"?`) && remove('topics', topic.id)}
            className={`${btn.danger} ml-auto`}
          >
            Delete
          </button>
        </div>
      </Card>
    )
  }

  return (
    <Card className="px-3 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-white leading-snug">{topic.name}</p>
        <button
          onClick={() => {
            setDraft(topic)
            setEditing(true)
          }}
          className="text-gray-600 hover:text-indigo-400 cursor-pointer text-sm px-1"
          title="Edit"
        >
          ✎
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 mt-2">
        <Chip
          colour={COVERAGE_COLOURS[topic.notes_coverage]}
          onClick={() => update('topics', topic.id, { notes_coverage: next(COVERAGE, topic.notes_coverage) })}
          title="Notes coverage – tap to change"
        >
          Notes: {topic.notes_coverage}
        </Chip>
        <Chip
          colour={topic.confidence ? CONFIDENCE_COLOURS[topic.confidence] : 'gray'}
          onClick={() => update('topics', topic.id, { confidence: next(CONFIDENCE, topic.confidence ?? null) })}
          title="Confidence – tap to change"
        >
          {topic.confidence ? `Confidence: ${topic.confidence}` : 'Rate confidence'}
        </Chip>
        {papers >= 2 && (
          <Chip colour="orange" title={`Appears in ${papers} past papers`}>
            ★ High priority · {papers} papers
          </Chip>
        )}
        {papers === 1 && <span className="text-[11px] text-gray-500">in 1 paper</span>}
      </div>
      {topic.gap_note && <p className="text-xs text-gray-400 mt-2 leading-relaxed">{topic.gap_note}</p>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-gray-400">
        <label className="flex items-center gap-1.5 cursor-pointer">
          <Checkbox checked={topic.practised} onChange={(v) => update('topics', topic.id, { practised: v })} label="Practised" />
          Practised
        </label>
        <span>
          Reviewed: {topic.last_reviewed ? fmtDay(topic.last_reviewed) : 'never'}
          {topic.last_reviewed !== today && (
            <button onClick={() => update('topics', topic.id, { last_reviewed: today })} className="ml-2 text-indigo-400 cursor-pointer">
              today
            </button>
          )}
        </span>
      </div>
    </Card>
  )
}

function AddTopic({ module }) {
  const { insert, data } = useStore()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [week, setWeek] = useState('')

  async function add(e) {
    e.preventDefault()
    if (!name.trim()) return
    const base = `${module.key.toLowerCase()}-${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24).replace(/-$/, '')}`
    let key = base
    for (let i = 2; data.topics.some((t) => t.key === key); i++) key = `${base}-${i}`
    await insert('topics', {
      module_id: module.id,
      key,
      week: week.trim() || null,
      name: name.trim(),
      notes_coverage: 'Missing',
      confidence: null,
      gap_note: null,
      practised: false,
      last_reviewed: null,
    })
    setName('')
    setWeek('')
    setOpen(false)
  }

  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="mt-3 text-xs text-gray-500 hover:text-gray-300 cursor-pointer">
        + Add a {module.key} topic
      </button>
    )
  return (
    <form onSubmit={add} className="flex flex-wrap gap-2 mt-3">
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Topic name" className={`${inputCls} flex-1 min-w-[12rem]`} />
      <input value={week} onChange={(e) => setWeek(e.target.value)} placeholder="Week" className={`${inputCls} w-20`} />
      <button className={btn.primary}>Add</button>
      <button type="button" onClick={() => setOpen(false)} className={btn.ghost}>
        Cancel
      </button>
    </form>
  )
}
