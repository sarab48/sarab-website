import { useState } from 'react'
import { useI18n } from '../i18n/I18nProvider.jsx'
import { useOccasion } from '../lib/occasion.jsx'
import { waFor } from '../lib/wa.js'
import { PlusIcon, WhatsAppIcon } from '../components/Icons.jsx'

// The questions clients really send — answered before they have to ask.
export default function Faq() {
  const { t } = useI18n()
  const occ = useOccasion()
  const [open, setOpen] = useState(0)
  const items = t('faq.items')
  return (
    <section className="faq sec sec--tint" id="faq">
      <div className="wrap faq__grid">
        <div className="faq__intro">
          <p className="kicker" data-r>{t('faq.kicker')}</p>
          <h2 className="h2" data-r>{t('faq.title')}</h2>
          <div className="faq__more" data-r>
            <p>{t('faq.more')}</p>
            <a className="btn btn--line" href={waFor(t, 'occasion', occ)} target="_blank" rel="noopener noreferrer" data-wa="faq">
              <WhatsAppIcon className="wa-glyph" /> {t('faq.moreCta')}
            </a>
          </div>
        </div>
        <ul className="faq__list" data-r>
          {items.map((it, i) => {
            const on = open === i
            return (
              <li className={'qa' + (on ? ' is-open' : '')} key={i}>
                <h3 className="qa__h">
                  <button type="button" className="qa__q" aria-expanded={on} aria-controls={`qa-${i}`} id={`qa-b-${i}`}
                    onClick={() => setOpen(on ? -1 : i)}>
                    <span>{it.q}</span>
                    <PlusIcon className="qa__icon" />
                  </button>
                </h3>
                <div className="qa__a" id={`qa-${i}`} role="region" aria-labelledby={`qa-b-${i}`}>
                  <div><p>{it.a}</p></div>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
