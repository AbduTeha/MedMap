-- ============================================================
-- MedMap Migration 002: HCI Features (Customer Reports)
-- Adds inventory_reports table so customers can report
-- inaccurate stock, prices, or pharmacy hours for review
-- by the pharmacy and platform administrators.
-- ============================================================

create table if not exists public.inventory_reports (
  id              serial primary key,
  pharmacy_id     int not null references public.pharmacies(id) on delete cascade,
  medicine_id     int references public.medicines(id) on delete set null,
  reported_by     uuid references auth.users(id) on delete set null,
  reporter_email  text,
  reason          text not null check (reason in ('out_of_stock', 'wrong_price', 'wrong_hours', 'other')),
  details         text,
  status          text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolution_note text,
  resolved_by     uuid references auth.users(id) on delete set null,
  resolved_at     timestamptz,
  created_at      timestamptz not null default now()
);

create index if not exists idx_reports_pharmacy on public.inventory_reports(pharmacy_id);
create index if not exists idx_reports_status on public.inventory_reports(status);
create index if not exists idx_reports_created on public.inventory_reports(created_at desc);

alter table public.inventory_reports enable row level security;

drop policy if exists "Anyone can submit inventory reports" on public.inventory_reports;
create policy "Anyone can submit inventory reports" on public.inventory_reports
  for insert with check (true);

drop policy if exists "Admins and owning pharmacy read reports" on public.inventory_reports;
create policy "Admins and owning pharmacy read reports" on public.inventory_reports
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.pharmacies ph
      where ph.id = pharmacy_id and ph.owner_user_id = auth.uid()
    )
    or (reported_by is not null and reported_by = auth.uid())
  );

drop policy if exists "Admins and owning pharmacy update reports" on public.inventory_reports;
create policy "Admins and owning pharmacy update reports" on public.inventory_reports
  for update using (
    public.is_admin()
    or exists (
      select 1 from public.pharmacies ph
      where ph.id = pharmacy_id and ph.owner_user_id = auth.uid()
    )
  );

grant select, insert, update on public.inventory_reports to anon, authenticated, service_role;
grant usage, select on sequence public.inventory_reports_id_seq to anon, authenticated, service_role;
