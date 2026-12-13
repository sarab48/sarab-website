-- الأسواق simplified (2026-12-13, the same day as 2026-12-13-markets.sql). The owner:
-- "simpler … just the event, as usual, I add the data per event" — no shared product list,
-- no per-sale logging. A market now holds its own costs as fields (like an event's P&L
-- row) and its own product lines (product, cost per piece, sale price, how many sold).
-- markets keeps every row; organizer + rent_paid stay as columns but are no longer shown.
-- The three tables of the first design are dropped — the ops script runs this only after
-- checking they are empty.
ALTER TABLE markets ADD COLUMN workers REAL;      -- العمال ₪
ALTER TABLE markets ADD COLUMN transport REAL;    -- المواصلات ₪
ALTER TABLE markets ADD COLUMN other REAL;        -- مصاريف أخرى ₪
CREATE TABLE IF NOT EXISTS market_items (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  market_id  INTEGER NOT NULL,
  product    TEXT NOT NULL,     -- المنتج
  unit_cost  REAL,              -- تكلفة القطعة
  price      REAL,              -- سعر البيع
  qty        REAL,              -- كم بعت
  pos        INTEGER            -- line order in the form
);
CREATE INDEX IF NOT EXISTS idx_mitems_market ON market_items(market_id);
DROP TABLE IF EXISTS market_sales;
DROP TABLE IF EXISTS market_costs;
DROP TABLE IF EXISTS products;
