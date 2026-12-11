import { useEffect, useState } from 'react'
import { useI18n } from '../i18n/I18nProvider.jsx'
import { SITE } from '../config.js'
import { useOccasion, OCCASIONS, OCCASION_BY_ID } from '../lib/occasion.jsx'
import { attribution, hit } from '../lib/analytics.js'
import { pixelTrack } from '../lib/pixel.js'
import { niceDate, waFor, waLead } from '../lib/wa.js'
import { CheckIcon, Ornament, WhatsAppIcon } from '../components/Icons.jsx'
import { LogoMark } from '../components/Logo.jsx'

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/*
  The invitation. Date first — "is my date free?" is the question every client arrives
  with — then just enough to answer it. The request goes to the SAME endpoint and in the
  SAME shape as the current site (functions/api/book.js is untouched):
      { name, phone, date, occasion, location, lang, attr, company(honeypot) }
  `occasion` is sent in the office's own vocabulary (عرس / سهرة عروس / حنة …).
  After sending, the visitor can continue on WhatsApp with the details already written.
*/
export default function Booking() {
  const { t, lang } = useI18n()
  const occ = useOccasion()
  const [status, setStatus] = useState('idle') // idle | sending | success | error
  const [sent, setSent] = useState(null)
  const [occasion, setOccasion] = useState(occ.occasion || '')

  // Picking an occasion in the hero pre-fills the form (and the other way round).
  useEffect(() => { if (occ.occasion) setOccasion(occ.occasion) }, [occ.occasion])

  async function onSubmit(e) {
    e.preventDefault()
    if (status === 'sending') return
    const f = Object.fromEntries(new FormData(e.currentTarget).entries())
    const data = {
      name: (f.name || '').trim(),
      phone: (f.phone || '').trim(),
      date: f.date || '',
      occasion: OCCASION_BY_ID[occasion]?.office || '',
      location: (f.location || '').trim(),
      company: f.company || '',
      lang: document.documentElement.lang || '',
      attr: attribution(), // utm / fbclid / referrer → automatic lead source in the office
    }
    setStatus('sending')
    try {
      if (SITE.formEndpoint && !SITE.formDemo) {
        const res = await fetch(SITE.formEndpoint, {
          method: 'POST',
          headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        })
        if (!res.ok) throw new Error(`submit failed: ${res.status}`)
      } else {
        await new Promise((r) => setTimeout(r, 700)) // local review: nothing is sent
      }
      hit('submit')
      pixelTrack('Lead') // only does anything if the Meta Pixel is on and the visitor agreed
      setSent({ name: data.name, date: data.date, location: data.location, occasion })
      setStatus('success')
    } catch {
      setStatus('error')
    }
  }

  const assure = t('booking.assure')

  return (
    <section className="book sec" id="book">
      <div className="book__silk" aria-hidden="true" />
      <div className="wrap book__grid">
        <div className="book__intro">
          <p className="kicker" data-r>{t('booking.kicker')}</p>
          <h2 className="h2" data-r>{t('booking.title')}</h2>
          <p className="lead" data-r>{t('booking.body')}</p>
        </div>

        <div className="book__aside">
          <ul className="book__assure" data-r-group>
            {assure.map((s, i) => (
              <li key={i} data-r><CheckIcon /> {s}</li>
            ))}
          </ul>
          <div className="book__direct" data-r>
            <span>{t('booking.or')}</span>
            <a className="btn btn--line btn--lg" href={waFor(t, 'occasion', occ)} target="_blank" rel="noopener noreferrer" data-wa="book">
              <WhatsAppIcon className="wa-glyph" /> {t('booking.whatsapp')}
            </a>
          </div>
        </div>

        <div className="card" data-r>
          {status === 'success' && sent ? (
            <div className="done" role="status">
              <LogoMark className="done__mark" />
              <p className="done__label">{t('booking.success.card')}</p>
              <h3 className="done__title">{t('booking.success.title', { name: sent.name })}</h3>
              <Ornament />
              <dl className="done__facts">
                {sent.date && (<div><dt>{t('booking.form.date')}</dt><dd>{niceDate(sent.date, lang)}</dd></div>)}
                {sent.occasion && (<div><dt>{t('booking.form.occasion')}</dt><dd>{t(`occ.${sent.occasion}.name`)}</dd></div>)}
                {sent.location && (<div><dt>{t('booking.form.location')}</dt><dd>{sent.location}</dd></div>)}
              </dl>
              <p className="done__body">
                {sent.date ? t('booking.success.bodyDate', { date: niceDate(sent.date, lang) }) : t('booking.success.body')}
              </p>
              <p className="done__faster">{t('booking.success.faster')}</p>
              <a className="btn btn--ink btn--lg" href={waLead(t, lang, sent)} target="_blank" rel="noopener noreferrer" data-wa="after-form">
                <WhatsAppIcon className="wa-glyph" /> {t('booking.success.wa')}
              </a>
            </div>
          ) : (
            <form
              className="form"
              onSubmit={onSubmit}
              onFocusCapture={(e) => {
                if (!e.currentTarget.dataset.started) { e.currentTarget.dataset.started = '1'; hit('form_start') }
              }}
            >
              {/* Honeypot — humans never see it; the backend drops submissions that fill it. */}
              <label className="form__hp" aria-hidden="true">
                Company
                <input name="company" type="text" tabIndex={-1} autoComplete="off" />
              </label>

              <label className="field field--half">
                <span className="field__label">{t('booking.form.date')}</span>
                <input className="field__input" name="date" type="date" min={today()} required />
              </label>
              <label className="field field--half">
                <span className="field__label">{t('booking.form.occasion')}</span>
                <select className="field__input" name="occasionId" value={occasion}
                  onChange={(e) => { setOccasion(e.target.value); occ.setOccasion(e.target.value || null) }}>
                  <option value="">{t('booking.form.occasionPick')}</option>
                  {OCCASIONS.map((o) => (
                    <option key={o.id} value={o.id}>{t(`occ.${o.id}.name`)}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field__label">{t('booking.form.location')}</span>
                <input className="field__input" name="location" type="text" autoComplete="address-level2"
                  placeholder={t('booking.form.locationPh')} maxLength={160} />
              </label>
              <label className="field field--half">
                <span className="field__label">{t('booking.form.name')}</span>
                <input className="field__input" name="name" type="text" autoComplete="name" maxLength={120} required />
              </label>
              <label className="field field--half">
                <span className="field__label">{t('booking.form.phone')}</span>
                <input className="field__input" name="phone" type="tel" inputMode="tel" autoComplete="tel" dir="ltr"
                  placeholder="05X-XXX-XXXX" maxLength={40} required />
              </label>

              {status === 'error' && <p className="form__error" role="alert">{t('booking.form.error')}</p>}

              <button className="btn btn--ink btn--lg form__submit" type="submit" disabled={status === 'sending'}>
                {status === 'sending' ? t('booking.form.sending') : t('booking.form.submit')}
              </button>
              <p className="form__fine">
                {t('booking.form.privacy')} <a href="/privacy.html">{t('footer.privacy')}</a>
              </p>
            </form>
          )}
        </div>
      </div>
    </section>
  )
}
