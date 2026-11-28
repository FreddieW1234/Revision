import { fmtClock } from './dates'

export const isRestText = (t) => /^(off|rest)\b/i.test(String(t).trim())

export function examTarget(exam) {
  if (!exam.exam_date) return null
  return new Date(`${exam.exam_date}T${exam.start_time ? fmtClock(exam.start_time) : '09:00'}`)
}
