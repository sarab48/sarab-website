// Trilingual config. Order here = order in the language switcher (Arabic first: it is the
// language most visitors read). `dir` drives document direction + RTL mirroring.
export const LANGUAGES = [
  { code: 'ar', label: 'ع', name: 'العربية', dir: 'rtl' },
  { code: 'he', label: 'עב', name: 'עברית', dir: 'rtl' },
  { code: 'en', label: 'EN', name: 'English', dir: 'ltr' },
]

export const DEFAULT_LANG = 'ar'
export const STORAGE_KEY = 'sarab.lang' // same key as the current site: a returning visitor keeps their language

export const LANG_DIR = Object.fromEntries(LANGUAGES.map((l) => [l.code, l.dir]))
export const isRTL = (code) => LANG_DIR[code] === 'rtl'
