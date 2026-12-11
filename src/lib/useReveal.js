import { useEffect } from 'react'
import { prefersReducedMotion } from './motion.js'

/*
  Quiet entrance: anything marked [data-r] rises into place once, the first time it is
  seen. Children of a [data-r-group] stagger. CSS does the motion (site.css · "reveal");
  this only flips the class. Re-scans when the language changes (new nodes).
*/
export function useReveal(dep) {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll('[data-r]:not(.is-in)'))
    if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-in'))
      return
    }
    document.querySelectorAll('[data-r-group]').forEach((g) => {
      g.querySelectorAll(':scope [data-r]').forEach((el, i) => el.style.setProperty('--i', i))
    })
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          e.target.classList.add('is-in')
          io.unobserve(e.target)
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [dep])
}
