// The starting data in /seed, bundled into the site at build time.
import modules from '../../seed/modules.json'
import topics from '../../seed/topics.json'
import plan from '../../seed/plan.json'
import pastPapers from '../../seed/past_papers.json'

export const SEED = {
  modules: modules.modules,
  topics: topics.topics,
  days: plan.days,
  papers: pastPapers.papers,
}

export const SEED_INFO = {
  exported: modules.exported,
  examPeriod: modules.exam_period,
  portal: pastPapers.portal,
}
