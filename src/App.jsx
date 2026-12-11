import Header from './components/Header.jsx'
import Footer from './components/Footer.jsx'
import StickyBar from './components/StickyBar.jsx'
import A11yWidget from './components/A11yWidget.jsx'
import CookieNote from './components/CookieNote.jsx'
import Hero from './sections/Hero.jsx'
import Ribbon from './sections/Ribbon.jsx'
import How from './sections/How.jsx'
import Proof from './sections/Proof.jsx'
import Why from './sections/Why.jsx'
import Manifesto from './sections/Manifesto.jsx'
import Styles from './sections/Styles.jsx'
import Live from './sections/Live.jsx'
import Words from './sections/Words.jsx'
import Note from './sections/Note.jsx'
import Package from './sections/Package.jsx'
import Faq from './sections/Faq.jsx'
import Booking from './sections/Booking.jsx'
import { SITE } from './config.js'
import { useI18n } from './i18n/I18nProvider.jsx'
import { useSmoothScroll } from './lib/scroll.js'
import { useReveal } from './lib/useReveal.js'

/*
  One page, told in the order a stranger needs it:
    what it is (shown) → how it works → proof → what it does for YOUR event →
    why it isn't a selfie box → the styles → it's real (film, numbers, towns) →
    what clients wrote afterwards → who is behind it → what you get → the questions → check your date.
*/
export default function App() {
  const { lang } = useI18n()
  useSmoothScroll()
  useReveal(lang)

  return (
    <div className="app">
      <Header />
      <main>
        <Hero />
        {SITE.showTowns && <Ribbon />}
        <How />
        <Proof />
        <Why />
        <Manifesto />
        <Styles />
        <Live />
        {SITE.showWords && <Words />}
        {SITE.showFounderNote && <Note />}
        <Package />
        <Faq />
        <Booking />
      </main>
      <Footer />
      <StickyBar />
      <A11yWidget />
      <CookieNote />
    </div>
  )
}
