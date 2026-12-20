-- 2026-12-19 (2nd), owner: products per day too — "what about the products costs and earnings
-- and selling … why we don't have it per day?". A product line now carries the day it sold on.
-- ADDITIVE ONLY: one new nullable column. Existing lines keep day NULL (= not split by day),
-- so every quantity, sale and total stays exactly as it is.
ALTER TABLE market_items ADD COLUMN day TEXT;   -- YYYY-MM-DD; NULL = not split by day
