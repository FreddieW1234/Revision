// Date helpers. Plan/topic dates are plain 'YYYY-MM-DD' strings in local time;
// deadlines are full timestamps.

export const pad = (n) => String(n).padStart(2, '0')

export function isoDate(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function parseDate(s) {
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(s, n) {
  const d = parseDate(s)
  d.setDate(d.getDate() + n)
  return isoDate(d)
}

/** Whole calendar days from a to b (both 'YYYY-MM-DD'). */
export function daysBetween(a, b) {
  return Math.round((parseDate(b) - parseDate(a)) / 86400000)
}

export function mondayOf(s) {
  const d = parseDate(s)
  const day = d.getDay()
  d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day))
  return isoDate(d)
}

export function fmtDay(s, { weekday = true, year = false } = {}) {
  if (!s) return ''
  return parseDate(s).toLocaleDateString('en-GB', {
    weekday: weekday ? 'short' : undefined,
    day: 'numeric',
    month: 'short',
    year: year ? 'numeric' : undefined,
  })
}

export function fmtTime(ts) {
  return new Date(ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

export function fmtDateTime(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  return `${fmtDay(isoDate(d))}, ${fmtTime(d)}`
}

/** '14:00:00' → '14:00' */
export function fmtClock(t) {
  return t ? String(t).slice(0, 5) : ''
}

export function fmtMinutes(minutes) {
  const m = Math.round(minutes || 0)
  const h = Math.floor(m / 60)
  const r = m % 60
  if (h === 0) return `${r}m`
  if (r === 0) return `${h}h`
  return `${h}h ${r}m`
}

function londonOffsetMinutes(utcMs) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(new Date(utcMs))
  const g = (t) => Number(parts.find((p) => p.type === t).value)
  const asUtc = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'))
  return (asUtc - utcMs) / 60000
}

/** '2026-12-14T12:00' (UK wall-clock time) → ISO timestamp. Strings with an offset pass through. */
export function londonToISO(s) {
  if (!s) return null
  if (/([zZ]|[+-]\d\d:?\d\d)$/.test(s)) return new Date(s).toISOString()
  const [d, t = '00:00'] = s.split('T')
  const [y, m, dd] = d.split('-').map(Number)
  const [hh, mi] = t.split(':').map(Number)
  const guess = Date.UTC(y, m - 1, dd, hh, mi)
  return new Date(guess - londonOffsetMinutes(guess) * 60000).toISOString()
}

/** Countdown text from now to a timestamp/date. */
export function countdown(target, now = new Date()) {
  const ms = new Date(target) - now
  if (ms < 0) return 'passed'
  const hours = ms / 3600000
  if (hours < 24) return hours < 1 ? `${Math.max(1, Math.round(ms / 60000))} min` : `${Math.floor(hours)} h`
  const days = daysBetween(isoDate(now), isoDate(new Date(target)))
  return `${days} day${days === 1 ? '' : 's'}`
}
