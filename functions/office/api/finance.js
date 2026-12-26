/*
  /office/api/finance — الأرباح والمصاريف (per-event) + مصاريف عامة + finance KPIs.
  Writes take { table: 'event' | 'general', id?, ...fields }. For event rows the
  totals are recomputed server-side: total_expenses = Σ cost fields,
  net_profit = paid − total_expenses (owner's rule: net income counts the money
  actually received, not the demanded price).
  An event row can also carry `costs` — مصاريف خاصة (2026-12-26): free lines { label,
  unit_cost, qty } for events whose expenses don't fit the fixed boxes (table event_costs).
  Each counts unit_cost × qty (empty qty = 1) in total_expenses. When `costs` is sent it
  replaces the row's lines; when it isn't, they stay as they are.
  Auth: ../_middleware.js.
*/
import { ensureBookingNo, ensureEventFinance, totalSql } from './bookings.js'
import { cancellationRows, cancellationSummary } from './cancellations.js'
import { nameSql } from '../../../shared/names.js'

// photos_taken + bank are the owner's info-only fields — accepted and stored, but
// deliberately absent from COSTS so they never move total_expenses or net_profit.
// hours_cost («ساعات») joined them on 2026-09-16: every row held the hours WORKED
// (2/3/4), which had been summed as a ₪2–4 expense — it is a count, not a cost.
// `other` is the AI server cost (labelled «أخرى» until 2026-12-13 — the owner: it always held
// that); `misc_cost` («مصاريف أخرى», 2026-12-13) takes anything else. Both are costs.
const EV_FIELDS = ['booking_no', 'event_date', 'city', 'client', 'price', 'paid', 'worker1',
  'worker2', 'hours_cost', 'transport', 'printing', 'print_unit_cost', 'other', 'misc_cost', 'tax_pct',
  'tax_value', 'photos_taken', 'bank']
const EV_NUM = new Set(['price', 'paid', 'worker1', 'worker2', 'hours_cost', 'transport',
  'printing', 'print_unit_cost', 'other', 'misc_cost', 'tax_pct', 'tax_value', 'photos_taken', 'bank'])
const GEN_FIELDS = ['date', 'category', 'description', 'amount', 'method', 'notes']
const GEN_NUM = new Set(['amount'])
const COSTS = ['worker1', 'worker2', 'transport', 'printing', 'other', 'misc_cost', 'tax_value']
// «طباعة صور» is the NUMBER of prints. While one print cost 1 ₪ the number was the cost; since
// 2026-12-14 the row carries what one print cost (sizes, frames): cost = number × unit cost,
// an empty unit cost meaning 1 ₪ — exactly what every earlier row was computed with.
const costOf = (r, k) => k === 'printing'
  ? (Number(r.printing) || 0) * (r.print_unit_cost == null || r.print_unit_cost === '' ? 1 : (Number(r.print_unit_cost) || 0))
  : (Number(r[k]) || 0)

const bad = (error, status = 400) => Response.json({ ok: false, error }, { status })

const val = (k, v, nums) => {
  if (v === undefined) return undefined
  if (v === null || v === '') return null
  if (nums.has(k)) { const n = Number(v); return Number.isFinite(n) ? n : null }
  return String(v).trim().slice(0, 300) || null
}

// Special expense lines from the form: fully empty lines are dropped; one with numbers needs a
// name. `lines` is null when none were sent (leave the stored ones alone).
function cleanCosts(raw) {
  if (!Array.isArray(raw)) return { lines: null }
  if (raw.length > 100) return { error: 'too-many-costs' }
  const num = (v) => val('n', v, new Set(['n'])) ?? null
  const lines = []
  for (const r of raw) {
    const label = String((r && r.label) || '').trim().slice(0, 200)
    const unit_cost = num(r && r.unit_cost), qty = num(r && r.qty)
    if (!label && unit_cost == null && qty == null) continue
    if (!label) return { error: 'cost-name' }
    lines.push({ label, unit_cost, qty })
  }
  return { lines }
}
const insertCosts = (env, financeId, lines) => lines.map((l, i) =>
  env.DB.prepare('INSERT INTO event_costs (finance_id, label, unit_cost, qty, pos) VALUES (?1, ?2, ?3, ?4, ?5)')
    .bind(financeId, l.label, l.unit_cost, l.qty, i))
const COST_LINE = 'COALESCE(unit_cost, 0) * COALESCE(qty, 1)'

// What a booking owes in total: price + extra time charged on the spot (2026-09-16).
const TOTAL = totalSql()
// collected per booking, in SQL: its total minus what it still owes; with no price
// tracked, the deposit is what we know arrived. Same rule the tab's «محصّل» column
// and the payments backfill used — the three can never disagree.
const COLLECTED = `COALESCE(${TOTAL} - COALESCE(remaining, 0), COALESCE(deposit, 0))`
// A booking that had extra time: hours or money recorded for it.
const HAS_EXTRA = `(COALESCE(extra_amount, 0) != 0 OR COALESCE(extra_hours, 0) != 0)`

async function payload(env) {
  const [ev, gen, kpi, adv, miss, byYear, mPay, mEvExp, mGenExp, mEvents, mExpected, evPay, evCosts] = await env.DB.batch([
    // The client column follows the booking (linked by SARAB-NNN): the owner-written
    // first+last wins over whatever the row was seeded with — WhatsApp-profile names
    // stop showing the moment the owner names the client on the booking itself. The
    // stored client is only touched when the owner edits the row, never rewritten here.
    // The booking's extra time (hours + ₪) rides along read-only: the row's own price is
    // the agreed base price, the extra is recorded once, on the booking, and shown here.
    env.DB.prepare(`SELECT f.*, COALESCE(NULLIF(TRIM(COALESCE(b.first_name, '') || ' ' ||
                             COALESCE(b.last_name, '')), ''), f.client, b.name) AS client_display,
                           b.extra_hours, b.extra_amount, b.hours AS booked_hours
                    FROM event_finances f
                    LEFT JOIN bookings b ON b.booking_no = f.booking_no
                    ORDER BY (f.event_date IS NULL), f.event_date DESC, f.id DESC`),
    env.DB.prepare('SELECT * FROM general_expenses ORDER BY (date IS NULL), date DESC, id DESC'),
    env.DB.prepare(`SELECT
      (SELECT COALESCE(SUM(${TOTAL}),0) FROM bookings WHERE status IN ('مؤكد','دفع العربون','مكتمل')) AS revenue,
      (SELECT COALESCE(SUM(deposit),0) FROM bookings WHERE status IN ('مؤكد','دفع العربون','مكتمل')) AS collected,
      (SELECT COALESCE(SUM(extra_amount),0) FROM bookings WHERE status IN ('مؤكد','دفع العربون','مكتمل')) AS extra_total,
      (SELECT COALESCE(SUM(extra_hours),0)  FROM bookings WHERE status IN ('مؤكد','دفع العربون','مكتمل')) AS extra_hours,
      (SELECT COUNT(*) FROM bookings WHERE status IN ('مؤكد','دفع العربون','مكتمل') AND ${HAS_EXTRA}) AS extra_n,
      (SELECT COALESCE(SUM(extra_amount),0) FROM bookings WHERE status IN ('مؤكد','دفع العربون','مكتمل')
         AND substr(event_date, 1, 4) = strftime('%Y', 'now')) AS extra_year,
      (SELECT COALESCE(SUM(paid),0)    FROM event_finances) AS ev_paid,
      (SELECT COALESCE(SUM(total_expenses),0) FROM event_finances) AS ev_expenses,
      (SELECT COALESCE(SUM(amount),0)  FROM general_expenses) AS gen_expenses`),
    // Advances (عربون) already collected on confirmed bookings that haven't happened yet —
    // cash in hand. Listed on its own so the owner sees collected vs. still-to-collect,
    // separate from the completed-events P&L (which handles done events).
    env.DB.prepare(`SELECT booking_no, event_date, city, ${nameSql()} AS client, price, extra_amount,
                           ${TOTAL} AS total, deposit, remaining, status
                    FROM bookings
                    WHERE status IN ('مؤكد','دفع العربون') AND COALESCE(deposit, 0) > 0
                    ORDER BY (event_date IS NULL), event_date ASC, id ASC`),
    // Completed events with no P&L row — normally none (one is seeded the moment a booking
    // turns مكتمل), so anything here is a gap: an event the owner would otherwise be
    // calculating without. A booking with no booking_no can't match a finance row at all,
    // hence the NULL-safe comparison. Surfaced in the tab with a one-click add.
    env.DB.prepare(`SELECT b.id, b.booking_no, b.event_date, b.city, ${nameSql('b.')} AS client,
                           b.price, b.extra_amount, ${totalSql('b.')} AS total, b.deposit, b.remaining
                    FROM bookings b
                    WHERE b.status = 'مكتمل'
                      AND NOT EXISTS (SELECT 1 FROM event_finances f
                                      WHERE f.booking_no IS NOT NULL AND f.booking_no = b.booking_no)
                    ORDER BY (b.event_date IS NULL), b.event_date DESC, b.id DESC`),
    // السنوات مالياً — the owner's headline question, per event year: how many confirmed
    // bookings, what they're worth (expected), what actually arrived (collected), what is
    // still owed (due), and how many haven't happened yet. دفع العربون kept apart on the
    // owner's rule (deposit paid ≠ confirmed) with its own count + cash-in-hand.
    env.DB.prepare(`SELECT substr(event_date, 1, 4) AS k,
      SUM(CASE WHEN status IN ('مؤكد','مكتمل') THEN 1 ELSE 0 END) AS n,
      SUM(CASE WHEN status IN ('مؤكد','مكتمل') AND event_date >= date('now') THEN 1 ELSE 0 END) AS upcoming,
      COALESCE(SUM(CASE WHEN status IN ('مؤكد','مكتمل') THEN ${TOTAL} END), 0) AS expected,
      COALESCE(SUM(CASE WHEN status IN ('مؤكد','مكتمل') THEN ${COLLECTED} END), 0) AS collected,
      COALESCE(SUM(CASE WHEN status IN ('مؤكد','مكتمل') THEN remaining END), 0) AS due,
      COALESCE(SUM(CASE WHEN status IN ('مؤكد','مكتمل') THEN extra_amount END), 0) AS extra,
      SUM(CASE WHEN status IN ('مؤكد','مكتمل') AND ${HAS_EXTRA} THEN 1 ELSE 0 END) AS extra_n,
      SUM(CASE WHEN status = 'دفع العربون' THEN 1 ELSE 0 END) AS dep_n,
      COALESCE(SUM(CASE WHEN status = 'دفع العربون' THEN deposit END), 0) AS dep_paid
      FROM bookings
      WHERE status IN ('مؤكد','مكتمل','دفع العربون')
        AND event_date IS NOT NULL AND length(event_date) >= 4
      GROUP BY k ORDER BY k DESC`),
    // الأشهر — four month-keyed slices merged below into one cash picture per month:
    // payments received (the ledger, by paid_on), event expenses (by event month),
    // general expenses (by their date), events held (confirmed, by event month).
    env.DB.prepare(`SELECT substr(paid_on, 1, 7) AS k, SUM(amount) AS v
                    FROM payments WHERE paid_on IS NOT NULL GROUP BY k`),
    env.DB.prepare(`SELECT substr(event_date, 1, 7) AS k, SUM(COALESCE(total_expenses, 0)) AS v
                    FROM event_finances WHERE event_date IS NOT NULL AND length(event_date) >= 7
                    GROUP BY k`),
    env.DB.prepare(`SELECT substr(date, 1, 7) AS k, SUM(COALESCE(amount, 0)) AS v
                    FROM general_expenses WHERE date IS NOT NULL AND length(date) >= 7
                    GROUP BY k`),
    env.DB.prepare(`SELECT substr(event_date, 1, 7) AS k, COUNT(*) AS v
                    FROM bookings
                    WHERE status IN ('مؤكد','مكتمل')
                      AND event_date IS NOT NULL AND length(event_date) >= 7
                    GROUP BY k`),
    env.DB.prepare(`SELECT substr(event_date, 1, 7) AS k, COALESCE(SUM(${TOTAL}), 0) AS v
                    FROM bookings
                    WHERE status IN ('مؤكد','مكتمل')
                      AND event_date IS NOT NULL AND length(event_date) >= 7
                    GROUP BY k`),
    // Every ledger payment keyed by its booking's SARAB number — the events P&L rows
    // link by booking_no, so each expanded row can list what the client actually paid
    // and how (kind — amount — method), straight from the same ledger the drawer edits.
    env.DB.prepare(`SELECT b.booking_no, p.kind, p.amount, p.method, p.paid_on, p.payer, p.method_ref, p.note
                    FROM payments p JOIN bookings b ON b.id = p.booking_id
                    WHERE b.booking_no IS NOT NULL
                    ORDER BY b.booking_no, (p.paid_on IS NULL), p.paid_on, p.id`),
    env.DB.prepare(`SELECT finance_id, label, unit_cost, qty, ${COST_LINE} AS amount
                    FROM event_costs ORDER BY finance_id, pos, id`),
  ])
  // Merge the month slices; net follows the owner's rule (2026-08-12): money actually
  // received that month minus the EVENT expenses only — general expenses stay out of
  // the monthly net for now (they keep their own section) and may join later.
  const months = new Map()
  const fold = (rows, field) => {
    for (const r of rows) {
      if (!/^\d{4}-\d{2}$/.test(r.k || '')) continue
      const o = months.get(r.k) || { k: r.k, collected: 0, ev_expenses: 0, gen_expenses: 0, events: 0, expected: 0 }
      o[field] += Number(r.v) || 0
      months.set(r.k, o)
    }
  }
  fold(mPay.results, 'collected')
  fold(mEvExp.results, 'ev_expenses')
  fold(mGenExp.results, 'gen_expenses')
  fold(mEvents.results, 'events')
  fold(mExpected.results, 'expected')
  const byMonth = [...months.values()]
    .map((m) => ({ ...m, net: m.collected - m.ev_expenses }))
    .sort((a, b) => b.k.localeCompare(a.k))
  const payByBooking = {}
  for (const p of evPay.results) {
    const { booking_no, ...rest } = p
    if (!payByBooking[booking_no]) payByBooking[booking_no] = []
    payByBooking[booking_no].push(rest)
  }
  const costsByRow = {}
  for (const { finance_id, ...line } of evCosts.results) (costsByRow[finance_id] ||= []).push(line)
  // الإلغاءات (2026-09-03): advances kept from cancelled bookings are income the other
  // aggregates never see (no P&L row, not a live booking) — the tab adds them to
  // «محصّل فعلياً»; refunds already net out of every ledger sum on their own.
  const cancellations = cancellationSummary(await cancellationRows(env))
  return {
    ok: true,
    events: ev.results.map(({ client_display, ...r }) => ({ ...r, client: client_display ?? r.client, costs: costsByRow[r.id] || [] })),
    general: gen.results,
    kpi: kpi.results[0],
    advances: adv.results,
    missing: miss.results,
    byYear: byYear.results,
    byMonth,
    payByBooking,
    cancellations,
  }
}

async function recomputeEvent(env, id) {
  const r = await env.DB.prepare('SELECT * FROM event_finances WHERE id = ?1').bind(id).first()
  if (!r) return
  const { special } = await env.DB.prepare(
    `SELECT COALESCE(SUM(${COST_LINE}), 0) AS special FROM event_costs WHERE finance_id = ?1`).bind(id).first()
  const total = Math.round((COSTS.reduce((s, k) => s + costOf(r, k), 0) + special) * 100) / 100
  await env.DB.prepare('UPDATE event_finances SET total_expenses = ?1, net_profit = ?2 WHERE id = ?3')
    .bind(total, (Number(r.paid) || 0) - total, id).run()
}

export async function onRequestGet({ env }) {
  return Response.json(await payload(env))
}

export async function onRequestPost({ request, env }) {
  let b
  try { b = await request.json() } catch { return bad('bad-json') }
  // "أضف للمالية" on a completed booking the list is missing: seed the row straight from the
  // booking, through the very same helpers the automatic path uses (numbering + idempotent
  // insert), so a manual catch-up and an automatic seed can never disagree.
  if (b.from_booking) {
    const bk = await env.DB.prepare("SELECT * FROM bookings WHERE id = ?1 AND status = 'مكتمل'")
      .bind(Number(b.from_booking)).first()
    if (!bk) return bad('booking-not-found', 404)
    await ensureBookingNo(env, bk)
    await ensureEventFinance(env, bk)
    return Response.json(await payload(env))
  }
  const [fields, nums, table] = b.table === 'event'
    ? [EV_FIELDS, EV_NUM, 'event_finances']
    : b.table === 'general' ? [GEN_FIELDS, GEN_NUM, 'general_expenses'] : [null]
  if (!fields) return bad('unknown-table')
  const row = {}
  for (const k of fields) { const v = val(k, b[k], nums); if (v !== undefined) row[k] = v }
  if (!Object.values(row).some((v) => v !== null)) return bad('empty-row')
  const { lines, error } = b.table === 'event' ? cleanCosts(b.costs) : {}
  if (error) return bad(error)
  const cols = Object.keys(row)
  const { meta } = await env.DB.prepare(
    `INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map((_, i) => `?${i + 1}`).join(',')})`
  ).bind(...cols.map((c) => row[c])).run()
  if (lines && lines.length) await env.DB.batch(insertCosts(env, meta.last_row_id, lines))
  if (b.table === 'event') await recomputeEvent(env, meta.last_row_id)
  return Response.json(await payload(env))
}

export async function onRequestPatch({ request, env }) {
  let b
  try { b = await request.json() } catch { return bad('bad-json') }
  const id = Number(b.id)
  if (!id) return bad('missing-id')
  const [fields, nums, table] = b.table === 'event'
    ? [EV_FIELDS, EV_NUM, 'event_finances']
    : b.table === 'general' ? [GEN_FIELDS, GEN_NUM, 'general_expenses'] : [null]
  if (!fields) return bad('unknown-table')
  const sets = []
  const vals = []
  for (const k of fields) {
    if (!(k in b)) continue
    const v = val(k, b[k], nums)
    sets.push(`${k} = ?${vals.length + 1}`)
    vals.push(v === undefined ? null : v)
  }
  const { lines, error } = b.table === 'event' ? cleanCosts(b.costs) : {}
  if (error) return bad(error)
  if (!sets.length && !lines) return bad('no-fields')
  if (!(await env.DB.prepare(`SELECT id FROM ${table} WHERE id = ?1`).bind(id).first())) return bad('not-found', 404)
  // One transaction: the row's fields and its special expense lines change together.
  const stmts = []
  if (sets.length) {
    stmts.push(env.DB.prepare(`UPDATE ${table} SET ${sets.join(', ')} WHERE id = ?${vals.length + 1}`).bind(...vals, id))
  }
  if (lines) {
    stmts.push(env.DB.prepare('DELETE FROM event_costs WHERE finance_id = ?1').bind(id))
    stmts.push(...insertCosts(env, id, lines))
  }
  await env.DB.batch(stmts)
  if (b.table === 'event') await recomputeEvent(env, id)
  return Response.json(await payload(env))
}

export async function onRequestDelete({ request, env }) {
  let b
  try { b = await request.json() } catch { return bad('bad-json') }
  const id = Number(b.id)
  const table = b.table === 'event' ? 'event_finances' : b.table === 'general' ? 'general_expenses' : null
  if (!table || !id) return bad('invalid')
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM ${table} WHERE id = ?1`).bind(id),
    ...(b.table === 'event' ? [env.DB.prepare('DELETE FROM event_costs WHERE finance_id = ?1').bind(id)] : []),
  ])
  return Response.json(await payload(env))
}
