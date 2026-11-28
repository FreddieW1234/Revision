import { useState } from 'react'
import { useStore } from '../data/store'
import { Card, Chip, Checkbox, PageHeader, Empty, Ring, Icon, Segmented, btn, inputCls } from './ui'
import { tone } from '../lib/colors'
import { isoDate, fmtDay, fmtMinutes } from '../lib/dates'
import { SEED_INFO } from '../lib/seed'
import { paperScore } from '../lib/scores'
import { moduleLabel } from '../lib/examShift'

const STATUS_COLOURS = { 'not started': 'gray', attempted: 'amber', marked: 'emerald' }

const num = (v) => (Number.isInteger(Number(v)) ? String(Number(v)) : Number(v).toFixed(2).replace(/0$/, ''))

export default function PastPapers() {
  const { data, index } = useStore()
  const modules = index.modules.filter((m) => data.past_papers.some((p) => p.module_id === m.id))
  const marked = data.past_papers.filter((p) => paperScore(index.questionsByPaper.get(p.id) || []).pct != null).length

  return (
    <div>
      <PageHeader
        eyebrow={`${data.past_papers.length} papers · ${marked} with marks`}
        title="Past papers"
        subtitle="Open a paper on the Warwick portal, do it (timed if you can), mark it with Claude, then enter your marks for each question."
        actions={
          SEED_INFO.portal && (
            <a href={SEED_INFO.portal} target="_blank" rel="noreferrer" className={btn.secondary}>
              Exam papers portal <Icon name="external" size={15} />
            </a>
          )
        }
      />

      <Card reveal className="p-4 mb-10 flex items-start gap-3" style={tone('amber')}>
        <span className="tone-chip w-8 h-8 rounded-xl flex items-center justify-center shrink-0">
          <Icon name="sparkle" size={16} />
        </span>
        <p className="text-[14px] text-muted leading-relaxed">
          <span className="text-ink font-semibold">No mark schemes are published</span>, and the portal needs your Warwick sign-in.
          Mark your answers with Claude, then type the marks in below. Leave out questions you skipped (e.g. the "2 of 3" choices).
        </p>
      </Card>

      {!modules.length && <Empty icon="papers">No past papers yet.</Empty>}
      <div className="space-y-14">
        {modules.map((m) => (
          <section key={m.id} style={tone(m.colour)}>
            <div className="mb-5" data-reveal="">
              <p className="eyebrow plain tone-text!">{m.code}</p>
              <h2 className="font-display text-2xl md:text-3xl font-bold text-ink mt-1">{m.name}</h2>
            </div>
            <div className="space-y-3">
              {data.past_papers
                .filter((p) => p.module_id === m.id)
                .sort((a, b) => b.year - a.year || a.code.localeCompare(b.code))
                .map((p, i) => (
                  <PaperCard key={p.id} paper={p} module={m} i={i} />
                ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}

function PaperCard({ paper, module, i }) {
  const { index, update } = useStore()
  const [open, setOpen] = useState(false)
  const questions = index.questionsByPaper.get(paper.id) || []
  const score = paperScore(questions)
  const subtitle = paper.title.replace(/^.*?–\s*/, '')

  return (
    <Card reveal i={i} glow className="overflow-hidden" style={tone(module.colour)}>
      <button onClick={() => setOpen((o) => !o)} className="w-full text-left p-4 sm:p-5 flex items-center gap-4 cursor-pointer">
        <div className="tone-soft border border-line rounded-2xl w-[68px] h-[68px] shrink-0 flex flex-col items-center justify-center">
          <span className="font-display text-xl font-bold text-ink leading-none">{paper.year}</span>
          <span className="text-[10.5px] text-muted mt-1 font-medium">{paper.code}</span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[15px] font-semibold text-ink leading-snug">{subtitle}</p>
          <div className="flex flex-wrap items-center gap-2 mt-1.5">
            <Chip colour={STATUS_COLOURS[paper.status]}>{paper.status}</Chip>
            <span className="text-[12.5px] text-muted">
              {questions.length ? `${questions.length} questions` : 'No breakdown yet'}
              {paper.attempted_on && ` · ${fmtDay(paper.attempted_on, { weekday: false })}`}
              {paper.minutes_taken && ` · ${fmtMinutes(paper.minutes_taken)}${paper.timed ? ' timed' : ''}`}
            </span>
          </div>
        </div>
        {score.pct != null ? (
          <Ring value={score.pct} size={58} stroke={5} colour={module.colour}>
            <span className="font-display text-[14px] font-bold text-ink tabular-nums">{Math.round(score.pct * 100)}%</span>
          </Ring>
        ) : (
          <Icon name="down" size={18} className={`text-subtle transition-transform duration-500 ${open ? 'rotate-180' : ''}`} />
        )}
      </button>

      <div className={`grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(.22,1,.36,1)] ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="overflow-hidden">
          <div className="border-t border-line px-4 sm:px-5 py-5 space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              {paper.url && (
                <a href={paper.url} target="_blank" rel="noreferrer" className={btn.primary + ' btn-sm'}>
                  Open paper <Icon name="external" size={14} />
                </a>
              )}
              <Segmented
                value={paper.status}
                onChange={(s) => update('past_papers', paper.id, { status: s })}
                options={Object.keys(STATUS_COLOURS).map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }))}
              />
            </div>
            {paper.rubric && (
              <p className="text-[13px] text-muted">
                <span className="text-ink font-semibold">Rubric</span> · {paper.rubric}
              </p>
            )}

            <div className="flex flex-wrap gap-3 items-center">
              <label className="text-[13px] text-muted flex items-center gap-2">
                Attempted
                <input
                  type="date"
                  value={paper.attempted_on || ''}
                  onChange={(e) => update('past_papers', paper.id, { attempted_on: e.target.value || null })}
                  className={inputCls}
                />
              </label>
              <label className="text-[13px] text-muted flex items-center gap-2">
                Minutes taken
                <input
                  type="number"
                  min="1"
                  defaultValue={paper.minutes_taken || ''}
                  onBlur={(e) => {
                    const v = e.target.value ? Math.round(Number(e.target.value)) : null
                    if (v !== paper.minutes_taken) update('past_papers', paper.id, { minutes_taken: v && v > 0 ? v : null })
                  }}
                  className={`${inputCls} w-24`}
                />
              </label>
              <label className="text-[13px] text-muted flex items-center gap-2 cursor-pointer">
                <Checkbox checked={paper.timed} onChange={(v) => update('past_papers', paper.id, { timed: v })} label="Timed" size={22} />
                Timed
              </label>
            </div>

            {questions.length > 0 && (
              <div className="space-y-2">
                {questions.map((q) => (
                  <QuestionRow key={q.id} q={q} paper={paper} module={module} />
                ))}
                <div className="flex items-center justify-between gap-3 pt-2 text-[13px] text-muted">
                  <span>
                    {score.count} of {questions.length} questions marked
                  </span>
                  <span className="font-display text-base font-bold text-ink tabular-nums">
                    {num(score.scored)}/{num(score.avail)}
                    {score.pct != null && <span className="tone-text ml-2">{Math.round(score.pct * 100)}%</span>}
                  </span>
                </div>
              </div>
            )}
            <AddQuestion paper={paper} module={module} nextPosition={questions.length} />

            <textarea
              defaultValue={paper.note || ''}
              onBlur={(e) => e.target.value !== (paper.note || '') && update('past_papers', paper.id, { note: e.target.value.trim() || null })}
              placeholder="Notes on this paper – what went wrong, what to redo…"
              rows={2}
              className={`${inputCls} w-full`}
            />
          </div>
        </div>
      </div>
    </Card>
  )
}

function QuestionRow({ q, paper, module }) {
  const { index, update } = useStore()
  const [editing, setEditing] = useState(false)
  const topicIds = index.topicIdsByQuestion.get(q.id) || []

  async function setScore(raw) {
    const v = raw === '' ? null : Number(raw)
    if (v != null && (Number.isNaN(v) || v < 0)) return
    if (v === (q.marks_scored == null ? null : Number(q.marks_scored))) return
    await update('paper_questions', q.id, { marks_scored: v })
    if (v != null && paper.status === 'not started')
      update('past_papers', paper.id, { status: 'attempted', attempted_on: paper.attempted_on || isoDate() })
  }

  if (editing) return <QuestionEditor q={q} topicIds={topicIds} module={module} onClose={() => setEditing(false)} />

  const lost = q.marks_scored != null && q.marks_available != null ? Number(q.marks_available) - Number(q.marks_scored) : null
  return (
    <div className="rounded-2xl bg-surface-2 border border-line px-3.5 py-3 flex items-start gap-3">
      <span className="tone-chip rounded-xl min-w-11 h-9 px-2 flex items-center justify-center font-display text-[13px] font-bold shrink-0">
        {q.label}
      </span>
      <div className="flex-1 min-w-0">
        {q.description && <p className="text-[13.5px] text-ink leading-relaxed">{q.description}</p>}
        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
          {topicIds.map((id) => {
            const t = index.topicById.get(id)
            return t ? (
              <span key={id} title={t.name} className="text-[11.5px] text-muted bg-surface border border-line rounded-full px-2 py-0.5">
                {t.name.length > 30 ? t.name.slice(0, 28) + '…' : t.name}
              </span>
            ) : null
          })}
          <button onClick={() => setEditing(true)} className="text-[11.5px] text-subtle hover:text-accent cursor-pointer px-1 inline-flex items-center gap-1">
            <Icon name="pencil" size={11} /> edit
          </button>
        </div>
      </div>
      <div className="shrink-0 text-right">
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="0.5"
            max={q.marks_available ?? undefined}
            defaultValue={q.marks_scored ?? ''}
            key={`${q.id}-${q.marks_scored}`}
            onBlur={(e) => setScore(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
            placeholder="–"
            aria-label={`Marks scored on ${q.label}`}
            className={`${inputCls} w-16 text-center font-semibold`}
          />
          <span className="text-[13px] text-muted w-9 text-left">/{q.marks_available != null ? num(q.marks_available) : '?'}</span>
        </div>
        {lost > 0 && <p className="text-[11.5px] text-red-500 mt-1 font-medium">−{num(lost)} lost</p>}
      </div>
    </div>
  )
}

function TopicPicker({ module, selected, onChange }) {
  const { data } = useStore()
  const topics = data.topics.filter((t) => t.module_id === module.id)
  return (
    <div data-lenis-prevent className="scroll-thin max-h-56 overflow-y-auto bg-surface border border-line-strong rounded-xl p-2 space-y-0.5">
      {topics.map((t) => {
        const on = selected.includes(t.id)
        return (
          <label
            key={t.id}
            className={`flex items-start gap-2.5 text-[13px] cursor-pointer rounded-lg px-2 py-1.5 transition-colors ${on ? 'bg-accent-soft text-ink' : 'text-muted hover:bg-surface-3'}`}
          >
            <input
              type="checkbox"
              checked={on}
              onChange={(e) => onChange(e.target.checked ? [...selected, t.id] : selected.filter((x) => x !== t.id))}
              className="mt-0.5 accent-[var(--accent)]"
            />
            <span>
              <span className="text-subtle">wk {t.week}</span> {t.name}
            </span>
          </label>
        )
      })}
    </div>
  )
}

function QuestionEditor({ q, topicIds, module, onClose }) {
  const { update, remove, setQuestionTopics } = useStore()
  const [label, setLabel] = useState(q.label)
  const [marks, setMarks] = useState(q.marks_available ?? '')
  const [desc, setDesc] = useState(q.description || '')
  const [topics, setTopics] = useState(topicIds)

  async function save() {
    await update('paper_questions', q.id, {
      label: label.trim() || q.label,
      marks_available: marks === '' ? null : Number(marks),
      description: desc.trim() || null,
    })
    await setQuestionTopics(q.id, topics)
    onClose()
  }

  return (
    <div className="pop-in rounded-2xl bg-surface-2 border border-line p-3.5 space-y-2.5">
      <div className="flex flex-wrap gap-2">
        <input value={label} onChange={(e) => setLabel(e.target.value)} className={`${inputCls} w-20`} aria-label="Label" />
        <input type="number" min="0" step="0.25" value={marks} onChange={(e) => setMarks(e.target.value)} placeholder="Marks" className={`${inputCls} w-24`} />
        <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="What the question asks" className={`${inputCls} flex-1 min-w-[12rem]`} />
      </div>
      <p className="text-[13px] text-muted">Topics this question tests</p>
      <TopicPicker module={module} selected={topics} onChange={setTopics} />
      <div className="flex gap-2">
        <button onClick={save} className={btn.primary}>
          Save
        </button>
        <button onClick={onClose} className={btn.ghost}>
          Cancel
        </button>
        <button onClick={() => window.confirm(`Delete question ${q.label}?`) && remove('paper_questions', q.id)} className={`${btn.danger} ml-auto`}>
          <Icon name="trash" size={15} /> Delete
        </button>
      </div>
    </div>
  )
}

function AddQuestion({ paper, module, nextPosition }) {
  const { insert, setQuestionTopics, index } = useStore()
  const [open, setOpen] = useState(false)
  const [label, setLabel] = useState('')
  const [marks, setMarks] = useState('')
  const [desc, setDesc] = useState('')
  const [topics, setTopics] = useState([])
  const existing = (index.questionsByPaper.get(paper.id) || []).map((q) => q.label)
  const dup = existing.includes(label.trim())

  async function add() {
    if (!label.trim() || dup) return
    const row = await insert('paper_questions', {
      paper_id: paper.id,
      position: nextPosition,
      label: label.trim(),
      marks_available: marks === '' ? null : Number(marks),
      marks_scored: null,
      description: desc.trim() || null,
      note: null,
    })
    if (row && topics.length) await setQuestionTopics(row.id, topics)
    setLabel('')
    setMarks('')
    setDesc('')
    setTopics([])
  }

  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="btn btn-ghost btn-sm -ml-3">
        <Icon name="plus" size={15} /> Add a question
      </button>
    )
  return (
    <div className="pop-in rounded-2xl bg-surface-2 border border-line p-3.5 space-y-2.5">
      <div className="flex flex-wrap gap-2">
        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Q1" className={`${inputCls} w-20`} />
        <input type="number" min="0" step="0.25" value={marks} onChange={(e) => setMarks(e.target.value)} placeholder="Marks" className={`${inputCls} w-24`} />
        <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="What the question asks" className={`${inputCls} flex-1 min-w-[12rem]`} />
      </div>
      <TopicPicker module={module} selected={topics} onChange={setTopics} />
      {dup && <p className="text-[13px] text-red-500">This paper already has a {label.trim()}.</p>}
      <div className="flex gap-2">
        <button onClick={add} disabled={!label.trim() || dup} className={btn.primary}>
          Add question
        </button>
        <button onClick={() => setOpen(false)} className={btn.ghost}>
          Done
        </button>
      </div>
      <p className="text-[12px] text-subtle">Tip: {moduleLabel(module)} questions you add here count towards high-priority topics.</p>
    </div>
  )
}
