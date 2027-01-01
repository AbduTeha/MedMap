-- ============================================================
-- MedMap Migration 004: Per-Medicine Low-Stock Threshold
-- Lets pharmacies customize the low-stock unit count for each
-- individual medicine (falls back to pharmacy default when NULL).
-- ============================================================

alter table public.pharmacy_inventory
  add column if not exists low_stock_threshold int
  check (low_stock_threshold is null or (low_stock_threshold >= 1 and low_stock_threshold <= 10000));
