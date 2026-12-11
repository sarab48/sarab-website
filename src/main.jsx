import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { I18nProvider } from './i18n/I18nProvider.jsx'
import { OccasionProvider } from './lib/occasion.jsx'
import App from './App.jsx'
import './styles/fonts.js'
import './styles/tokens.css'
import './styles/base.css'
import './styles/site.css'
import { initAnalytics } from './lib/analytics.js'
import { initPixel } from './lib/pixel.js'
import { initProtect } from './lib/protect.js'
import { applyA11y } from './components/A11yWidget.jsx'

applyA11y()
initAnalytics()
initPixel()
initProtect()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <I18nProvider>
      <OccasionProvider>
        <App />
      </OccasionProvider>
    </I18nProvider>
  </StrictMode>,
)
