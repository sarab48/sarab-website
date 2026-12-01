/* 🧾 الإيصالات الرسمية verification — receipts.js + shared/invoice4u.js, end-to-end
   against a LOCAL STUB that speaks Invoice4U's protocol (never the real service).

   Covers: preview sends nothing; issue → doc number/url stored on the row; one document
   over several payments; tips/refunds/cheques blocked; documented rows frozen (no
   delete, no amount edit, no second issue); Invoice4U error → 'failed' with the text;
   a create whose answer was lost → the retry ADOPTS the existing document via
   GetDocumentByApiIdentifier instead of issuing a second one; skip/unskip; the
   «بانتظار إيصال» list; the drawer panel renders and previews.

   Self-contained: builds nothing, starts the stub on 8799 and `wrangler pages dev dist`
   on 8798 (run `npm run build` first). Uses the LOCAL D1. Cleans up its bookings. */
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { chromium } from 'playwright'

const STUB_PORT = 8799
const BASE = 'http://localhost:8798'
const KEY = 'test-key-0000'

// ---------- the stub ----------
const docs = new Map()          // ApiIdentifier → document
let nextNo = 70004
let mode = 'ok'                 // ok | quota | lose-answer
const calls = { create: 0, lookup: 0, badToken: 0 }
const stub = createServer(async (req, res) => {
  let raw = ''
  for await (const c of req) raw += c
  const body = raw ? JSON.parse(raw) : {}
  const send = (code, d) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(d)) }
  if (req.url === '/__mode') { mode = body.mode; return send(200, { ok: true }) }
  if (body.token !== KEY) { calls.badToken++; return send(200, { d: null }) }
  if (req.url.endsWith('/GetDocumentByApiIdentifier')) {
    calls.lookup++
    const d = docs.get(body.apiIdentifier)
    return send(200, { d: d ? { ...d, PrintOriginalPDFLink: null } : null })
  }
  if (req.url.endsWith('/CreateDocumentWithIdentifierValidation')) {
    calls.create++
    const doc = body.doc
    if (mode === 'quota') return send(200, { d: { Errors: [{ ID: 65, Error: 'NotEnoughDocuments' }], DocumentNumber: 0 } })
    const existing = docs.get(doc.ApiIdentifier)
    if (existing) return send(200, { d: { ...existing, Errors: [{ ID: 134, Error: 'DocumentAlreadyCreated' }] } })
    const itemSum = doc.Items.reduce((s, i) => s + i.Price * i.Quantity, 0)
    const paySum = doc.Payments.reduce((s, p) => s + p.Amount, 0)
    if (Math.abs(itemSum - paySum) > 0.01) return send(200, { d: { Errors: [{ ID: 56, Error: 'PaymentAmountDoesntMatchItemsAmount' }] } })
    const made = {
      ID: crypto.randomUUID(), DocumentNumber: nextNo++, DocumentType: doc.DocumentType, Total: itemSum,
      TotalTaxAmount: 0, CipherTextOriginal: 'cipher' + nextNo, ApiIdentifier: doc.ApiIdentifier,
      PrintOriginalPDFLink: `https://newview.invoice4u.co.il/Views/PDF.aspx?cipher=c${nextNo}`, Errors: [], _sent: doc,
    }
    docs.set(doc.ApiIdentifier, made)
    if (mode === 'lose-answer') { res.writeHead(502); return res.end('Bad gateway') }
    return send(200, { d: made })
  }
  send(404, { d: null })
})
await new Promise((r) => stub.listen(STUB_PORT, '127.0.0.1', r))

const server = spawn('npx', ['wrangler', 'pages', 'dev', 'dist', '--port', '8798', '--log-level', 'warn',
  '--binding', `INVOICE4U_API_KEY=${KEY}`, '--binding', `INVOICE4U_API_BASE=http://127.0.0.1:${STUB_PORT}`,
], { stdio: 'ignore' })
const shutdown = () => { try { server.kill('SIGTERM') } catch {} ; try { stub.close() } catch {} }
process.on('exit', shutdown)

const j = (r) => r.json()
const send = (path, body, method = 'POST') =>
  fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(j)
const get = (path) => fetch(BASE + path).then(j)
const setMode = (m) => fetch(`http://127.0.0.1:${STUB_PORT}/__mode`, { method: 'POST', body: JSON.stringify({ mode: m }) })
for (let i = 0; ; i++) {
  try { await get('/office/api/meta'); break } catch {
    if (i > 60) { shutdown(); throw new Error('pages dev never came up on 8798') }
    await new Promise((r) => setTimeout(r, 1000))
  }
}

const seeded = []
const seed = async (b) => { const r = await send('/office/api/bookings', b); seeded.push(r.row.id); return r.row }
const pay = async (booking_id, amount, kind, method, paid_on) =>
  (await send('/office/api/payments', { booking_id, amount, kind, method, paid_on })).payments
const R = (body) => send('/office/api/receipts', body)
const results = {}
let browser
try {
  const A = await seed({ name: 'إيصال تجربة', first_name: 'إيصال', last_name: 'تجربة', phone: '0590000031',
    email: 'client@example.com', status: 'مكتمل', event_date: '2031-05-20', price: 1500 })
  let ps = await pay(A.id, 300, 'عربون', 'Bit', '2031-04-01')
  ps = await pay(A.id, 1200, 'دفعة', 'نقداً', '2031-05-20')
  ps = await pay(A.id, 100, 'إكرامية', 'نقداً', '2031-05-20')
  const [adv, rest, tip] = [ps.find((p) => p.kind === 'عربون'), ps.find((p) => p.kind === 'دفعة'), ps.find((p) => p.kind === 'إكرامية')]

  // 1) Booking view: tip blocked, defaults from the booking.
  let v = await get('/office/api/receipts?booking=' + A.id)
  results.view = v.configured && v.payments.find((p) => p.id === tip.id).blocker === 'tip'
    && !v.payments.find((p) => p.id === adv.id).blocker && v.defaults.name === 'إيصال تجربة'
    && v.defaults.email === 'client@example.com'

  // 2) Preview: exact body, nothing sent.
  let r = await R({ action: 'preview', payment_ids: [rest.id, adv.id], name: 'שם בעברית', identifier: '123-456-782', item: '' })
  const d = r.doc
  results.preview = r.ok && calls.create === 0 && d.DocumentType === 3 && d.GeneralCustomer.Name === 'שם בעברית'
    && d.GeneralCustomer.Identifier === '123456782' && d.Items[0].Price === 1500 && d.Items[0].Name === 'עמדת צילום'
    && d.Payments.length === 2 && d.Payments[0].PaymentType === 8 && d.Payments[1].PaymentType === 4
    && d.ApiIdentifier === `sarab-pay-${Math.min(adv.id, rest.id)}-${Math.max(adv.id, rest.id)}` && !d.AssociatedEmails
  const advOnly = await R({ action: 'preview', payment_ids: [adv.id], name: 'x' })
  results.advanceItem = advOnly.doc.Items[0].Name === 'מקדמה עמדת צילום'

  // 3) Tip can't be on a document.
  r = await R({ action: 'issue', payment_ids: [tip.id], name: 'x' })
  results.tipBlocked = !r.ok && r.error === 'not-receiptable' && calls.create === 0

  // 4) Quota error → failed with the text, rows unfrozen for retry.
  await setMode('quota')
  r = await R({ action: 'issue', payment_ids: [adv.id, rest.id], name: 'שם' })
  v = await get('/office/api/receipts?booking=' + A.id)
  const fa = v.payments.find((p) => p.id === adv.id)
  results.failedStored = !r.ok && r.error === 'issue-failed' && fa.doc_status === 'failed' && /65/.test(fa.doc_error) && !fa.doc_number

  // 5) Answer lost after Invoice4U DID create → failed; the retry adopts, no 2nd create.
  await setMode('lose-answer')
  r = await R({ action: 'issue', payment_ids: [adv.id, rest.id], name: 'שם', email_client: true })
  const createsAfterLost = calls.create
  await setMode('ok')
  r = await R({ action: 'issue', payment_ids: [adv.id, rest.id], name: 'שם', email_client: true })
  results.recovered = r.ok && r.recovered === true && calls.create === createsAfterLost && docs.size === 1
  const issued = r.payments.filter((p) => p.doc_number)
  results.bothRowsDocumented = issued.length === 2 && issued.every((p) => p.doc_number === '70004' && p.doc_status === 'issued'
    && /PDF\.aspx\?cipher=/.test(p.doc_url) && p.doc_type === '3')
  results.emailSent = [...docs.values()][0]._sent.AssociatedEmails?.[0]?.Mail === 'client@example.com'

  // 6) Documented rows are frozen.
  r = await R({ action: 'issue', payment_ids: [adv.id], name: 'x' })
  const del = await send('/office/api/payments', { id: adv.id }, 'DELETE')
  const amt = await send('/office/api/payments', { id: rest.id, amount: 999 }, 'PATCH')
  const skipDoc = await R({ action: 'skip', payment_ids: [adv.id] })
  results.frozen = !r.ok && del.error === 'has-document' && amt.error === 'has-document' && skipDoc.error === 'has-document'

  // 7) Second booking: straight success, cheque blocked, skip/unskip, awaiting list.
  const B = await seed({ name: 'إيصال ثاني', phone: '0590000032', status: 'مؤكد', event_date: '2031-06-01', price: 900 })
  ps = await pay(B.id, 400, 'عربون', 'تحويل بنكي', '2031-05-01')
  ps = await pay(B.id, 500, 'دفعة', 'شيك', '2031-05-02')
  const [bAdv, bChq] = [ps.find((p) => p.kind === 'عربون'), ps.find((p) => p.kind === 'دفعة')]
  v = await get('/office/api/receipts?booking=' + B.id)
  results.chequeManual = v.payments.find((p) => p.id === bChq.id).blocker === 'cheque-manual'
  let aw = await get('/office/api/receipts')
  const inAw = (id) => aw.awaiting.some((p) => p.id === id)
  results.awaitingList = inAw(bAdv.id) && inAw(bChq.id) && !inAw(adv.id) && !inAw(tip.id)
  r = await R({ action: 'skip', payment_ids: [bChq.id] })
  aw = await get('/office/api/receipts')
  results.skipHides = r.ok && !inAw(bChq.id) && r.payments.find((p) => p.id === bChq.id).doc_status === 'skipped'
  r = await R({ action: 'unskip', payment_ids: [bChq.id] })
  results.unskip = r.ok && r.payments.find((p) => p.id === bChq.id).doc_status === null
  r = await R({ action: 'issue', payment_ids: [bAdv.id], name: 'שני' })
  results.straightIssue = r.ok && !r.recovered && r.issued.number === '70005' && docs.size === 2
  r = await R({ action: 'issue', payment_ids: [bAdv.id, adv.id], name: 'x' })
  results.oneBookingPerDoc = !r.ok

  // 8) UI: the drawer panel renders, preview shows the body.
  browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  const C = await seed({ name: 'إيصال واجهة', phone: '0590000033', status: 'مؤكد', event_date: '2031-07-01', price: 700 })
  await pay(C.id, 700, 'دفعة', 'Bit', '2031-06-01')
  await page.goto(BASE + '/office/')
  await page.waitForFunction(() => typeof openDrawerById === 'function')
  await page.evaluate((id) => openDrawerById(id), C.id)
  await page.waitForSelector('#rcptbox #rcPrev', { timeout: 10000 })
  await page.fill('#rc_name', 'בדיקה')
  await page.click('#rcPrev')
  await page.waitForSelector('#rcPreview .rcptprev', { timeout: 10000 })
  const prev = await page.textContent('#rcPreview')
  await page.screenshot({ path: '/tmp/claude-1000/-home-admin9-HADDAD-TECH-PROJECTS-sarab-website/1afa5cd8-374a-4d71-922d-a4050222f9e2/scratchpad/rcpt-drawer.png' })
  results.uiPreview = /בדיקה/.test(prev) && /700/.test(prev) && /رمز 8/.test(prev)
  await page.evaluate((id) => openDrawerById(id), A.id)
  await page.waitForSelector('#rcptbox a.rchip.ok', { timeout: 10000 })
  results.uiIssuedChip = (await page.textContent('#rcptbox')).includes('70004')
  results.noBadToken = calls.badToken === 0
} finally {
  if (browser) await browser.close()
  for (const id of seeded) await fetch(`${BASE}/office/api/bookings/${id}`, { method: 'DELETE' }).catch(() => {})
  shutdown()
}
const failed = Object.entries(results).filter(([, ok]) => !ok)
console.log(JSON.stringify(results, null, 1))
console.log(failed.length ? `FAILED: ${failed.map(([k]) => k).join(', ')}` : `ALL ${Object.keys(results).length} PASS`)
process.exit(failed.length ? 1 : 0)
