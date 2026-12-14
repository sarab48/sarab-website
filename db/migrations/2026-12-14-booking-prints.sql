-- 2026-12-14 — التسعير بالصورة (per-print pricing) on a booking.
-- Some events (kindergartens first) are charged per print, not a package: a price per print
-- for each print size, a count expected beforehand, the real count after the event.
-- The booking's own `price` becomes Σ unit_price × (actual_qty, else expected_qty) whenever
-- these lines are saved, so remaining, payments, receipts, calendar and the Finance tab keep
-- reading the one price they always read.
-- ADDITIVE ONLY: one new table + one index. No existing table, column or row is touched.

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
