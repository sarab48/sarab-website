/*
  Media for the page. Every people photo is derived by tools/assets.sh from ONE folder:
  media-originals/pairs/ — the set the owner re-processed and said he can share
  (2026-12-05, "use those instead of the old"). Ids are that folder's own numbers (01–47);
  each id is a photo as taken in the hall + the SARAB portrait made from it, in perfect
  register. Who is in each one and why these were picked: docs/ASSET-ANALYSIS.md §9.7.
*/
const pairFiles = import.meta.glob('../assets/pairs/*.webp', { eager: true, query: '?url', import: 'default' })
const afterFiles = import.meta.glob('../assets/afters/*.webp', { eager: true, query: '?url', import: 'default' })

const pair = (id) => ({
  id,
  before: pairFiles[`../assets/pairs/${id}-before.webp`],
  after: pairFiles[`../assets/pairs/${id}-after.webp`],
  beforeSm: pairFiles[`../assets/pairs/${id}-before-sm.webp`],
  afterSm: pairFiles[`../assets/pairs/${id}-after-sm.webp`],
})

// The hero plays four: a couple under the bright white arch first (it sits best on the pearl
// page), then the bride's friends by candlelight, a couple in the green garden, and parents
// lifting their baby under the wisteria.
export const HERO_PAIRS = ['12', '16', '08', '43'].map(pair)

// The manifesto lays one pair down as two prints, side by side.
export const DUO_PAIR = pair('04')

// Before/after proof — nine pairs, one per style, none of them a hero pair: grandparents,
// the groom's moment, a father and his boys, a couple, mother and daughter, a couple by
// candlelight, friends, a couple in the garden, one guest alone.
export const PAIRS = ['37', '45', '23', '28', '14', '41', '09', '27', '35'].map(pair)

// Style worlds — the owner's nine styles (his file names in brackets).
const STYLE_OF = {
  candle: ['07', '15', '16', '18', '34', '41'], // Candlelit-Evening
  garden: ['03', '06', '13', '17', '23', '44'], // sunset
  green: ['08', '27', '38'], // wedding
  arch: ['01', '09', '10', '11', '12', '19', '21', '24', '36'], // wedding-white
  wisteria: ['20', '32', '37', '43'], // wedding-wisteria
  rose: ['02', '29', '42', '45', '46'], // Faded-Romance
  ballroom: ['04', '28', '33', '47'], // seamless-gala-ballroom
  rosearch: ['14'], // wedding-magical
  petal: ['35'], // Petal-Cloud
}
const styleById = Object.fromEntries(
  Object.entries(STYLE_OF).flatMap(([style, ids]) => ids.map((id) => [id, style])),
)

// Filter chips: only looks with more than one portrait to show (a chip that opens a single
// picture feels broken). The other looks still appear on the wall, with their name on the tile.
export const STYLE_IDS = Object.keys(STYLE_OF).filter((k) => STYLE_OF[k].length > 1)

// The wall ("All") is a SELECTION of 20, not everything (owner asked "should we have 40+?",
// 2026-12-05): every picture adds a look or a kind of guest — couples, friends, families,
// a baby, grandparents — and all nine looks are there. Mixed so that no two neighbours share
// a look; the first 10 are what shows before "see all". 32 and 33 sit side by side on
// purpose: the same photo in two styles. Choosing a look in the chips shows every portrait
// of that look, including the ones that are not on the wall.
const ORDER = [
  '36', '42', '06', '35', '07', '38', '21', '14', '44', '29',
  '01', '34', '32', '33', '24', '03', '46', '17', '11', '18',
]

const portrait = (id) => ({
  id,
  style: styleById[id],
  src: afterFiles[`../assets/afters/${id}.webp`],
  lg: afterFiles[`../assets/afters/${id}-lg.webp`], // lightbox only
})

export const WALL = ORDER.map(portrait)

// Every portrait of one look: the wall's own first, then the rest.
export const portraitsOf = (style) => {
  const ids = STYLE_OF[style] || []
  return [...ORDER.filter((id) => ids.includes(id)), ...ids.filter((id) => !ORDER.includes(id))].map(portrait)
}

import boothMp4 from '../assets/film/booth.mp4'
import wallMp4 from '../assets/film/wall.mp4'
import printMp4 from '../assets/film/print.mp4'
import boothPoster from '../assets/film/booth.webp'
import wallPoster from '../assets/film/wall.webp'
import printPoster from '../assets/film/print.webp'
import setupStill from '../assets/film/setup.webp'

export const FILM = {
  booth: { id: 'booth', type: 'video', src: boothMp4, poster: boothPoster },
  wall: { id: 'wall', type: 'video', src: wallMp4, poster: wallPoster },
  print: { id: 'print', type: 'video', src: printMp4, poster: printPoster },
  setup: { id: 'setup', type: 'image', src: setupStill },
}
