import { useEffect, useMemo, useState } from 'react'
import { useI18n } from '../i18n/I18nProvider.jsx'
import { useOccasion } from '../lib/occasion.jsx'
import { waFor } from '../lib/wa.js'
import { WALL, STYLE_IDS, portraitsOf } from '../data/media.js'
import { CloseIcon, ArrowIcon, WhatsAppIcon } from '../components/Icons.jsx'

const FIRST = 10

// "Your photo, your style" — the style worlds, filterable, each portrait opens large.
// Also the page the owner can send when a client asks "what styles do you have?" (#styles).
export default function Styles() {
  const { t } = useI18n()
  const occ = useOccasion()
  const [filter, setFilter] = useState('all')
  const [all, setAll] = useState(false)
  const [open, setOpen] = useState(-1)
  const [ready, setReady] = useState(null) // id of the large portrait that has finished loading

  const list = useMemo(() => (filter === 'all' ? WALL : portraitsOf(filter)), [filter])
  const shown = all || filter !== 'all' ? list : list.slice(0, FIRST)
  const styleName = (p) => t(`styles.filters.${p.style}`)

  // Lightbox: Esc closes, arrows move (mirrored in RTL), page behind stays put.
  useEffect(() => {
    if (open < 0) return
    const rtl = document.documentElement.dir === 'rtl'
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(-1)
      else if (e.key === (rtl ? 'ArrowLeft' : 'ArrowRight')) setOpen((i) => (i + 1) % list.length)
      else if (e.key === (rtl ? 'ArrowRight' : 'ArrowLeft')) setOpen((i) => (i - 1 + list.length) % list.length)
    }
    document.addEventListener('keydown', onKey)
    document.documentElement.classList.add('is-locked')
    return () => {
      document.removeEventListener('keydown', onKey)
      document.documentElement.classList.remove('is-locked')
    }
  }, [open, list.length])

  const pick = (id) => { setFilter(id); setOpen(-1) }

  return (
    <section className="styles sec" id="styles">
      <div className="wrap">
        <header className="sec__head sec__head--split">
          <div>
            <p className="kicker" data-r>{t('styles.kicker')}</p>
            <h2 className="h2" data-r>{t('styles.title')}</h2>
          </div>
          <p className="lead" data-r>{t('styles.body')}</p>
        </header>

        <div className="chips chips--filter" role="group" aria-label={t('styles.kicker')} data-r>
          {['all', ...STYLE_IDS].map((id) => (
            <button key={id} type="button" className={'chip' + (filter === id ? ' is-active' : '')}
              aria-pressed={filter === id} onClick={() => pick(id)}>
              {t(`styles.filters.${id}`)}
            </button>
          ))}
        </div>

        <ul className={'wall' + (all || filter !== 'all' ? ' is-all' : '')}>
          {shown.map((p, i) => (
            <li key={p.id} className="wall__item" style={{ '--i': i % FIRST }}>
              <button type="button" className="wall__btn" onClick={() => setOpen(i)} aria-label={t('styles.alt', { style: styleName(p) })}>
                <img src={p.src} alt="" width="720" height="1080" loading="lazy" decoding="async" />
                <span className="wall__tag">{styleName(p)}</span>
              </button>
            </li>
          ))}
        </ul>

        <div className="styles__foot">
          {filter === 'all' && (
            <button type="button" className="btn btn--line" onClick={() => setAll((v) => !v)}>
              {all ? t('styles.less') : t('styles.more', { n: WALL.length - FIRST })}
            </button>
          )}
          <a className="btn btn--text" href={waFor(t, 'styles', occ)} target="_blank" rel="noopener noreferrer" data-wa="styles">
            <WhatsAppIcon className="wa-glyph" /> {t('styles.cta')}
          </a>
        </div>
      </div>

      {open >= 0 && list[open] && (
        <div className="lightbox" data-lenis-prevent role="dialog" aria-modal="true" aria-label={t('styles.alt', { style: styleName(list[open]) })}
          onClick={(e) => { if (e.target === e.currentTarget || e.target.classList.contains('lightbox__fig')) setOpen(-1) }}>
          <button type="button" className="lightbox__close" onClick={() => setOpen(-1)} aria-label={t('styles.close')} autoFocus>
            <CloseIcon />
          </button>
          <button type="button" className="lightbox__nav lightbox__nav--prev" aria-label={t('styles.prev')}
            onClick={() => setOpen((i) => (i - 1 + list.length) % list.length)}>
            <ArrowIcon />
          </button>
          <figure className="lightbox__fig">
            {/* The frame has its full size from the first paint and shows the tile (already on
                screen) while the large file loads; the large one stays invisible until it has
                arrived, so no half-sized box and no alt text ever flashes. */}
            <div className="lightbox__frame" style={{ backgroundImage: `url(${list[open].src})` }}>
              <img key={list[open].id} src={list[open].lg} alt={t('styles.alt', { style: styleName(list[open]) })} width="1200" height="1800"
                className={ready === list[open].id ? 'is-loaded' : undefined}
                ref={(el) => { if (el && el.complete && el.naturalWidth > 0) setReady(list[open].id) }}
                onLoad={() => setReady(list[open].id)} />
            </div>
            <figcaption>{styleName(list[open])}</figcaption>
          </figure>
          <button type="button" className="lightbox__nav lightbox__nav--next" aria-label={t('styles.next')}
            onClick={() => setOpen((i) => (i + 1) % list.length)}>
            <ArrowIcon />
          </button>
        </div>
      )}
    </section>
  )
}
