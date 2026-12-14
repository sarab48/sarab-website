/* تكلفة الصورة الواحدة — the cost of one print in the event P&L (2026-12-14).
   «طباعة صور» (`printing`) is the NUMBER of prints; printing cost = number × print_unit_cost,
   empty = 1 ₪ (what every earlier row was computed with). Everything else unchanged:
   total_expenses = Σ costs, net = paid − total_expenses.
   API: empty unit cost → prints count as ₪; 3.5 ₪ a print → × 3.5; 0 → nothing; cleared → 1 again.
   UI: the row editor shows «🖨 عدد الصور المطبوعة» + «تكلفة الصورة الواحدة ₪» (placeholder 1)
   with a live «تكلفة الطباعة = …» line; saving updates the row's expenses and net.
   Run against `wrangler pages dev dist --port 8788` (ACCESS_DEV_BYPASS=1 in .dev.vars). */
import { chromium } from 'playwright'

const BASE = 'http://localhost:8788'
const hdr = { 'Content-Type': 'application/json' }
const fin = (method, body) => fetch(BASE + '/office/api/finance', { method, headers: hdr, body: body ? JSON.stringify(body) : undefined })
  .then(async (r) => ({ status: r.status, ...(await r.json()) }))
const results = {}
const NO = 'TEST-PC' + Date.now().toString(36).slice(-4)
const row = (r) => r.events.find((e) => e.booking_no === NO)

// --- API: paid 1000, worker 200, transport 50, 120 prints
let r = await fin('POST', { table: 'event', booking_no: NO, client: 'فحص الطباعة', paid: 1000, worker1: 200, transport: 50, printing: 120 })
let e = row(r)
results['no unit cost: 120 prints = 120 ₪ (as before) → expenses 370, net 630'] = !!e && e.print_unit_cost === null && e.total_expenses === 370 && e.net_profit === 630
r = await fin('PATCH', { table: 'event', id: e.id, print_unit_cost: 3.5 })
e = row(r)
results['3.5 ₪ a print: 120 × 3.5 = 420 → expenses 670, net 330'] = e.print_unit_cost === 3.5 && e.total_expenses === 670 && e.net_profit === 330
r = await fin('PATCH', { table: 'event', id: e.id, printing: 30 })
e = row(r)
results['fewer prints, same unit: 30 × 3.5 = 105 → expenses 355'] = e.total_expenses === 355 && e.net_profit === 645
r = await fin('PATCH', { table: 'event', id: e.id, print_unit_cost: 0 })
e = row(r)
results['unit cost 0 → printing costs nothing (expenses 250)'] = e.print_unit_cost === 0 && e.total_expenses === 250
r = await fin('PATCH', { table: 'event', id: e.id, print_unit_cost: '', printing: 120 })
e = row(r)
results['cleared unit cost → 1 ₪ again (expenses 370)'] = e.print_unit_cost === null && e.total_expenses === 370
const k = r.kpi
results['tab totals still the sum of stored rows'] = Math.abs(k.ev_expenses - r.events.reduce((s, x) => s + (Number(x.total_expenses) || 0), 0)) < 0.01

// --- UI
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
const errors = []
page.on('pageerror', (x) => errors.push('pageerror: ' + x.message))
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()) })
await page.goto(BASE + '/office/', { waitUntil: 'networkidle' })
await page.click('button[data-tab="finance"]')
await page.waitForSelector('#finev table', { state: 'attached' })
await page.evaluate(() => document.querySelectorAll('details.sec').forEach((d) => d.open = true))
const openRow = () => page.evaluate((no) =>
  [...document.querySelectorAll('#finev tr.frow')].find((x) => x.textContent.includes(no)).click(), NO)
await openRow()
await page.waitForSelector('#finev tr.fedit [data-k="print_unit_cost"]')
const ed = '#finev tr.fedit'
const label = await page.$eval(`${ed} [data-k="print_unit_cost"]`, (i) => i.closest('.field').querySelector('label').textContent)
const ph = await page.getAttribute(`${ed} [data-k="print_unit_cost"]`, 'placeholder')
results['UI: «تكلفة الصورة الواحدة» field, placeholder 1, beside the print count'] = label.includes('تكلفة الصورة الواحدة') && ph === '1'
  && (await page.$eval(`${ed} [data-k="printing"]`, (i) => i.closest('.field').querySelector('label').textContent)).includes('عدد الصور المطبوعة')
results['UI: live line shows 120 ₪ while empty'] = (await page.textContent(`${ed} .pcost`)).includes('120')
await page.fill(`${ed} [data-k="print_unit_cost"]`, '2.5')
results['UI: typing 2.5 → «تكلفة الطباعة = 300»'] = (await page.textContent(`${ed} .pcost`)).includes('300')
await page.screenshot({ path: '/tmp/claude-1000/s/987299009921/scratchpad/printcost-editor.png' })
await page.click(`${ed} .esave`)
await page.waitForFunction((no) => {
  const tr = [...document.querySelectorAll('#finev tr.frow')].find((x) => x.textContent.includes(no))
  return tr && tr.textContent.includes('550')
}, NO, { timeout: 10000 })
const rowTxt = await page.evaluate((no) => [...document.querySelectorAll('#finev tr.frow')].find((x) => x.textContent.includes(no)).textContent, NO)
// 200 + 50 + 120 × 2.5 = 550 → net 450
results['UI save: row shows expenses 550 and net 450'] = rowTxt.includes('550') && rowTxt.includes('450')
await browser.close()
results['no page errors'] = errors.length === 0

r = await fin('GET')
e = row(r)
results['saved: unit 2.5 stored, expenses 550'] = e.print_unit_cost === 2.5 && e.total_expenses === 550 && e.net_profit === 450
r = await fin('DELETE', { table: 'event', id: e.id })
results['cleanup'] = !row(r)

console.table(results)
if (Object.values(results).some((v) => !v)) { console.error(errors); process.exit(1) }
console.log('✓ cost of one print verified, test row removed')
