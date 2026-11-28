// Named colours with a dark-theme and light-theme shade.
export const PALETTE = {
  indigo: { dark: '#818cf8', light: '#4f46e5' },
  emerald: { dark: '#34d399', light: '#059669' },
  amber: { dark: '#fbbf24', light: '#b45309' },
  rose: { dark: '#fb7185', light: '#e11d48' },
  sky: { dark: '#38bdf8', light: '#0369a1' },
  violet: { dark: '#a78bfa', light: '#7c3aed' },
  red: { dark: '#f87171', light: '#dc2626' },
  teal: { dark: '#2dd4bf', light: '#0f766e' },
  orange: { dark: '#fb923c', light: '#c2410c' },
  gray: { dark: '#9ca3af', light: '#64748b' },
}

export function hex(name, theme = 'dark') {
  return (PALETTE[name] || PALETTE.gray)[theme === 'light' ? 'light' : 'dark']
}

/** Style that sets --c-dark / --c-light; children use the .tone-* classes from index.css. */
export function tone(name) {
  const p = PALETTE[name] || PALETTE.gray
  return { '--c-dark': p.dark, '--c-light': p.light }
}

export const PHASE_COLOURS = {
  'Term: wk 9–10': 'sky',
  'First pass': 'indigo',
  Christmas: 'rose',
  'Second pass + papers': 'violet',
  'Exam prep': 'amber',
  'Exam week': 'red',
  'CORE essay': 'teal',
}

export function phaseColour(phase) {
  return PHASE_COLOURS[phase] || 'gray'
}

export const COVERAGE_COLOURS = {
  Full: 'emerald',
  Partial: 'amber',
  Missing: 'red',
  'Not taught yet': 'gray',
}

export const CONFIDENCE_COLOURS = { Low: 'red', OK: 'amber', Strong: 'emerald' }

// Chart-mark shades for module colours, checked with the dataviz palette
// validator (dark + light). Every chart also labels modules by name.
const CHART = {
  indigo: { dark: '#7c83f5', light: '#4f46e5' },
  emerald: { dark: '#10a37a', light: '#059669' },
  amber: { dark: '#c98108', light: '#b8860b' },
  rose: { dark: '#ef4b6c', light: '#e11d48' },
}

export function chartHex(name, theme = 'dark') {
  return (CHART[name] || PALETTE[name] || PALETTE.gray)[theme === 'light' ? 'light' : 'dark']
}
