import { whatsappLink } from '../config.js'

// Dates the way people here write them: 12 حزيران 2027 · 12 ביוני 2027 · 12 June 2027.
const LOCALE = { ar: 'ar-JO-u-nu-latn', he: 'he-IL', en: 'en-GB' }
export function niceDate(iso, lang) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return iso || ''
  const [y, m, d] = iso.split('-').map(Number)
  try {
    return new Intl.DateTimeFormat(LOCALE[lang] || 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
      .format(new Date(Date.UTC(y, m - 1, d, 12)))
  } catch { return iso }
}

/*
  WhatsApp openers that carry what the visitor already told the page, so the first message
  the owner receives is already qualified (occasion, and after the form: date + town).
*/
export function waFor(t, kind, { occasion, chosen } = {}) {
  if (!chosen || !occasion) return whatsappLink(t('wa.hello'))
  return whatsappLink(t(`wa.${kind}`, { occasion: t(`occ.${occasion}.name`) }))
}

export function waLead(t, lang, { date, occasion, location, name }) {
  const lines = [
    date && t('wa.lDate', { v: niceDate(date, lang) }),
    occasion && t('wa.lOccasion', { v: t(`occ.${occasion}.name`) }),
    location && t('wa.lLocation', { v: location }),
    name && t('wa.lName', { v: name }),
  ].filter(Boolean)
  return whatsappLink(t('wa.lead', { lines: lines.join('\n') }))
}
