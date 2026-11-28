export function paperScore(questions) {
  const marked = questions.filter((q) => q.marks_scored != null && q.marks_available != null)
  const scored = marked.reduce((s, q) => s + Number(q.marks_scored), 0)
  const avail = marked.reduce((s, q) => s + Number(q.marks_available), 0)
  return { scored, avail, pct: avail ? scored / avail : null, count: marked.length }
}
