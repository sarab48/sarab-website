/*
  Anonymous, cookie-less usage beacon + ad attribution capture (POST /api/hit).
  Same contract, storage keys and event types as the current site, so the office's
  الزوار tab and the Meta lead attribution keep working with no backend change:
    types: view · scroll · wa · submit · time · section · form_start · reel
  - Respects Do Not Track (sends nothing).
  - Session id lives in sessionStorage only — it dies with the tab.
  - Captures utm_* + fbclid once per visit; the booking form attaches attribution()
    so ad leads are credited automatically.
*/

import { SITE } from '../config.js'

const ATTR_KEY = 'sarab-attr'
const SID_KEY = 'sarab-sid'

// Nothing is sent for a visitor who set Do Not Track — nor from the private review copy,
// which has no office behind it (and whose visits are not customers).
const dnt = () => SITE.preview || navigator.doNotTrack === '1' || window.doNotTrack === '1'

export function attribution() {
  try { return JSON.parse(sessionStorage.getItem(ATTR_KEY) || '{}') } catch { return {} }
}

function captureAttribution() {
  try {
    const q = new URLSearchParams(location.search)
    const prev = attribution()
    const a = {
      us: q.get('utm_source') || prev.us || '',
      um: q.get('utm_medium') || prev.um || '',
      uc: q.get('utm_campaign') || prev.uc || '',
      f: q.has('fbclid') || prev.f ? 1 : 0,
      r: prev.r || (document.referrer ? new URL(document.referrer).hostname : ''),
    }
    sessionStorage.setItem(ATTR_KEY, JSON.stringify(a))
  } catch { /* storage may be blocked — fine */ }
}

function vid() {
  try {
    let v = localStorage.getItem('sarab-vid')
    if (!v) {
      v = Math.random().toString(36).slice(2) + Date.now().toString(36)
      localStorage.setItem('sarab-vid', v)
    }
    return v
  } catch { return '' }
}

function sid() {
  try {
    let v = sessionStorage.getItem(SID_KEY)
    if (!v) {
      v = Math.random().toString(36).slice(2) + Date.now().toString(36)
      sessionStorage.setItem(SID_KEY, v)
    }
    return v
  } catch { return '' }
}

export function hit(t, v, x) {
  if (dnt()) return
  const a = attribution()
  const body = JSON.stringify({
    t, v, x,
    s: sid(),
    vi: vid(), // pseudonymous first-party id — counts returning visitors, identifies no one
    l: document.documentElement.lang || '',
    d: matchMedia('(pointer:coarse)').matches ? 'mobile' : 'desktop',
    r: a.r || '', us: a.us || '', um: a.um || '', uc: a.uc || '', f: a.f ? 1 : 0,
  })
  try {
    const sent = navigator.sendBeacon?.('/api/hit', new Blob([body], { type: 'application/json' }))
    if (!sent) fetch('/api/hit', { method: 'POST', body, keepalive: true }).catch(() => {})
  } catch { /* analytics must never break the page */ }
}

export function initAnalytics() {
  if (dnt()) return
  captureAttribution()
  hit('view')

  // scroll depth milestones (once each)
  const marks = [25, 50, 75, 100]
  let raf = 0
  const onScroll = () => {
    if (raf) return
    raf = requestAnimationFrame(() => {
      raf = 0
      const h = document.documentElement
      const depth = Math.min(100, Math.round(((h.scrollTop + innerHeight) / h.scrollHeight) * 100))
      while (marks.length && depth >= marks[0]) hit('scroll', marks.shift())
      if (!marks.length) removeEventListener('scroll', onScroll)
    })
  }
  addEventListener('scroll', onScroll, { passive: true })

  // Sections reached (once per visit each) — the story-level funnel. `proof`, `reels`
  // and `book` keep the names the office already labels; the new ones show by their key.
  const SECTIONS = {
    how: '#how', proof: '#proof', why: '#why', styles: '#styles',
    reels: '#reels', words: '#words', package: '#package', faq: '#faq', book: '#book',
  }
  const seen = new Set()
  const io = new IntersectionObserver((es) => {
    for (const e of es) {
      if (!e.isIntersecting) continue
      const name = e.target.dataset.secname
      if (!seen.has(name)) { seen.add(name); hit('section', undefined, name) }
    }
  }, { threshold: 0.25 })
  const attach = () => {
    for (const [name, sel] of Object.entries(SECTIONS)) {
      const el = document.querySelector(sel)
      if (el && !el.dataset.secname) { el.dataset.secname = name; io.observe(el) }
    }
  }
  attach()
  setTimeout(attach, 3000) // React sections mount after first paint

  // WhatsApp taps anywhere on the page; data-wa says which button (hero, sticky, package…).
  addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href*="wa.me"]')
    if (a) hit('wa', undefined, a.dataset.wa || undefined)
  }, true)

  // visible time, flushed when the page goes away
  let vis = 0
  let t0 = document.visibilityState === 'visible' ? Date.now() : 0
  addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') t0 = Date.now()
    else if (t0) { vis += Date.now() - t0; t0 = 0 }
  })
  addEventListener('pagehide', () => {
    if (t0) vis += Date.now() - t0
    if (vis > 500) hit('time', Math.round(vis / 1000))
  })
}
