import { useEffect, useState } from 'react'
import { useStore } from '../data/store'
import { useTimer } from './Timer'
import { Card, ModuleChip, Checkbox, Icon, IconButton, Ring, PageHeader, SectionTitle, Chip, btn } from './ui'
import { SEED_INFO } from '../lib/seed'
import { isoDate, addDays, fmtDay, fmtDateTime, fmtClock, fmtMinutes, daysBetween, parseDate } from '../lib/dates'
import { phaseColour, tone } from '../lib/colors'
import { moduleLabel } from '../lib/examShift'
import { isRestText, examTarget } from '../lib/plan'
import { stagger } from '../lib/smooth'

function greeting(now) {
  const h = now.getHours()
  if (h < 5) return 'Up late'
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

/** Big countdown: number + unit, e.g. "5" "days" or "3" "hours". */
function splitCountdown(target, now) {
  const ms = new Date(target) - now
  if (ms <= 0) return { n: '0', unit: 'passed' }
  const hours = ms / 3600000
  if (hours < 1) return { n: String(Math.max(1, Math.round(ms / 60000))), unit: 'min' }
  if (hours < 24) return { n: String(Math.floor(hours)), unit: Math.floor(hours) === 1 ? 'hour' : 'hours' }
  const d = daysBetween(isoDate(now), isoDate(new Date(target)))
  return { n: String(d), unit: d === 1 ? 'day' : 'days' }
}

export default function Today({ onGo }) {
  const { data, index, setPlanDone, update, ensureDay } = useStore()
  const timer = useTimer()
  const [date, setDate] = useState(isoDate)
  const [now, setNow] = useState(() => new Date())
  const [showMissed, setShowMissed] = useState(false)
  const today = isoDate(now)

  // keep countdowns fresh and roll over at midnight
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60000)
    return () => clearInterval(id)
  }, [])

  const day = index.dayByDate.get(date)
  const sessions = day ? index.sessionsByDay.get(day.id) || [] : []
  const isRest = sessions.length === 0 || sessions.every((s) => isRestText(s.text))
  const doneCount = sessions.filter((s) => s.done).length

  const studiedMins = data.study_sessions
    .filter((s) => isoDate(new Date(s.started_at)) === date)
    .reduce((sum, s) => sum + s.duration_minutes, 0)

  const upcoming = data.assessments
    .filter((a) => a.kind !== 'exam' && a.status !== 'done' && a.due_at && new Date(a.due_at) >= now)
    .sort((a, b) => new Date(a.due_at) - new Date(b.due_at))
  const nextDeadline = upcoming[0]
  const thenDeadlines = upcoming.slice(1, 3)
  const examStart = SEED_INFO.examPeriod?.start

  const missed = index.days
    .filter((d) => d.date < today)
    .flatMap((d) => (index.sessionsByDay.get(d.id) || []).map((s) => ({ ...s, date: d.date })))
    .filter((s) => !s.done && !isRestText(s.text))

  async function moveToToday(s) {
    const target = await ensureDay(today)
    if (!target) return
    const slot = Math.max(0, ...(index.sessionsByDay.get(target.id) || []).map((x) => x.slot)) + 1
    update('plan_sessions', s.id, { day_id: target.id, slot })
  }

  const isToday = date === today
  const longDate = parseDate(date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  const nd = nextDeadline ? splitCountdown(nextDeadline.due_at, now) : null
  const ndModule = nextDeadline ? index.moduleById.get(nextDeadline.module_id) : null

  const summary = isRest
    ? 'A rest day. Properly switch off.'
    : `${sessions.length} session${sessions.length === 1 ? '' : 's'} planned · ${doneCount} done${studiedMins ? ` · ${fmtMinutes(studiedMins)} studied` : ''}`

  return (
    <div>
      <PageHeader
        eyebrow={
          <>
            {longDate}
            {day?.phase && (
              <span style={tone(phaseColour(day.phase))} className="tone-text">
                · {day.phase}
              </span>
            )}
          </>
        }
        title={isToday ? `${greeting(now)}.` : fmtDay(date)}
        subtitle={summary}
        actions={
          <>
            {!isToday && (
              <button onClick={() => setDate(today)} className={btn.small}>
                Back to today
              </button>
            )}
            <div className="flex items-center rounded-full border border-line bg-surface shadow-card p-0.5">
              <IconButton icon="left" label="Previous day" onClick={() => setDate(addDays(date, -1))} />
              <IconButton icon="right" label="Next day" onClick={() => setDate(addDays(date, 1))} />
            </div>
          </>
        }
      />

      {/* Countdowns */}
      <div className="grid gap-4 lg:grid-cols-5 mb-12">
        {nextDeadline && (
          <Card
            reveal
            glow
            lift
            as="button"
            onClick={() => onGo('deadlines')}
            className="lg:col-span-2 p-6 text-left cursor-pointer overflow-hidden"
            style={tone(ndModule?.colour || 'sky')}
          >
            <div
              className="absolute -right-16 -top-16 w-56 h-56 rounded-full pointer-events-none opacity-60"
              style={{ background: 'radial-gradient(circle, color-mix(in srgb, var(--c) 22%, transparent), transparent 70%)' }}
            />
            <p className="eyebrow plain text-muted! mb-4">Next deadline</p>
            <div className="flex items-end gap-2">
              <span className="font-display text-[4.2rem] leading-[0.9] font-bold tabular-nums tone-text">{nd.n}</span>
              <span className="font-display text-xl font-semibold text-muted mb-1.5">{nd.unit}</span>
            </div>
            <p className="font-display text-lg font-semibold text-ink mt-4 leading-snug">{nextDeadline.name}</p>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <ModuleChip module={ndModule} />
              <span className="text-[13px] text-muted">{fmtDateTime(nextDeadline.due_at)}</span>
              {nextDeadline.weight != null && <span className="text-[13px] text-muted">· {Math.round(nextDeadline.weight * 100)}%</span>}
            </div>
            {thenDeadlines.length > 0 && (
              <div className="mt-5 pt-4 border-t border-line space-y-1.5">
                {thenDeadlines.map((a) => (
                  <p key={a.id} className="text-[13px] text-muted flex justify-between gap-3">
                    <span className="truncate">
                      Then: {index.moduleById.get(a.module_id)?.key} {a.name}
                    </span>
                    <span className="shrink-0 tabular-nums">{splitCountdown(a.due_at, now).n}d</span>
                  </p>
                ))}
              </div>
            )}
          </Card>
        )}

        <div className="lg:col-span-3 grid grid-cols-3 gap-3 sm:gap-4">
          {index.exams.map((e, i) => {
            const target = examTarget(e)
            const days = target ? daysBetween(today, e.exam_date) : examStart ? daysBetween(today, examStart) : null
            return (
              <Card key={e.id} reveal i={i + 1} glow lift className="p-3.5 sm:p-5 flex flex-col justify-between gap-3" style={tone(e.module.colour)}>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="tone-dot w-2 h-2 rounded-full" />
                    <span className="text-[13px] font-semibold text-ink">
                      {moduleLabel(e.module)}
                      <span className="hidden sm:inline"> exam</span>
                    </span>
                  </div>
                  <p className="text-[12px] text-muted leading-snug">
                    {target
                      ? `${fmtDay(e.exam_date)}${e.start_time ? `, ${fmtClock(e.start_time)}` : ''}${e.room ? ` · ${e.room}` : ''}`
                      : '11–15 Jan · day TBC'}
                  </p>
                </div>
                <div>
                  <span className="font-display text-[2.1rem] sm:text-[2.6rem] leading-none font-bold tabular-nums tone-text">
                    {days == null ? '—' : days < 0 ? '✓' : days}
                  </span>
                  <span className="block text-[12px] text-muted mt-1">
                    {days == null ? '' : days < 0 ? 'done' : days === 0 ? 'today' : `day${days === 1 ? '' : 's'}`}
                    {days > 0 && !target && <span className="hidden sm:inline"> to exam week</span>}
                  </span>
                </div>
              </Card>
            )
          })}
        </div>
      </div>

      {/* Plan for the day */}
      <SectionTitle
        right={
          !isRest && (
            <div className="flex items-center gap-3">
              <span className="text-[13px] text-muted">
                {doneCount}/{sessions.length} done
              </span>
              <Ring value={sessions.length ? doneCount / sessions.length : 0} size={34} stroke={4} colour="emerald">
                {doneCount === sessions.length && sessions.length > 0 && <Icon name="check" size={14} strokeWidth={3} className="text-emerald-500" />}
              </Ring>
            </div>
          )
        }
      >
        {isToday ? "Today's plan" : 'Plan for this day'}
      </SectionTitle>

      {isRest ? (
        <Card reveal className="p-10 text-center overflow-hidden">
          <div className="mx-auto mb-4 w-14 h-14 rounded-2xl flex items-center justify-center" style={tone('emerald')}>
            <span className="tone-chip w-14 h-14 rounded-2xl flex items-center justify-center">
              <Icon name="leaf" size={26} />
            </span>
          </div>
          <p className="font-display text-2xl font-bold text-ink">Rest day</p>
          <p className="text-muted mt-2">{sessions.length ? 'Nothing to do – properly switch off.' : 'No sessions planned for this day.'}</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {sessions.map((s, i) => {
            const mod = s.module_id ? index.moduleById.get(s.module_id) : null
            const logged = index.minutesByPlanSession.get(s.id)
            const timingThis = timer.status !== 'idle' && timer.tag?.plan_session_id === s.id
            const action = timingThis ? (
              <button onClick={() => timer.setOpen(true)} className={btn.small}>
                <span className="w-2 h-2 rounded-full bg-emerald-500 pulse-dot" /> Timing
              </button>
            ) : (
              !s.done && (
                <button onClick={() => timer.start({ module_id: s.module_id, plan_session_id: s.id, label: s.text })} className={btn.start}>
                  <Icon name="play" size={13} /> Start
                </button>
              )
            )
            return (
              <Card
                key={s.id}
                reveal
                i={i}
                glow
                className={`tone-edge p-4 sm:p-5 flex items-start gap-4 transition-opacity duration-500 ${s.done ? 'opacity-60' : ''}`}
                style={tone(mod?.colour || 'gray')}
              >
                <div className="pt-0.5">
                  <Checkbox checked={s.done} onChange={(v) => setPlanDone(s, v)} label="Done" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`text-[15px] leading-snug transition-colors ${s.done ? 'line-through text-subtle' : 'text-ink font-medium'}`}>{s.text}</p>
                  <div className="flex items-center gap-2 mt-2.5 flex-wrap">
                    <ModuleChip module={mod} />
                    {logged > 0 && (
                      <span className="inline-flex items-center gap-1 text-[12px] text-muted">
                        <Icon name="clock" size={13} /> {fmtMinutes(logged)} logged
                      </span>
                    )}
                    <span className="ml-auto sm:hidden">{action}</span>
                  </div>
                </div>
                <div className="hidden sm:block">{action}</div>
              </Card>
            )
          })}
        </div>
      )}

      {isToday && missed.length > 0 && (
        <div className="mt-10" data-reveal="">
          <button onClick={() => setShowMissed((v) => !v)} className="btn btn-ghost btn-sm -ml-3">
            <Icon name={showMissed ? 'down' : 'right'} size={15} />
            {missed.length} unticked session{missed.length === 1 ? '' : 's'} from earlier days
          </button>
          {showMissed && (
            <div className="space-y-2 mt-3">
              {missed.map((s, i) => {
                const mod = s.module_id ? index.moduleById.get(s.module_id) : null
                return (
                  <div
                    key={s.id}
                    data-reveal=""
                    style={{ ...stagger(i, 40), ...tone(mod?.colour || 'gray') }}
                    className="flex items-start gap-3 card px-4 py-3"
                  >
                    <Checkbox checked={false} onChange={() => setPlanDone(s, true)} label="Done" size={22} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-ink leading-snug">{s.text}</p>
                      <p className="text-xs text-muted mt-1 flex items-center gap-2">
                        {fmtDay(s.date)} {mod && <Chip colour={mod.colour}>{moduleLabel(mod)}</Chip>}
                      </p>
                    </div>
                    <button onClick={() => moveToToday(s)} className={btn.small}>
                      Move to today
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
