/* 2026-12-14 fixes, verified end to end on a LOCAL D1 (never the live one):
   1. Website lead source — Instagram/Facebook link taps (fbclid, ig+social) are NOT
      a paid Meta ad; only a paid utm_medium or a utm_campaign on a Meta link is, and a
      utm_campaign naming an office campaign becomes that campaign.
   2. CAPI's fromMeta follows مصدر العميل only (a website fbclid no longer forces Meta).
   3. تاريخ الحجز stamps when the drawer (which sends booked_at blank) turns a lead
      into a booking — and an old booking merely re-saved does NOT get today's date.
   4. المتبقي: price typed + عربون recorded in one drawer sitting → the field shows
      price − ledger and the save stores it (SARAB-157's case).
   Run against `wrangler pages dev dist --port 8798` (ACCESS_DEV_BYPASS=1 in .dev.vars).
   Cleans up the rows and the campaign it creates. */
import { chromium } from 'playwright'

const BASE = 'http://localhost:8798'
const hdr = { 'Content-Type': 'application/json' }
const j = (r) => r.json()
const send = (path, body, method = 'POST') =>
  fetch(BASE + path, { method, headers: hdr, body: JSON.stringify(body) }).then(j)
const get = (path) => fetch(BASE + path).then(j)
const today = new Date().toISOString().slice(0, 10)

const results = {}
const made = []
const CAMP = 'Test-12.2026-site'
const META = 'إعلان ممول (Meta)'

// ---------- 1. website lead source ----------
await send('/office/api/options', { kind: 'meta_campaign', value: CAMP })
const book = async (tag, attr) => {
  const r = await send('/api/book', { name: 'مصدر ' + tag, phone: '05900077' + String(made.length).padStart(2, '0'), lang: 'ar', attr })
  made.push(r.id)
  return (await get('/office/api/bookings/' + r.id)).row.lead_source
}
results.igBio = (await book('ig-bio', { us: 'ig', um: 'social', uc: '', f: 1, r: 'l.instagram.com' })) === 'انستغرام'
results.igRefOnly = (await book('ig-ref', { f: 1, r: 'l.instagram.com' })) === 'انستغرام'
results.fbRef = (await book('fb-ref', { f: 1, r: 'l.facebook.com' })) === 'فيسبوك'
results.fbclidAloneUnknown = (await book('fbclid', { f: 1 })) === null
results.paidMedium = (await book('paid', { us: 'fb', um: 'paid', f: 1 })) === META
results.paidCampaign = (await book('camp', { us: 'ig', um: 'paid', uc: CAMP, f: 1 })) === CAMP
results.unknownCampaign = (await book('camp2', { us: 'ig', um: 'cpc', uc: 'not-in-office', f: 1 })) === META
results.waRef = (await book('wa', { r: 'web.whatsapp.com' })) === 'واتساب'
results.direct = (await book('direct', {})) === null

// ---------- 3. تاريخ الحجز (API, drawer-shaped bodies) ----------
const lead = (await send('/office/api/bookings', { name: 'حجز تاريخ', phone: '0590007790', status: 'استفسار' })).row
made.push(lead.id)
const p1 = await send('/office/api/bookings/' + lead.id, { status: 'مؤكد', booked_at: '', price: '1000' }, 'PATCH')
results.stampOnConfirm = p1.row.booked_at === today
const old = (await send('/office/api/bookings', { name: 'حجز قديم', phone: '0590007791', status: 'مؤكد', booked_at: '2026-08-01' })).row
made.push(old.id)
await send('/office/api/bookings/' + old.id, { booked_at: '' }, 'PATCH')           // owner clears it
const p2 = await send('/office/api/bookings/' + old.id, { status: 'مؤكد', booked_at: '', notes: 'x' }, 'PATCH')
results.noStampOnResave = p2.row.booked_at === null
const p3 = await send('/office/api/bookings/' + lead.id, { status: 'مكتمل', booked_at: '2026-12-01' }, 'PATCH')
results.explicitWins = p3.row.booked_at === '2026-12-01'

// ---------- 2 + 4. office page ----------
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 950 } })
const errors = []
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()) })
page.on('dialog', (d) => d.accept())
try {
  await page.goto(BASE + '/office/', { waitUntil: 'networkidle' })
  await page.waitForSelector('#grid tbody tr[data-id]', { timeout: 15000 })

  results.fromMetaIgnoresFbclid = await page.evaluate(() =>
    !fromMeta({ lead_source: 'انستغرام', extra: JSON.stringify({ attribution: { fbclid: 1 } }) })
    && fromMeta({ lead_source: 'إعلان ممول (Meta)' }))

  // SARAB-157's sitting: confirmed booking, no price yet → type the price, record the
  // عربون in سجل المدفوعات, then save.
  const sitting = (await send('/office/api/bookings', { name: 'جلسة عربون', phone: '0590007792', status: 'مؤكد' })).row
  made.push(sitting.id)
  await page.fill('#q', '0590007792')
  await page.waitForFunction(() => document.querySelectorAll('#grid tbody tr[data-id]').length === 1)
  await page.click('#grid tbody tr[data-id]')
  await page.waitForSelector('#p_amount', { timeout: 10000 })
  await page.fill('#f_price', '2100')
  results.typedPriceFills = (await page.inputValue('#f_remaining')) === '2100'
  await page.fill('#p_amount', '300')
  await page.selectOption('#p_kind', 'عربون')
  await page.click('#payAdd')
  await page.waitForFunction(() => document.querySelectorAll('#paybox .payrow').length === 1)
  await page.waitForFunction(() => document.querySelector('#f_deposit').value === '300')
  results.fieldAfterPayment = (await page.inputValue('#f_remaining')) === '1800'
  await page.click('#saveBtn')
  await page.waitForFunction(() => !document.querySelector('#f_price') || !document.querySelector('.drawer.open, #drawer.open'), { timeout: 5000 }).catch(() => {})
  await page.waitForTimeout(800)
  const saved = (await get('/office/api/bookings/' + sitting.id)).row
  results.savedRemaining = saved.price === 2100 && saved.deposit === 300 && saved.remaining === 1800
  results.tableShowsRemaining = (await page.locator(`#grid tbody tr[data-id="${sitting.id}"] td[data-l="المتبقي"]`).textContent()).includes('1,800')

  // Safety net at save: blank المتبقي on a real booking with a price gets filled.
  const blank = (await send('/office/api/bookings', { name: 'متبقي فارغ', phone: '0590007793', status: 'مؤكد', price: 1500 })).row
  made.push(blank.id)
  await send('/office/api/bookings/' + blank.id, { remaining: '' }, 'PATCH')
  await page.fill('#q', '0590007793')
  // the grid already holds ONE row from the search above — wait for this booking's row
  await page.waitForSelector(`#grid tbody tr[data-id="${blank.id}"]`, { timeout: 10000 })
  await page.click(`#grid tbody tr[data-id="${blank.id}"]`)
  await page.waitForFunction((t) => document.querySelector('#dTitle').textContent.includes(t), 'متبقي فارغ')
  await page.waitForSelector('#p_amount', { timeout: 10000 })
  results.blankBeforeSave = (await page.inputValue('#f_remaining')) === ''
  await page.click('#saveBtn')
  await page.waitForTimeout(1200)
  results.netFillsOnSave = (await get('/office/api/bookings/' + blank.id)).row.remaining === 1500
} finally {
  await browser.close()
  // The مكتمل step seeds a P&L row keyed on booking_no — remove it before the booking, or
  // the next test booking that reuses the number finds it (breaks _vpayments' plSeeded).
  try {
    const fin = await get('/office/api/finance')
    for (const id of made) {
      const no = (await get('/office/api/bookings/' + id)).row?.booking_no
      const ev = no && fin.events.find((e) => e.booking_no === no)
      if (ev) await send('/office/api/finance', { table: 'event', id: ev.id }, 'DELETE')
    }
  } catch { /* best effort */ }
  for (const id of made) await fetch(BASE + '/office/api/bookings/' + id, { method: 'DELETE' })
  await fetch(BASE + '/office/api/options', { method: 'DELETE', headers: hdr, body: JSON.stringify({ kind: 'meta_campaign', value: CAMP }) })
}

results.noPageErrors = errors.length === 0
if (errors.length) console.log(errors.join('\n'))
const failed = Object.entries(results).filter(([, ok]) => !ok)
for (const [k, ok] of Object.entries(results)) console.log(ok ? 'PASS' : 'FAIL', k)
console.log(`${Object.keys(results).length - failed.length}/${Object.keys(results).length} passed`)
process.exit(failed.length ? 1 : 0)
