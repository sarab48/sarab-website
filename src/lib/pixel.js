/*
  Meta Pixel — ON since 2026-12-05 (the ID lives in config.js, SITE.metaPixelId; empty = off).

  What it does when it is on: tells Meta that someone opened the page, tapped WhatsApp, or
  sent the "check your date" form — so Meta can (1) show ads again to people who visited,
  (2) look for more people like the ones who wrote to us, (3) report which ad led to it.

  Guard rails:
  - Nothing loads until the visitor says OK in the small notice (components/CookieNote.jsx).
    "No thanks" is remembered and nothing is ever loaded for that visitor.
  - Only on the real domain — never from localhost or a preview address, so a review or a
    test can't feed junk into the owner's Meta account.
  - No names, phone numbers or form contents are sent. Only the event name. That also relies
    on "Automatic advanced matching" staying OFF for this pixel in Meta Events Manager (it is
    off — checked 2026-12-05). If it is ever switched on there, Meta reads the form fields
    itself, and the privacy page (public/privacy.html) has to say so.
  - Independent of the office: /api/hit and /api/book work exactly the same with or without it.
*/
import { SITE } from '../config.js'

const KEY = 'sarab-consent' // 'yes' | 'no'
const LIVE_HOST = /(^|\.)sarabaibooth\.com$/i

const read = () => { try { return localStorage.getItem(KEY) } catch { return null } }
const dnt = () => navigator.doNotTrack === '1' || window.doNotTrack === '1'

// VITE_PIXEL_TEST=1 exists only for the automated check (_vv2.mjs), which blocks the
// request to Meta in the test browser.
const hostOk = () => LIVE_HOST.test(location.hostname) || import.meta.env.VITE_PIXEL_TEST === '1'

export const pixelConfigured = () => Boolean(SITE.metaPixelId) && hostOk() && !dnt()

// Should the notice be shown? Only when a pixel exists and the visitor hasn't answered yet.
export const needsAnswer = () => pixelConfigured() && read() === null

let loaded = false

function load() {
  if (loaded || !pixelConfigured()) return
  loaded = true

  // Meta's standard loader, written out: a queue named fbq + their script tag.
  const fbq = function () {
    fbq.callMethod ? fbq.callMethod.apply(fbq, arguments) : fbq.queue.push(arguments)
  }
  fbq.push = fbq
  fbq.loaded = true
  fbq.version = '2.0'
  fbq.queue = []
  window.fbq = fbq
  if (!window._fbq) window._fbq = fbq
  const s = document.createElement('script')
  s.async = true
  s.src = 'https://connect.facebook.net/en_US/fbevents.js'
  document.head.appendChild(s)

  fbq('init', SITE.metaPixelId)
  fbq('track', 'PageView')

  // A tap on any WhatsApp button = "Contact".
  addEventListener('click', (e) => {
    if (e.target.closest?.('a[href*="wa.me"]')) fbq('track', 'Contact')
  }, true)
}

// Called once at start-up: loads only for visitors who already said OK.
export function initPixel() {
  if (read() === 'yes') load()
}

export function answer(ok) {
  try { localStorage.setItem(KEY, ok ? 'yes' : 'no') } catch { /* storage blocked — ask again next visit */ }
  if (ok) load()
}

// e.g. pixelTrack('Lead') after the form is sent. Does nothing while the pixel is off.
export function pixelTrack(name) {
  if (loaded && window.fbq) window.fbq('track', name)
}
