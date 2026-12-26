-- 2026-12-26 — مصاريف خاصة (special expenses) on an event's Finance row.
-- Owner, about SARAB-163: a different kind of event, with expenses the fixed boxes don't have —
-- "can we have for the regular events like we had for the Christmas market … does not take
-- space, we use it only on special events". One line per expense: what it is, what one costs,
-- how many (empty = 1). The event's total_expenses = the fixed costs + Σ unit_cost × qty.
-- ADDITIVE ONLY: one new table + one index. No existing table, column or row is touched; an
-- event with no lines keeps exactly the totals it has.

CREATE TABLE IF NOT EXISTS event_costs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  finance_id  INTEGER NOT NULL,     -- event_finances.id
  label       TEXT NOT NULL,        -- المصروف
  unit_cost   REAL,                 -- تكلفة الواحدة ₪
  qty         REAL,                 -- العدد; NULL = 1
  pos         INTEGER
);
CREATE INDEX IF NOT EXISTS idx_ecosts_finance ON event_costs(finance_id);
