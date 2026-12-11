import { useState } from 'react'
import { useI18n } from '../i18n/I18nProvider.jsx'
import { WORDS, WORDS_MORE } from '../data/words.js'

/*
  "In their words" — what clients wrote on WhatsApp after their event, shown as the real
  message bubbles (the owner's own screenshots), laid on the paper like a thread.
  The messages are in Arabic: an Arabic reader gets the bubble alone (its text is the image's
  alt); Hebrew and English readers get a translation under each one.
*/
function Message({ m, text, alt, translated }) {
  return (
    <figure className="word">
      {/* `fill` keeps every message at the same text size: a one-line message stays small */}
      <img className="word__img" src={m.src} alt={alt} width={m.w} height={m.h}
        style={{ width: `${m.fill * 100}%` }} loading="lazy" decoding="async" />
      {translated && <figcaption className="word__tr">{text}</figcaption>}
    </figure>
  )
}

export default function Words() {
  const { t, lang } = useI18n()
  const [more, setMore] = useState(false)
  const items = t('words.items')
  const translated = lang !== 'ar'
  const count = WORDS_MORE.reduce((n, col) => n + col.length, 0)

  // One row = three columns on a wide screen, three slides to swipe on a phone.
  const row = (groups, extra) => (
    <ul className={'words__row' + (extra ? ' words__row--more' : '')} id={extra ? 'words-more' : undefined}
      data-r={extra ? undefined : ''}>
      {groups.map((col, i) => (
        <li className="words__col" key={i}>
          {col.map((m) => (
            <Message key={m.id} m={m} text={items[m.id]} translated={translated}
              alt={translated ? t('words.alt') : t('words.alt', { text: items[m.id] })} />
          ))}
        </li>
      ))}
    </ul>
  )

  return (
    <section className="words sec" id="words">
      <div className="wrap">
        <header className="sec__head sec__head--split">
          <div>
            <p className="kicker" data-r>{t('words.kicker')}</p>
            <h2 className="h2" data-r>{t('words.title')}</h2>
          </div>
          <p className="lead" data-r>{t('words.body')}</p>
        </header>

        {row(WORDS)}
        {/* mounted after the page's reveal scan, so this row rises by CSS (site.css) */}
        {more && row(WORDS_MORE, true)}

        <div className="words__foot">
          <button type="button" className="btn btn--line" aria-expanded={more} aria-controls="words-more"
            onClick={() => setMore((v) => !v)}>
            {more ? t('words.less') : t('words.more', { n: count })}
          </button>
        </div>
      </div>
    </section>
  )
}
