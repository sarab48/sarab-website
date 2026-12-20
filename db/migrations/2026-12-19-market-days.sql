-- 2026-12-19, owner: a market that runs several days (the Christmas Factory, 3 days) —
-- "add the expenses for each day alone and then we get also the total".
-- ADDITIVE ONLY: one new table + index, one new nullable column. Nothing is dropped, deleted
-- or updated. The market's own rent/transport/other/misc_cost keep their values and now mean
-- "for the whole event"; a worker line with day NULL is the same — so no total changes.
CREATE TABLE IF NOT EXISTS market_days (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  market_id  INTEGER NOT NULL,
  day        TEXT NOT NULL,     -- YYYY-MM-DD
  rent       REAL,              -- الإيجار of that day
  transport  REAL,              -- المواصلات
  other      REAL,              -- تشغيل AI (السيرفرات)
  misc_cost  REAL               -- مصاريف أخرى
);
CREATE INDEX IF NOT EXISTS idx_mdays_market ON market_days(market_id);
ALTER TABLE market_workers ADD COLUMN day TEXT;   -- the day this worker was paid for; NULL = whole event
