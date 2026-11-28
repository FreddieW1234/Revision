import { useEffect, useState } from 'react'
import { useStore } from '../data/store'
import { useTimer } from './Timer'
import { Card, Chip, ModuleChip, Checkbox, btn } from './ui'
import { SEED_INFO } from '../lib/seed'
import { isoDate, addDays, fmtDay, fmtDateTime, fmtClock, fmtMinutes, countdown, daysBetween } from '../lib/dates'
import { phaseColour, tone } from '../lib/colors'
import { moduleLabel } from '../lib/examShift'
import { isRestText, examTarget } from '../lib/plan'


export default function Today({ onGo }) {
  const { data, index, setPlanDone, update, ensureDay } = useStore()
  const timer = useTimer()
  const [date, setDate] = useState(isoDate)
  const [now, setNow] = useState(() => new Date())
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
  const examStart = SEED_INFO.examPeriod?.start

  // unticked sessions from earlier days
  const missed = index.days
    .filter((d) => d.date < today)
    .flatMap((d) => (index.sessionsByDay.get(d.id) || []).map((s) => ({ ...s, date: d.date })))
    .filter((s) => !s.done && !isRestText(s.text))
  const [showMissed, setShowMissed] = useState(false)

  async function moveToToday(s) {
    const target = await ensureDay(today)
    if (!target) return
    const slot = Math.max(0, ...(index.sessionsByDay.get(target.id) || []).map((x) => x.slot)) + 1
    update('plan_sessions', s.id, { day_id: target.id, slot })
  }

  return (
    <div>
      {/* Date header */}
      <div className="flex items-center justify-between gap-2 mb-5">
        <div>
          <h2 className="text-2xl font-bold text-white">{date === today ? 'Today' : fmtDay(date)}</h2>
          <p className="text-sm text-gray-400">
            {fmtDay(date, { year: true })}
            {day?.phase && (
              <>
                {' · '}
                <span style={tone(phaseColour(day.phase))} className="tone-text font-medium">
                  {day.phase}
                </span>
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {date !== today && (
            <button onClick={() => setDate(today)} className={btn.small}>
              Today
            </button>
          )}
          <button onClick={() => setDate(addDays(date, -1))} className={`${btn.ghost} px-3`} aria-label="Previous day">
            ‹
          </button>
          <button onClick={() => setDate(addDays(date, 1))} className={`${btn.ghost} px-3`} aria-label="Next day">
            ›
          </button>
        </div>
      </div>

      {/* Countdowns */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {nextDeadline && (
          <button onClick={() => onGo('deadlines')} className="text-left col-span-2 lg:col-span-1 cursor-pointer">
            <Card className="p-4 h-full" style={tone(index.moduleById.get(nextDeadline.module_id)?.colour)}>
              <p className="text-[11px] uppercase tracking-wide text-gray-500 font-semibold mb-1">Next deadline</p>
              <p className="tone-text text-2xl font-bold">{countdown(nextDeadline.due_at, now)}</p>
              <p className="text-sm text-white mt-1 leading-snug">
                {index.moduleById.get(nextDeadline.module_id)?.key} · {nextDeadline.name}
              </p>
              <p className="text-xs text-gray-500 mt-0.5">
                {fmtDateTime(nextDeadline.due_at)}
                {nextDeadline.weight != null && ` · ${Math.round(nextDeadline.weight * 100)}%`}
              </p>
            </Card>
          </button>
        )}
        {index.exams.map((e) => {
          const target = examTarget(e)
          const tbc = !target
          const days = target ? daysBetween(today, e.exam_date) : examStart ? daysBetween(today, examStart) : null
          return (
            <Card key={e.id} className="p-4" style={tone(e.module.colour)}>
              <p className="text-[11px] uppercase tracking-wide text-gray-500 font-semibold mb-1">
                {moduleLabel(e.module)} exam
              </p>
              <p className="tone-text text-2xl font-bold">
                {days == null ? '—' : days < 0 ? 'Done' : days === 0 ? 'Today' : `${days} day${days === 1 ? '' : 's'}`}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {tbc
                  ? 'Exam week 11–15 Jan · day TBC'
                  : `${fmtDay(e.exam_date)}${e.start_time ? `, ${fmtClock(e.start_time)}` : ''}${e.room ? ` · ${e.room}` : ''}`}
              </p>
            </Card>
          )
        })}
      </div>

      {/* Sessions */}
      <div className="flex items-baseline justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-300">
          {date === today ? "Today's plan" : 'Plan'}
          {!isRest && (
            <span className="text-gray-500 font-normal">
              {' '}
              · {doneCount}/{sessions.length} done
            </span>
          )}
        </h3>
        {studiedMins > 0 && <span className="text-xs text-gray-400">Studied {fmtMinutes(studiedMins)}</span>}
      </div>

      {isRest ? (
        <Card className="p-6 text-center">
          <p className="text-3xl mb-2">🌿</p>
          <p className="text-white font-semibold">Rest day</p>
          <p className="text-sm text-gray-400 mt-1">
            {sessions.length ? 'Nothing planned – properly switch off.' : 'No sessions planned for this day.'}
          </p>
        </Card>
      ) : (
        <div className="space-y-2">
          {sessions.map((s) => {
            const mod = s.module_id ? index.moduleById.get(s.module_id) : null
            const logged = index.minutesByPlanSession.get(s.id)
            const timingThis = timer.status !== 'idle' && timer.tag?.plan_session_id === s.id
            return (
              <Card key={s.id} className="px-4 py-3 flex items-start gap-3" style={tone(mod?.colour || 'gray')}>
                <div className="pt-0.5">
                  <Checkbox
                    checked={s.done}
                    colour={mod?.colour || 'emerald'}
                    onChange={(v) => setPlanDone(s, v)}
                    label="Done"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`text-sm leading-snug ${s.done ? 'line-through text-gray-500' : 'text-white'}`}>
                    {s.text}
                  </p>
                  <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                    <ModuleChip module={mod} />
                    {logged > 0 && <span className="text-xs text-gray-400">⏱ {fmtMinutes(logged)} logged</span>}
                  </div>
                </div>
                {timingThis ? (
                  <button onClick={() => timer.setOpen(true)} className={btn.small}>
                    Timer
                  </button>
                ) : (
                  !s.done && (
                    <button
                      onClick={() =>
                        timer.start({
                          module_id: s.module_id,
                          plan_session_id: s.id,
                          label: s.text,
                        })
                      }
                      className={btn.start}
                    >
                      Start
                    </button>
                  )
                )}
              </Card>
            )
          })}
        </div>
      )}

      {date === today && missed.length > 0 && (
        <div className="mt-6">
          <button onClick={() => setShowMissed((v) => !v)} className="text-sm text-amber-400 cursor-pointer">
            {showMissed ? '▾' : '▸'} {missed.length} unticked session{missed.length === 1 ? '' : 's'} from earlier days
          </button>
          {showMissed && (
            <div className="space-y-2 mt-3">
              {missed.map((s) => {
                const mod = s.module_id ? index.moduleById.get(s.module_id) : null
                return (
                  <div key={s.id} className="flex items-start gap-3 bg-gray-900 border border-gray-800 rounded-lg px-3 py-2">
                    <Checkbox checked={false} colour={mod?.colour || 'emerald'} onChange={() => setPlanDone(s, true)} label="Done" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-200 leading-snug">{s.text}</p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {fmtDay(s.date)} {mod && <Chip colour={mod.colour}>{mod.key}</Chip>}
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
