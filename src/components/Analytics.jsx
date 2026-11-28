import { useStore } from '../data/store'
import { Card, PageTitle, Empty, Bar as ProgressBar, useTheme } from './ui'
import { paperScore } from '../lib/scores'
import { chartHex, tone } from '../lib/colors'
import { isoDate, addDays, mondayOf, fmtDay, fmtMinutes, parseDate } from '../lib/dates'
import { moduleLabel } from '../lib/examShift'
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
} from 'recharts'

const round1 = (n) => Math.round(n * 10) / 10

function ChartCard({ title, subtitle, children }) {
  return (
    <Card className="p-4">
      <h3 className="text-sm font-semibold text-gray-200">{title}</h3>
      {subtitle && <p className="text-xs text-gray-500 mt-0.5 mb-3">{subtitle}</p>}
      {!subtitle && <div className="mb-3" />}
      {children}
    </Card>
  )
}

function Stat({ label, value, sub }) {
  return (
    <Card className="p-4">
      <p className="text-[11px] uppercase tracking-wide text-gray-500 font-semibold">{label}</p>
      <p className="text-2xl font-bold text-white mt-1">{value}</p>
      {sub && <p className="text-xs text-gray-500 mt-0.5">{sub}</p>}
    </Card>
  )
}

export default function Analytics() {
  const { data, index } = useStore()
  const theme = useTheme()
  const ink = theme === 'light' ? '#64748b' : '#9ca3af'
  const grid = theme === 'light' ? '#e2e8f0' : '#1f2937'
  const tooltipStyle = {
    backgroundColor: theme === 'light' ? '#ffffff' : '#111827',
    border: `1px solid ${theme === 'light' ? '#e2e8f0' : '#374151'}`,
    borderRadius: 8,
    fontSize: 12,
    color: theme === 'light' ? '#334155' : '#e5e7eb',
  }
  const axis = { stroke: ink, fontSize: 11, tickLine: false, axisLine: false }

  const sessions = data.study_sessions
  const totalMins = sessions.reduce((s, x) => s + x.duration_minutes, 0)
  const today = isoDate()
  const weekAgo = addDays(today, -6)
  const last7 = sessions.filter((s) => isoDate(new Date(s.started_at)) >= weekAgo).reduce((s, x) => s + x.duration_minutes, 0)

  // hours per module vs exam weight
  const examWeight = new Map(index.exams.map((e) => [e.module_id, e.weight]))
  const hoursData = index.modules.map((m) => ({
    name: `${m.key}${examWeight.get(m.id) != null ? ` · exam ${Math.round(examWeight.get(m.id) * 100)}%` : ' · no exam'}`,
    hours: round1(sessions.filter((s) => s.module_id === m.id).reduce((a, s) => a + s.duration_minutes, 0) / 60),
    colour: chartHex(m.colour, theme),
  }))

  // weekly hours by module
  const weeks = new Map()
  for (const s of sessions) {
    const wk = mondayOf(isoDate(new Date(s.started_at)))
    if (!weeks.has(wk)) weeks.set(wk, {})
    const k = index.moduleById.get(s.module_id)?.key || 'General'
    weeks.get(wk)[k] = (weeks.get(wk)[k] || 0) + s.duration_minutes
  }
  const weekKeys = [...weeks.keys()].sort()
  const weeklyData = weekKeys.map((wk) => {
    const row = { week: fmtDay(wk, { weekday: false }) }
    for (const [k, v] of Object.entries(weeks.get(wk))) row[k] = round1(v / 60)
    return row
  })
  const weeklySeries = [
    ...index.modules.filter((m) => sessions.some((s) => s.module_id === m.id)).map((m) => ({ key: m.key, colour: chartHex(m.colour, theme) })),
    ...(sessions.some((s) => !s.module_id) ? [{ key: 'General', colour: theme === 'light' ? '#94a3b8' : '#6b7280' }] : []),
  ]

  // paper scores over time
  const scored = data.past_papers
    .map((p) => ({ p, s: paperScore(index.questionsByPaper.get(p.id) || []) }))
    .filter((x) => x.s.pct != null)
  const paperModules = index.modules.filter((m) => scored.some((x) => x.p.module_id === m.id))
  const scoreData = scored
    .map(({ p, s }) => ({
      t: parseDate(p.attempted_on || isoDate(new Date(p.created_at))).getTime(),
      [index.moduleById.get(p.module_id).key]: Math.round(s.pct * 100),
      paper: p.title,
    }))
    .sort((a, b) => a.t - b.t)

  // marks lost by topic (split evenly where a question covers several topics)
  const lost = new Map()
  for (const q of data.paper_questions) {
    if (q.marks_scored == null || q.marks_available == null) continue
    const l = Number(q.marks_available) - Number(q.marks_scored)
    const topics = index.topicIdsByQuestion.get(q.id) || []
    if (l <= 0 || !topics.length) continue
    for (const t of topics) lost.set(t, (lost.get(t) || 0) + l / topics.length)
  }
  const lostData = [...lost.entries()]
    .map(([id, v]) => {
      const t = index.topicById.get(id)
      const m = t && index.moduleById.get(t.module_id)
      return t && { name: `${m?.key} · ${t.name.length > 34 ? t.name.slice(0, 32) + '…' : t.name}`, full: t.name, lost: round1(v), colour: chartHex(m?.colour, theme) }
    })
    .filter(Boolean)
    .sort((a, b) => b.lost - a.lost)
    .slice(0, 12)

  const topicModules = index.modules.filter((m) => data.topics.some((t) => t.module_id === m.id))
  const avgScore = scored.length ? Math.round((scored.reduce((a, x) => a + x.s.pct, 0) / scored.length) * 100) : null

  return (
    <div>
      <PageTitle>Analytics</PageTitle>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Stat label="Total studied" value={fmtMinutes(totalMins)} sub={`${sessions.length} sessions`} />
        <Stat label="Last 7 days" value={fmtMinutes(last7)} />
        <Stat label="Papers marked" value={`${scored.length}/${data.past_papers.length}`} />
        <Stat label="Average paper" value={avgScore != null ? `${avgScore}%` : '—'} sub="on questions marked" />
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <ChartCard title="Hours per module" subtitle="Next to how much of each module the exam is worth">
          {totalMins === 0 ? (
            <Empty>No study sessions logged yet.</Empty>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={hoursData} layout="vertical" margin={{ left: 8, right: 16 }}>
                <CartesianGrid horizontal={false} stroke={grid} />
                <XAxis type="number" {...axis} unit="h" />
                <YAxis type="category" dataKey="name" width={120} {...axis} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: grid, opacity: 0.4 }} formatter={(v) => [`${v} h`, 'Studied']} />
                <Bar dataKey="hours" radius={[0, 4, 4, 0]} barSize={18}>
                  {hoursData.map((d) => (
                    <Cell key={d.name} fill={d.colour} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Topic readiness" subtitle="Share of topics with full notes, and rated Strong">
          <div className="space-y-4">
            {topicModules.map((m) => {
              const all = data.topics.filter((t) => t.module_id === m.id)
              const full = all.filter((t) => t.notes_coverage === 'Full').length / all.length
              const strong = all.filter((t) => t.confidence === 'Strong').length / all.length
              return (
                <div key={m.id} style={tone(m.colour)}>
                  <p className="tone-text text-sm font-semibold mb-1.5">
                    {moduleLabel(m)} <span className="text-xs text-gray-500 font-normal">· {all.length} topics</span>
                  </p>
                  <div className="grid grid-cols-2 gap-4">
                    <ProgressBar value={full} colour="emerald" label="Notes full" />
                    <ProgressBar value={strong} colour={m.colour} label="Rated Strong" />
                  </div>
                </div>
              )
            })}
          </div>
        </ChartCard>

        <ChartCard title="Study hours per week" subtitle="Weeks start on Monday">
          {weeklyData.length === 0 ? (
            <Empty>No study sessions logged yet.</Empty>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={weeklyData} margin={{ right: 8 }}>
                <CartesianGrid vertical={false} stroke={grid} />
                <XAxis dataKey="week" {...axis} />
                <YAxis {...axis} unit="h" width={36} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: grid, opacity: 0.4 }} formatter={(v, n) => [`${v} h`, n]} />
                <Legend wrapperStyle={{ fontSize: 11, color: ink }} iconType="circle" iconSize={8} />
                {weeklySeries.map((s, i) => (
                  <Bar
                    key={s.key}
                    dataKey={s.key}
                    stackId="h"
                    fill={s.colour}
                    stroke={theme === 'light' ? '#ffffff' : '#111827'}
                    strokeWidth={1}
                    radius={i === weeklySeries.length - 1 ? [4, 4, 0, 0] : 0}
                    barSize={22}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Past-paper scores over time" subtitle="% of marks on the questions you marked">
          {scoreData.length === 0 ? (
            <Empty>Enter marks for a past paper's questions to see this.</Empty>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={scoreData} margin={{ right: 16 }}>
                <CartesianGrid vertical={false} stroke={grid} />
                <XAxis
                  dataKey="t"
                  type="number"
                  scale="time"
                  domain={['dataMin - 86400000', 'dataMax + 86400000']}
                  tickFormatter={(t) => fmtDay(isoDate(new Date(t)), { weekday: false })}
                  {...axis}
                />
                <YAxis domain={[0, 100]} unit="%" width={40} {...axis} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  labelFormatter={(t, p) => `${fmtDay(isoDate(new Date(t)))}${p?.[0]?.payload?.paper ? ` – ${p[0].payload.paper}` : ''}`}
                  formatter={(v, n) => [`${v}%`, n]}
                />
                <Legend wrapperStyle={{ fontSize: 11, color: ink }} iconType="circle" iconSize={8} />
                {paperModules.map((m) => (
                  <Line
                    key={m.id}
                    dataKey={m.key}
                    stroke={chartHex(m.colour, theme)}
                    strokeWidth={2}
                    dot={{ r: 4, strokeWidth: 2, fill: chartHex(m.colour, theme) }}
                    connectNulls
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <div className="lg:col-span-2">
          <ChartCard title="Marks lost by topic" subtitle="Your weakest topics from past papers. Where a question covers several topics, its lost marks are split evenly.">
            {lostData.length === 0 ? (
              <Empty>Enter per-question marks on the Past papers tab to see where marks are lost.</Empty>
            ) : (
              <ResponsiveContainer width="100%" height={Math.max(160, lostData.length * 30 + 30)}>
                <BarChart data={lostData} layout="vertical" margin={{ left: 8, right: 16 }}>
                  <CartesianGrid horizontal={false} stroke={grid} />
                  <XAxis type="number" {...axis} />
                  <YAxis type="category" dataKey="name" width={230} {...axis} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    cursor={{ fill: grid, opacity: 0.4 }}
                    labelFormatter={(_, p) => p?.[0]?.payload?.full}
                    formatter={(v) => [`${v} marks`, 'Lost']}
                  />
                  <Bar dataKey="lost" radius={[0, 4, 4, 0]} barSize={16}>
                    {lostData.map((d) => (
                      <Cell key={d.name} fill={d.colour} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>
        </div>
      </div>
    </div>
  )
}
