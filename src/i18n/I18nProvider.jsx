import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { DEFAULT_LANG, LANG_DIR, STORAGE_KEY, isRTL } from './config.js'
import { STRINGS, resolve, fill } from './index.js'

const I18nContext = createContext(null)

/*
  Which language opens first:
    1. ?lang=ar|he|en in the link (so an ad or a WhatsApp message can pin the language)
    2. the visitor's own earlier choice
    3. Hebrew only when the phone is set to Hebrew and lists no Arabic
    4. otherwise Arabic — the audience's home language (many read it on English-set phones)
  Keep in step with the inline script in index.html.
*/
function readInitialLang() {
  if (typeof window === 'undefined') return DEFAULT_LANG
  try {
    const q = new URLSearchParams(window.location.search).get('lang')
    if (q && LANG_DIR[q]) return q
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (saved && LANG_DIR[saved]) return saved
  } catch { /* storage blocked — fall through */ }
  const list = (navigator.languages?.length ? navigator.languages : [navigator.language || '']).map((l) =>
    String(l).slice(0, 2),
  )
  if (!list.includes('ar') && list[0] === 'he') return 'he'
  return DEFAULT_LANG
}

export function I18nProvider({ children }) {
  const [lang, setLang] = useState(readInitialLang)

  const t = useMemo(() => {
    const dict = STRINGS[lang] || STRINGS[DEFAULT_LANG]
    const fallback = STRINGS.en
    return (key, vars) => {
      const v = resolve(dict, fallback, key)
      return vars && typeof v === 'string' ? fill(v, vars) : v
    }
  }, [lang])

  // Reflect language + direction on <html> (CSS keys off it), and keep the tab title /
  // description in the visitor's language.
  useEffect(() => {
    const el = document.documentElement
    el.setAttribute('lang', lang)
    el.setAttribute('dir', LANG_DIR[lang] || 'rtl')
    try { window.localStorage.setItem(STORAGE_KEY, lang) } catch { /* fine */ }
    document.title = t('meta.title')
    document.querySelector('meta[name="description"]')?.setAttribute('content', t('meta.description'))
  }, [lang, t])

  const value = useMemo(
    () => ({ lang, setLang, t, dir: LANG_DIR[lang] || 'rtl', rtl: isRTL(lang) }),
    [lang, t],
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used within <I18nProvider>')
  return ctx
}
