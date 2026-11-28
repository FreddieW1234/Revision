import { useState } from 'react'
import { useStore } from '../data/store'
import { Card, Chip, Checkbox, PageTitle, Empty, btn, inputCls } from './ui'
import { tone } from '../lib/colors'
import { isoDate, fmtDay, fmtMinutes } from '../lib/dates'
import { SEED_INFO } from '../lib/seed'
import { paperScore } from '../lib/scores'

const STATUS_COLOURS = { 'not started': 'gray', attempted: 'amber', marked: 'emerald' }

const num = (v) => (Number.isInteger(Number(v)) ? String(Number(v)) : Number(v).toFixed(2).replace(/0$/, ''))

export default function PastPapers() {
  const { data, index } = useStore()
  const modules = index.modules.filter((m) => data.past_papers.some((p) => p.module_id === m.id))

  return (
    <div>
      <PageTitle>Past papers</PageTitle>
      <Card className="p-4 mb-6 text-xs text-gray-400 leading-relaxed">
        Papers open on the Warwick exam-papers portal, which needs your Warwick sign-in.{' '}
        <span className="text-amber-400">No mark schemes are published</span>, so mark your answers with Claude, then enter
        the marks for each question here.
        {SEED_INFO.portal && (
          <>
            {' '}
            <a href={SEED_INFO.portal} target="_blank" rel="noreferrer" className="text-indigo-400 underline">
              Open the portal ↗
            </a>
          </>
        )}
      </Card>

      {!modules.length && <Empty>No past papers yet.</Empty>}
      <div className="space-y-8">
        {modules.map((m) => (
          <section key={m.id} style={tone(m.colour)}>
            <h3 className="tone-text text-lg font-bold mb-3">
              {m.key} <span className="text-sm text-gray-400 font-medium">{m.name}</span>
            </h3>
            <div className="space-y-2">
              {data.past_papers
                .filter((p) => p.module_id === m.id)
                .sort((a, b) => b.year - a.year || a.code.localeCompare(b.code))
                .map((p) => (
                  <PaperCard key={p.id} paper={p} module={m} />
                ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}

function PaperCard({ paper, module }) {
  const { index, update } = useStore()
  const [open, setOpen] = useState(false)
  const questions = index.questionsByPaper.get(paper.id) || []
  const score = paperScore(questions)

  return (
    <Card className="overflow-hidden">
      <button onClick={() => setOpen((o) => !o)} className="w-full text-left px-4 py-3 flex items-start gap-3 cursor-pointer">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-white leading-snug">{paper.title}</p>
          <div className="flex flex-wrap items-center gap-2 mt-1.5">
            <Chip colour={STATUS_COLOURS[paper.status]}>{paper.status}</Chip>
            {paper.code !== module.code && <Chip colour="gray">{paper.code}</Chip>}
            <span className="text-xs text-gray-500">
              {questions.length ? `${questions.length} questions` : 'No breakdown yet'}
              {paper.attempted_on && ` · ${fmtDay(paper.attempted_on)}`}
              {paper.minutes_taken && ` · ${fmtMinutes(paper.minutes_taken)}${paper.timed ? ' timed' : ''}`}
            </span>
          </div>
        </div>
        <div className="text-right shrink-0">
          {score.pct != null ? (
            <>
              <p className="tone-text text-xl font-bold">{Math.round(score.pct * 100)}%</p>
              <p className="text-[11px] text-gray-500">
                {num(score.scored)}/{num(score.avail)}
              </p>
            </>
          ) : (
            <span className="text-gray-600 text-sm">{open ? '▾' : '▸'}</span>
          )}
        </div>
      </button>

      {open && (
        <div className="border-t border-gray-800 px-4 py-4 space-y-4">
          <div className="flex flex-wrap gap-x-4 gap-y-2 items-center text-xs text-gray-400">
            {paper.url && (
              <a href={paper.url} target="_blank" rel="noreferrer" className={`${btn.small} text-indigo-400`}>
                Open paper ↗
              </a>
            )}
            {paper.rubric && <span className="flex-1 min-w-[12rem]">Rubric: {paper.rubric}</span>}
          </div>

          <div className="flex flex-wrap gap-3 items-center">
            <select value={paper.status} onChange={(e) => update('past_papers', paper.id, { status: e.target.value })} className={`${inputCls} cursor-pointer`}>
              {Object.keys(STATUS_COLOURS).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <label className="text-xs text-gray-400 flex items-center gap-1.5">
              Attempted
              <input
                type="date"
                value={paper.attempted_on || ''}
                onChange={(e) => update('past_papers', paper.id, { attempted_on: e.target.value || null })}
                className={inputCls}
              />
            </label>
            <label className="text-xs text-gray-400 flex items-center gap-1.5">
              Time taken (mins)
              <input
                type="number"
                min="1"
                defaultValue={paper.minutes_taken || ''}
                onBlur={(e) => {
                  const v = e.target.value ? Math.round(Number(e.target.value)) : null
                  if (v !== paper.minutes_taken) update('past_papers', paper.id, { minutes_taken: v && v > 0 ? v : null })
                }}
                className={`${inputCls} w-20`}
              />
            </label>
            <label className="text-xs text-gray-400 flex items-center gap-1.5 cursor-pointer">
              <Checkbox checked={paper.timed} onChange={(v) => update('past_papers', paper.id, { timed: v })} label="Timed" />
              Timed
            </label>
          </div>

          {questions.length > 0 && (
            <div className="space-y-2">
              {questions.map((q) => (
                <QuestionRow key={q.id} q={q} paper={paper} module={module} />
              ))}
              <p className="text-xs text-gray-500">
                Total on the {score.count} question{score.count === 1 ? '' : 's'} marked so far:{' '}
                <span className="text-gray-200 font-semibold">
                  {num(score.scored)}/{num(score.avail)}
                  {score.pct != null && ` (${Math.round(score.pct * 100)}%)`}
                </span>
                . Leave questions you skipped (e.g. the "2 of 3" choices) blank.
              </p>
            </div>
          )}
          <AddQuestion paper={paper} module={module} nextPosition={questions.length} />

          <textarea
            defaultValue={paper.note || ''}
            onBlur={(e) => e.target.value !== (paper.note || '') && update('past_papers', paper.id, { note: e.target.value.trim() || null })}
            placeholder="Notes on this paper (what went wrong, what to redo)…"
            rows={2}
            className={`${inputCls} w-full`}
          />
        </div>
      )}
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
    <div className="bg-gray-800/50 rounded-lg px-3 py-2.5 flex items-start gap-3">
      <div className="w-12 shrink-0">
        <p className="text-sm font-bold text-white">{q.label}</p>
        <p className="text-[11px] text-gray-500">/{q.marks_available != null ? num(q.marks_available) : '?'}</p>
      </div>
      <div className="flex-1 min-w-0">
        {q.description && <p className="text-xs text-gray-300 leading-relaxed">{q.description}</p>}
        <div className="flex flex-wrap gap-1 mt-1.5">
          {topicIds.map((id) => {
            const t = index.topicById.get(id)
            return t ? (
              <Chip key={id} colour={module.colour} title={t.name}>
                {t.name.length > 28 ? t.name.slice(0, 26) + '…' : t.name}
              </Chip>
            ) : null
          })}
          <button onClick={() => setEditing(true)} className="text-[11px] text-gray-500 hover:text-gray-300 cursor-pointer px-1">
            edit
          </button>
        </div>
      </div>
      <div className="shrink-0 text-right">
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
          className={`${inputCls} w-16 text-center`}
        />
        {lost > 0 && <p className="text-[11px] text-red-400 mt-0.5">−{num(lost)}</p>}
      </div>
    </div>
  )
}

function TopicPicker({ module, selected, onChange }) {
  const { data } = useStore()
  const topics = data.topics.filter((t) => t.module_id === module.id)
  return (
    <div className="max-h-48 overflow-y-auto bg-gray-800 border border-gray-700 rounded-lg p-2 space-y-1">
      {topics.map((t) => (
        <label key={t.id} className="flex items-start gap-2 text-xs text-gray-300 cursor-pointer">
          <input
            type="checkbox"
            checked={selected.includes(t.id)}
            onChange={(e) => onChange(e.target.checked ? [...selected, t.id] : selected.filter((x) => x !== t.id))}
            className="mt-0.5"
          />
          <span>
            <span className="text-gray-500">wk {t.week}</span> {t.name}
          </span>
        </label>
      ))}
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
    <div className="bg-gray-800/50 rounded-lg p-3 space-y-2">
      <div className="flex gap-2">
        <input value={label} onChange={(e) => setLabel(e.target.value)} className={`${inputCls} w-20`} aria-label="Label" />
        <input type="number" min="0" step="0.25" value={marks} onChange={(e) => setMarks(e.target.value)} placeholder="Marks" className={`${inputCls} w-24`} />
        <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="What the question asks" className={`${inputCls} flex-1`} />
      </div>
      <p className="text-xs text-gray-400">Topics this question tests:</p>
      <TopicPicker module={module} selected={topics} onChange={setTopics} />
      <div className="flex gap-2">
        <button onClick={save} className={btn.primary}>
          Save
        </button>
        <button onClick={onClose} className={btn.ghost}>
          Cancel
        </button>
        <button onClick={() => window.confirm(`Delete question ${q.label}?`) && remove('paper_questions', q.id)} className={`${btn.danger} ml-auto`}>
          Delete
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

  async function add() {
    if (!label.trim() || existing.includes(label.trim())) return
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
      <button onClick={() => setOpen(true)} className="text-xs text-gray-500 hover:text-gray-300 cursor-pointer">
        + Add a question
      </button>
    )
  return (
    <div className="bg-gray-800/50 rounded-lg p-3 space-y-2">
      <div className="flex gap-2">
        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Q1" className={`${inputCls} w-20`} />
        <input type="number" min="0" step="0.25" value={marks} onChange={(e) => setMarks(e.target.value)} placeholder="Marks" className={`${inputCls} w-24`} />
        <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="What the question asks" className={`${inputCls} flex-1`} />
      </div>
      <TopicPicker module={module} selected={topics} onChange={setTopics} />
      {existing.includes(label.trim()) && <p className="text-xs text-red-400">This paper already has a {label.trim()}.</p>}
      <div className="flex gap-2">
        <button onClick={add} disabled={!label.trim() || existing.includes(label.trim())} className={btn.primary}>
          Add question
        </button>
        <button onClick={() => setOpen(false)} className={btn.ghost}>
          Done
        </button>
      </div>
    </div>
  )
}
