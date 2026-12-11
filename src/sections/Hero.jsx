import { useCallback, useEffect, useRef, useState } from 'react'
import { useI18n } from '../i18n/I18nProvider.jsx'
import { useOccasion, HERO_OCCASIONS, ROTATION } from '../lib/occasion.jsx'
import { waFor } from '../lib/wa.js'
import { easeInOut, prefersReducedMotion } from '../lib/motion.js'
import { HERO_PAIRS } from '../data/media.js'
import { FACTS } from '../data/facts.js'
import { SITE } from '../config.js'
import Compare from '../components/Compare.jsx'
import { ArrowIcon, WhatsAppIcon } from '../components/Icons.jsx'

const SIZES = '(max-width: 900px) 68vw, 430px'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const preload = (pair) =>
  Promise.all(
    [[pair.before, pair.beforeSm], [pair.after, pair.afterSm]].map(([lg, sm]) => {
      const img = new Image()
      img.sizes = SIZES
      img.srcset = `${sm} 640w, ${lg} 1080w`
      img.src = lg
      return img.decode ? img.decode().catch(() => {}) : Promise.resolve()
    }),
  )
// where on the timeline a given sweep position sits (inverse of easeInOut)
const unEase = (p) => (p < 0.5 ? Math.cbrt(p / 4) : 1 - Math.cbrt(2 * (1 - p)) / 2)

/*
  The product, shown before a word is read: a real snapshot from a real hall, a gold line
  passes over it, and the same guests are standing in a studio scene — then the print lands
  beside them. It loops through four portraits; grab the line and it is yours to drag.
*/
function Stage({ onCycle }) {
  const { t } = useI18n()
  const cmp = useRef(null)
  const wrap = useRef(null)
  const [idx, setIdx] = useState(0)
  const [printOn, setPrintOn] = useState(false)
  const [fading, setFading] = useState(false)
  const st = useRef({ auto: true, resumeAt: 0, visible: true })
  const pair = HERO_PAIRS[idx]

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { st.current.visible = e.isIntersecting }, { threshold: 0.15 })
    if (wrap.current) io.observe(wrap.current)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const c = cmp.current
    if (!c) return
    if (prefersReducedMotion()) { c.set(1); setPrintOn(true); return }

    c.set(0)
    setFading(false)
    const T = { hold0: idx === 0 ? 1500 : 950, sweep: 2500, hold1: 3300 }
    let raf = 0
    let last = performance.now()
    let el = 0
    let printed = false
    let leaving = false
    let alive = true

    const tick = (now) => {
      if (!alive) return
      raf = requestAnimationFrame(tick)
      const dt = Math.min(80, now - last)
      last = now
      const s = st.current
      if (!s.visible || document.hidden || leaving) return
      if (!s.auto) {
        if (now < s.resumeAt) return
        s.auto = true // carry on from wherever the visitor left the line
        const p = c.get()
        el = p >= 0.995 ? T.hold0 + T.sweep : T.hold0 + unEase(p) * T.sweep
      }
      el += dt
      if (el < T.hold0) c.set(0)
      else if (el < T.hold0 + T.sweep) c.set(easeInOut((el - T.hold0) / T.sweep))
      else {
        c.set(1)
        if (!printed) { printed = true; setPrintOn(true) }
        if (el > T.hold0 + T.sweep + T.hold1) {
          leaving = true
          const next = (idx + 1) % HERO_PAIRS.length
          setFading(true)
          setPrintOn(false)
          Promise.all([preload(HERO_PAIRS[next]), wait(520)]).then(() => {
            if (!alive) return
            onCycle()
            setIdx(next)
          })
        }
      }
    }
    raf = requestAnimationFrame(tick)
    return () => { alive = false; cancelAnimationFrame(raf) }
  }, [idx, onCycle])

  const onGrab = () => {
    st.current.auto = false
    st.current.resumeAt = performance.now() + 5000
  }
  const onChange = (v) => {
    st.current.resumeAt = performance.now() + 5000
    setPrintOn(v > 0.96)
  }

  return (
    <div className="stage" ref={wrap}>
      <div className={'stage__frame' + (fading ? ' is-fading' : '')}>
        <Compare
          key={pair.id}
          ref={cmp}
          pair={pair}
          initial={0}
          eager={idx === 0}
          sizes={SIZES}
          labels={{ before: t('hero.before'), after: t('hero.after'), beforeAlt: t('hero.before'), afterAlt: t('hero.caption') }}
          sliderLabel={t('hero.dragHint')}
          onGrab={onGrab}
          onChange={onChange}
        />
      </div>
      <figure className={'print' + (printOn ? ' is-on' : '')} aria-hidden="true">
        <img src={pair.afterSm} alt="" width="640" height="960" decoding="async" />
        <figcaption>{t('hero.print')}</figcaption>
      </figure>
      <p className="stage__caption">{t('hero.caption')}</p>
    </div>
  )
}

export default function Hero() {
  const { t } = useI18n()
  const occ = useOccasion()
  const [rot, setRot] = useState(0)
  const onCycle = useCallback(() => setRot((r) => r + 1), [])

  // Until the visitor says what they are celebrating, the headline tries each on.
  const wordId = occ.chosen ? occ.occasion : ROTATION[rot % ROTATION.length]
  const trust = t('hero.trust')

  return (
    <section className="hero" id="top">
      <div className="hero__silk" aria-hidden="true" />
      <div className="hero__inner wrap">
        <div className="hero__text">
          <p className="kicker hero__eyebrow">{occ.guest ? t('hero.eyebrowGuest') : t('hero.eyebrow')}</p>
          <h1 className="hero__title">
            <span className="hero__titleA">{t('hero.titleA')}</span>{' '}
            <span className="hero__titleB">
              <em key={wordId} className="hero__word">{t(`occ.${wordId}.yours`)}</em>.
            </span>
          </h1>
          <p className="hero__sub">{t('hero.sub')}</p>

          <div className="hero__occ">
            <span className="hero__occLabel" id="occ-label">{t('occ.label')}</span>
            <div className="chips" role="group" aria-labelledby="occ-label">
              {HERO_OCCASIONS.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={'chip' + (occ.occasion === id ? ' is-active' : '')}
                  aria-pressed={occ.occasion === id}
                  onClick={() => occ.setOccasion(occ.occasion === id ? null : id)}
                >
                  {t(`occ.${id}.name`)}
                </button>
              ))}
            </div>
          </div>

          <div className="hero__cta">
            <a className="btn btn--ink btn--lg" href="#book">
              {t('hero.cta')} <ArrowIcon />
            </a>
            <a className="btn btn--line btn--lg" href={waFor(t, 'occasion', occ)} target="_blank" rel="noopener noreferrer" data-wa="hero">
              <WhatsAppIcon className="wa-glyph" /> {t('hero.wa')}
            </a>
          </div>

          <ul className="hero__trust">
            {trust.filter((s) => SITE.showStats || !/\{(events|towns)\}/.test(s)).map((s, i) => (
              <li key={i}>{s.replace('{events}', FACTS.events).replace('{towns}', FACTS.towns)}</li>
            ))}
          </ul>
        </div>

        <Stage onCycle={onCycle} />
      </div>
    </section>
  )
}
