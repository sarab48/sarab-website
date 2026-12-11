import { useI18n } from '../i18n/I18nProvider.jsx'

// What the host gets out of it — written about their event, not about the machine.
export default function Why() {
  const { t } = useI18n()
  const items = t('why.items')
  return (
    <section className="why sec" id="why">
      <div className="wrap">
        <header className="sec__head">
          <p className="kicker" data-r>{t('why.kicker')}</p>
          <h2 className="h2" data-r>{t('why.title')}</h2>
        </header>
        <ul className="why__list" data-r-group>
          {items.map((it, i) => (
            <li className="why__item" key={i} data-r>
              <span className="why__n" aria-hidden="true">{`0${i + 1}`}</span>
              <h3 className="why__t">{it.t}</h3>
              <p className="why__d">{it.d}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
