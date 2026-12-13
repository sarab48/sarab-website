/* الأسواق verification (2026-12-13, simple version) — a market entered like an event.
   API: create with fields + product lines → exact totals (net = Σqty×price − Σqty×cost −
   rent − workers − transport − other), empty lines dropped, a line with numbers but no name
   refused, PATCH replaces the lines in one go (and leaves them alone when `items` is not
   sent), list totals, DELETE removes the market and its lines.
   UI: tab → «+ سوق جديد» → type fields and lines → the live summary matches → save → row
   shows the server's numbers → reopen, edit a line, add one, remove one → save → delete.
   Also a phone viewport check. Cleans up after itself.

   Run against `wrangler pages dev dist --port 8786` (ACCESS_DEV_BYPASS=1 in .dev.vars). */
import { chromium } from 'playwright'

const BASE = 'http://localhost:8786'
const API = BASE + '/office/api/markets'
const hdr = { 'Content-Type': 'application/json' }
const call = (method, body) => fetch(API, { method, headers: hdr, body: JSON.stringify(body) })
  .then(async (r) => ({ status: r.status, ...(await r.json()) }))
const results = {}
const tag = 'فحص' + Date.now().toString(36)

// --- API
let r = await call('POST', {
  name: tag + ' سوق', city: 'حيفا', venue: 'وادي النسناس', start_date: '2026-12-10', end_date: '2026-12-12',
  rent: 1000, transport: 80, other: '',
  staff: [{ name: 'أحمد', amount: 200 }, { name: '', amount: 100 }, { name: '', amount: '' }],   // empty → dropped
  items: [
    { product: 'صورة مطبوعة', unit_cost: 3, price: 30, qty: 40 },
    { product: 'صورة بإطار', unit_cost: 20, price: 80, qty: 6 },
    { product: '', unit_cost: '', price: '', qty: '' },          // empty line → dropped
  ],
})
let m = r.markets && r.markets.find((x) => x.id === r.id)
results['create: market + 2 lines (empty line dropped)'] = !!m && m.items.length === 2 && m.other === null
results['workers: 2 kept (empty dropped), each own pay, total 300'] = !!m && m.staff_n === 2
  && m.staff[0].name === 'أحمد' && m.staff[0].amount === 200 && m.staff[1].name === null && m.staff_cost === 300
// sales 1200 + 480 = 1680; product costs 120 + 120 = 240; expenses 1000+300+80 = 1380; net 60
results['totals: sold 46, sales 1680, costs 240, expenses 1380, net 60'] = !!m && m.sold === 46 && m.revenue === 1680
  && m.goods === 240 && m.expenses === 1380 && m.net === 60

r = await call('POST', { name: tag + ' x', items: [{ product: '', price: 10, qty: 1 }] })
results['line with numbers but no name refused'] = r.status === 400 && r.error === 'item-name'
r = await call('POST', { name: '' })
results['market without a name refused'] = r.status === 400 && r.error === 'missing-name'

r = await call('PATCH', { id: m.id, other: 50 })
m = r.markets.find((x) => x.id === m.id)
results['AI cost counted; PATCH without lists keeps lines + workers (net 10)'] = m.items.length === 2 && m.staff_n === 2 && m.net === 10

r = await call('PATCH', { id: m.id, misc_cost: 20, staff: [{ name: 'سامي', amount: 120 }] })
m = r.markets.find((x) => x.id === m.id)
// expenses 1000 + 120 + 80 + 50 + 20 = 1270 → net 1680 − 240 − 1270 = 170
results['other expenses counted + workers replaced (net 170)'] = m.staff_n === 1 && m.staff_cost === 120 && m.expenses === 1270 && m.net === 170

r = await call('PATCH', { id: m.id, items: [{ product: 'مغناطيس', unit_cost: 5, price: 40, qty: 10 }] })
m = r.markets.find((x) => x.id === m.id)
// sales 400, costs 50, expenses 1270 → net −920
results['PATCH with items replaces them (net −920)'] = m.items.length === 1 && m.items[0].product === 'مغناطيس' && m.net === -920

// Event P&L (Finance tab): «أخرى» is now the AI cost (`other`) and the new «مصاريف أخرى»
// (`misc_cost`) is a cost too — both count in total_expenses.
const finSend = (method, body) => fetch(BASE + '/office/api/finance', { method, headers: hdr, body: JSON.stringify(body) }).then((x) => x.json())
let fin = await finSend('POST', { table: 'event', booking_no: 'TEST-AI', client: tag, paid: 500, worker1: 100, other: 40, misc_cost: 15 })
const ev = fin.events.find((e) => e.booking_no === 'TEST-AI')
results['event P&L: AI 40 + other 15 + worker 100 → expenses 155, net 345'] = !!ev && ev.misc_cost === 15
  && ev.total_expenses === 155 && ev.net_profit === 345
if (ev) await finSend('DELETE', { table: 'event', id: ev.id })

const second = await call('POST', { name: tag + ' ب', start_date: '2025-12-20', rent: 200,
  items: [{ product: 'صورة', unit_cost: 2, price: 25, qty: 20 }] })
const tot = second.totals, all = second.markets
const want = all.reduce((a, x) => a + x.net, 0)
results['list totals add up the markets'] = Math.abs(tot.net - want) < 0.01
results['newest market first'] = all.findIndex((x) => x.id === m.id) < all.findIndex((x) => x.id === second.id)

r = await call('DELETE', { id: second.id })
results['DELETE removes market + its lines'] = !r.markets.some((x) => x.id === second.id)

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
await page.fill(`${f} [data-k="name"]`, tag + ' واجهة')
await page.fill(`${f} [data-k="start_date"]`, '2026-12-19')
await page.fill(`${f} [data-k="city"]`, 'الناصرة')
await page.fill(`${f} [data-k="rent"]`, '500')
await page.fill(`${f} tr.mkw:nth-child(1) [data-w="name"]`, 'أحمد')
await page.fill(`${f} tr.mkw:nth-child(1) [data-w="amount"]`, '120')
await page.click(`${f} .mkw-add`)
await page.fill(`${f} tr.mkw:nth-child(2) [data-w="amount"]`, '80')
await page.fill(`${f} tr.mkit:nth-child(1) [data-i="product"]`, 'صورة')
await page.fill(`${f} tr.mkit:nth-child(1) [data-i="unit_cost"]`, '3')
await page.fill(`${f} tr.mkit:nth-child(1) [data-i="price"]`, '30')
await page.fill(`${f} tr.mkit:nth-child(1) [data-i="qty"]`, '50')
await page.click(`${f} .mkit-add`)
await page.fill(`${f} tr.mkit:nth-child(2) [data-i="product"]`, 'إطار')
await page.fill(`${f} tr.mkit:nth-child(2) [data-i="unit_cost"]`, '15')
await page.fill(`${f} tr.mkit:nth-child(2) [data-i="price"]`, '70')
await page.fill(`${f} tr.mkit:nth-child(2) [data-i="qty"]`, '4')
// sales 1500 + 280 = 1780; costs 150 + 60 = 210; expenses 700 → net 870
const sum = await page.textContent(`${f} .mksum`)
results['UI: live summary while typing (sales 1,780 · net 870)'] = sum.includes('1,780') && sum.includes('870') && sum.includes('210')
results['UI: workers counted (2 · 200 ₪)'] = (await page.textContent(`${f} .mkw-sum`)).includes('2')
  && (await page.textContent(`${f} .mkw-sum`)).includes('200')
const line1 = await page.textContent(`${f} tr.mkit:nth-child(1) .mkit-pro`)
results['UI: line profit shown (50 × 27 = 1,350)'] = line1.includes('1,350')
await page.screenshot({ path: '/tmp/claude-1000/s/602302600126/scratchpad/mks-form.png', fullPage: true })
await page.click(`${f} .mk-save`)
await page.waitForSelector('#markets .mkform', { state: 'detached' })
const rowText = await page.$$eval('#mktbox tr.mrow', (trs) => trs.map((t) => t.textContent))
const uiRow = rowText.find((t) => t.includes(tag + ' واجهة'))
results['UI: saved row shows the server numbers'] = !!uiRow && uiRow.includes('1,780') && uiRow.includes('870') && uiRow.includes('54')

// reopen, change a line, remove the other, save
await page.evaluate((name) => [...document.querySelectorAll('#mktbox tr.mrow')].find((t) => t.textContent.includes(name)).click(), tag + ' واجهة')
await page.waitForSelector(f)
results['UI: reopened form has the 2 lines + 1 empty'] = (await page.$$(`${f} tr.mkit`)).length === 3
await page.fill(`${f} tr.mkit:nth-child(1) [data-i="qty"]`, '60')
await page.click(`${f} tr.mkit:nth-child(2) .mkit-del`)
await page.screenshot({ path: '/tmp/claude-1000/s/602302600126/scratchpad/mks-edit.png', fullPage: true })
await page.click(`${f} .mk-save`)
await page.waitForSelector('#markets .mkform', { state: 'detached' })
const list = await fetch(API).then((x) => x.json())
const saved = list.markets.find((x) => x.name === tag + ' واجهة')
// sales 1800, costs 180, expenses 700 → net 920
results['UI: edit saved (1 line, 60 sold, net 920)'] = !!saved && saved.items.length === 1 && saved.items[0].qty === 60 && saved.net === 920
results['UI: workers kept through the edit (Ahmad 120 + 80)'] = !!saved && saved.staff_n === 2 && saved.staff[0].name === 'أحمد'
  && saved.staff_cost === 200
await page.screenshot({ path: '/tmp/claude-1000/s/602302600126/scratchpad/mks-list.png', fullPage: true })

// delete from the form
await page.evaluate((name) => [...document.querySelectorAll('#mktbox tr.mrow')].find((t) => t.textContent.includes(name)).click(), tag + ' واجهة')
await page.waitForSelector(`${f} .mk-del`)
await page.click(`${f} .mk-del`)
await page.waitForSelector('#markets .mkform', { state: 'detached' })
const after = await fetch(API).then((x) => x.json())
results['UI: delete from the form'] = !after.markets.some((x) => x.name === tag + ' واجهة')
await browser.close()

// --- phone: the form opens and the summary shows
const phone = await chromium.launch()
const mp = await (await phone.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage()
mp.on('pageerror', (e) => pageErrors.push(String(e)))
await mp.goto(BASE + '/office/', { waitUntil: 'networkidle' })
await mp.click('button[data-tab="markets"]')
await mp.waitForSelector('#mktbox tr.mrow')
await mp.evaluate((id) => document.querySelector(`#mktbox tr.mrow[data-id="${id}"]`).click(), m.id)
await mp.waitForSelector('#markets .mksum')
results['phone: form opens with its summary'] = (await mp.textContent('#markets .mksum')).includes('400')
await mp.screenshot({ path: '/tmp/claude-1000/s/602302600126/scratchpad/mks-phone.png', fullPage: true })
await phone.close()
results['no page errors'] = pageErrors.length === 0

await call('DELETE', { id: m.id })
const end = await fetch(API).then((x) => x.json())
results['cleanup: no test markets left'] = !end.markets.some((x) => x.name.startsWith(tag))

console.table(results)
if (Object.values(results).some((v) => !v)) { console.error(pageErrors); process.exit(1) }
console.log('✓ markets (simple) verified, test rows removed')
