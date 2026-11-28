import { useState } from 'react'
import { useStore } from '../data/store'
import { Card, Chip, Checkbox, PageHeader, Bar, Empty, FilterPill, IconButton, Icon, btn, inputCls } from './ui'
import { COVERAGE_COLOURS, CONFIDENCE_COLOURS, tone } from '../lib/colors'
import { isoDate, fmtDay } from '../lib/dates'
import { moduleLabel } from '../lib/examShift'

const COVERAGE = ['Full', 'Partial', 'Missing', 'Not taught yet']
const CONFIDENCE = [null, 'Low', 'OK', 'Strong']

const FILTERS = [
  { id: 'gaps', label: 'Missing / Partial', test: (t) => t.notes_coverage === 'Missing' || t.notes_coverage === 'Partial' },
  { id: 'low', label: 'Low confidence', test: (t) => t.confidence === 'Low' },
  { id: 'unrated', label: 'Not rated', test: (t) => !t.confidence },
  { id: 'priority', label: '★ High priority', test: (t, n) => n >= 2 },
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
  const priorityCount = data.topics.filter((t) => paperCount(t) >= 2).length

  return (
    <div>
      <PageHeader
        eyebrow={`${data.topics.length} topics · ${priorityCount} high priority`}
        title="Topics"
        subtitle="Tap a chip to update your notes coverage or confidence. ★ marks topics that come up in two or more past papers."
      />

      {/* Module overview */}
      <div className="grid sm:grid-cols-3 gap-4 mb-10">
        {modules.map((m, i) => {
          const all = data.topics.filter((t) => t.module_id === m.id)
          const full = all.filter((t) => t.notes_coverage === 'Full').length
          const strong = all.filter((t) => t.confidence === 'Strong').length
          const on = moduleFilter === m.id
          return (
            <Card
              key={m.id}
              reveal
              i={i}
              glow
              lift
              as="button"
              onClick={() => setModuleFilter(on ? 'all' : m.id)}
              style={tone(m.colour)}
              className={`p-5 text-left cursor-pointer ${on ? 'tone-border ring-4 ring-[color-mix(in_srgb,var(--c)_12%,transparent)]' : ''}`}
            >
              <div className="flex items-center justify-between mb-4">
                <span className="flex items-center gap-2">
                  <span className="tone-dot w-2.5 h-2.5 rounded-full" />
                  <span className="font-display text-lg font-bold text-ink">{moduleLabel(m)}</span>
                </span>
                <span className="text-[12px] text-muted">{all.length} topics</span>
              </div>
              <div className="space-y-3">
                <Bar value={full / (all.length || 1)} colour="emerald" label="Notes full" right={`${full}/${all.length}`} />
                <Bar value={strong / (all.length || 1)} colour={m.colour} label="Rated Strong" right={`${strong}/${all.length}`} />
              </div>
            </Card>
          )
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 mb-10" data-reveal="">
        <FilterPill active={moduleFilter === 'all'} onClick={() => setModuleFilter('all')}>
          All modules
        </FilterPill>
        {modules.map((m) => (
          <FilterPill key={m.id} colour={m.colour} active={moduleFilter === m.id} onClick={() => setModuleFilter(moduleFilter === m.id ? 'all' : m.id)}>
            {moduleLabel(m)}
          </FilterPill>
        ))}
        <span className="w-px h-6 bg-line-strong mx-1 hidden sm:block" />
        {FILTERS.map((f) => (
          <FilterPill key={f.id} active={active.includes(f.id)} onClick={() => toggle(f.id)}>
            {f.label}
          </FilterPill>
        ))}
        {active.length > 0 && (
          <button onClick={() => setActive([])} className="btn btn-ghost btn-sm">
            Clear
          </button>
        )}
      </div>

      <div className="space-y-16">
        {modules
          .filter((m) => moduleFilter === 'all' || m.id === moduleFilter)
          .map((m) => {
            const all = data.topics.filter((t) => t.module_id === m.id)
            const shown = all.filter(pass)
            const weeks = [...new Set(shown.map((t) => t.week || '—'))].sort(weekSort)
            return (
              <section key={m.id} style={tone(m.colour)}>
                <div className="flex items-end justify-between gap-3 mb-6" data-reveal="">
                  <div>
                    <p className="eyebrow plain tone-text!">{m.code}</p>
                    <h2 className="font-display text-2xl md:text-3xl font-bold text-ink mt-1">{m.name}</h2>
                  </div>
                  <span className="text-[13px] text-muted shrink-0">
                    {shown.length} of {all.length}
                  </span>
                </div>
                {!shown.length && (
                  <Card>
                    <Empty icon="topics">No {moduleLabel(m)} topics match these filters.</Empty>
                  </Card>
                )}
                <div className="space-y-8">
                  {weeks.map((w) => {
                    const list = shown.filter((t) => (t.week || '—') === w)
                    return (
                      <div key={w}>
                        <p className="text-[12px] uppercase tracking-[0.09em] font-semibold text-subtle mb-3" data-reveal="">
                          Week {w}
                        </p>
                        <div className="grid lg:grid-cols-2 gap-3">
                          {list.map((t, i) => (
                            <TopicCard key={t.id} topic={t} papers={paperCount(t)} i={i} />
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
                <AddTopic module={m} />
              </section>
            )
          })}
      </div>
    </div>
  )
}

function TopicCard({ topic, papers, i }) {
  const { update, remove } = useStore()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(topic)
  const today = isoDate()

  if (editing) {
    return (
      <Card className="pop-in p-4 space-y-2.5 lg:col-span-2">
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
          <button onClick={() => window.confirm(`Delete "${topic.name}"?`) && remove('topics', topic.id)} className={`${btn.danger} ml-auto`}>
            <Icon name="trash" size={15} /> Delete
          </button>
        </div>
      </Card>
    )
  }

  return (
    <Card reveal i={i} glow className="p-4 sm:p-5 flex flex-col">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[15px] font-medium text-ink leading-snug">{topic.name}</p>
        <IconButton
          icon="pencil"
          label="Edit"
          size={15}
          className="-mr-2 -mt-1.5"
          onClick={() => {
            setDraft(topic)
            setEditing(true)
          }}
        />
      </div>
      <div className="flex flex-wrap items-center gap-1.5 mt-3">
        <Chip
          colour={COVERAGE_COLOURS[topic.notes_coverage]}
          onClick={() => update('topics', topic.id, { notes_coverage: next(COVERAGE, topic.notes_coverage) })}
          title="Notes coverage – tap to change"
        >
          Notes · {topic.notes_coverage}
        </Chip>
        <Chip
          colour={topic.confidence ? CONFIDENCE_COLOURS[topic.confidence] : 'gray'}
          onClick={() => update('topics', topic.id, { confidence: next(CONFIDENCE, topic.confidence ?? null) })}
          title="Confidence – tap to change"
        >
          {topic.confidence ? `Confidence · ${topic.confidence}` : 'Rate confidence'}
        </Chip>
        {papers >= 2 && (
          <Chip colour="orange" icon="star" title={`Appears in ${papers} past papers`}>
            {papers} papers
          </Chip>
        )}
        {papers === 1 && <span className="text-[12px] text-subtle ml-1">in 1 paper</span>}
      </div>
      {topic.gap_note && (
        <p className="text-[13px] text-muted mt-3 leading-relaxed bg-surface-2 border border-line rounded-xl px-3 py-2">{topic.gap_note}</p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mt-auto pt-4 text-[13px] text-muted">
        <label className="flex items-center gap-2 cursor-pointer" style={tone('emerald')}>
          <Checkbox checked={topic.practised} onChange={(v) => update('topics', topic.id, { practised: v })} label="Practised" size={20} />
          Practised
        </label>
        <span className="flex items-center gap-2">
          <Icon name="clock" size={14} className="text-subtle" />
          {topic.last_reviewed ? `Reviewed ${fmtDay(topic.last_reviewed, { weekday: false })}` : 'Not reviewed'}
          {topic.last_reviewed !== today && (
            <button onClick={() => update('topics', topic.id, { last_reviewed: today })} className="text-accent font-semibold cursor-pointer hover:underline">
              Today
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
      <button onClick={() => setOpen(true)} className="btn btn-ghost btn-sm mt-5 -ml-3">
        <Icon name="plus" size={15} /> Add a {moduleLabel(module)} topic
      </button>
    )
  return (
    <form onSubmit={add} className="pop-in flex flex-wrap gap-2 mt-5">
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Topic name" className={`${inputCls} flex-1 min-w-[12rem]`} />
      <input value={week} onChange={(e) => setWeek(e.target.value)} placeholder="Week" className={`${inputCls} w-24`} />
      <button className={btn.primary}>Add</button>
      <button type="button" onClick={() => setOpen(false)} className={btn.ghost}>
        Cancel
      </button>
    </form>
  )
}
