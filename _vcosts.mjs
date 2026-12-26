/* مصاريف خاصة — free expense lines on an event's Finance row (2026-12-26, for SARAB-163).
   Each line: name, cost of one, count (empty = 1). total_expenses = fixed costs + Σ lines,
   net = paid − total_expenses. Rows with no lines are untouched.
   API: add / edit / keep-when-not-sent / refuse a nameless line / clear / delete with the row.
   UI: a closed button until used; lines, live sum, save, reopen; phone width.
   Run against `wrangler pages dev dist --port 8788` (ACCESS_DEV_BYPASS=1 in .dev.vars).
   Screenshots go to $SHOTS when set. */
import { chromium } from 'playwright'

const BASE = process.env.BASE || 'http://localhost:8788'
const hdr = { 'Content-Type': 'application/json' }
const call = (path, method, body) => fetch(BASE + path, { method, headers: hdr, body: body ? JSON.stringify(body) : undefined })
  .then(async (r) => ({ status: r.status, ...(await r.json()) }))
const fin = (method, body) => call('/office/api/finance', method, body)
const results = {}
const NO = 'TEST-XC' + Date.now().toString(36).slice(-4)
const row = (r) => r.events.find((e) => e.booking_no === NO)
const others = (r) => JSON.stringify(r.events.filter((e) => e.booking_no !== NO))

const start = await fin('GET')
// --- API: paid 1200, 112 prints × 1.5 = 168
let r = await fin('POST', { table: 'event', booking_no: NO, client: 'فحص المصاريف', paid: 1200, printing: 112, print_unit_cost: 1.5 })
let e = row(r)
const id = e.id
results['no lines: expenses 168, net 1032, costs empty'] = e.total_expenses === 168 && e.net_profit === 1032 && e.costs.length === 0
r = await fin('PATCH', { table: 'event', id, costs: [{ label: 'إطارات', unit_cost: '2.5', qty: '100' }, { label: 'ديكور', unit_cost: 150, qty: '' }, { label: '', unit_cost: '', qty: '' }] })
e = row(r)
results['100 × 2.5 + 150 → expenses 568, net 632, empty line dropped'] = e.total_expenses === 568 && e.net_profit === 632 && e.costs.length === 2 && e.costs[1].amount === 150
r = await fin('PATCH', { table: 'event', id, transport: 32 })
e = row(r)
results['editing another field without `costs` keeps the lines (600)'] = e.total_expenses === 600 && e.costs.length === 2
r = await fin('PATCH', { table: 'event', id, transport: 999, costs: [{ label: '', unit_cost: 50 }] })
results['a line with money but no name is refused'] = r.status === 400 && r.error === 'cost-name'
e = row(await fin('GET'))
results['… and nothing of that save is stored'] = e.transport === 32 && e.total_expenses === 600 && e.costs.length === 2
r = await fin('PATCH', { table: 'event', id: 99999999, costs: [{ label: 'x', unit_cost: 1 }] })
results['unknown row → 404'] = r.status === 404
r = await fin('PATCH', { table: 'event', id, costs: [{ label: 'x', unit_cost: 5, qty: 0 }] })
results['count 0 costs nothing (200)'] = row(r).total_expenses === 200
r = await fin('PATCH', { table: 'event', id, transport: '', costs: [] })
results['cleared → back to 168'] = row(r).total_expenses === 168 && row(r).costs.length === 0
r = await fin('PATCH', { table: 'general', id: 99999999, amount: 1, costs: [{ label: 'x' }] })
results['general expenses unaffected (404 on unknown id)'] = r.status === 404

// --- UI
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
const errors = []
page.on('pageerror', (x) => errors.push('pageerror: ' + x.message))
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()) })
const shot = async (p, name) => { if (process.env.SHOTS) await (await p.$('#finev tr.fedit')).screenshot({ path: `${process.env.SHOTS}/${name}.png` }) }
const open = async (p) => {
  await p.goto(BASE + '/office/', { waitUntil: 'networkidle' })
  await p.click('button[data-tab="finance"]')
  await p.waitForSelector('#finev table', { state: 'attached' })
  await p.evaluate(() => document.querySelectorAll('details.sec').forEach((d) => { d.open = true }))
}
const openRow = (p) => p.evaluate((no) => [...document.querySelectorAll('#finev tr.frow')].find((x) => x.textContent.includes(no)).click(), NO)
const rowTxt = () => page.evaluate((no) => [...document.querySelectorAll('#finev tr.frow')].find((x) => x.textContent.includes(no)).textContent, NO)
const ed = '#finev tr.fedit'
await open(page); await openRow(page)
results['UI: closed by default — only a small button'] = await page.isVisible(`${ed} .xcopen`) && !(await page.isVisible(`${ed} .xcbody`))
  && (await page.$eval(`${ed} .xcost`, (x) => x.offsetHeight)) < 50
await shot(page, 'costs-closed')
await page.click(`${ed} .esave`)
await page.waitForSelector(ed, { state: 'detached' })
results['UI: saving with the box closed changes nothing'] = (await rowTxt()).includes('1,032') && !(await rowTxt()).includes('منها خاصة')
await openRow(page)
await page.click(`${ed} .xcopen`)
await page.fill(`${ed} tr.xcl:nth-child(1) [data-c="label"]`, "إطارات 'خشب' <b>")
await page.fill(`${ed} tr.xcl:nth-child(1) [data-c="unit_cost"]`, '3')
await page.fill(`${ed} tr.xcl:nth-child(1) [data-c="qty"]`, '112')
await page.click(`${ed} .xcadd`)
await page.fill(`${ed} tr.xcl:nth-child(2) [data-c="unit_cost"]`, '200')
results['UI: live line sum 336 and total 536'] = (await page.textContent(`${ed} tr.xcl:nth-child(1) .xcl-sum`)).includes('336') && (await page.textContent(`${ed} .psum`)).includes('536')
await shot(page, 'costs-open')
const nErr = errors.length
await page.click(`${ed} .esave`)
await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('اسم المصروف'))
errors.splice(nErr)   // the browser logs the refused save (400) itself
results['UI: nameless line → clear message, typing kept'] = await page.inputValue(`${ed} tr.xcl:nth-child(1) [data-c="qty"]`) === '112'
await page.fill(`${ed} tr.xcl:nth-child(2) [data-c="label"]`, 'استئجار شاشة')
await page.click(`${ed} .esave`)
await page.waitForSelector(ed, { state: 'detached' })
let t = await rowTxt()
results['UI save: expenses 704, net 496, «منها خاصة 536»'] = t.includes('704') && t.includes('496') && t.includes('منها خاصة 536')
await openRow(page)
results['UI reopen: lines showing, text intact'] = await page.isVisible(`${ed} .xcbody`) && await page.inputValue(`${ed} tr.xcl:nth-child(1) [data-c="label"]`) === "إطارات 'خشب' <b>"
await page.click(`${ed} tr.xcl:nth-child(2) .xcl-del`)
await page.click(`${ed} .esave`)
await page.waitForSelector(ed, { state: 'detached' })
results['UI: ✕ on a line + save → 504'] = (await rowTxt()).includes('504')
results['UI: general expenses editor has no such box'] = await page.evaluate(() => { document.querySelector('#fingen .fadd').click(); return !!document.querySelector('#fingen .fedit') && !document.querySelector('#fingen .xcost') })
const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true })
phone.on('pageerror', (x) => errors.push('phone: ' + x.message))
await open(phone); await openRow(phone)
results['phone: box no wider than the screen'] = (await phone.$eval(`${ed} .xcost`, (x) => x.offsetWidth)) <= 330
  && await phone.$eval(`${ed} .xcl-sum`, (x) => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= 390 })
await shot(phone, 'costs-phone')
await phone.$eval(`${ed} .xcost`, (x) => x.scrollIntoView({ block: 'center' }))
if (process.env.SHOTS) await phone.screenshot({ path: `${process.env.SHOTS}/costs-phone-screen.png` })
await browser.close()
results['no page errors'] = errors.length === 0

// new row created by hand with lines, then cleanup
r = await fin('DELETE', { table: 'event', id })
results['deleting the row removes it'] = !row(r)
r = await fin('POST', { table: 'event', booking_no: NO, paid: 100, costs: [{ label: 'a', unit_cost: 40 }] })
results['a new row can carry lines (40 → net 60), none left over from the deleted one'] = row(r).net_profit === 60 && row(r).costs.length === 1
r = await fin('DELETE', { table: 'event', id: row(r).id })
results['every other event row identical before and after'] = !row(r) && others(r) === others(start)

console.table(results)
if (Object.values(results).some((v) => !v)) { console.error(errors); process.exit(1) }
console.log('✓ special event expenses verified, test rows removed')
