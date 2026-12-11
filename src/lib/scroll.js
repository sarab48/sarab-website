import { useEffect } from 'react'
import Lenis from 'lenis'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { prefersReducedMotion } from './motion.js'

gsap.registerPlugin(ScrollTrigger)

let lenis = null

const headerOffset = () =>
  -1 * (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 64) + 1

// Glide to a section (used by every in-page link). Falls back to native scrolling.
export function scrollToId(id) {
  const el = typeof id === 'string' ? document.getElementById(id.replace(/^#/, '')) : id
  if (!el) return
  if (lenis) lenis.scrollTo(el, { offset: headerOffset(), duration: 1.25 })
  else {
    const y = el.getBoundingClientRect().top + window.scrollY + headerOffset()
    window.scrollTo({ top: y, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }
}

/*
  Weighted smooth scroll (Lenis) driven by GSAP's ticker and kept in sync with
  ScrollTrigger. Touch devices keep their native momentum. Skipped under reduced motion.
  Also makes every <a href="#section"> glide, and honours a #hash in the opening link
  (so "sarabaibooth.com/#styles" sent on WhatsApp lands on the styles).
*/
export function useSmoothScroll() {
  useEffect(() => {
    const reduce = prefersReducedMotion()
    let raf
    if (!reduce) {
      lenis = new Lenis({
        duration: 1.05,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
      })
      lenis.on('scroll', ScrollTrigger.update)
      raf = (time) => lenis.raf(time * 1000)
      gsap.ticker.add(raf)
      gsap.ticker.lagSmoothing(0)
    }

    const onClick = (e) => {
      const a = e.target.closest?.('a[href^="#"]')
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return
      const id = a.getAttribute('href').slice(1)
      if (!id || !document.getElementById(id)) return
      e.preventDefault()
      scrollToId(id)
      history.replaceState(null, '', `#${id}`)
    }
    document.addEventListener('click', onClick)

    // Opening link carried a #hash → land there once layout (fonts, images) has settled.
    let t1
    if (location.hash.length > 1) {
      t1 = setTimeout(() => scrollToId(location.hash), 450)
    }

    return () => {
      document.removeEventListener('click', onClick)
      clearTimeout(t1)
      if (raf) gsap.ticker.remove(raf)
      lenis?.destroy()
      lenis = null
    }
  }, [])
}
