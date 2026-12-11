import { useI18n } from '../i18n/I18nProvider.jsx'
import { useOccasion } from '../lib/occasion.jsx'
import { waFor } from '../lib/wa.js'
import { Ornament, ShareIcon, WhatsAppIcon } from '../components/Icons.jsx'

// What they are buying, set like a menu card — and how booking works, so the price
// conversation on WhatsApp starts with the value already understood.
export default function Package() {
  const { t } = useI18n()
  const occ = useOccasion()
  const items = t('package.items')
  const steps = t('package.steps')

  // A wedding is rarely one person's decision — make it easy to pass the page on.
  // Uses the phone's own share sheet; falls back to a WhatsApp share (api.whatsapp.com,
  // so it is not counted as a "message to SARAB" tap in the office stats).
  const share = async () => {
    const url = `${location.origin}/${occ.chosen ? `?o=${occ.occasion}` : ''}`
    const text = t('package.shareText')
    try {
      if (navigator.share) { await navigator.share({ title: 'SARAB', text, url }); return }
    } catch { return /* visitor closed the share sheet */ }
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank', 'noopener')
  }

  return (
    <section className="pkg sec" id="package">
      <div className="wrap pkg__grid">
        <div className="pkg__intro">
          <p className="kicker" data-r>{t('package.kicker')}</p>
          <h2 className="h2" data-r>{t('package.title')}</h2>
          <p className="lead" data-r>{t('package.priceNote')}</p>

          <h3 className="pkg__stepsTitle" data-r>{t('package.stepsTitle')}</h3>
          <ol className="pkg__steps" data-r-group>
            {steps.map((s, i) => (
              <li key={i} data-r><span aria-hidden="true">{i + 1}</span>{s}</li>
            ))}
          </ol>
          <p className="pkg__share" data-r>
            <span>{t('package.shareLabel')}</span>
            <button type="button" onClick={share}><ShareIcon /> {t('package.share')}</button>
          </p>
        </div>

        <div className="menu" data-r>
          <div className="menu__inner">
            <p className="menu__name">{t('package.name')}</p>
            <Ornament />
            <dl className="menu__list">
              {items.map((it, i) => (
                <div className="menu__row" key={i}>
                  <dt>{it.k}</dt>
                  <span className="menu__dots" aria-hidden="true" />
                  <dd>{it.v}</dd>
                </div>
              ))}
            </dl>
            <a className="btn btn--ink btn--lg menu__cta" href={waFor(t, 'quote', occ)} target="_blank" rel="noopener noreferrer" data-wa="package">
              <WhatsAppIcon className="wa-glyph" /> {t('package.cta')}
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
