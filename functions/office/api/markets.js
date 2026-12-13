/*
  /office/api/markets — الأسواق: a rented spot at a market or fair (the Christmas market
  first), where SARAB sells to walk-up customers instead of being booked.

  Simplified 2026-12-13 on the owner's word ("just the event, as usual, I add the data per
  event"): a market is entered like an event — dates, place, rent and other costs — and
  carries its own product lines: the product, what one piece cost, what it sold for, how
  many were sold. No shared product list, no per-sale logging. Workers are a list too (each
  worker with their own pay — 2026-12-13); `other` is the AI server cost, the same field the
  event P&L has always used for it, and `misc_cost` is anything else.

  GET                       → every market with its product lines, workers and totals
  POST  { ...fields, items, staff } → new market
  PATCH { id, ...fields, items?, staff? } → edit; `items` / `staff`, when sent, replace the
                              market's product lines / workers
  DELETE { id }             → the market, its lines and its workers

  net = sales (Σ qty × price) − product costs (Σ qty × cost) − rent − Σ workers − transport
        − AI (other) − misc_cost
  Auth: ../_middleware.js.
*/

const FIELDS = ['name', 'city', 'venue', 'start_date', 'end_date', 'rent', 'transport', 'other', 'misc_cost', 'notes']
const NUM = new Set(['rent', 'transport', 'other', 'misc_cost'])
const DATES = new Set(['start_date', 'end_date'])
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

const bad = (error, status = 400) => Response.json({ ok: false, error }, { status })
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100

const val = (k, v) => {
  if (v === undefined) return undefined
  if (v === null || v === '') return null
  if (NUM.has(k)) { const n = Number(v); return Number.isFinite(n) ? n : null }
  const s = String(v).trim().slice(0, 300)
  if (DATES.has(k)) return ISO_DAY.test(s) ? s : null
  return s || null
}
const num = (v) => {
  if (v === undefined || v === null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

// The one formula, used for every market and the grand total.
export function totals(m, items, staff = []) {
  let sold = 0, revenue = 0, goods = 0
  for (const it of items) {
    const q = Number(it.qty) || 0
    sold += q
    revenue += q * (Number(it.price) || 0)
    goods += q * (Number(it.unit_cost) || 0)
  }
  const staffCost = staff.reduce((a, w) => a + (Number(w.amount) || 0), 0)
  const expenses = (Number(m.rent) || 0) + staffCost + (Number(m.transport) || 0)
    + (Number(m.other) || 0) + (Number(m.misc_cost) || 0)
  return { sold, staff_n: staff.length, staff_cost: r2(staffCost), revenue: r2(revenue), goods: r2(goods),
    expenses: r2(expenses), net: r2(revenue - goods - expenses) }
}

async function list(env, extra = {}) {
  const [m, it, wk] = await env.DB.batch([
    env.DB.prepare('SELECT * FROM markets ORDER BY (start_date IS NULL), start_date DESC, id DESC'),
    env.DB.prepare('SELECT * FROM market_items ORDER BY market_id, pos, id'),
    env.DB.prepare('SELECT * FROM market_workers ORDER BY market_id, pos, id'),
  ])
  const group = (rows) => {
    const g = new Map()
    for (const x of rows) {
      if (!g.has(x.market_id)) g.set(x.market_id, [])
      g.get(x.market_id).push(x)
    }
    return g
  }
  const byMarket = group(it.results), byStaff = group(wk.results)
  const markets = m.results.map((mk) => {
    const items = byMarket.get(mk.id) || [], staff = byStaff.get(mk.id) || []
    return { ...mk, items, staff, ...totals(mk, items, staff) }
  })
  const sum = (k) => r2(markets.reduce((a, x) => a + (Number(x[k]) || 0), 0))
  return {
    ok: true, ...extra, markets,
    totals: { sold: sum('sold'), staff_n: sum('staff_n'), revenue: sum('revenue'), goods: sum('goods'),
      expenses: sum('expenses'), net: sum('net') },
  }
}

// Product lines from the form: fully empty lines are dropped; a line with numbers needs a name.
function cleanItems(raw) {
  if (!Array.isArray(raw)) return { items: null }
  if (raw.length > 200) return { error: 'too-many-items' }
  const items = []
  for (const r of raw) {
    const product = String((r && r.product) || '').trim().slice(0, 200)
    const unit_cost = num(r && r.unit_cost), price = num(r && r.price), qty = num(r && r.qty)
    if (!product && unit_cost == null && price == null && qty == null) continue
    if (!product) return { error: 'item-name' }
    items.push({ product, unit_cost, price, qty })
  }
  return { items }
}

// Workers from the form: a line needs a name or an amount; fully empty lines are dropped.
function cleanStaff(raw) {
  if (!Array.isArray(raw)) return { staff: null }
  if (raw.length > 100) return { error: 'too-many-workers' }
  const staff = []
  for (const r of raw) {
    const name = String((r && r.name) || '').trim().slice(0, 120) || null
    const amount = num(r && r.amount)
    if (!name && amount == null) continue
    staff.push({ name, amount })
  }
  return { staff }
}
const insertStaff = (env, marketId, staff) => staff.map((w, i) =>
  env.DB.prepare('INSERT INTO market_workers (market_id, name, amount, pos) VALUES (?1, ?2, ?3, ?4)')
    .bind(marketId, w.name, w.amount, i))

const insertItems = (env, marketId, items) => items.map((it, i) =>
  env.DB.prepare('INSERT INTO market_items (market_id, product, unit_cost, price, qty, pos) VALUES (?1, ?2, ?3, ?4, ?5, ?6)')
    .bind(marketId, it.product, it.unit_cost, it.price, it.qty, i))

const readBody = async (request) => { try { return await request.json() } catch { return null } }

export async function onRequestGet({ env }) {
  return Response.json(await list(env))
}

export async function onRequestPost({ request, env }) {
  const b = await readBody(request)
  if (!b) return bad('bad-json')
  const row = {}
  for (const k of FIELDS) { const v = val(k, b[k]); if (v !== undefined) row[k] = v }
  if (!row.name) return bad('missing-name')
  const { items, error } = cleanItems(b.items)
  if (error) return bad(error)
  const { staff, error: sErr } = cleanStaff(b.staff)
  if (sErr) return bad(sErr)
  const cols = Object.keys(row)
  const { meta } = await env.DB.prepare(
    `INSERT INTO markets (${cols.join(',')}) VALUES (${cols.map((_, i) => `?${i + 1}`).join(',')})`
  ).bind(...cols.map((c) => row[c])).run()
  const id = meta.last_row_id
  const lines = [...(items ? insertItems(env, id, items) : []), ...(staff ? insertStaff(env, id, staff) : [])]
  if (lines.length) await env.DB.batch(lines)
  return Response.json(await list(env, { id }))
}

export async function onRequestPatch({ request, env }) {
  const b = await readBody(request)
  if (!b) return bad('bad-json')
  const id = Number(b.id)
  if (!id) return bad('missing-id')
  if (!(await env.DB.prepare('SELECT id FROM markets WHERE id = ?1').bind(id).first())) return bad('not-found', 404)
  const sets = [], vals = []
  for (const k of FIELDS) {
    if (!(k in b)) continue
    const v = val(k, b[k])
    if (k === 'name' && !v) return bad('missing-name')
    sets.push(`${k} = ?${vals.length + 1}`)
    vals.push(v === undefined ? null : v)
  }
  const { items, error } = cleanItems(b.items)
  if (error) return bad(error)
  const { staff, error: sErr } = cleanStaff(b.staff)
  if (sErr) return bad(sErr)
  // One transaction: the market's fields, product lines and workers change together.
  const stmts = []
  if (sets.length) stmts.push(env.DB.prepare(`UPDATE markets SET ${sets.join(', ')} WHERE id = ?${vals.length + 1}`).bind(...vals, id))
  if (items) {
    stmts.push(env.DB.prepare('DELETE FROM market_items WHERE market_id = ?1').bind(id))
    stmts.push(...insertItems(env, id, items))
  }
  if (staff) {
    stmts.push(env.DB.prepare('DELETE FROM market_workers WHERE market_id = ?1').bind(id))
    stmts.push(...insertStaff(env, id, staff))
  }
  if (stmts.length) await env.DB.batch(stmts)
  return Response.json(await list(env, { id }))
}

export async function onRequestDelete({ request, env }) {
  const b = await readBody(request)
  if (!b) return bad('bad-json')
  const id = Number(b.id)
  if (!id) return bad('missing-id')
  await env.DB.batch([
    env.DB.prepare('DELETE FROM market_items WHERE market_id = ?1').bind(id),
    env.DB.prepare('DELETE FROM market_workers WHERE market_id = ?1').bind(id),
    env.DB.prepare('DELETE FROM markets WHERE id = ?1').bind(id),
  ])
  return Response.json(await list(env))
}
