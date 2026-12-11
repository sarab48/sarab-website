import { createContext, useCallback, useContext, useMemo, useState } from 'react'

/*
  The visitor's occasion. It personalises the page (headline, manifesto, WhatsApp text,
  booking form) and can be pinned from a link — handy for ads and for WhatsApp replies:
      sarabaibooth.com/?o=henna        (wedding · bride · henna · engagement · graduation ·
                                        birthday · baptism · corporate · other)
  `office` is the value written to the booking record: the office's own occasion words,
  whatever language the visitor reads — so the dashboard's occasion counts stay clean.
*/
export const OCCASIONS = [
  { id: 'wedding', office: 'عرس' },
  { id: 'bride', office: 'سهرة عروس' },
  { id: 'henna', office: 'حنة' },
  { id: 'engagement', office: 'خطوبة' },
  { id: 'graduation', office: 'تخرج' },
  { id: 'birthday', office: 'عيد ميلاد' },
  { id: 'baptism', office: 'عماد' },
  { id: 'corporate', office: 'شركات' },
  { id: 'other', office: 'أخرى' },
]
export const OCCASION_BY_ID = Object.fromEntries(OCCASIONS.map((o) => [o.id, o]))

// Shown as quick chips in the hero; the form offers the full list.
export const HERO_OCCASIONS = ['wedding', 'bride', 'henna', 'engagement', 'graduation', 'other']
// The headline cycles through these until the visitor picks one.
export const ROTATION = ['wedding', 'bride', 'henna', 'engagement']

const KEY = 'sarab-occ'

function readInitial() {
  if (typeof window === 'undefined') return null
  try {
    const q = new URLSearchParams(window.location.search)
    const fromUrl = q.get('o') || q.get('occasion')
    if (fromUrl && OCCASION_BY_ID[fromUrl]) {
      sessionStorage.setItem(KEY, fromUrl)
      return fromUrl
    }
    const saved = sessionStorage.getItem(KEY)
    if (saved && OCCASION_BY_ID[saved]) return saved
  } catch { /* storage blocked */ }
  return null
}

// A guest who scanned the card handed out at an event: ?from=event (or utm_source=event_card).
function readGuest() {
  if (typeof window === 'undefined') return false
  try {
    const q = new URLSearchParams(window.location.search)
    return q.get('from') === 'event' || /^(event_card|event|qr)$/i.test(q.get('utm_source') || '')
  } catch { return false }
}

const Ctx = createContext(null)

export function OccasionProvider({ children }) {
  const [occasion, setState] = useState(readInitial)
  const [guest] = useState(readGuest)

  const setOccasion = useCallback((id) => {
    const next = id && OCCASION_BY_ID[id] ? id : null
    setState(next)
    try {
      if (next) sessionStorage.setItem(KEY, next)
      else sessionStorage.removeItem(KEY)
    } catch { /* fine */ }
  }, [])

  const value = useMemo(
    () => ({ occasion, setOccasion, chosen: !!occasion, effective: occasion || 'wedding', guest }),
    [occasion, setOccasion, guest],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useOccasion() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useOccasion must be used within <OccasionProvider>')
  return ctx
}
