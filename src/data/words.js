/*
  Client messages for "In their words" (sections/Words.jsx).

  Every image is a real WhatsApp message a client sent the owner after their event, lifted
  off the chat wallpaper by tools/words.py from his own screenshots in
  media-originals/feedback/ (2026-12-06). Nothing in a message is retyped or redrawn.
  None shows a client's name, number or profile photo — keep it that way (see the tool).
  What each one says, and why these six lead: docs/ASSET-ANALYSIS.md §9.8.
  Transcriptions / translations live in the locale files under `words.items`.
*/
import META from '../assets/words/meta.json'

const files = import.meta.glob('../assets/words/*.webp', { eager: true, query: '?url', import: 'default' })
const word = (id) => ({ id, src: files[`../assets/words/${id}.webp`], ...META[id] })

// Messages are grouped into COLUMNS: three side by side on a wide screen, and the same three
// become the slides you swipe on a phone — so each group is built to come out about the same
// height (a tall message is paired with a short one).
const cols = (groups) => groups.map((ids) => ids.map(word))

// The six that open the section:
//   w02  "all the guests asked where I found you… as if I'd gone to a studio"
//   w09  "the best part of the party"
//   w12  a bride, the morning after: the booth, the photos, the team
//   w01  "wow, what quality"
//   w11  "we got home and everyone was still talking"
//   w04  "the best idea we brought this season… surely not the last time"
export const WORDS = cols([['w02', 'w09'], ['w12', 'w01'], ['w11', 'w04']])

// The other eight, behind "read more" — a second row of three columns.
export const WORDS_MORE = cols([['w05', 'w10', 'w06'], ['w07', 'w13', 'w08'], ['w03', 'w14']])
