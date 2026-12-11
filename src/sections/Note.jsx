import { useI18n } from '../i18n/I18nProvider.jsx'
import { LogoMark } from '../components/Logo.jsx'

// A person, not a company: the founder's own words. (Draft — his to rewrite or remove.)
export default function Note() {
  const { t } = useI18n()
  const body = t('note.body')
  return (
    <section className="note sec" id="note">
      <div className="note__silk" aria-hidden="true" />
      <div className="wrap note__inner">
        <LogoMark className="note__mark" />
        <p className="kicker kicker--center" data-r>{t('note.kicker')}</p>
        <blockquote className="note__body" data-r-group>
          {body.map((p, i) => <p key={i} data-r>{p}</p>)}
        </blockquote>
        <p className="note__sign" data-r>
          <span className="note__name">{t('note.sign')}</span>
          <span className="note__role">{t('note.role')}</span>
        </p>
      </div>
    </section>
  )
}
