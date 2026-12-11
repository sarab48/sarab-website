import { useI18n } from '../i18n/I18nProvider.jsx'
import { FILM } from '../data/media.js'
import { FACTS } from '../data/facts.js'
import { SITE } from '../config.js'
import AutoVideo from '../components/AutoVideo.jsx'

const fillFacts = (s) => s.replace('{events}', FACTS.events).replace('{towns}', FACTS.towns).replace('{y2027}', FACTS.y2027)

// Proof that it is real: honest numbers from the office, and the room itself on film.
export default function Live() {
  const { t } = useI18n()
  const stats = t('live.stats')
  const tiles = [FILM.wall, FILM.setup, FILM.print]
  return (
    <section className="live sec sec--tint" id="reels">
      <div className="wrap">
        <header className="sec__head sec__head--split">
          <div>
            <p className="kicker" data-r>{t('live.kicker')}</p>
            <h2 className="h2" data-r>{t('live.title')}</h2>
          </div>
          <p className="lead" data-r>{t('live.body')}</p>
        </header>

        {SITE.showStats && (
        <dl className="stats" data-r-group>
          {stats.map((s, i) => (
            <div className="stat" key={i} data-r>
              <dt className="stat__n" dir="ltr">{fillFacts(s.n)}</dt>
              <dd className="stat__l">{s.l}</dd>
            </div>
          ))}
        </dl>
        )}

        <ul className="tiles" data-r-group>
          {tiles.map((c) => (
            <li className="tile" key={c.id} data-r>
              {c.type === 'video' ? (
                <AutoVideo clip={c} label={t(`live.clips.${c.id}`)} playLabel={t('live.unmute')} />
              ) : (
                <div className="clip">
                  <img src={c.src} alt={t(`live.clips.${c.id}`)} width="900" height="1350" loading="lazy" decoding="async" />
                </div>
              )}
              <p className="tile__cap">{t(`live.clips.${c.id}`)}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
