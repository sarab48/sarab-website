import { useI18n } from '../i18n/I18nProvider.jsx'
import { FILM } from '../data/media.js'
import AutoVideo from '../components/AutoVideo.jsx'

export default function How() {
  const { t } = useI18n()
  const steps = t('how.steps')
  return (
    <section className="how sec" id="how">
      <div className="wrap how__grid">
        <div className="how__text">
          <p className="kicker" data-r>{t('how.kicker')}</p>
          <h2 className="h2" data-r>{t('how.title')}</h2>
          <p className="lead" data-r>{t('how.body')}</p>
          <ol className="steps" data-r-group>
            {steps.map((s, i) => (
              <li className="step" key={i} data-r>
                <span className="step__n" aria-hidden="true">{`0${i + 1}`}</span>
                <div>
                  <h3 className="step__t">{s.t}</h3>
                  <p className="step__d">{s.d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="how__media" data-r>
          <AutoVideo clip={FILM.booth} label={t('how.videoAlt')} playLabel={t('live.unmute')} className="clip--tall" />
        </div>
      </div>
    </section>
  )
}
