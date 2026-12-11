import { useEffect, useState } from 'react'
import { useI18n } from '../i18n/I18nProvider.jsx'
import { answer, needsAnswer } from '../lib/pixel.js'

/*
  The small "is a Meta cookie OK?" notice. It exists only on the real site, while the Meta
  Pixel is switched on (config.js → metaPixelId) and the visitor hasn't answered yet —
  otherwise this component renders nothing at all. A visitor can take the answer back on
  the privacy page (public/privacy.html → "ask me again").

  To see how it looks while reviewing locally: http://localhost:5180/?cookie
  (preview only — the buttons just close it; nothing is stored and nothing is loaded).
*/
const preview = () => import.meta.env.DEV && new URLSearchParams(location.search).has('cookie')

export default function CookieNote() {
  const { t } = useI18n()
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (!needsAnswer() && !preview()) return
    const id = setTimeout(() => setShow(true), 2600) // let the hero speak first
    return () => clearTimeout(id)
  }, [])

  if (!show) return null

  const choose = (ok) => {
    if (!preview()) answer(ok)
    setShow(false)
  }

  return (
    <div className="cnote" role="region" aria-label={t('cookie.label')}>
      <p className="cnote__text">
        {t('cookie.text')}{' '}
        <a href="/privacy.html">{t('cookie.more')}</a>
      </p>
      <div className="cnote__actions">
        <button type="button" className="cnote__no" onClick={() => choose(false)}>{t('cookie.no')}</button>
        <button type="button" className="btn btn--ink btn--sm cnote__ok" onClick={() => choose(true)}>{t('cookie.ok')}</button>
      </div>
    </div>
  )
}
