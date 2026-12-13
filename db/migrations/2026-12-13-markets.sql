-- الأسواق (2026-12-13): events where SARAB rents a spot and sells to walk-up customers
-- (the Christmas market is the first). Not a booking: no client, no agreed price — rent
-- and running costs go out, many small sales of several products come in.
-- Purely additive: four new tables, no existing table or row is touched.

-- One row per market (a market usually runs several days).
CREATE TABLE IF NOT EXISTS markets (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,        -- اسم السوق
  city        TEXT,                 -- المدينة
  venue       TEXT,                 -- المكان
  organizer   TEXT,                 -- الجهة المؤجّرة — who the spot is rented from
  start_date  TEXT,                 -- أول يوم (YYYY-MM-DD)
  end_date    TEXT,                 -- آخر يوم
  rent        REAL,                 -- الإيجار المتفق عليه — counts in full as a cost
  rent_paid   REAL,                 -- ما دُفع منه حتى الآن (rent − rent_paid = still owed)
  notes       TEXT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

-- The products sold at markets, with today's price and what one unit costs to make
-- (paper, ink, frame, magnet…). Shared by every market.
CREATE TABLE IF NOT EXISTS products (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  price      REAL,                  -- سعر البيع
  unit_cost  REAL,                  -- تكلفة القطعة
  active     INTEGER NOT NULL DEFAULT 1,  -- 0 = hidden from selling, kept for old sales
  pos        INTEGER,
  notes      TEXT
);

-- One row per sale (a tap in sell mode = qty 1) or per counted batch (end-of-day count).
-- Name, price and cost are copied at the moment of sale, so changing a product later
-- never rewrites what an old market earned. unit_cost NULL = not known when sold:
-- the report then uses the product's current cost.
CREATE TABLE IF NOT EXISTS market_sales (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  market_id   INTEGER NOT NULL,
  day         TEXT NOT NULL,        -- YYYY-MM-DD
  product_id  INTEGER,
  product     TEXT NOT NULL,
  qty         REAL NOT NULL,
  unit_price  REAL NOT NULL,
  unit_cost   REAL,
  method      TEXT,                 -- طريقة الدفع (options kind=payment_method)
  note        TEXT,
  source      TEXT NOT NULL DEFAULT 'tap',  -- tap | count | office
  sold_at     TEXT,                 -- local time of a tap (YYYY-MM-DDTHH:MM) — for busy hours
  uid         TEXT UNIQUE,          -- set by the phone: a retried tap is never counted twice
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_msales_market ON market_sales(market_id, day);

-- Every other cost of a market: workers, transport, setup, food… (rent lives on the
-- market row; paper and frames are already counted through each product's cost).
CREATE TABLE IF NOT EXISTS market_costs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  market_id   INTEGER NOT NULL,
  day         TEXT,                 -- NULL = the whole market
  category    TEXT,
  amount      REAL NOT NULL,
  note        TEXT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_mcosts_market ON market_costs(market_id);
