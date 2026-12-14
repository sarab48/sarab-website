/*
  /office/api/bookings/:id — GET one (+ the client's other dates and same-phone
  suggestions) · PATCH update (whitelisted fields only; `group_with` links the booking to
  another one's group, null unlinks it) · DELETE (owner's explicit request; UI asks for
  confirmation — cancellations should normally stay as the ملغي status).
  Auth: ../../_middleware.js.
*/
import { cleanValue, ensureBookingNo, ensureEventFinance, ensureCityPrice, BOOKED_STATUSES, CANCELLED,
  linkBooking, unlinkBooking, tidyGroup, groupRows, samePhoneRows,
  cleanPrints, printsPrice, printRows, replacePrints } from '../bookings.js'
import { syncBookingCalendar, removeBookingCalendar } from '../../../../shared/gcal.js'

const WRITABLE = [
  'booked_at', 'added_at', 'event_date', 'occasion', 'first_name', 'last_name', 'name', 'phone',
  'email', 'city', 'client_city', 'region', 'venue', 'start_time', 'end_time', 'hours', 'guests',
  'package', 'price', 'deposit', 'remaining', 'payment_status', 'arrival_time',
  'staff', 'staff_count', 'lead_source', 'interest', 'callback', 'notes', 'status',
  'cancelled_at', 'cancel_decision', 'cancel_reason',
  'extra_hours', 'extra_amount', 'extra_note',
]

export async function onRequestGet({ env, params }) {
  const row = await env.DB.prepare('SELECT * FROM bookings WHERE id = ?1').bind(Number(params.id)).first()
  if (!row) return Response.json({ ok: false, error: 'not-found' }, { status: 404 })
  // The client's other dates (مناسبات العميل) and bookings on the same number that are
  // not linked yet — the drawer offers to link those with one tap.
  // …and its per-print lines (التسعير بالصورة), when it is charged per print.
  const [group, same_phone, prints] = await Promise.all([groupRows(env, row.group_id), samePhoneRows(env, row),
    printRows(env, row.id)])
  return Response.json({ ok: true, row, group, same_phone, prints })
}

export async function onRequestPatch({ request, env, params }) {
  let body
  try { body = await request.json() } catch { return Response.json({ ok: false, error: 'bad-json' }, { status: 400 }) }

  const fields = {}
  for (const k of WRITABLE) {
    if (!(k in body)) continue
    const v = cleanValue(k, body[k])
    fields[k] = v === undefined ? null : v
  }
  // Linking is its own operation (it rewrites group_id on other rows too), so a PATCH may
  // carry only `group_with` — a booking id or SARAB number to join, or null to leave.
  const hasLink = 'group_with' in body
  // التسعير بالصورة (2026-12-14): `prints`, when sent, replaces the booking's per-print lines,
  // and their sum becomes its price (whatever price the form carried). Not sent → untouched.
  const { prints, error: printsErr } = cleanPrints(body.prints)
  if (printsErr) return Response.json({ ok: false, error: printsErr }, { status: 400 })
  const fromPrints = prints ? printsPrice(prints) : null
  if (fromPrints != null) fields.price = fromPrints
  if (!Object.keys(fields).length && !hasLink && !prints) return Response.json({ ok: false, error: 'no-fields' }, { status: 400 })
  const raw = []   // SET clauses written in SQL, no bind (stamps that must not overwrite)

  // Turning into a real booking stamps تاريخ الحجز automatically (never overwrites an
  // explicit value — neither one already saved nor one sent in this same edit). The
  // drawer sends every field, so a blank تاريخ الحجز arrives as '' → null and must count
  // as "not sent" (until 2026-12-14 it blocked the stamp: 25/38 bookings had none). Only
  // the moment the status CHANGES into a booked one stamps — an old booking that is
  // merely re-saved must not get today's date as its signing date.
  if (BOOKED_STATUSES.includes(body.status) && fields.booked_at == null) {
    const before = await env.DB.prepare('SELECT status FROM bookings WHERE id = ?1').bind(Number(params.id)).first()
    if (before && !BOOKED_STATUSES.includes(before.status)) {
      delete fields.booked_at
      raw.push("booked_at = COALESCE(booked_at, date('now'))")
    }
  }
  // The cancellation record follows the status. Cancelling stamps تاريخ الإلغاء unless
  // this same edit sets it (the drawer sends every field, so an empty date must not
  // blank a stamped one). Leaving ملغي closes the record: date + decision go, the reason
  // stays as written. The refund rows in the ledger are history and are never touched.
  if ('status' in fields) {
    if (fields.status === CANCELLED) {
      if (!fields.cancelled_at) {
        delete fields.cancelled_at
        raw.push("cancelled_at = COALESCE(cancelled_at, date('now'))")
      }
    } else {
      fields.cancelled_at = null
      fields.cancel_decision = null
    }
  }

  const sets = []
  const vals = []
  for (const [k, v] of Object.entries(fields)) {
    sets.push(`${k} = ?${vals.length + 1}`)
    vals.push(v)
  }
  sets.push(...raw)

  if (sets.length) {
    vals.push(Number(params.id))
    const { meta } = await env.DB.prepare(`UPDATE bookings SET ${sets.join(', ')} WHERE id = ?${vals.length}`)
      .bind(...vals).run()
    if (!meta.changes) return Response.json({ ok: false, error: 'not-found' }, { status: 404 })
  }
  if (hasLink) {
    const link = body.group_with == null || body.group_with === ''
      ? await unlinkBooking(env, Number(params.id))
      : await linkBooking(env, Number(params.id), body.group_with)
    if (!link.ok) return Response.json({ ok: false, error: link.error }, { status: link.error === 'not-found' ? 404 : 400 })
  }

  const row = await env.DB.prepare('SELECT * FROM bookings WHERE id = ?1').bind(Number(params.id)).first()
  if (!row) return Response.json({ ok: false, error: 'not-found' }, { status: 404 })
  if (prints) await env.DB.batch(replacePrints(env, row.id, prints))
  // A website/WhatsApp lead that just became a real booking gets its SARAB-NNN here — the
  // finance row is keyed on it, so this must run first (idempotent, existing numbers kept).
  await ensureBookingNo(env, row)
  // A per-print price is often final only after the event, when the Finance row already
  // exists (seeded at مكتمل): its price follows the lines. (paid / costs are not touched —
  // net profit counts the money received, as always.)
  if (fromPrints != null && row.booking_no) {
    await env.DB.prepare('UPDATE event_finances SET price = ?1 WHERE booking_no = ?2').bind(fromPrints, row.booking_no).run()
  }
  // Newly completed booking → auto-seed its row in أرباح ومصاريف المناسبات (idempotent).
  await ensureEventFinance(env, row)
  // Unknown city + a price on the booking → auto-join the price list (idempotent).
  const cityAdded = await ensureCityPrice(env, row)
  // A real booking belongs in the owner's Google Calendar; one that stopped being real
  // (ملغي, or its date cleared) comes back out. Never fails the save — see shared/gcal.js.
  const calendar = await syncBookingCalendar(env, row, { onCalendar: BOOKED_STATUSES.includes(row.status) })
  return Response.json({ ok: true, row, city_added: cityAdded, calendar, group: await groupRows(env, row.group_id),
    prints: await printRows(env, row.id) })
}

export async function onRequestDelete({ env, params }) {
  // Read first: the calendar entry has to go before the row that points at it does.
  const row = await env.DB.prepare('SELECT * FROM bookings WHERE id = ?1').bind(Number(params.id)).first()
  if (!row) return Response.json({ ok: false, error: 'not-found' }, { status: 404 })
  const calendar = await removeBookingCalendar(env, row)
  const { meta } = await env.DB.prepare('DELETE FROM bookings WHERE id = ?1').bind(Number(params.id)).run()
  if (!meta.changes) return Response.json({ ok: false, error: 'not-found' }, { status: 404 })
  // Its payment history goes with it — an orphaned ledger row would show a nameless
  // payment forever. (Revisit before the receipt automation: a payment carrying an
  // issued document should block this delete instead.)
  await env.DB.prepare('DELETE FROM payments WHERE booking_id = ?1').bind(Number(params.id)).run()
  // …and so do its per-print lines.
  await env.DB.prepare('DELETE FROM booking_prints WHERE booking_id = ?1').bind(Number(params.id)).run()
  // The client's other dates keep their link; a group left with one member dissolves.
  await tidyGroup(env, row.group_id)
  return Response.json({ ok: true, calendar })
}
