import { useEffect, useState } from 'react'
import { useI18n } from '../i18n/I18nProvider.jsx'
import { useOccasion } from '../lib/occasion.jsx'
import { waFor } from '../lib/wa.js'
import { WhatsAppIcon } from './Icons.jsx'

/*
  Phone-only action bar: the two ways to reach SARAB are always one thumb away — the
  single most useful thing for visitors arriving from an ad. It steps aside while the
  booking form is on screen (the form is the action there) and while typing.
*/
export default function StickyBar() {
  const { t } = useI18n()
  const occ = useOccasion()
  const [hidden, setHidden] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const id = setTimeout(() => setReady(true), 900)
    const book = document.getElementById('book')
    const foot = document.querySelector('.footer')
    const seen = new Set()
    const io = new IntersectionObserver(
      (es) => {
        for (const e of es) (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target))
        setHidden(seen.size > 0)
      },
      { threshold: 0.12 },
    )
    if (book) io.observe(book)
    if (foot) io.observe(foot)
    return () => { clearTimeout(id); io.disconnect() }
  }, [])

  return (
    <div className={'sticky' + (ready && !hidden ? ' is-on' : '')} aria-hidden={hidden || !ready}>
      <a className="btn btn--line sticky__wa" href={waFor(t, 'occasion', occ)} target="_blank" rel="noopener noreferrer"
        data-wa="sticky" tabIndex={hidden ? -1 : 0}>
        <WhatsAppIcon className="wa-glyph" />
        {t('sticky.wa')}
      </a>
      <a className="btn btn--ink sticky__book" href="#book" tabIndex={hidden ? -1 : 0}>{t('sticky.book')}</a>
    </div>
  )
}
