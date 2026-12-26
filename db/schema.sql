-- SARAB D1 schema v2 — bookings master (website + imported workbook) + operational tables.
-- 2026-07-03 migration (docs/05 progress log): master sheet الحجوزات → bookings; operational
-- sheets → their own tables; the owner's vocabularies (القوائم) → options; every raw row of
-- all 12 sheets → import_archive (lossless record, independent of any mapping decision).

CREATE TABLE IF NOT EXISTS bookings (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_no     TEXT UNIQUE,          -- رقم الحجز (SARAB-NNN); dashboard assigns for new ones
  created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  booked_at      TEXT,                 -- تاريخ الحجز (auto-set when status turns مؤكد/دفع العربون/مكتمل)
  added_at       TEXT,                 -- تاريخ الإضافة — first contact (2026-07-23)
  event_date     TEXT,                 -- تاريخ المناسبة (YYYY-MM-DD)
  occasion       TEXT,                 -- نوع المناسبة
  first_name     TEXT,                 -- الاسم الأول
  last_name      TEXT,                 -- اسم العائلة
  name           TEXT,                 -- display name (form single field, or first+last)
  phone          TEXT,                 -- الجوال / واتساب (digits exactly as recorded)
  email          TEXT,
  city           TEXT,                 -- مدينة المناسبة (مكان الحدث — تُسعّر عليها)
  client_city    TEXT,                 -- مدينة العميل — سكنه، حين تختلف عن مدينة المناسبة (2026-08-24)
  region         TEXT,                 -- المنطقة
  venue          TEXT,                 -- القاعة / المكان (the form's "event location" lands here)
  start_time     TEXT,                 -- وقت البداية
  end_time       TEXT,                 -- وقت النهاية
  hours          REAL,                 -- عدد الساعات
  guests         TEXT,                 -- عدد الضيوف (free-form in the workbook)
  package        TEXT,                 -- الباقة / النمط
  price          REAL,                 -- السعر الكامل
  deposit        REAL,                 -- العربون المدفوع
  remaining      REAL,                 -- المتبقي
  payment_status TEXT,                 -- حالة الدفع
  arrival_time   TEXT,                 -- وقت وصولي
  staff          TEXT,                 -- الطاقم — اسم العامل/العمال في المناسبة (2026-07-26)
  staff_count    INTEGER,              -- عدد العمال
  lead_source    TEXT,                 -- مصدر العميل
  interest       TEXT,                 -- مستوى اهتمام العميل
  callback       INTEGER DEFAULT 0,    -- إعادة الاتصال؟
  notes          TEXT,                 -- ملاحظات
  status         TEXT NOT NULL DEFAULT 'استفسار',  -- الحالة (owner vocabulary; site leads = استفسار)
  source         TEXT NOT NULL DEFAULT 'website',  -- website | import:<sheet>
  lang           TEXT,                 -- site language at submit
  extra          TEXT,                 -- JSON: computed helpers + anything unmapped
  gcal_event_id  TEXT,                 -- Google Calendar event this booking owns (2026-07-29)
  gcal_link      TEXT,                 -- that event's htmlLink, for the dashboard
  gcal_synced_at TEXT,                 -- last successful push to the calendar
  -- cancellation record (2026-09-03): the status stays ملغي; these say when, what happens
  -- to the advance, and why. A refund is a payments row (kind استرداد, negative amount).
  cancelled_at    TEXT,                -- تاريخ الإلغاء (auto-stamped when status turns ملغي)
  cancel_decision TEXT,                -- kept | refund | NULL = not decided yet
  cancel_reason   TEXT,                -- سبب الإلغاء
  -- الوقت الإضافي (2026-09-16): time the client asked for on the spot, beyond the booked
  -- hours, and what was charged for it. Kept apart from `price` (the agreed deal) so
  -- overtime stays countable; total owed = price + COALESCE(extra_amount, 0).
  extra_hours     REAL,                -- ساعات إضافية (0.5 allowed)
  extra_amount    REAL,                -- رسوم الوقت الإضافي ₪
  extra_note      TEXT,                -- ملاحظة الإضافي
  -- مناسبات العميل (2026-10-20): one client, several dates. Every booking of the same
  -- client shares the id of the booking the group was started from; NULL = on its own.
  -- A shared token, not a foreign key (survives the first row's deletion). Each date
  -- stays a full booking — pricing, staff, payments, P&L and calendar are all per event.
  group_id        INTEGER
);
CREATE INDEX IF NOT EXISTS idx_bookings_event_date ON bookings(event_date);
CREATE INDEX IF NOT EXISTS idx_bookings_status     ON bookings(status);
CREATE INDEX IF NOT EXISTS idx_bookings_created_at ON bookings(created_at);
CREATE INDEX IF NOT EXISTS idx_bookings_group      ON bookings(group_id);

-- أسعار المدن
CREATE TABLE IF NOT EXISTS city_prices (
  id    INTEGER PRIMARY KEY AUTOINCREMENT,
  city  TEXT NOT NULL,
  price REAL
);

-- الأرباح والمصاريف (per-event profit & expenses)
CREATE TABLE IF NOT EXISTS event_finances (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_no     TEXT,
  event_date     TEXT,
  city           TEXT,
  client         TEXT,
  price          REAL,   -- السعر الكامل
  paid           REAL,   -- المدفوع
  worker1        REAL,   -- عامل 1
  worker2        REAL,   -- عامل 2
  hours_cost     REAL,   -- ساعات — hours worked, INFO ONLY since 2026-09-16 (was summed as a cost)
  transport      REAL,   -- مواصلات
  printing       REAL,   -- طباعة صور — the NUMBER of prints; cost = × print_unit_cost (NULL = 1 ₪)
  other          REAL,   -- تشغيل AI (السيرفرات) — labelled «أخرى» until 2026-12-13; it always held the AI server cost
  tax_pct        REAL,   -- نسبة الضريبة
  tax_value      REAL,   -- قيمة الضريبة
  total_expenses REAL,   -- إجمالي المصاريف
  net_profit     REAL,   -- صافي الربح
  extra          TEXT,
  -- info-only fields (2026-08-27) — never counted in total_expenses/net_profit
  -- (hours_cost joined them on 2026-09-16)
  photos_taken   REAL,   -- عدد الصور الملتقطة (غير المطبوعة)
  bank           REAL,   -- BANK — ما حوّله المالك للبنك من هذه المناسبة
  misc_cost      REAL,   -- مصاريف أخرى (2026-12-13) — a cost, counts in total_expenses
  -- تكلفة الصورة الواحدة (2026-12-14): `printing` is the NUMBER of prints (it was counted as ₪
  -- while one print cost 1 ₪); the printing cost = printing × COALESCE(print_unit_cost, 1).
  print_unit_cost REAL
);

-- سجل المدفوعات (2026-08-11): one row per payment received on a booking. The stored
-- bookings.deposit / bookings.remaining and event_finances.paid keep working as before —
-- recording a payment updates them by exact deltas (see functions/office/api/payments.js).
-- doc_* columns sit empty until the Invoice4U receipt automation is switched on
-- (עסק זעיר → קבלה only; plan in the docs/05 progress log).
CREATE TABLE IF NOT EXISTS payments (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_id     INTEGER NOT NULL,     -- bookings.id
  amount         REAL NOT NULL,        -- ₪ received
  kind           TEXT,                 -- عربون | دفعة | إكرامية (tip: cash in hand only — never moves deposit/remaining/P&L, excluded from receipts) | استرداد (refund, 2026-09-03: amount stored NEGATIVE — reverses an advance: deposit/remaining/P&L move back by it, every cash sum nets it out)
  method         TEXT,                 -- طريقة الدفع (options kind=payment_method)
  paid_on        TEXT,                 -- date received (YYYY-MM-DD)
  note           TEXT,
  payer          TEXT,                 -- اسم الدافع when not the booking's client (2026-08-12)
  method_ref     TEXT,                 -- مرجع الدفع: bank account / transfer ref / check no.
  source         TEXT NOT NULL DEFAULT 'office',  -- office | backfill
  created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  doc_type       TEXT,                 -- קבלה — receipt document, future automation
  doc_number     TEXT,
  doc_url        TEXT,
  doc_status     TEXT,                 -- pending | issued | failed
  doc_error      TEXT,
  api_identifier TEXT,                 -- idempotency key (sarab-pay-<id>)
  issued_at      TEXT
);
CREATE INDEX IF NOT EXISTS idx_payments_booking ON payments(booking_id);
CREATE INDEX IF NOT EXISTS idx_payments_paid_on ON payments(paid_on);

-- مصاريف عامة (general expense ledger)
CREATE TABLE IF NOT EXISTS general_expenses (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  date        TEXT,
  category    TEXT,
  description TEXT,
  amount      REAL,
  method      TEXT,   -- طريقة الدفع
  notes       TEXT,
  extra       TEXT
);

-- المخزون
CREATE TABLE IF NOT EXISTS inventory (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  item        TEXT,
  unit        TEXT,
  qty_initial REAL,
  qty_added   REAL,
  qty_used    REAL,
  qty_left    REAL,
  alert_at    REAL,
  state       TEXT
);

-- القوائم (dropdown vocabularies + settings; `pos` keeps the owner's order)
CREATE TABLE IF NOT EXISTS options (
  id    INTEGER PRIMARY KEY AUTOINCREMENT,
  kind  TEXT NOT NULL,  -- status | occasion | payment_status | lead_source | interest | expense_category | setting | meta_campaign (owner-added Meta campaign names; managed from the office CAPI tab)
  value TEXT NOT NULL,
  pos   INTEGER
);

-- Pricing tiers (2026-07-03, owner's design): cities are priced by distance/region
-- category — change the tier's price once and every city in it follows. Seeded from
-- the imported city_prices (kept untouched as the import record).
CREATE TABLE IF NOT EXISTS price_tiers (
  id    INTEGER PRIMARY KEY AUTOINCREMENT,
  name  TEXT NOT NULL,
  price REAL NOT NULL,
  pos   INTEGER
);
CREATE TABLE IF NOT EXISTS cities (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  name    TEXT NOT NULL UNIQUE,
  tier_id INTEGER NOT NULL REFERENCES price_tiers(id)
);

-- Anonymous usage analytics (2026-07-03): cookie-less beacon events from the public
-- site. No IPs, no persistent identifiers — `session` is a per-tab random id.
CREATE TABLE IF NOT EXISTS events (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  ts           TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  type         TEXT NOT NULL,     -- view | scroll | wa | submit | time
  session      TEXT,
  lang         TEXT,
  country      TEXT,              -- coarse geo from the edge (request.cf)
  city         TEXT,
  ref          TEXT,              -- referrer hostname
  utm_source   TEXT,
  utm_medium   TEXT,
  utm_campaign TEXT,
  fbclid       INTEGER DEFAULT 0, -- visit carried a Meta click id
  device       TEXT,              -- mobile | desktop
  value        REAL,              -- scroll depth % / seconds for `time`
  extra        TEXT
);
CREATE INDEX IF NOT EXISTS idx_events_ts   ON events(ts);
CREATE INDEX IF NOT EXISTS idx_events_type ON events(type);

-- WhatsApp Cloud API ingestion (2026-07-23): every message reaching /api/wa-webhook,
-- verbatim; new contacts auto-become استفسار bookings (see functions/api/wa-webhook.js).
CREATE TABLE IF NOT EXISTS wa_messages (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  wamid       TEXT UNIQUE,        -- WhatsApp message id — dedupes webhook retries and history overlap
  ts          TEXT,               -- message time (ISO, from the webhook)
  received_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  direction   TEXT NOT NULL,      -- in | out | log (unparsed payload kept verbatim)
  origin      TEXT,               -- live | history (coexistence 6-month back-sync)
  phone       TEXT,               -- customer number, international digits as WhatsApp sends them
  name        TEXT,               -- customer's WhatsApp profile name at that moment
  type        TEXT,               -- text | image | video | audio | document | … | raw
  body        TEXT,               -- text body / media caption
  referral    TEXT,               -- JSON: click-to-WhatsApp ad attribution (ctwa_clid, source_id, headline…)
  booking_id  INTEGER,            -- bookings row this contact was linked or auto-created to
  raw         TEXT                -- full original JSON when not plain text — nothing is ever dropped
);
CREATE INDEX IF NOT EXISTS idx_wa_phone ON wa_messages(phone);
CREATE INDEX IF NOT EXISTS idx_wa_ts    ON wa_messages(ts);

-- Address-book names from the coexistence contact sync (smb_app_state_sync) — history
-- messages carry no profile name, so this is where old chats get theirs.
CREATE TABLE IF NOT EXISTS wa_contacts (
  phone TEXT PRIMARY KEY,
  name  TEXT
);

-- Lossless raw archive: every non-empty row of every workbook sheet, verbatim.
CREATE TABLE IF NOT EXISTS import_archive (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  sheet   TEXT NOT NULL,
  row_idx INTEGER NOT NULL,  -- 1-based Excel row number
  cells   TEXT NOT NULL      -- JSON array of the row's displayed values
);

-- الأسواق (2026-12-13; simplified the same day — db/migrations/2026-12-13-markets*.sql):
-- a rented spot at a market or fair, entered like an event: dates, place, rent + costs,
-- and its own product lines and workers.
-- net = Σ qty×price − Σ qty×unit_cost − rent − Σ workers − transport − AI (other) − misc_cost − Σ market_days costs.
CREATE TABLE IF NOT EXISTS markets (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,        -- اسم السوق
  city        TEXT,                 -- المدينة
  venue       TEXT,                 -- المكان
  organizer   TEXT,                 -- (first design; no longer shown)
  start_date  TEXT,                 -- من تاريخ (YYYY-MM-DD)
  end_date    TEXT,                 -- إلى تاريخ
  rent        REAL,                 -- الإيجار
  rent_paid   REAL,                 -- (first design; no longer shown)
  notes       TEXT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  workers     REAL,                 -- (one total, replaced by market_workers 2026-12-13; kept, unused)
  transport   REAL,                 -- المواصلات ₪
  other       REAL,                 -- تشغيل AI (السيرفرات) ₪ — same meaning as event_finances.other
  misc_cost   REAL                  -- مصاريف أخرى ₪
);
-- العمال of a market: one line per worker, each with what they were paid (2026-12-13).
CREATE TABLE IF NOT EXISTS market_workers (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  market_id  INTEGER NOT NULL,
  name       TEXT,
  amount     REAL,
  pos        INTEGER,
  day        TEXT                  -- the day worked (2026-12-19); NULL = the whole event
);
CREATE INDEX IF NOT EXISTS idx_mworkers_market ON market_workers(market_id);
-- Expenses per day of a multi-day market (2026-12-19 — db/migrations/2026-12-19-market-days.sql).
-- The market's own rent/transport/other/misc_cost are the costs "for the whole event";
-- every total = whole event + Σ days.
CREATE TABLE IF NOT EXISTS market_days (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  market_id  INTEGER NOT NULL,
  day        TEXT NOT NULL,         -- YYYY-MM-DD
  rent       REAL,
  transport  REAL,
  other      REAL,                  -- تشغيل AI (السيرفرات)
  misc_cost  REAL
);
CREATE INDEX IF NOT EXISTS idx_mdays_market ON market_days(market_id);
CREATE TABLE IF NOT EXISTS market_items (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  market_id  INTEGER NOT NULL,
  product    TEXT NOT NULL,     -- المنتج
  unit_cost  REAL,              -- تكلفة القطعة
  price      REAL,              -- سعر البيع
  qty        REAL,              -- كم بعت
  pos        INTEGER,
  day        TEXT               -- the day it sold on (2026-12-19); NULL = not split by day
);
CREATE INDEX IF NOT EXISTS idx_mitems_market ON market_items(market_id);

-- التسعير بالصورة (2026-12-14 — db/migrations/2026-12-14-booking-prints.sql): a booking
-- charged per print (kindergartens), one line per print size. When the lines are saved the
-- booking's price = Σ unit_price × (actual_qty, else expected_qty), and its Finance row's
-- price follows — everything else keeps reading bookings.price. No lines = a normal booking.
CREATE TABLE IF NOT EXISTS booking_prints (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_id    INTEGER NOT NULL,     -- bookings.id
  size          TEXT,                 -- المقاس (e.g. 15x20)
  unit_price    REAL,                 -- سعر الصورة ₪
  expected_qty  REAL,                 -- العدد المتوقع (before the event)
  actual_qty    REAL,                 -- العدد الفعلي (after the event) — wins when filled
  pos           INTEGER
);
CREATE INDEX IF NOT EXISTS idx_bprints_booking ON booking_prints(booking_id);

-- مصاريف خاصة (2026-12-26 — db/migrations/2026-12-26-event-costs.sql): free expense lines on
-- an event's Finance row, for events whose costs don't fit the fixed boxes.
-- event_finances.total_expenses = fixed costs + Σ unit_cost × COALESCE(qty, 1).
CREATE TABLE IF NOT EXISTS event_costs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  finance_id  INTEGER NOT NULL,     -- event_finances.id
  label       TEXT NOT NULL,        -- المصروف
  unit_cost   REAL,                 -- تكلفة الواحدة ₪
  qty         REAL,                 -- العدد; NULL = 1
  pos         INTEGER
);
CREATE INDEX IF NOT EXISTS idx_ecosts_finance ON event_costs(finance_id);
