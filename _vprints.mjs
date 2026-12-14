/* 🖨 السعر حسب الصور المطبوعة — per-print pricing verification (2026-12-14).
   API: a booking created with print lines gets price = Σ price × count (empty lines dropped);
   the real count wins over the expected one, line by line; a PATCH without `prints` leaves
   the lines and the price alone; a PATCH with `prints: []` removes them and the typed price
   stands; a completed booking's Finance row price follows the lines (paid untouched); a
   line with no numbers is kept but not priced; DELETE takes the lines with the booking.
   UI: new booking → 🖨 button → type a line → price fills itself (read-only), المتبقي
   follows, «تقدير» until the real count → real count → save → reopen: lines back, price and
   المتبقي unchanged by the opening → remove the line → price editable again. A normal
   booking shows only the button. Phone viewport. Cleans up after itself.

   Run against `wrangler pages dev dist --port 8788` (ACCESS_DEV_BYPASS=1 in .dev.vars). */
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'

const BASE = 'http://localhost:8788'
const hdr = { 'Content-Type': 'application/json' }
const send = (path, body, method = 'POST') => fetch(BASE + path, { method, headers: hdr, body: body ? JSON.stringify(body) : undefined })
  .then(async (r) => ({ status: r.status, ...(await r.json()) }))
const one = (id) => send('/office/api/bookings/' + id, null, 'GET')
const results = {}
const tag = 'فحص' + Date.now().toString(36)
const made = []

// --- API
let r = await send('/office/api/bookings', {
  first_name: tag, last_name: 'حضانة', phone: '0590000077', occasion: 'حضانة', status: 'عرض سعر',
  event_date: '2034-03-01', price: 999, deposit: '',
  prints: [{ size: '15x20', unit_price: 18, expected_qty: 20, actual_qty: '' }, { size: '', unit_price: '', expected_qty: '', actual_qty: '' }],
})
const A = r.row
made.push(A.id)
results['create: price = 18 × 20 expected = 360 (typed 999 ignored)'] = A.price === 360
results['create: empty line dropped, 1 line saved'] = r.prints.length === 1 && r.prints[0].size === '15x20' && r.prints[0].actual_qty === null

let g = await one(A.id)
results['GET one returns the lines'] = g.prints.length === 1 && g.prints[0].unit_price === 18 && g.prints[0].expected_qty === 20

r = await send('/office/api/bookings/' + A.id, { prints: [{ size: '15x20', unit_price: 18, expected_qty: 20, actual_qty: 22 }] }, 'PATCH')
results['real count wins: 18 × 22 = 396'] = r.row.price === 396 && r.prints[0].actual_qty === 22

r = await send('/office/api/bookings/' + A.id, { notes: 'بدون أسطر', price: 1 }, 'PATCH')
g = await one(A.id)
results['PATCH without prints: lines kept'] = g.prints.length === 1
// (the drawer never sends a typed price while lines price it — but the API takes it as sent)

r = await send('/office/api/bookings/' + A.id, {
  status: 'مكتمل', remaining: 0,
  prints: [{ size: '15x20', unit_price: 18, expected_qty: 20, actual_qty: 22 }, { size: '10x15', unit_price: 12, expected_qty: 10 }],
}, 'PATCH')
// 396 + 120 = 516
results['two sizes: 18 × 22 + 12 × 10 expected = 516'] = r.row.price === 516 && r.prints.length === 2
const fin = () => send('/office/api/finance', null, 'GET').then((x) => x.events.find((e) => e.booking_no === A.booking_no))
let f = await fin()
results['completed → Finance row seeded at 516'] = !!f && f.price === 516
const paidBefore = f && f.paid

r = await send('/office/api/bookings/' + A.id, {
  prints: [{ size: '15x20', unit_price: 18, expected_qty: 20, actual_qty: 25 }, { size: '10x15', unit_price: 12, expected_qty: 10, actual_qty: 8 }, { size: 'مغناطيس' }],
}, 'PATCH')
f = await fin()
// 450 + 96 = 546
results['after the event: price 546, Finance price follows, paid untouched'] = r.row.price === 546 && f.price === 546 && f.paid === paidBefore
results['line with only a size: kept, not priced'] = r.prints.length === 3 && r.prints[2].size === 'مغناطيس' && r.prints[2].unit_price === null

r = await send('/office/api/bookings/' + A.id, { prints: [], price: 500 }, 'PATCH')
g = await one(A.id)
results['prints: [] removes the lines, typed price stands'] = g.prints.length === 0 && g.row.price === 500
f = await fin()
results['Finance price untouched when no lines price it'] = f.price === 546

r = await send('/office/api/bookings/' + A.id, { prints: 'x' }, 'PATCH')
results['prints not a list → ignored (no-fields)'] = r.status === 400 && r.error === 'no-fields'
r = await send('/office/api/bookings/' + A.id, { prints: Array.from({ length: 31 }, () => ({ size: 'a' })) }, 'PATCH')
results['more than 30 lines refused'] = r.status === 400 && r.error === 'too-many-prints'

// --- UI (desktop)
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
const errors = []
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()) })
page.on('dialog', (d) => d.accept())
await page.goto(BASE + '/office/', { waitUntil: 'networkidle' })
await page.waitForSelector('#grid tbody tr[data-id]', { timeout: 15000 })

await page.click('#newBtn')
await page.waitForSelector('#drawer.open #prOpen')
results['UI new: box closed, only the 🖨 button'] = await page.locator('#prOpen').isVisible() && !(await page.locator('#prBody').isVisible())
await page.fill('#f_first_name', tag)
await page.fill('#f_last_name', 'واجهة')
await page.fill('#f_phone', '0590000078')
await page.fill('#f_event_date', '2034-03-02')
await page.fill('#f_deposit', '100')
await page.click('#prOpen')
await page.fill('#printbox tr.prl:nth-child(1) [data-p="size"]', '15x20')
await page.fill('#printbox tr.prl:nth-child(1) [data-p="unit_price"]', '18')
await page.fill('#printbox tr.prl:nth-child(1) [data-p="expected_qty"]', '30')
results['UI: price fills itself (540), read-only'] = (await page.inputValue('#f_price')) === '540'
  && await page.locator('#f_price').evaluate((el) => el.readOnly)
results['UI: remaining follows (540 − 100 = 440)'] = (await page.inputValue('#f_remaining')) === '440'
results['UI: marked as an estimate'] = (await page.textContent('#prSum')).includes('تقدير')
await page.click('#prAdd')
await page.fill('#printbox tr.prl:nth-child(2) [data-p="size"]', '10x15')
await page.fill('#printbox tr.prl:nth-child(2) [data-p="unit_price"]', '12')
await page.fill('#printbox tr.prl:nth-child(2) [data-p="expected_qty"]', '5')
await page.fill('#printbox tr.prl:nth-child(1) [data-p="actual_qty"]', '28')
await page.fill('#printbox tr.prl:nth-child(2) [data-p="actual_qty"]', '6')
// 18 × 28 + 12 × 6 = 504 + 72 = 576
const sumTxt = await page.textContent('#prSum')
results['UI: real counts → 576, «حسب العدد الفعلي», line sums shown'] = (await page.inputValue('#f_price')) === '576'
  && sumTxt.includes('576') && sumTxt.includes('الفعلي') && (await page.textContent('#printbox tr.prl:nth-child(2) .prl-sum')).includes('72')
await page.screenshot({ path: '/tmp/claude-1000/s/987299009921/scratchpad/prints-new.png' })
await page.click('#saveBtn')
await page.waitForFunction(() => /أُنشئ/.test(document.querySelector('#toast').textContent))
const list = await send('/office/api/bookings?q=' + encodeURIComponent(tag), null, 'GET')
const B = list.rows.find((x) => x.last_name === 'واجهة')
if (B) made.push(B.id)
g = B && await one(B.id)
results['UI save: booking price 576, 2 lines, remaining 476'] = !!B && B.price === 576 && g.prints.length === 2 && B.remaining === 476

// reopen: the lines come back, opening changes nothing
await page.fill('#q', tag)
await page.waitForSelector(`#grid tr[data-id="${B.id}"]`)
await page.click(`#grid tr[data-id="${B.id}"]`)
await page.waitForSelector('#printbox tr.prl')
await page.waitForFunction(() => document.querySelectorAll('#printbox tr.prl').length === 2)
results['UI reopen: box open with the 2 lines, price read-only 576'] = await page.locator('#prBody').isVisible()
  && (await page.inputValue('#f_price')) === '576' && await page.locator('#f_price').evaluate((el) => el.readOnly)
results['UI reopen: remaining unchanged by opening (476)'] = (await page.inputValue('#f_remaining')) === '476'
await page.screenshot({ path: '/tmp/claude-1000/s/987299009921/scratchpad/prints-reopen.png' })
// remove both lines → price editable again
await page.click('#printbox tr.prl:nth-child(2) .prl-del')
results['UI: removing a line reprices (504)'] = (await page.inputValue('#f_price')) === '504'
await page.click('#printbox tr.prl:nth-child(1) .prl-del')
results['UI: no lines → price editable again'] = !(await page.locator('#f_price').evaluate((el) => el.readOnly))
await page.fill('#f_price', '450')
await page.click('#saveBtn')
await page.waitForFunction(() => /تم الحفظ/.test(document.querySelector('#toast').textContent))
g = await one(B.id)
results['UI save without lines: lines gone, typed price 450'] = g.prints.length === 0 && g.row.price === 450

// a normal booking (the first test one, now without lines): button only, price editable
await page.click(`#grid tr[data-id="${A.id}"]`)
await page.waitForSelector('#drawer.open #prOpen')
results['UI normal booking: button only, price editable'] = await page.locator('#prOpen').isVisible()
  && !(await page.locator('#f_price').evaluate((el) => el.readOnly)) && (await page.inputValue('#f_price')) === '500'
await page.click('#closeBtn').catch(() => page.keyboard.press('Escape'))
await browser.close()

// --- phone
const phone = await chromium.launch()
const mp = await (await phone.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage()
mp.on('pageerror', (e) => errors.push('phone: ' + e.message))
await mp.goto(BASE + '/office/', { waitUntil: 'networkidle' })
await mp.waitForSelector('#grid tbody tr[data-id]', { timeout: 15000 })
await mp.click('#newBtn')
await mp.waitForSelector('#drawer.open #prOpen')
await mp.click('#prOpen')
await mp.fill('#printbox tr.prl:nth-child(1) [data-p="size"]', '15x20')
await mp.fill('#printbox tr.prl:nth-child(1) [data-p="unit_price"]', '18')
await mp.fill('#printbox tr.prl:nth-child(1) [data-p="expected_qty"]', '20')
await mp.fill('#printbox tr.prl:nth-child(1) [data-p="actual_qty"]', '22')
const box = await mp.locator('#printbox').boundingBox()
results['phone: box fits the screen, price 396'] = box.width <= 390 && (await mp.inputValue('#f_price')) === '396'
await mp.locator('#printbox').scrollIntoViewIfNeeded()
await mp.screenshot({ path: '/tmp/claude-1000/s/987299009921/scratchpad/prints-phone.png' })
await phone.close()
results['no page errors'] = errors.length === 0

// --- cleanup + DELETE takes the lines
const withLines = await send('/office/api/bookings/' + A.id, { prints: [{ size: 'x', unit_price: 1, expected_qty: 1 }] }, 'PATCH')
for (const id of made) await send('/office/api/bookings/' + id, null, 'DELETE')
const fins = await send('/office/api/finance', null, 'GET')
for (const e of fins.events.filter((e) => e.booking_no === A.booking_no || (B && e.booking_no === B.booking_no))) {
  await send('/office/api/finance', { table: 'event', id: e.id }, 'DELETE')
}
const left = JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'sarab-bookings', '--local', '--json', '--command',
  `SELECT COUNT(*) AS n FROM booking_prints WHERE booking_id IN (${made.join(',')})`], { encoding: 'utf8' }))[0].results[0].n
results['DELETE booking takes its lines; cleanup done'] = withLines.prints.length === 1 && left === 0

console.table(results)
if (Object.values(results).some((v) => !v)) { console.error(errors); process.exit(1) }
console.log('✓ per-print pricing verified, test rows removed')
