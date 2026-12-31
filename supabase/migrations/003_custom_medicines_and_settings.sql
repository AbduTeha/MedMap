-- ============================================================
-- MedMap Migration 003: Custom Medicines & Low-Stock Threshold
-- 1. Adds customizable low_stock_threshold on pharmacies
-- 2. Tracks pharmacist-added custom medicines on medicines
-- ============================================================

alter table public.pharmacies
  add column if not exists low_stock_threshold int not null default 10
  check (low_stock_threshold >= 1 and low_stock_threshold <= 10000);

alter table public.medicines
  add column if not exists is_custom boolean not null default false,
  add column if not exists created_by uuid references auth.users(id) on delete set null;

drop policy if exists "Approved pharmacies can add custom medicines" on public.medicines;
create policy "Approved pharmacies can add custom medicines" on public.medicines
  for insert with check (
    public.is_admin()
    or (
      is_custom = true
      and created_by = auth.uid()
      and exists (
        select 1 from public.pharmacies ph
        where ph.owner_user_id = auth.uid()
          and ph.status = 'approved'
          and ph.verified = true
      )
    )
  );
