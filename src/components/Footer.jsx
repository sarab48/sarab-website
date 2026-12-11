import { useI18n } from '../i18n/I18nProvider.jsx'
import { SITE, phoneDisplay } from '../config.js'
import { useOccasion } from '../lib/occasion.jsx'
import { waFor } from '../lib/wa.js'
import { LogoLockup } from './Logo.jsx'
import { InstagramIcon, WhatsAppIcon } from './Icons.jsx'

export default function Footer() {
  const { t } = useI18n()
  const occ = useOccasion()
  return (
    <footer className="footer">
      <div className="footer__inner">
        <LogoLockup className="footer__logo" />
        <p className="footer__slogan">{t('meta.slogan')}</p>
        <div className="footer__links">
          <a href={waFor(t, 'occasion', occ)} target="_blank" rel="noopener noreferrer" data-wa="footer">
            <WhatsAppIcon /> <span dir="ltr">{phoneDisplay()}</span>
          </a>
          <a href={SITE.instagramUrl} target="_blank" rel="noopener noreferrer">
            <InstagramIcon /> <span dir="ltr">@{SITE.instagram}</span>
          </a>
        </div>
        <p className="footer__base">{t('footer.base')}</p>
        <div className="footer__meta">
          <span>{t('footer.rights')}</span>
          <a href="/privacy.html">{t('footer.privacy')}</a>
        </div>
      </div>
    </footer>
  )
}
