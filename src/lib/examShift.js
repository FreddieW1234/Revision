// "Shift exam week": once exam dates are known, rewrite the placeholder plan
// rows ("your 1st exam", "Exam week – fill in …") with real module names.
// Works from each session's saved `template`, so it can be re-run safely
// whenever the dates change.
import { addDays, fmtDay, fmtClock, daysBetween } from './dates'

const ORDINALS = { '1st': 0, '2nd': 1, '3rd': 2 }

export function moduleLabel(m) {
  return m.key === 'ST' ? 'Stats' : m.key
}

function aliases(m) {
  return [m.key, moduleLabel(m), m.code].filter(Boolean).map((s) => s.toLowerCase())
}

/** "(FM: Jan 2026 · Stats: Jan 2025 · FA: IB1460 …)" → { fm: 'Jan 2026', stats: 'Jan 2025', fa: 'IB1460 …' } */
function parseSegments(paren) {
  const segs = {}
  for (const part of paren.split('·')) {
    const m = part.match(/^\s*([A-Za-z0-9]+):\s*(.+?)\s*$/)
    if (m) segs[m[1].toLowerCase()] = m[2]
  }
  return segs
}

function pickSegment(segs, mod) {
  for (const a of aliases(mod)) if (segs[a]) return segs[a]
  return null
}

/**
 * @param exams   [{ module, exam_date, start_time, room }] – module is the modules row
 * @param days    plan_days rows
 * @param sessions plan_sessions rows
 * @param coreModule optional modules row used once all exams are over
 * @returns [{ id, text, module_id }] patches for sessions whose text changes
 */
export function planExamShift({ exams, days, sessions, coreModule }) {
  const ordered = exams
    .filter((e) => e.exam_date)
    .sort((a, b) => (a.exam_date + (a.start_time || '')).localeCompare(b.exam_date + (b.start_time || '')))
  const dayDate = new Map(days.map((d) => [d.id, String(d.date).slice(0, 10)]))
  const templated = sessions
    .filter((s) => s.template && dayDate.has(s.day_id))
    .sort((a, b) => dayDate.get(a.day_id).localeCompare(dayDate.get(b.day_id)) || a.slot - b.slot)

  const patches = []
  let lastSegs = null

  for (const s of templated) {
    const date = dayDate.get(s.day_id)
    const tpl = s.template
    let text = tpl
    let moduleId = s.module_id

    const ord = tpl.match(/your (1st|2nd|3rd) exam/i)
    if (ord) {
      const paren = tpl.match(/\(([^()]*)\)\s*$/)
      const segs = paren && paren[1].includes(':') ? parseSegments(paren[1]) : null
      if (segs) lastSegs = segs
      const exam = ordered[ORDINALS[ord[1].toLowerCase()]]
      if (!exam) continue // not enough exam dates yet – leave the placeholder
      const mod = exam.module
      text = tpl.replace(ord[0], `${moduleLabel(mod)} (${ord[1]} exam, ${fmtDay(exam.exam_date)})`)
      if (paren) {
        const seg = segs ? pickSegment(segs, mod) : /same papers as above/i.test(paren[1]) && lastSegs ? pickSegment(lastSegs, mod) : null
        if (seg) text = text.replace(/\s*\(([^()]*)\)\s*$/, ` – ${seg}`)
      }
      moduleId = mod.id
    } else if (/^Exam week/i.test(tpl) || /^Day before each exam/i.test(tpl)) {
      if (!ordered.length) continue
      const today = ordered.filter((e) => e.exam_date === date)
      const tomorrow = ordered.find((e) => e.exam_date === addDays(date, 1))
      const next = ordered.find((e) => e.exam_date > date)
      if (/^Exam week/i.test(tpl)) {
        if (today.length) {
          const e = today[0]
          const extra = [fmtClock(e.start_time), e.room].filter(Boolean).join(', ')
          text = `EXAM: ${moduleLabel(e.module)} – ${e.module.name}${extra ? ` (${extra})` : ''}`
          if (today.length > 1) text += ` + ${today.slice(1).map((x) => moduleLabel(x.module)).join(', ')}`
          moduleId = e.module.id
        } else if (next) {
          const gap = daysBetween(date, next.exam_date)
          text = `Revise for ${moduleLabel(next.module)} (exam ${fmtDay(next.exam_date)}${gap === 1 ? ', tomorrow' : ''})`
          moduleId = next.module.id
        } else {
          text = 'Exams done – CORE essay + inquiry log'
          moduleId = coreModule ? coreModule.id : null
        }
      } else {
        if (tomorrow) {
          text = `Day before ${moduleLabel(tomorrow.module)}: redo a few past-paper Qs + formula review only`
          moduleId = tomorrow.module.id
        } else if (next) {
          text = `${moduleLabel(next.module)}: past-paper Qs on your weakest topics`
          moduleId = next.module.id
        } else {
          text = 'Rest'
          moduleId = null
        }
      }
    } else {
      continue
    }

    if (text !== s.text || moduleId !== s.module_id) patches.push({ id: s.id, text, module_id: moduleId })
  }
  return patches
}
