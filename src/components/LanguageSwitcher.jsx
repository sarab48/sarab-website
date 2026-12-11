import { LANGUAGES } from '../i18n/config.js'
import { useI18n } from '../i18n/I18nProvider.jsx'

export default function LanguageSwitcher({ className = '' }) {
  const { lang, setLang, t } = useI18n()
  return (
    <div className={`lang ${className}`} role="group" aria-label={t('nav.lang')}>
      {LANGUAGES.map((l) => (
        <button
          key={l.code}
          type="button"
          className={'lang__btn' + (l.code === lang ? ' is-active' : '')}
          lang={l.code}
          aria-pressed={l.code === lang}
          title={l.name}
          onClick={() => setLang(l.code)}
        >
          {l.label}
        </button>
      ))}
    </div>
  )
}
