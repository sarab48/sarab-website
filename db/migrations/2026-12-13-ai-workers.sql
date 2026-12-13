-- 2026-12-13 (3rd), owner: the event P&L field «أخرى» has always held the cost of running
-- the AI on the servers. It is relabelled «تشغيل AI (السيرفرات)» in the office — the column
-- keeps its name `other` and every value — and a new «مصاريف أخرى» (`misc_cost`) takes
-- anything else; it counts in total_expenses like every cost. Markets get the same pair,
-- and their workers become a list: each worker with what they were paid.
ALTER TABLE event_finances ADD COLUMN misc_cost REAL;   -- مصاريف أخرى
ALTER TABLE markets ADD COLUMN misc_cost REAL;          -- مصاريف أخرى
CREATE TABLE IF NOT EXISTS market_workers (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  market_id  INTEGER NOT NULL,
  name       TEXT,             -- اسم العامل (optional)
  amount     REAL,             -- ما أخذه
  pos        INTEGER
);
CREATE INDEX IF NOT EXISTS idx_mworkers_market ON market_workers(market_id);
-- markets.workers (one total) is replaced by the list. Nothing is dropped (owner: no data
-- loss, ever): the column stays, unused from now on, and any value already in it is COPIED
-- into the list as one line, so the market's total doesn't change.
INSERT INTO market_workers (market_id, name, amount, pos)
  SELECT id, NULL, workers, 0 FROM markets
  WHERE workers IS NOT NULL AND id NOT IN (SELECT market_id FROM market_workers);
