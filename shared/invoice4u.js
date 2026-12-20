/*
  Invoice4U client — issues SARAB's official documents (2026-12-01).

  What we issue: DocumentType 3 (invoice-receipt), mirroring the owner's own hand-made
  documents 70001–70003: a one-off GeneralCustomer (name typed the way the owner wants
  it printed, optional ID number), ONE item line ("עמדת צילום", or "מקדמה עמדת צילום"
  for an advance), the payments exactly as recorded in the ledger, no VAT lines
  (the org is set up as an exempt small business; the account's 0% applies), Hebrew.
  No email unless the owner ticks it — their own documents carried none.

  Safety:
  - ApiIdentifier is the idempotency key: the same identifier never makes a second
    document — Invoice4U answers error 134 with the existing document, which we treat
    as success.
  - Invoice4U answers HTTP 200 even on failure; the truth is in d.Errors.
  - Before creating, the caller checks GetDocumentByApiIdentifier so a request that
    died half-way (row left 'pending') is recovered instead of re-sent blindly.

  Shared by functions/office/api/receipts.js (the office button) and ops scripts.
  env.INVOICE4U_API_KEY = org API key (Pages secret). env.INVOICE4U_API_BASE overrides
  the host — tests point it at a local stub; never at the real service from a test.
*/

export const DOC_TYPE = 3                     // חשבונית מס קבלה / invoice-receipt
const PROD_BASE = 'https://api.invoice4u.co.il/Services/ApiService.svc'

export const configured = (env) => !!env.INVOICE4U_API_KEY
const base = (env) => (env.INVOICE4U_API_BASE || PROD_BASE).replace(/\/$/, '')

// Ledger method (Arabic, options kind=payment_method) → Invoice4U PaymentType.
// شيك needs bank/branch/account/cheque no. as separate fields that the ledger does not
// hold in structured form, and أخرى needs a sub-type — both stay manual (clear error).
export const METHOD_CODE = {
  'نقداً': 4,
  'تحويل بنكي': 3,
  'Bit': 8,
  'بطاقة ائتمان': 1,
  'PayBox': 9,
}
export const methodProblem = (m) =>
  !m ? 'missing-method'
    : m === 'شيك' ? 'cheque-manual'
      : METHOD_CODE[m] ? null : 'method-unsupported'

export const ADVANCE = 'عربون'
export const TIP = 'إكرامية'
export const REFUND = 'استرداد'
// Payments a receipt can cover: real money in (not a tip, not a refund).
export const receiptable = (p) => p.kind !== TIP && p.kind !== REFUND && Number(p.amount) > 0

export const itemName = (payments) =>
  payments.every((p) => p.kind === ADVANCE) ? 'מקדמה עמדת צילום' : 'עמדת צילום'

// The idempotency key for a set of ledger rows: sarab-pay-<id> or sarab-pay-<id>-<id>….
export const identifierFor = (ids) => 'sarab-pay-' + [...ids].sort((a, b) => a - b).join('-')

// YYYY-MM-DD → WCF date. 09:00 UTC lands on the same calendar day in Israel whatever
// the DST offset, so the printed payment date never slips a day.
export const wcfDate = (iso) => {
  const [y, m, d] = String(iso).split('-').map(Number)
  return `/Date(${Date.UTC(y, m - 1, d, 9)}+0200)/`
}

export const round2 = (n) => Math.round(Number(n) * 100) / 100

/*
  Build the CreateDocument body. Pure — no I/O — so the office can show an exact
  preview before anything is sent.
  opts: { name, identifier, item, emails: [addr], issueDate: 'YYYY-MM-DD' (optional —
  the document date; Invoice4U decides what it accepts) }
*/
export function buildDocument(payments, opts) {
  const total = round2(payments.reduce((s, p) => s + Number(p.amount), 0))
  const doc = {
    DocumentType: DOC_TYPE,
    Language: 1,
    Currency: 'ILS',
    TaxIncluded: false,
    ApiIdentifier: identifierFor(payments.map((p) => p.id)),
    GeneralCustomer: { Name: opts.name },
    Items: [{ Name: opts.item || itemName(payments), Quantity: 1, Price: total }],
    Payments: payments.map((p) => ({
      PaymentType: METHOD_CODE[p.method],
      Amount: round2(p.amount),
      Date: wcfDate(p.paid_on),
      NumberOfPayments: 1,
    })),
  }
  if (opts.identifier) doc.GeneralCustomer.Identifier = opts.identifier
  if (opts.issueDate) doc.IssueDate = wcfDate(opts.issueDate)
  if (opts.emails && opts.emails.length) {
    doc.AssociatedEmails = opts.emails.map((Mail) => ({ Mail, IsUserMail: false }))
  }
  return { doc, total }
}

async function call(env, path, body, signal) {
  const res = await fetch(`${base(env)}/${path}`, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, token: env.INVOICE4U_API_KEY }),
  })
  const text = await res.text()
  let data
  try { data = JSON.parse(text) } catch { throw new Error(`invoice4u-http-${res.status}`) }
  return data.d
}

const errText = (errs) => errs.map((e) => `${e.ID} ${e.Error}`).join('; ')

// What the office keeps from a document.
const summary = (d) => ({
  id: d.ID,
  number: d.DocumentNumber != null ? String(d.DocumentNumber) : null,
  total: d.Total,
  tax: d.TotalTaxAmount || 0,
  url: d.PrintOriginalPDFLink || (d.CipherTextOriginal
    ? `https://newview.invoice4u.co.il/Views/PDF.aspx?cipher=${encodeURIComponent(d.CipherTextOriginal)}` : null),
})

// Existing document for this identifier, or null. Errors here are thrown — the caller
// must not create blindly when it can't tell whether one exists.
export async function findExisting(env, apiIdentifier) {
  const d = await call(env, 'GetDocumentByApiIdentifier', { apiIdentifier, docType: DOC_TYPE })
  if (!d || !d.DocumentNumber) return null
  return summary(d)
}

// Every receipt in the account (2026-12-20) — the office-issued ones AND those the owner
// made by hand inside Invoice4U — so the office can show all of them. Read-only search
// (GetDocuments, one call per type: it ignores a combined type list). Receipt types:
// 3 = invoice-receipt (the usual), 2 = receipt (30001, the school). Proformas (5) are
// not money received and are left out. Throws on any failure; the caller degrades.
export const RECEIPT_TYPES = [3, 2]
const wcfMs = (s) => Number(/\/Date\((-?\d+)/.exec(String(s || ''))?.[1])
const israelDay = (ms) => Number.isFinite(ms)
  ? new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' }) : null
export async function listDocuments(env) {
  const out = []
  for (const type of RECEIPT_TYPES) {
    const d = await call(env, 'GetDocuments', {
      dr: { DocumentType: type, From: '/Date(1577836800000)/', To: `/Date(${Date.now() + 864e5})/` },
    }, AbortSignal.timeout(8000))   // a slow Invoice4U must not hang the Finance tab
    if (!d) throw new Error('empty-response')
    if (Array.isArray(d.Errors) && d.Errors.length) throw new Error(errText(d.Errors))
    for (const x of d.Response || []) {
      if (!x.DocumentNumber) continue
      out.push({ ...summary(x), type, date: israelDay(wcfMs(x.IssueDate)),
        client: x.ClientName || '', status: x.Status || '' })
    }
  }
  return out
}

// → { ok: true, doc } | { ok: false, error }
export async function createDocument(env, doc) {
  const d = await call(env, 'CreateDocumentWithIdentifierValidation', { doc })
  if (!d) return { ok: false, error: 'empty-response (key rejected?)' }
  const errs = Array.isArray(d.Errors) ? d.Errors : []
  const dup = errs.find((e) => e.ID === 134)
  if (errs.length && !(dup && d.DocumentNumber)) return { ok: false, error: errText(errs) }
  if (!d.DocumentNumber) return { ok: false, error: 'no-document-number' }
  return { ok: true, doc: summary(d), duplicate: !!dup }
}
