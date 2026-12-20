/*
  /office/api/receipts — official invoice-receipts through Invoice4U (2026-12-01).

  The owner decides per payment: issue a document, or mark it «بلا إيصال» (skipped) —
  some events get no document by the owner's choice. Nothing is issued automatically.

  GET  ?booking=ID → { configured, payments (with doc state), defaults for the form }
  GET              → { configured, awaiting: receiptable payments with no document and
                       not skipped — the «بانتظار إيصال» list, so none are forgotten }
  POST { action: 'preview', payment_ids, name, identifier, item, email_client }
         → the exact body that WOULD be sent. Sends nothing.
  POST { action: 'issue', …same }   → issues ONE document covering those payments
  POST { action: 'skip' | 'unskip', payment_ids }
  POST { action: 'plan', payment_ids } (2026-12-20, bulk receipts) → the documents a batch
         WOULD make: one per booking over its receiptable payments among those ids, with the
         default printed name/item, plus the earliest document date Invoice4U will accept
         (the latest receipt's date — it refuses earlier ones, `3 InvalidDateRange`). Sends
         nothing. The office then issues them one by one through 'issue' (same safety).
  preview/issue take an optional issue_date (YYYY-MM-DD, not in the future): the document
  date; the payment lines keep the real payment dates.

  Several payments of the same booking can share one document (the owner's 70003 did:
  Bit advance + cash on the day). Every covered row gets the same doc_number/doc_url/
  api_identifier.

  Never a double document:
  1. ApiIdentifier = sarab-pay-<ids> (shared/invoice4u.js) — Invoice4U refuses a second
     document for it (error 134, answered with the first one = success for us).
  2. A row left pending/failed by an earlier attempt carries that attempt's identifier;
     before anything new is sent we ask Invoice4U whether that identifier already made a
     document, and if so we adopt it instead of issuing.
  3. Rows are claimed (doc_status='pending') before the call; a documented or pending
     payment can't be deleted or have its amount/kind changed (payments.js).

  Auth: ../_middleware.js. Secret: INVOICE4U_API_KEY.
*/
import {
  configured, buildDocument, createDocument, findExisting, listDocuments,
  methodProblem, receiptable, itemName, DOC_TYPE,
} from '../../../shared/invoice4u.js'

const bad = (error, status = 400, extra = {}) => Response.json({ ok: false, error, ...extra }, { status })
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const OPEN = (p) => !p.doc_number && p.doc_status !== 'skipped'

const clientName = (b) =>
  (b && (`${b.first_name || ''} ${b.last_name || ''}`.trim() || b.name)) || ''

// Why a given payment can't go on a document right now (null = it can).
function blocker(p) {
  if (!receiptable(p)) return p.amount < 0 ? 'refund' : 'tip'
  if (p.doc_number) return 'has-document'
  if (p.doc_status === 'skipped') return 'skipped'
  if (!p.paid_on) return 'missing-date'
  return methodProblem(p.method)
}

async function bookingView(env, bookingId) {
  const [pays, bk] = await env.DB.batch([
    env.DB.prepare(`SELECT * FROM payments WHERE booking_id = ?1
                    ORDER BY (paid_on IS NULL), paid_on, id`).bind(bookingId),
    env.DB.prepare('SELECT * FROM bookings WHERE id = ?1').bind(bookingId),
  ])
  const booking = bk.results[0]
  if (!booking) return null
  const payments = pays.results.map((p) => ({ ...p, blocker: blocker(p) }))
  const open = payments.filter((p) => !p.blocker)
  const payer = open.find((p) => p.payer)?.payer
  return {
    ok: true,
    configured: configured(env),
    payments,
    defaults: {
      name: payer || clientName(booking),
      item: open.length ? itemName(open) : 'עמדת צילום',
      email: EMAIL_RE.test(booking.email || '') ? booking.email : null,
    },
  }
}

async function awaiting(env) {
  const r = await env.DB.prepare(
    `SELECT p.id, p.booking_id, p.amount, p.kind, p.method, p.paid_on, p.doc_status, p.doc_error,
            b.booking_no, b.name, b.first_name, b.last_name, b.event_date, b.status,
            -- 2026-12-20: receipts this booking already has (deposit done, final payment
            -- waiting) and money refunded on it — the office filters / warns on these.
            (SELECT GROUP_CONCAT(DISTINCT q.doc_number) FROM payments q
              WHERE q.booking_id = p.booking_id AND q.doc_number IS NOT NULL) AS booking_docs,
            (SELECT COALESCE(-SUM(q.amount), 0) FROM payments q
              WHERE q.booking_id = p.booking_id AND q.amount < 0) AS booking_refunds
     FROM payments p JOIN bookings b ON b.id = p.booking_id
     WHERE p.doc_number IS NULL AND COALESCE(p.doc_status, '') != 'skipped'
       AND p.amount > 0 AND COALESCE(p.kind, '') NOT IN ('إكرامية', 'استرداد')
     ORDER BY p.paid_on DESC, p.id DESC`
  ).all()
  const rows = r.results
  return { ok: true, configured: configured(env), awaiting: rows,
    total: rows.reduce((s, p) => s + Number(p.amount), 0), ...(await issuedList(env)) }
}

// «إيصالات صدرت» (2026-12-19): one row per document issued from the office, with the
// sum of the payments it covers and the event it belongs to. Read-only.
// 2026-12-20, owner: "show the hand-made receipts in the office too, so I always know
// what I already have" — every receipt in the Invoice4U account is read live
// (listDocuments) and those not issued from the office are added as source 'hand'
// (number, date, amount, client name as printed, PDF; no booking — none is linked).
// If Invoice4U can't be reached the office ones still show, with hand_error set.
async function issuedList(env) {
  const r = await env.DB.prepare(
    `SELECT p.doc_number, MAX(p.doc_type) AS doc_type, MAX(p.doc_url) AS doc_url,
            MIN(p.issued_at) AS issued_at, SUM(p.amount) AS amount, COUNT(*) AS n,
            -- linked by hand to a receipt made inside Invoice4U (2026-12-20): no identifier
            MAX(p.api_identifier) IS NULL AS by_hand,
            b.id AS booking_id, b.booking_no, b.name, b.first_name, b.last_name,
            b.event_date, b.occasion, b.city
     FROM payments p JOIN bookings b ON b.id = p.booking_id
     WHERE p.doc_number IS NOT NULL
     GROUP BY p.doc_number, b.id
     ORDER BY issued_at DESC, p.doc_number DESC`
  ).all()
  const office = r.results.map((d) => ({ ...d, source: 'office' }))
  const known = new Set(office.map((d) => `${d.doc_type || DOC_TYPE}-${d.doc_number}`))
  let hand = [], hand_error = null
  if (configured(env)) {
    try {
      hand = (await listDocuments(env))
        .filter((x) => !known.has(`${x.type}-${x.number}`))
        .map((x) => ({
          source: 'hand', doc_number: x.number, doc_type: String(x.type), doc_url: x.url,
          issued_at: x.date, amount: Number(x.total) || 0, n: 1, name: x.client, status: x.status,
          booking_id: null,
        }))
    } catch (e) {
      hand_error = String(e.message || e).slice(0, 200)
    }
  }
  const issued = [...office, ...hand].sort((a, b) =>
    String(b.issued_at || '').slice(0, 10).localeCompare(String(a.issued_at || '').slice(0, 10))
    || Number(b.doc_number) - Number(a.doc_number))
  return {
    issued,
    issued_total: issued.reduce((s, d) => s + Number(d.amount), 0),
    hand_n: hand.length,
    hand_total: hand.reduce((s, d) => s + d.amount, 0),
    hand_error,
  }
}

export async function onRequestGet({ request, env }) {
  const booking = Number(new URL(request.url).searchParams.get('booking'))
  if (booking) {
    const v = await bookingView(env, booking)
    return v ? Response.json(v) : bad('booking-not-found', 404)
  }
  return Response.json(await awaiting(env))
}

const ids = (v) => [...new Set((Array.isArray(v) ? v : []).map(Number).filter((n) => n > 0))]
const inList = (n) => Array.from({ length: n }, (_, i) => `?${i + 1}`).join(',')

async function loadRows(env, list) {
  const r = await env.DB.prepare(`SELECT * FROM payments WHERE id IN (${inList(list.length)})`)
    .bind(...list).all()
  return r.results
}

// Record a document on rows; returns the refreshed booking view.
// issued_at = the document date when one was chosen (so Finance shows the date printed
// on the receipt), else now.
async function markIssued(env, list, d, apiIdentifier, issueDate) {
  await env.DB.prepare(
    `UPDATE payments SET doc_type = ?1, doc_number = ?2, doc_url = ?3, doc_status = 'issued',
       doc_error = NULL, api_identifier = ?4,
       issued_at = COALESCE(?5, strftime('%Y-%m-%dT%H:%M:%SZ','now'))
     WHERE id IN (${list.map((_, i) => `?${i + 6}`).join(',')})`
  ).bind(String(DOC_TYPE), d.number, d.url, apiIdentifier,
    issueDate ? `${issueDate}T09:00:00Z` : null, ...list).run()
}

const israelToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' })

// The latest document date on any receipt we know of (office ledger + Invoice4U's own
// list when reachable): Invoice4U refuses a new document dated before it.
async function earliestDate(env) {
  const r = await env.DB.prepare(
    `SELECT MAX(substr(issued_at, 1, 10)) AS d FROM payments WHERE doc_number IS NOT NULL`).first()
  let d = r?.d || null
  if (configured(env)) {
    try {
      for (const x of await listDocuments(env)) if (x.date && x.type === DOC_TYPE && (!d || x.date > d)) d = x.date
    } catch { /* the ledger's date is the fallback */ }
  }
  return d
}

// 'plan': group the given payments into the documents a batch would make. Read-only.
async function plan(env, list) {
  const rows = await loadRows(env, list)
  const byBooking = new Map()
  for (const p of rows) {
    if (!byBooking.has(p.booking_id)) byBooking.set(p.booking_id, [])
    byBooking.get(p.booking_id).push(p)
  }
  const ids = [...byBooking.keys()]
  const bk = ids.length ? (await env.DB.prepare(
    `SELECT b.id, b.booking_no, b.name, b.first_name, b.last_name, b.event_date, b.occasion, b.city, b.status,
            (SELECT COALESCE(-SUM(q.amount), 0) FROM payments q WHERE q.booking_id = b.id AND q.amount < 0) AS refunds,
            (SELECT GROUP_CONCAT(DISTINCT q.doc_number) FROM payments q
              WHERE q.booking_id = b.id AND q.doc_number IS NOT NULL) AS docs
     FROM bookings b WHERE b.id IN (${inList(ids.length)})`).bind(...ids).all()).results : []
  const docs = []
  for (const b of bk) {
    const pays = byBooking.get(b.id)
      .sort((a, c) => (a.paid_on < c.paid_on ? -1 : a.paid_on > c.paid_on ? 1 : a.id - c.id))
      .map((p) => ({ id: p.id, amount: p.amount, kind: p.kind, method: p.method, paid_on: p.paid_on,
        payer: p.payer, blocker: blocker(p) }))
    const open = pays.filter((p) => !p.blocker)
    docs.push({
      booking_id: b.id, booking_no: b.booking_no, client: clientName(b),
      occasion: b.occasion, city: b.city, event_date: b.event_date, status: b.status,
      refunds: Number(b.refunds) || 0, docs: b.docs || null,
      payments: pays, payment_ids: open.map((p) => p.id),
      total: open.reduce((s, p) => s + Number(p.amount), 0),
      name: open.find((p) => p.payer)?.payer || clientName(b),
      name_from: open.find((p) => p.payer) ? 'payer' : 'booking',
      item: open.length ? itemName(open) : null,
      first_paid: open[0]?.paid_on || pays[0]?.paid_on || null,
    })
  }
  // Oldest payment first, so the receipt numbers follow the order the money came in.
  docs.sort((a, c) => String(a.first_paid || '').localeCompare(String(c.first_paid || '')) || a.booking_id - c.booking_id)
  return { ok: true, configured: configured(env), docs, min_date: await earliestDate(env), today: israelToday() }
}

export async function onRequestPost({ request, env }) {
  let b
  try { b = await request.json() } catch { return bad('bad-json') }
  const action = b.action
  const list = ids(b.payment_ids)
  if (!list.length) return bad('missing-payments')
  if (action === 'plan') {
    if (list.length > 500) return bad('too-many')
    return Response.json(await plan(env, list))
  }
  const rows = await loadRows(env, list)
  if (rows.length !== list.length) return bad('payment-not-found', 404)
  const bookingIds = new Set(rows.map((p) => p.booking_id))
  if (bookingIds.size !== 1) return bad('one-booking-per-document')
  const bookingId = rows[0].booking_id

  if (action === 'skip' || action === 'unskip') {
    if (rows.some((p) => p.doc_number || p.doc_status === 'pending')) return bad('has-document')
    await env.DB.prepare(
      `UPDATE payments SET doc_status = ?1 WHERE id IN (${list.map((_, i) => `?${i + 2}`).join(',')})`
    ).bind(action === 'skip' ? 'skipped' : null, ...list).run()
    return Response.json(await bookingView(env, bookingId))
  }

  if (action !== 'preview' && action !== 'issue') return bad('bad-action')
  const blocked = rows.map((p) => [p.id, blocker(p)]).filter(([, why]) => why)
  if (blocked.length) return bad('not-receiptable', 400, { blocked: Object.fromEntries(blocked) })

  const name = String(b.name || '').trim().slice(0, 100)
  if (!name) return bad('missing-name')
  const identifier = String(b.identifier || '').replace(/\D/g, '')
  if (identifier && identifier.length > 9) return bad('bad-identifier')
  const item = String(b.item || '').trim().slice(0, 120) || null
  let issueDate = null
  if (b.issue_date) {
    issueDate = String(b.issue_date)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(issueDate) || isNaN(Date.parse(issueDate))) return bad('bad-issue-date')
    if (issueDate > israelToday()) return bad('future-issue-date')
  }
  let emails = []
  if (b.email_client) {
    const bk = await env.DB.prepare('SELECT email FROM bookings WHERE id = ?1').bind(bookingId).first()
    if (!EMAIL_RE.test(bk?.email || '')) return bad('no-client-email')
    emails = [bk.email]
  }
  rows.sort((a, c) => (a.paid_on < c.paid_on ? -1 : a.paid_on > c.paid_on ? 1 : a.id - c.id))
  const { doc, total } = buildDocument(rows, { name, identifier, item, emails, issueDate })

  if (action === 'preview') return Response.json({ ok: true, configured: configured(env), doc, total })
  if (!configured(env)) return bad('not-configured', 503)

  // 2. An earlier attempt on any of these rows may already have produced a document.
  const earlier = [...new Set(rows.map((p) => p.api_identifier).filter(Boolean))]
  try {
    for (const key of earlier) {
      const found = await findExisting(env, key)
      if (found) {
        const covered = rows.filter((p) => p.api_identifier === key).map((p) => p.id)
        await markIssued(env, covered, found, key, issueDate)
        return Response.json({ ...(await bookingView(env, bookingId)), issued: found, recovered: true })
      }
    }
  } catch (e) {
    return bad('lookup-failed: ' + e.message, 502)
  }

  // 3. Claim the rows, then send.
  const key = doc.ApiIdentifier
  await env.DB.prepare(
    `UPDATE payments SET doc_status = 'pending', doc_error = NULL, api_identifier = ?1, doc_type = ?2
     WHERE id IN (${list.map((_, i) => `?${i + 3}`).join(',')})`
  ).bind(key, String(DOC_TYPE), ...list).run()

  let res
  try {
    res = await createDocument(env, doc)
  } catch (e) {
    res = { ok: false, error: 'network: ' + e.message }
  }
  if (!res.ok) {
    await env.DB.prepare(
      `UPDATE payments SET doc_status = 'failed', doc_error = ?1
       WHERE id IN (${list.map((_, i) => `?${i + 2}`).join(',')})`
    ).bind(String(res.error).slice(0, 500), ...list).run()
    return bad('issue-failed', 502, { detail: res.error })
  }
  await markIssued(env, list, res.doc, key, issueDate)
  return Response.json({ ...(await bookingView(env, bookingId)), issued: res.doc, duplicate: res.duplicate })
}
