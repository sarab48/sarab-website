import { useI18n } from '../i18n/I18nProvider.jsx'
import { Star } from '../components/Icons.jsx'

// "We've been here" — the towns SARAB has already worked in, drifting past like a guest list.
export default function Ribbon() {
  const { t } = useI18n()
  const towns = t('towns')
  const row = (hidden) => (
    <ul className="ribbon__row" aria-hidden={hidden || undefined}>
      {towns.map((n) => (
        <li key={n}>
          <span>{n}</span>
          <Star className="ribbon__star" />
        </li>
      ))}
    </ul>
  )
  return (
    <div className="ribbon">
      <span className="ribbon__label">{t('ribbon.label')}</span>
      <div className="ribbon__view">
        <div className="ribbon__track">
          {row(false)}
          {row(true)}
        </div>
      </div>
    </div>
  )
}
