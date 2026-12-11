// Site-level config (same values as the current site — nothing here touches the office).
export const SITE = {
  instagram: 'sarab_ai25',
  instagramUrl: 'https://instagram.com/sarab_ai25',

  // WhatsApp number in international format, digits only, no '+'.
  whatsappNumber: '972544997768',

  // Booking backend — the existing Cloudflare Pages Function (functions/api/book.js).
  // The request body keeps the exact shape that function already accepts.
  formEndpoint: '/api/book',

  // Owner switches — turn a part of the page off without touching anything else.
  showFounderNote: true, // the signed note from the founder
  showTowns: true, // the ribbon of towns SARAB has worked in
  showStats: true, // the events / towns / 2027 numbers
  showWords: true, // clients' WhatsApp messages ("In their words")

  // Meta Pixel — ON (owner, 2026-12-05). This is the ad account's own pixel,
  // "sarab-campaign-data-06.06.26". Empty the quotes to switch it off again.
  // It only ever runs on sarabaibooth.com (never from localhost or a preview address), and
  // only for visitors who say OK in the small notice. See lib/pixel.js and docs/08-REDESIGN-V2.md.
  metaPixelId: import.meta.env.VITE_META_PIXEL_ID || '1016998854003703',

  // The private review copy (tools/preview.sh builds it with VITE_PREVIEW=1): a separate
  // address that is NOT the real site — no office behind it, no visits counted, no pixel.
  preview: import.meta.env.VITE_PREVIEW === '1',

  // While reviewing — locally (`npm run dev`) or on the private review copy — the form
  // never touches the network, so a test submission can't create a row in the real office.
  // Production builds post for real.
  formDemo: import.meta.env.DEV || import.meta.env.VITE_PREVIEW === '1',
}

// 972544997768 → 054-499-7768 (how the number is written locally)
export const phoneDisplay = () => {
  const n = SITE.whatsappNumber.replace(/\D/g, '').replace(/^972/, '0')
  return n.length === 10 ? `${n.slice(0, 3)}-${n.slice(3, 6)}-${n.slice(6)}` : n
}

export const whatsappLink = (text) => {
  const n = SITE.whatsappNumber.replace(/\D/g, '')
  if (!n) return SITE.instagramUrl
  const q = text ? `?text=${encodeURIComponent(text)}` : ''
  return `https://wa.me/${n}${q}`
}
