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
const calls = { create: 0, lookup: 0, badToken: 0, list: 0 }
// Receipts the owner made by hand inside Invoice4U (no ApiIdentifier, on no payment row).
const HAND = [
  { ID: 'h1', DocumentNumber: 70001, DocumentType: 3, Total: 1200, IssueDate: '/Date(1781989200000+0300)/',
    ClientName: 'יד בדיקה', Status: 'פתוחה', CipherTextOriginal: 'hand1' },
  { ID: 'h2', DocumentNumber: 30001, DocumentType: 2, Total: 1800, IssueDate: '/Date(1793916000000+0200)/',
    ClientName: 'בית ספר בדיקה', Status: 'פתוחה', CipherTextOriginal: 'hand2' },
]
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
  if (req.url.endsWith('/GetDocuments')) {
    calls.list++
    if (mode === 'list-down') { res.writeHead(500); return res.end('down') }
    const t = body.dr && body.dr.DocumentType
    const all = [...HAND, ...docs.values()].filter((d) => d.DocumentType === t)
      .map(({ _sent, PrintOriginalPDFLink, ...d }) => d)      // search answers carry no link
    return send(200, { d: { Errors: [], Response: all } })
  }
  if (req.url.endsWith('/CreateDocumentWithIdentifierValidation')) {
    calls.create++
    const doc = body.doc
    if (mode === 'quota') return send(200, { d: { Errors: [{ ID: 65, Error: 'NotEnoughDocuments' }], DocumentNumber: 0 } })
    const existing = docs.get(doc.ApiIdentifier)
    if (existing) return send(200, { d: { ...existing, Errors: [{ ID: 134, Error: 'DocumentAlreadyCreated' }] } })
    const ms = (x) => Number(/\d+/.exec(String(x || ''))?.[0] || 0)
    if (doc.IssueDate) {
      const latest = Math.max(0, ...[...HAND, ...docs.values()].filter((d) => d.DocumentType === doc.DocumentType).map((d) => ms(d.IssueDate)))
      const day = (t) => new Date(t).toISOString().slice(0, 10)
      if (day(ms(doc.IssueDate)) < day(latest)) return send(200, { d: { Errors: [{ ID: 3, Error: 'InvalidDateRange' }], DocumentNumber: 0 } })
    }
    const itemSum = doc.Items.reduce((s, i) => s + i.Price * i.Quantity, 0)
    const paySum = doc.Payments.reduce((s, p) => s + p.Amount, 0)
    if (Math.abs(itemSum - paySum) > 0.01) return send(200, { d: { Errors: [{ ID: 56, Error: 'PaymentAmountDoesntMatchItemsAmount' }] } })
    const made = {
      ID: crypto.randomUUID(), DocumentNumber: nextNo++, DocumentType: doc.DocumentType, Total: itemSum,
      TotalTaxAmount: 0, CipherTextOriginal: 'cipher' + nextNo, ApiIdentifier: doc.ApiIdentifier,
      IssueDate: doc.IssueDate || `/Date(${Date.now()}+0200)/`, ClientName: doc.GeneralCustomer?.Name, Status: 'פתוחה',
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

  // 7b) «إيصالات صدرت»: one row per document, amount = its payments, the event attached.
  aw = await get('/office/api/receipts')
  const d4 = aw.issued.find((x) => x.doc_number === '70004'), d5 = aw.issued.find((x) => x.doc_number === '70005')
  results.issuedList = !!d4 && !!d5 && d4.amount === 1500 && d4.n === 2 && d4.booking_id === A.id
    && d4.event_date === '2031-05-20' && /cipher=/.test(d4.doc_url) && d5.amount === 400 && d5.n === 1
    && aw.issued.filter((x) => x.doc_number === '70004').length === 1
    && aw.issued_total === aw.issued.reduce((s, x) => s + x.amount, 0)
    && !aw.issued.some((x) => x.doc_number == null)
  // 7c) the hand-made ones (2026-12-20): listed once each, office ones never twice.
  const hand = aw.issued.filter((x) => x.source === 'hand')
  const h1 = hand.find((x) => x.doc_number === '70001'), h2 = hand.find((x) => x.doc_number === '30001')
  results.handListed = hand.length === 2 && !!h1 && !!h2 && h1.amount === 1200 && h2.amount === 1800
    && h2.doc_type === '2' && h1.issued_at === '2026-06-21' && h1.name === 'יד בדיקה'
    && /cipher=hand1/.test(h1.doc_url) && h1.booking_id === null
    && aw.hand_n === 2 && aw.hand_total === 3000 && aw.hand_error === null
    && aw.issued.filter((x) => x.doc_number === '70004').length === 1
    && aw.issued.filter((x) => x.doc_number === '70005').length === 1
    && aw.issued.filter((x) => x.source === 'office').every((x) => !x.by_hand)
  await setMode('list-down')
  const down = await get('/office/api/receipts')
  await setMode('ok')
  results.handDownDegrades = down.ok && !!down.hand_error && down.hand_n === 0
    && down.issued.some((x) => x.doc_number === '70004') && !down.issued.some((x) => x.source === 'hand')

  // 7d) bulk (2026-12-20): 'plan' groups per booking and sends nothing; issue_date checks.
  const P1 = await seed({ name: 'جماعي أول', phone: '0590000041', status: 'مؤكد', event_date: '2031-08-01', price: 900 })
  const P2 = await seed({ name: 'جماعي ثان', phone: '0590000042', status: 'مؤكد', event_date: '2031-08-02', price: 900 })
  const payer = async (booking_id, amount, kind, method, paid_on, payer) =>
    (await send('/office/api/payments', { booking_id, amount, kind, method, paid_on, payer })).payments
  let q1 = await payer(P1.id, 300, 'عربون', 'تحويل بنكي', '2031-03-01', 'דנה בדיקה')
  q1 = await payer(P1.id, 600, 'دفعة', 'تحويل بنكي', '2031-03-05', 'דנה בדיקה')
  let q2 = await payer(P2.id, 300, 'عربون', 'تحويل بنكي', '2031-02-01', 'רון בדיקה')
  q2 = await pay(P2.id, 200, 'دفعة', 'شيك', '2031-02-02')
  const bulkIds = [...q1, ...q2].map((p) => p.id)
  const createsBefore = calls.create
  const pl = await R({ action: 'plan', payment_ids: bulkIds })
  const g1 = pl.docs.find((d) => d.booking_id === P1.id), g2 = pl.docs.find((d) => d.booking_id === P2.id)
  results.bulkPlan = pl.ok && pl.docs.length === 2 && calls.create === createsBefore
    && g1.payment_ids.length === 2 && g1.total === 900 && g1.name === 'דנה בדיקה' && g1.item === 'עמדת צילום'
    && g2.payment_ids.length === 1 && g2.total === 300 && g2.payments.find((p) => p.method === 'شيك').blocker === 'cheque-manual'
    && pl.docs[0].booking_id === P2.id                        // oldest payment first
    && /^\d{4}-\d{2}-\d{2}$/.test(pl.min_date) && pl.today >= pl.min_date
    && g1.name_from === 'payer' && g1.refunds === 0 && g1.docs === null
  const fut = await R({ action: 'issue', payment_ids: g2.payment_ids, name: 'x', issue_date: '2099-01-01' })
  const early = await R({ action: 'issue', payment_ids: g2.payment_ids, name: 'x', issue_date: '2026-01-01' })
  results.issueDateGuards = !fut.ok && fut.error === 'future-issue-date' && !early.ok && /InvalidDateRange/.test(early.detail || '')
  // the refused attempt leaves g2's row 'failed' — the batch below retries it (adopt-or-send).

  // 8) UI: the drawer panel renders, preview shows the body.
  browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  const C = await seed({ name: 'إيصال واجهة', phone: '0590000033', status: 'مؤكد', event_date: '2031-07-01', price: 700 })
  await pay(C.id, 700, 'دفعة', 'Bit', '2031-06-01')
  const D = await seed({ name: 'إيصال نقدي', phone: '0590000034', status: 'مؤكد', event_date: '2031-07-02', price: 250 })
  await pay(D.id, 250, 'دفعة', 'نقداً', '2031-06-02')   // a cash row for the method filter
  await page.goto(BASE + '/office/')
  await page.waitForFunction(() => typeof openDrawerById === 'function')
  await page.evaluate((id) => openDrawerById(id), C.id)
  await page.waitForSelector('#rcptbox #rcPrev', { timeout: 10000 })
  await page.fill('#rc_name', 'בדיקה')
  await page.click('#rcPrev')
  await page.waitForSelector('#rcPreview .rcptprev', { timeout: 10000 })
  const prev = await page.textContent('#rcPreview')
  await page.screenshot({ path: (process.env.SHOTDIR || '/tmp/claude-1000') + '/rcpt-drawer.png' })
  results.uiPreview = /בדיקה/.test(prev) && /700/.test(prev) && /رمز 8/.test(prev)
  await page.evaluate((id) => openDrawerById(id), A.id)
  await page.waitForSelector('#rcptbox a.rchip.ok', { timeout: 10000 })
  results.uiIssuedChip = (await page.textContent('#rcptbox')).includes('70004')
  await page.evaluate(() => closeDrawer())
  await page.click('button[data-tab="finance"]')
  await page.waitForSelector('#finrcptdone', { state: 'attached', timeout: 10000 })
  const done = await page.textContent('#finrcptdone')
  results.uiIssuedSection = done.includes('70004') && done.includes('1,500') && done.includes('70005')
  results.uiHandRows = done.includes('30001') && done.includes('70001') && done.includes('يدوي') && done.includes('1,800')
  // «بانتظار إيصال» method chips (2026-12-20): one method, then two together; sum follows.
  const awNow = (await get('/office/api/receipts')).awaiting
  const sumOf = (ms) => awNow.filter((p) => ms.includes(p.method || '')).reduce((t, p) => t + Number(p.amount), 0)
  const footOf = async () => (await page.textContent('#finrcpt tfoot')).replace(/[^\d]/g, ' ').trim().split(/\s+/).pop()
  await page.evaluate(() => { const d = document.querySelector('details[data-sec="fin_rcpt"]'); if (d) d.open = true })
  await page.click('#rcptchips .chip[data-rm="Bit"]')
  const oneRows = await page.$$eval('#finrcpt tbody tr', (rs) => rs.map((r) => r.cells[4].textContent.trim()))
  const oneFoot = await footOf()
  await page.click('#rcptchips .chip[data-rm="نقداً"]')
  const twoRows = await page.$$eval('#finrcpt tbody tr', (rs) => rs.map((r) => r.cells[4].textContent.trim()))
  const twoFoot = await footOf()
  const twoHead = await page.textContent('details[data-sec="fin_rcpt"] summary')
  await page.screenshot({ path: (process.env.SHOTDIR || '/tmp/claude-1000') + '/rcpt-filter.png' })
  await page.click('#rcptchips .chip[data-rm="*"]')
  const allRows = await page.$$eval('#finrcpt tbody tr', (rs) => rs.length)
  results.uiMethodFilter = oneRows.length > 0 && oneRows.every((m) => m === 'Bit')
    && Number(oneFoot) === sumOf(['Bit'])
    && twoRows.length > oneRows.length && twoRows.every((m) => m === 'Bit' || m === 'نقداً')
    && Number(twoFoot) === sumOf(['Bit', 'نقداً']) && twoHead.includes('Bit + نقداً')
    && allRows === awNow.length
  // Bulk window: bank transfers → review → only our two bookings → issue with one date.
  page.on('dialog', (dlg) => dlg.accept())
  await page.click('#rcptchips .chip[data-rm="تحويل بنكي"]')
  await page.click('#rcptbulk')
  await page.waitForSelector('#bulkrc .bkpick', { timeout: 10000 })
  const bkDate = await page.inputValue('#bkdate')
  await page.uncheck('#bkall')
  await page.check(`.bkpick[data-b="${P1.id}"]`)
  await page.check(`.bkpick[data-b="${P2.id}"]`)
  await page.fill(`.bkname[data-b="${P2.id}"]`, 'רון מתוקן')
  const goText = await page.textContent('#bkgo')
  const docsBefore = docs.size
  await page.click('#bkgo')
  await page.waitForFunction((ids) => ids.every((id) => document.querySelector(`#bulkrc tr[data-b="${id}"] a.rchip.ok`)), [P1.id, P2.id], { timeout: 20000 })
  await page.screenshot({ path: (process.env.SHOTDIR || '/tmp/claude-1000') + '/rcpt-bulk.png', fullPage: false })
  const made = [...docs.values()].slice(docsBefore).map((d) => d._sent)
  const v1 = (await get('/office/api/receipts?booking=' + P1.id)).payments, v2 = (await get('/office/api/receipts?booking=' + P2.id)).payments
  results.uiBulkIssue = /أصدر 2/.test(goText) && made.length === 2
    && made.every((m) => m.IssueDate && new Date(Number(/\d+/.exec(m.IssueDate)[0])).toISOString().slice(0, 10) === bkDate)
    && made[0].GeneralCustomer.Name === 'רון מתוקן' && made[1].Payments.length === 2
    && v1.every((p) => p.doc_status === 'issued' && p.issued_at.startsWith(bkDate))
    && v2.find((p) => p.method === 'تحويل بنكي').doc_status === 'issued' && !v2.find((p) => p.method === 'شيك').doc_number
  // Stops at the first error: quota on → nothing after the failing one.
  const P3 = await seed({ name: 'جماعي ثالث', phone: '0590000043', status: 'مؤكد', event_date: '2031-08-03', price: 300 })
  const P4 = await seed({ name: 'جماعي رابع', phone: '0590000044', status: 'مؤكد', event_date: '2031-08-04', price: 300 })
  await payer(P3.id, 300, 'عربون', 'تحويل بنكي', '2031-01-01', 'א')
  await payer(P4.id, 300, 'عربون', 'تحويل بنكي', '2031-01-02', 'ב')
  await page.click('#bkclose')
  await page.evaluate(() => loadFinance())
  await page.waitForSelector('#rcptbulk', { timeout: 10000 })
  await page.click('#rcptbulk')
  await page.waitForSelector(`#bulkrc .bkpick[data-b="${P3.id}"]`, { timeout: 10000 })
  await page.uncheck('#bkall')
  await page.check(`.bkpick[data-b="${P3.id}"]`)
  await page.check(`.bkpick[data-b="${P4.id}"]`)
  await setMode('quota')
  const c0 = calls.create
  await page.click('#bkgo')
  await page.waitForSelector(`#bulkrc tr[data-b="${P3.id}"] .rchip.bad`, { timeout: 20000 })
  await setMode('ok')
  const stopTxt = await page.textContent(`#bulkrc tr[data-b="${P3.id}"]`)
  results.uiBulkStops = calls.create === c0 + 1 && /NotEnoughDocuments/.test(stopTxt)
    && !(await page.$(`#bulkrc tr[data-b="${P4.id}"] .rchip`))
  await page.click('#bkclose')
  // «لها إيصال سابق» (2026-12-20): P2 has receipt (bank) + a waiting cheque → shown; refund flag.
  await page.evaluate(() => loadFinance())
  await page.waitForSelector('#rcpthasdoc', { timeout: 10000 })
  await page.click('#rcptchips .chip[data-rm="*"]')
  await page.click('#rcpthasdoc')
  const hdRows = await page.$$eval('#finrcpt tbody tr', (rs) => rs.map((r) => r.textContent))
  const awH = (await get('/office/api/receipts')).awaiting
  const expect = awH.filter((p) => p.booking_docs)
  results.uiHasDocFilter = hdRows.length === expect.length && hdRows.length > 0
    && hdRows.some((t) => t.includes('جماعي ثان') && t.includes('🧾'))
    && !hdRows.some((t) => t.includes('إيصال واجهة'))
    && Number((await page.textContent('#finrcpt tfoot')).replace(/[^\d]/g, ' ').trim().split(/\s+/).pop()) === expect.reduce((t, p) => t + p.amount, 0)
  await page.click('#rcptchips .chip[data-rm="*"]')
  // A booking with a refund starts unticked in the bulk window, with a warning.
  const P5 = await seed({ name: 'جماعي مسترد', phone: '0590000045', status: 'ملغي', event_date: '2031-08-05', price: 300 })
  await payer(P5.id, 300, 'عربون', 'Bit', '2031-01-03', '')
  await pay(P5.id, -300, 'استرداد', 'Bit', '2031-01-10')
  await page.evaluate(() => loadFinance())
  await page.waitForSelector('#rcptbulk', { timeout: 10000 })
  await page.click('#rcptbulk')
  await page.waitForSelector(`#bulkrc .bkpick[data-b="${P5.id}"]`, { state: 'attached', timeout: 10000 })
  const p5row = await page.textContent(`#bulkrc tr[data-b="${P5.id}"]`)
  results.uiRefundUnticked = !(await page.isChecked(`.bkpick[data-b="${P5.id}"]`)) && /استرداد/.test(p5row) && /اسم الحجز/.test(p5row)
  await page.click('#bkclose')
  await page.evaluate(() => { const d = document.querySelector('details[data-sec="fin_rcpt_done"]'); d.open = true; d.scrollIntoView({ block: 'start' }) })
  await page.waitForTimeout(700)
  await page.screenshot({ path: (process.env.SHOTDIR || '/tmp/claude-1000') + '/rcpt-finance.png' })
  results.noBadToken = calls.badToken === 0
} finally {
  if (browser) await browser.close()
  // Booking A is مكتمل → it seeds a P&L row keyed on booking_no; remove it before the
  // booking, or the next test that reuses the number finds it (_vpayments' plSeeded).
  try {
    const fin = await get('/office/api/finance')
    for (const id of seeded) {
      const no = (await get('/office/api/bookings/' + id)).row?.booking_no
      const ev = no && fin.events.find((e) => e.booking_no === no)
      if (ev) await send('/office/api/finance', { table: 'event', id: ev.id }, 'DELETE')
    }
  } catch { /* best effort */ }
  for (const id of seeded) await fetch(`${BASE}/office/api/bookings/${id}`, { method: 'DELETE' }).catch(() => {})
  shutdown()
}
const failed = Object.entries(results).filter(([, ok]) => !ok)
console.log(JSON.stringify(results, null, 1))
console.log(failed.length ? `FAILED: ${failed.map(([k]) => k).join(', ')}` : `ALL ${Object.keys(results).length} PASS`)
process.exit(failed.length ? 1 : 0)
