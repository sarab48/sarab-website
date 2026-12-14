-- 2026-12-14 — the cost of ONE print in the event P&L (Finance tab).
-- event_finances.printing has always held the NUMBER of prints, counted straight as ₪ because
-- one print cost 1 ₪. Prints now come in sizes and with frames, so the owner sets what one
-- print cost: printing cost = printing × print_unit_cost. NULL = 1 ₪ (what every existing row
-- meant), so no stored total, net or month changes.
-- ADDITIVE ONLY: one new nullable column. No row is touched.

ALTER TABLE event_finances ADD COLUMN print_unit_cost REAL;
