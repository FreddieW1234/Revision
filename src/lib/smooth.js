// Premium feel: Lenis smooth scrolling, scroll-reveal for [data-reveal]
// elements, background glow drift, and a cursor-tracked glow on .card-glow.
// Everything respects prefers-reduced-motion.
import Lenis from 'lenis'

let lenis = null
let started = false
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const easeOutExpo = (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t))

export function initSmooth() {
  if (started) return
  started = true

  if (!reduceMotion()) {
    lenis = new Lenis({ lerp: 0.14, wheelMultiplier: 1, smoothWheel: true })
    const raf = (t) => {
      lenis.raf(t)
      requestAnimationFrame(raf)
    }
    requestAnimationFrame(raf)
  }

  // background glow drift
  const root = document.documentElement
  const onScroll = () => root.style.setProperty('--sy', String(Math.round(window.scrollY)))
  if (lenis) lenis.on('scroll', onScroll)
  else window.addEventListener('scroll', onScroll, { passive: true })

  initReveal()
  initGlow()
}

function initReveal() {
  if (!('IntersectionObserver' in window)) return
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        e.target.setAttribute('data-in', '')
        io.unobserve(e.target)
      }
    },
    { rootMargin: '0px 0px -6% 0px', threshold: 0.01 }
  )
  const scan = (node) => {
    if (node.matches?.('[data-reveal]:not([data-in])')) io.observe(node)
    node.querySelectorAll?.('[data-reveal]:not([data-in])').forEach((el) => io.observe(el))
  }
  scan(document.body)
  new MutationObserver((muts) => {
    for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1) scan(n)
  }).observe(document.body, { childList: true, subtree: true })
}

function initGlow() {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches || reduceMotion()) return
  document.addEventListener(
    'pointermove',
    (e) => {
      const card = e.target.closest?.('.card-glow')
      if (!card) return
      const r = card.getBoundingClientRect()
      card.style.setProperty('--mx', `${e.clientX - r.left}px`)
      card.style.setProperty('--my', `${e.clientY - r.top}px`)
    },
    { passive: true }
  )
}

/** Jump to the top (used when switching tabs). Runs again after the next paint, once the new tab has rendered. */
export function scrollToTop() {
  const run = () => {
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true })
    window.scrollTo(0, 0)
  }
  run()
  requestAnimationFrame(() => requestAnimationFrame(run))
}

export function scrollToEl(el, offset = -96) {
  if (!el) return
  if (lenis) lenis.scrollTo(el, { offset, duration: 1.2, easing: easeOutExpo })
  else {
    const top = el.getBoundingClientRect().top + window.scrollY + offset
    window.scrollTo({ top, behavior: reduceMotion() ? 'auto' : 'smooth' })
  }
}

/** Pause smooth scrolling while a full-screen overlay is open. */
export function lockScroll(locked) {
  if (lenis) locked ? lenis.stop() : lenis.start()
  document.documentElement.style.overflow = locked ? 'hidden' : ''
}

/** Index-based stagger delay for [data-reveal] lists (capped so long lists don't lag). */
export const stagger = (i, step = 45, max = 7) => ({ '--d': `${Math.min(i, max) * step}ms` })
