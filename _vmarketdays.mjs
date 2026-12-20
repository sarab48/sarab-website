/* الأسواق — expenses per day (2026-12-19). A 3-day market: each day has its own rent /
   transport / AI / other, workers carry the day they worked, the market's own fields are
   "for the whole event", and every total = whole event + Σ days.
   API: create with days + day-tagged workers → exact totals; an empty day dropped; a bad or
   repeated date refused; PATCH without `days` keeps them, with `days: []` clears them.
   UI: 3-day market → table with a column per day → per-day and grand totals live → save →
   server numbers → reopen → shorten the dates: an empty day leaves, a day with costs stays
   (marked out of the dates) → a one-day market keeps the plain fields. Phone check.
   Cleans up after itself.

   Run against `wrangler pages dev dist --port 8786` (ACCESS_DEV_BYPASS=1 in .dev.vars). */
import { chromium } from 'playwright'

const BASE = 'http://localhost:8786'
const API = BASE + '/office/api/markets'
const SHOTS = process.env.SHOTS || '.'
const hdr = { 'Content-Type': 'application/json' }
const call = (method, body) => fetch(API, { method, headers: hdr, body: JSON.stringify(body) })
  .then(async (r) => ({ status: r.status, ...(await r.json()) }))
const results = {}
const tag = 'فحص' + Date.now().toString(36)

// --- API
let r = await call('POST', {
  name: tag + ' ٣ أيام', start_date: '2026-12-17', end_date: '2026-12-19', rent: 300,
  days: [
    { day: '2026-12-17', other: 10, transport: 20 },
    { day: '2026-12-18', other: 12 },
    { day: '2026-12-19', rent: '', other: '' },               // nothing → dropped
  ],
  staff: [{ name: 'أحمد', amount: 100, day: '2026-12-17' }, { amount: 50, day: '2026-12-18' }, { name: 'سامي', amount: 30 }],
  items: [{ product: 'صورة', unit_cost: 2, price: 20, qty: 10 }],
})
let m = r.markets && r.markets.find((x) => x.id === r.id)
results['create: 2 days kept (empty day dropped)'] = !!m && m.days.length === 2 && m.days[0].day === '2026-12-17'
  && m.days[0].transport === 20 && m.days[1].other === 12
results['workers keep their day (none = whole event)'] = !!m && m.staff[0].day === '2026-12-17'
  && m.staff[1].day === '2026-12-18' && m.staff[2].day === null
// sales 200, goods 20, expenses 300 (whole) + 42 (days) + 180 (workers) = 522 → net −342
results['totals: expenses 522 = whole 300 + days 42 + workers 180, net −342'] = !!m && m.expenses === 522 && m.net === -342

r = await call('POST', { name: tag + ' x', days: [{ day: 'x', rent: 5 }] })
results['a day with costs but no date refused'] = r.status === 400 && r.error === 'day-date'
r = await call('POST', { name: tag + ' x', days: [{ day: '2026-12-17', rent: 5 }, { day: '2026-12-17', other: 1 }] })
results['the same day twice refused'] = r.status === 400 && r.error === 'day-twice'

r = await call('PATCH', { id: m.id, misc_cost: 8 })
m = r.markets.find((x) => x.id === m.id)
r = await call('PATCH', { id: m.id, items: [{ product: 'صورة', unit_cost: 2, price: 20, qty: 7, day: '2026-12-17' },
  { product: 'صورة', unit_cost: 2, price: 20, qty: 3, day: 'nonsense' }] })
m = r.markets.find((x) => x.id === m.id)
results['product lines keep their day (bad date → no day)'] = m.items.length === 2 && m.items[0].day === '2026-12-17'
  && m.items[1].day === null && m.revenue === 200
results['PATCH without days keeps them (expenses 530)'] = m.days.length === 2 && m.expenses === 530
r = await call('PATCH', { id: m.id, days: [] })
m = r.markets.find((x) => x.id === m.id)
results['PATCH with days: [] clears them (expenses 488)'] = m.days.length === 0 && m.expenses === 488
await call('DELETE', { id: m.id })

// --- UI (desktop)
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
const pageErrors = []
page.on('pageerror', (e) => pageErrors.push(String(e)))
page.on('dialog', (d) => d.accept())
await page.goto(BASE + '/office/', { waitUntil: 'networkidle' })
await page.click('button[data-tab="markets"]')
await page.waitForSelector('#mktNew')
await page.click('#mktNew')
const f = '#markets .mkform'
results['UI: a new market has the plain cost fields, no day table'] = !(await page.$(`${f} .mkdays`))
  && !!(await page.$(`${f} .mkcosts [data-k="rent"]`))
await page.fill(`${f} [data-k="name"]`, tag + ' واجهة')
await page.fill(`${f} [data-k="start_date"]`, '2026-12-17')
await page.fill(`${f} [data-k="end_date"]`, '2026-12-19')
await page.waitForSelector(`${f} .mkdays`)
results['UI: dates over 3 days → a column per day'] = (await page.$$(`${f} .mkdays [data-dk="rent"]`)).length === 3
  && (await page.textContent(`${f} .mkdays thead`)).includes('17/12')
await page.fill(`${f} .mkdays .mkd-all [data-k="rent"]`, '300')
await page.fill(`${f} [data-dk="other"][data-day="2026-12-17"]`, '10')
await page.fill(`${f} [data-dk="transport"][data-day="2026-12-18"]`, '20')
await page.fill(`${f} tr.mkw:nth-child(1) [data-w="amount"]`, '100')
await page.selectOption(`${f} tr.mkw:nth-child(1) [data-w="day"]`, '2026-12-17')
await page.click(`${f} .mkw-add`)
results['UI: a new worker line takes the day of the line above'] =
  (await page.inputValue(`${f} tr.mkw:nth-child(2) [data-w="day"]`)) === '2026-12-17'
await page.fill(`${f} tr.mkw:nth-child(2) [data-w="amount"]`, '50')
await page.selectOption(`${f} tr.mkw:nth-child(2) [data-w="day"]`, '2026-12-18')
// products: one row each, a «كم بعت» box per day
results['UI: product table has a quantity box per day'] = (await page.$$(`${f} tr.mkit:nth-child(1) [data-q]`)).length === 3
const P = (n, k) => `${f} tr.mkit:nth-child(${n}) [data-i="${k}"]`, Q = (n, d) => `${f} tr.mkit:nth-child(${n}) [data-q="${d}"]`
await page.fill(P(1, 'product'), 'صورة'); await page.fill(P(1, 'unit_cost'), '2'); await page.fill(P(1, 'price'), '20')
await page.fill(Q(1, '2026-12-17'), '10'); await page.fill(Q(1, '2026-12-18'), '5')
await page.click(`${f} .mkit-add`)
await page.fill(P(2, 'product'), 'إطار'); await page.fill(P(2, 'unit_cost'), '15'); await page.fill(P(2, 'price'), '70')
await page.fill(Q(2, '2026-12-19'), '2')
const cell = (attr, d) => page.textContent(`${f} [${attr}="${d}"]`)
results['UI: line total pieces 15 for the 2 days'] = (await page.textContent(`${f} tr.mkit:nth-child(1) .mki-tq`)).trim() === '15'
results['UI: sales per day (200 · 100 · 140)'] = (await cell('data-sales', '2026-12-17')).includes('200')
  && (await cell('data-sales', '2026-12-18')).includes('100') && (await cell('data-sales', '2026-12-19')).includes('140')
results['UI: product costs per day (20 · 10 · 30)'] = (await cell('data-goods', '2026-12-17')).includes('20')
  && (await cell('data-goods', '2026-12-18')).includes('10') && (await cell('data-goods', '2026-12-19')).includes('30')
results['UI: pieces per day (10 · 5 · 2)'] = (await cell('data-sold', '2026-12-17')).trim() === '10'
  && (await cell('data-sold', '2026-12-19')).trim() === '2'
// net: 17 = 200 − 20 − 110 = 70 · 18 = 100 − 10 − 70 = 20 · 19 = 140 − 30 = 110 · whole −300 · all −100
results['UI: net per day (70 · 20 · 110 · whole −300 · all −100)'] = (await cell('data-net', '2026-12-17')).includes('70')
  && (await cell('data-net', '2026-12-18')).includes('20') && (await cell('data-net', '2026-12-19')).includes('110')
  && (await cell('data-net', '')).includes('-300') && (await cell('data-net', '*')).includes('-100')
const ct = (d) => page.textContent(`${f} [data-ct="${d}"]`)
results['UI: day totals live (17: 110 · 18: 70 · 19: —)'] = (await ct('2026-12-17')).includes('110')
  && (await ct('2026-12-18')).includes('70') && (await ct('2026-12-19')).trim() === '—'
results['UI: grand total 480 (300 whole + 30 days + 150 workers)'] = (await ct('*')).includes('480')
results['UI: summary net −100'] = (await page.textContent(`${f} .mksum`)).includes('-100')
await page.screenshot({ path: `${SHOTS}/mkd-form.png`, fullPage: true })
await page.click(`${f} .mk-save`)
await page.waitForSelector('#markets .mkform', { state: 'detached' })
let list = await fetch(API).then((x) => x.json())
let saved = list.markets.find((x) => x.name === tag + ' واجهة')
results['UI: saved — 2 days, workers with days, expenses 480'] = !!saved && saved.days.length === 2 && saved.rent === 300
  && saved.staff.map((w) => w.day).join() === '2026-12-17,2026-12-18' && saved.expenses === 480
results['UI: saved — 3 product lines with their day, sales 440, net −100'] = !!saved && saved.items.length === 3
  && saved.items.map((i) => i.day).join() === '2026-12-17,2026-12-18,2026-12-19' && saved.revenue === 440 && saved.net === -100

// reopen and shorten the dates
await page.evaluate((id) => document.querySelector(`#mktbox tr.mrow[data-id="${id}"]`).click(), saved.id)
await page.waitForSelector(`${f} .mkdays`)
results['UI: reopened with the day values'] = (await page.inputValue(`${f} [data-dk="other"][data-day="2026-12-17"]`)) === '10'
  && (await page.inputValue(`${f} tr.mkw:nth-child(2) [data-w="day"]`)) === '2026-12-18'
  && (await page.$$(`${f} tr.mkit`)).length === 3 && (await page.inputValue(Q(1, '2026-12-18'))) === '5'
await page.fill(`${f} [data-k="end_date"]`, '2026-12-18')
results['UI: end → 18th: the 19th stays — it sold something'] = (await page.$$(`${f} .mkdays [data-dk="rent"]`)).length === 3
  && (await page.inputValue(Q(2, '2026-12-19'))) === '2'
await page.fill(Q(2, '2026-12-19'), '')
await page.fill(`${f} [data-k="end_date"]`, '2026-12-17')
await page.fill(`${f} [data-k="end_date"]`, '2026-12-18')
results['UI: …and leaves once its sale is cleared'] = (await page.$$(`${f} .mkdays [data-dk="rent"]`)).length === 2
await page.fill(`${f} [data-k="end_date"]`, '')
await page.fill(`${f} [data-k="start_date"]`, '2026-12-17')
const head = await page.textContent(`${f} .mkdays thead`)
results['UI: a day with costs never disappears (18th stays, out of the dates)'] =
  (await page.$$(`${f} .mkdays [data-dk="rent"]`)).length === 2 && head.includes('خارج التواريخ')
  && (await page.inputValue(Q(1, '2026-12-18'))) === '5'
  && (await page.inputValue(`${f} [data-dk="transport"][data-day="2026-12-18"]`)) === '20'
await page.click(`${f} .mk-cancel`)
const old = await call('POST', { name: tag + ' قديم', start_date: '2026-12-17', end_date: '2026-12-19',
  items: [{ product: 'صورة', unit_cost: 2, price: 20, qty: 12 }] })
await page.evaluate(() => loadMarkets())
await page.waitForSelector(`#mktbox tr.mrow[data-id="${old.id}"]`)
await page.evaluate((id) => document.querySelector(`#mktbox tr.mrow[data-id="${id}"]`).click(), old.id)
await page.waitForSelector(`${f} .mkdays`)
results['UI: an old line with no day shows under «بدون يوم» (12) and counts'] =
  (await page.inputValue(`${f} tr.mkit:nth-child(1) [data-q=""]`)) === '12'
  && (await page.textContent(`${f} [data-sales=""]`)).includes('240')
await page.fill(`${f} tr.mkit:nth-child(1) [data-q=""]`, '')
await page.fill(`${f} tr.mkit:nth-child(1) [data-q="2026-12-17"]`, '12')
await page.click(`${f} .mk-save`)
await page.waitForSelector('#markets .mkform', { state: 'detached' })
const moved = (await fetch(API).then((x) => x.json())).markets.find((x) => x.id === old.id)
results['UI: moving it to a day saves one dated line, same sales'] = moved.items.length === 1
  && moved.items[0].day === '2026-12-17' && moved.revenue === 240
await call('DELETE', { id: old.id })
await browser.close()

// --- phone
const phone = await chromium.launch()
const mp = await (await phone.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage()
mp.on('pageerror', (e) => pageErrors.push(String(e)))
await mp.goto(BASE + '/office/', { waitUntil: 'networkidle' })
await mp.click('button[data-tab="markets"]')
await mp.waitForSelector('#mktbox tr.mrow')
await mp.evaluate((id) => document.querySelector(`#mktbox tr.mrow[data-id="${id}"]`).click(), saved.id)
await mp.waitForSelector('#markets .mkdays')
results['phone: day table opens with its totals'] = (await mp.textContent('#markets [data-ct="*"]')).includes('480')
  && (await mp.textContent('#markets [data-net="*"]')).includes('-100')
results['phone: the form stays inside the screen'] = await mp.evaluate(() => document.documentElement.scrollWidth <= 390)
await mp.screenshot({ path: `${SHOTS}/mkd-phone.png`, fullPage: true })
await phone.close()
results['no page errors'] = pageErrors.length === 0

await call('DELETE', { id: saved.id })
const end = await fetch(API).then((x) => x.json())
results['cleanup: no test markets left'] = !end.markets.some((x) => x.name.startsWith(tag))

console.table(results)
if (Object.values(results).some((v) => !v)) { console.error(pageErrors); process.exit(1) }
console.log('✓ market expenses per day verified, test rows removed')
