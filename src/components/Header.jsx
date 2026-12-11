import { useEffect, useState } from 'react'
import { useI18n } from '../i18n/I18nProvider.jsx'
import { LogoInline } from './Logo.jsx'
import LanguageSwitcher from './LanguageSwitcher.jsx'

const LINKS = ['how', 'proof', 'styles', 'package', 'faq']

export default function Header() {
  const { t } = useI18n()
  const [stuck, setStuck] = useState(false)

  useEffect(() => {
    const onScroll = () => setStuck(window.scrollY > 16)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header className={'header' + (stuck ? ' is-stuck' : '')}>
      <div className="header__inner">
        <a className="header__logo" href="#top" aria-label={t('nav.home')}>
          <LogoInline />
        </a>
        <nav className="header__nav" aria-label={t('nav.sections')}>
          {LINKS.map((k) => (
            <a key={k} href={`#${k}`}>{t(`nav.${k}`)}</a>
          ))}
        </nav>
        <div className="header__end">
          <LanguageSwitcher />
          <a className="btn btn--ink btn--sm header__cta" href="#book">{t('nav.book')}</a>
        </div>
      </div>
    </header>
  )
}
