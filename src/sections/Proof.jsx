import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../i18n/I18nProvider.jsx'
import { PAIRS } from '../data/media.js'
import { easeInOut, prefersReducedMotion } from '../lib/motion.js'
import Compare from '../components/Compare.jsx'
import { Ornament } from '../components/Icons.jsx'

// A short guided sweep (0.5 → mostly-before → mostly-after → 0.5) that teaches the drag.
function playSweep(cmp, cancelled) {
  const keys = [[0.5, 0.1, 520], [0.1, 0.9, 1250], [0.9, 0.5, 760]]
  let k = 0
  let t0 = performance.now()
  const step = (now) => {
    if (cancelled() || !cmp.current) return
    const [a, b, d] = keys[k]
    const u = Math.min(1, (now - t0) / d)
    cmp.current.set(a + (b - a) * easeInOut(u))
    if (u >= 1) { k += 1; t0 = now; if (k >= keys.length) return }
    requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}

export default function Proof() {
  const { t } = useI18n()
  const [i, setI] = useState(0)
  const cmp = useRef(null)
  const stage = useRef(null)
  const grabbed = useRef(false)
  const run = useRef(0)
  const seen = useRef(false)
  const pair = PAIRS[i]

  const sweep = () => {
    if (prefersReducedMotion()) return
    grabbed.current = false
    const id = ++run.current
    playSweep(cmp, () => grabbed.current || run.current !== id)
  }

  // First time the stage is seen, and each time another photo is picked.
  useEffect(() => {
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || seen.current) return
        seen.current = true
        sweep()
        io.disconnect()
      },
      { threshold: 0.45 },
    )
    if (stage.current) io.observe(stage.current)
    return () => io.disconnect()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (seen.current) sweep() }, [i]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="proof sec sec--tint" id="proof">
      <div className="wrap proof__grid">
        <div className="proof__text">
          <p className="kicker" data-r>{t('proof.kicker')}</p>
          <h2 className="h2" data-r>{t('proof.title')}</h2>
          <p className="lead" data-r>{t('proof.body')}</p>

          <div className="thumbs" role="group" aria-label={t('proof.pick')} data-r>
            {PAIRS.map((p, n) => (
              <button
                key={p.id}
                type="button"
                className={'thumb' + (n === i ? ' is-active' : '')}
                aria-pressed={n === i}
                aria-label={t('proof.pairAlt', { n: n + 1 })}
                onClick={() => setI(n)}
              >
                <img src={p.afterSm} alt="" width="640" height="960" loading="lazy" decoding="async" />
              </button>
            ))}
          </div>
          <p className="proof__note" data-r>{t('proof.note')}</p>
        </div>

        <div className="proof__stage" ref={stage} data-r>
          <Compare
            key={pair.id}
            ref={cmp}
            pair={pair}
            initial={0.5}
            sizes="(max-width: 900px) 88vw, 520px"
            labels={{ before: t('hero.before'), after: t('hero.after'), beforeAlt: t('hero.before'), afterAlt: t('hero.after') }}
            sliderLabel={t('hero.dragHint')}
            onGrab={() => { grabbed.current = true }}
          />
        </div>
      </div>

      <div className="proof__caption wrap" data-r>
        <Ornament />
        <p>{t('proof.caption')}</p>
      </div>
    </section>
  )
}
