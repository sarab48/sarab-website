import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useI18n } from '../i18n/I18nProvider.jsx'
import { useOccasion } from '../lib/occasion.jsx'
import { prefersReducedMotion } from '../lib/motion.js'
import { ArrowIcon } from '../components/Icons.jsx'
import { DUO_PAIR } from '../data/media.js'

gsap.registerPlugin(ScrollTrigger)

const Words = ({ text }) =>
  text.split(' ').map((w, i) => (
    <span className="mf__w" key={i}>{w}{' '}</span>
  ))

/*
  The one dark band on the page. The owner's own answer to "it's expensive for a selfie
  box", said once and plainly. No feature table (a selfie box prints names too — owner,
  2026-12-04): the difference is the picture itself, so it is shown as two prints of the
  same moment — the photo as taken, and the portrait the guest takes home. The two lines
  light up word by word as they pass through the screen.
*/
export default function Manifesto() {
  const { t, lang } = useI18n()
  const { effective } = useOccasion()
  const root = useRef(null)

  useEffect(() => {
    if (prefersReducedMotion() || !root.current) return
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.mf__w',
        { opacity: 0.24 },
        {
          opacity: 1,
          ease: 'none',
          stagger: 0.12,
          scrollTrigger: { trigger: '.mf__lines', start: 'top 88%', end: 'bottom 52%', scrub: 0.4 },
        },
      )
    }, root)
    return () => ctx.revert()
  }, [lang, effective])

  return (
    <section className="mf" id="different" ref={root}>
      <div className="wrap">
        <p className="kicker kicker--onnoir">{t('manifesto.kicker')}</p>
        <p className="mf__lines">
          <span className="mf__l1"><Words text={t(`occ.${effective}.m1`)} /></span>
          <span className="mf__l2"><Words text={t(`occ.${effective}.m2`)} /></span>
        </p>

        <div className="mf__body">
          <p className="mf__lead" data-r>{t('manifesto.lead')}</p>

          <div className="duo" data-r>
            <figure className="duo__card duo__card--shot">
              <img src={DUO_PAIR.beforeSm} alt={t('manifesto.shotAlt')} width="640" height="960" loading="lazy" decoding="async" />
              <figcaption>
                <b>{t('manifesto.shot')}</b>
                <span>{t('manifesto.shotNote')}</span>
              </figcaption>
            </figure>
            <figure className="duo__card duo__card--portrait">
              <img src={DUO_PAIR.afterSm} alt={t('manifesto.portraitAlt')} width="640" height="960" loading="lazy" decoding="async" />
              <figcaption>
                <b>{t('manifesto.portrait')}</b>
                <span>{t('manifesto.portraitNote')}</span>
              </figcaption>
            </figure>
          </div>
        </div>

        <div className="mf__end" data-r>
          <p className="mf__line">{t('manifesto.line', { yours: t(`occ.${effective}.yours`) })}</p>
          <a className="btn btn--gold btn--lg" href="#book">{t('nav.book')} <ArrowIcon /></a>
        </div>
      </div>
    </section>
  )
}
