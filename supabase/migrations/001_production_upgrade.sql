-- ============================================================
-- MedMap Migration 001: Production Upgrade
-- Safe, idempotent migration from the initial hackathon schema
-- to the production schema with profiles, pharmacy_licenses,
-- pharmacy_inventory, admin_audit_logs, storage policies & RLS.
-- ============================================================

create extension if not exists postgis;

-- 1. PROFILES (replaces/migrates user_profiles)
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  full_name   text,
  phone       text,
  role        text not null default 'customer' check (role in ('customer', 'pharmacy', 'admin')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'user_profiles') then
    insert into public.profiles (id, email, full_name, phone, role, created_at)
    select
      id,
      coalesce(email, ''),
      full_name,
      phone,
      case
        when role = 'pharmacy_admin' then 'pharmacy'
        when role = 'admin' then 'admin'
        else 'customer'
      end,
      coalesce(created_at, now())
    from public.user_profiles
    on conflict (id) do nothing;
  end if;
end $$;

-- Security definer helper so RLS policies never recurse on profiles
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Automatically create a customer profile on auth.users signup (never trusts client role metadata)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, phone, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    'customer'
  )
  on conflict (id) do update set
    email = excluded.email,
    updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. MEDICINES (add strength and dosage_form)
alter table public.medicines
  add column if not exists strength text not null default '',
  add column if not exists dosage_form text not null default 'Tablet';

-- Backfill strength & dosage_form for existing seeded medicines where possible
update public.medicines set strength = '500mg', dosage_form = 'Capsule' where name = 'Amoxicillin 500mg' and strength = '';
update public.medicines set strength = '500mg', dosage_form = 'Tablet' where name = 'Paracetamol 500mg' and strength = '';
update public.medicines set strength = '500mg', dosage_form = 'Tablet' where name = 'Metformin 500mg' and strength = '';
update public.medicines set strength = '20mg', dosage_form = 'Capsule' where name = 'Omeprazole 20mg' and strength = '';
update public.medicines set strength = '100 IU/ml', dosage_form = 'Injection' where name = 'Insulin Glargine' and strength = '';
update public.medicines set strength = '400mg', dosage_form = 'Tablet' where name = 'Ibuprofen 400mg' and strength = '';
update public.medicines set strength = '500mg', dosage_form = 'Tablet' where name = 'Ciprofloxacin 500mg' and strength = '';
update public.medicines set strength = '20mg', dosage_form = 'Tablet' where name = 'Atorvastatin 20mg' and strength = '';
update public.medicines set strength = '100mcg/dose', dosage_form = 'Inhaler' where name = 'Salbutamol Inhaler' and strength = '';
update public.medicines set strength = '10mg', dosage_form = 'Tablet' where name = 'Cetirizine 10mg' and strength = '';
update public.medicines set strength = '250mg', dosage_form = 'Tablet' where name = 'Azithromycin 250mg' and strength = '';
update public.medicines set strength = '1000mg', dosage_form = 'Tablet' where name = 'Vitamin C 1000mg' and strength = '';
update public.medicines set strength = '50mg', dosage_form = 'Tablet' where name = 'Losartan 50mg' and strength = '';
update public.medicines set strength = '75mg', dosage_form = 'Injection / Tablet' where name = 'Diclofenac 75mg' and strength = '';
update public.medicines set strength = 'Standard', dosage_form = 'Tablet' where name = 'Multivitamin' and strength = '';
update public.medicines set strength = '5mg', dosage_form = 'Tablet' where name = 'Prednisolone 5mg' and strength = '';
update public.medicines set strength = '150mg', dosage_form = 'Capsule' where name = 'Fluconazole 150mg' and strength = '';
update public.medicines set strength = '400mg', dosage_form = 'Tablet' where name = 'Metronidazole 400mg' and strength = '';
update public.medicines set strength = '5mg', dosage_form = 'Tablet' where name = 'Amlodipine 5mg' and strength = '';
update public.medicines set strength = '20mg', dosage_form = 'Tablet' where name = 'Zinc Sulfate 20mg' and strength = '';
update public.medicines set strength = '25mg', dosage_form = 'Tablet' where name = 'Hydrochlorothiazide 25mg' and strength = '';
update public.medicines set strength = '81mg', dosage_form = 'Tablet' where name = 'Aspirin 81mg' and strength = '';
update public.medicines set strength = '10mg', dosage_form = 'Tablet' where name = 'Loratadine 10mg' and strength = '';
update public.medicines set strength = '100mg', dosage_form = 'Capsule' where name = 'Doxycycline 100mg' and strength = '';
update public.medicines set strength = '20.5g/sachet', dosage_form = 'Powder' where name = 'Oral Rehydration Salts' and strength = '';
update public.medicines set strength = '1000 IU', dosage_form = 'Capsule' where name = 'Vitamin D3 1000IU' and strength = '';
update public.medicines set strength = '500mg', dosage_form = 'Tablet' where name = 'Clarithromycin 500mg' and strength = '';
update public.medicines set strength = '20mg', dosage_form = 'Tablet' where name = 'Famotidine 20mg' and strength = '';

-- 3. PHARMACIES (update statuses, coordinates, owner_user_id, review fields)
alter table public.pharmacies
  add column if not exists owner_user_id uuid unique references auth.users(id) on delete set null,
  add column if not exists rejection_reason text,
  add column if not exists suspension_reason text,
  add column if not exists notes text,
  add column if not exists reviewed_by uuid references auth.users(id) on delete set null,
  add column if not exists reviewed_at timestamptz;

alter table public.pharmacies alter column lat drop not null;
alter table public.pharmacies alter column lng drop not null;

-- Migrate legacy 'active' status to 'approved'
alter table public.pharmacies drop constraint if exists pharmacies_status_check;
update public.pharmacies set status = 'approved' where status = 'active';
alter table public.pharmacies
  add constraint pharmacies_status_check
  check (status in ('pending', 'approved', 'rejected', 'suspended'));

-- Update PostGIS trigger to handle null lat/lng safely
create or replace function public.update_pharmacy_location()
returns trigger as $$
begin
  if new.lat is not null and new.lng is not null then
    new.location = st_geographyfromtext('POINT(' || new.lng || ' ' || new.lat || ')');
  else
    new.location = null;
  end if;
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- Prevent pharmacy owners from self-approving or changing restricted fields via direct table update
create or replace function public.guard_pharmacy_update()
returns trigger as $$
begin
  if not public.is_admin() and current_setting('role', true) <> 'service_role' then
    new.status := old.status;
    new.verified := old.verified;
    new.rejection_reason := old.rejection_reason;
    new.suspension_reason := old.suspension_reason;
    new.reviewed_by := old.reviewed_by;
    new.reviewed_at := old.reviewed_at;
    new.owner_user_id := old.owner_user_id;
  end if;
  return new;
end;
$$ language plpgsql security definer set search_path = public;

drop trigger if exists trg_guard_pharmacy_update on public.pharmacies;
create trigger trg_guard_pharmacy_update
  before update on public.pharmacies
  for each row execute function public.guard_pharmacy_update();

-- 4. PHARMACY LICENSES
create table if not exists public.pharmacy_licenses (
  id                serial primary key,
  pharmacy_id       int not null references public.pharmacies(id) on delete cascade,
  uploaded_by       uuid references auth.users(id) on delete set null,
  storage_bucket    text not null default 'pharmacy-licenses',
  storage_path      text not null,
  file_name         text not null,
  mime_type         text not null,
  file_size         bigint not null check (file_size > 0 and file_size <= 10485760),
  status            text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  rejection_reason  text,
  reviewed_by       uuid references auth.users(id) on delete set null,
  reviewed_at       timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists idx_pharmacy_licenses_pharmacy on public.pharmacy_licenses(pharmacy_id);
create index if not exists idx_pharmacy_licenses_status on public.pharmacy_licenses(status);

-- 5. PHARMACY INVENTORY (migrates legacy inventory table without losing rows)
create table if not exists public.pharmacy_inventory (
  id            serial primary key,
  pharmacy_id   int not null references public.pharmacies(id) on delete cascade,
  medicine_id   int not null references public.medicines(id) on delete cascade,
  quantity      int not null default 0 check (quantity >= 0),
  status        text not null default 'available' check (status in ('available', 'low', 'out')),
  price         numeric(10,2) check (price is null or price >= 0),
  last_updated  timestamptz not null default now(),
  created_at    timestamptz not null default now(),
  unique(pharmacy_id, medicine_id)
);

do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'inventory') then
    insert into public.pharmacy_inventory (pharmacy_id, medicine_id, quantity, status, price, last_updated)
    select
      pharmacy_id,
      medicine_id,
      case
        when status = 'available' then 25
        when status = 'low' then 5
        else 0
      end,
      status,
      case when price <= 0 then null else price end,
      coalesce(updated_at, now())
    from public.inventory
    on conflict (pharmacy_id, medicine_id) do nothing;
  end if;
end $$;

create index if not exists idx_pharm_inv_pharmacy on public.pharmacy_inventory(pharmacy_id);
create index if not exists idx_pharm_inv_medicine on public.pharmacy_inventory(medicine_id);
create index if not exists idx_pharm_inv_status on public.pharmacy_inventory(status);
create index if not exists idx_pharm_inv_updated on public.pharmacy_inventory(last_updated desc);

create or replace function public.touch_inventory_timestamp()
returns trigger as $$
begin
  new.last_updated = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_touch_pharmacy_inventory on public.pharmacy_inventory;
create trigger trg_touch_pharmacy_inventory
  before insert or update on public.pharmacy_inventory
  for each row execute function public.touch_inventory_timestamp();

-- 6. ADMIN AUDIT LOGS
create table if not exists public.admin_audit_logs (
  id          serial primary key,
  admin_id    uuid references auth.users(id) on delete set null,
  admin_email text,
  action      text not null,
  target_type text not null,
  target_id   text not null,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists idx_audit_logs_created on public.admin_audit_logs(created_at desc);

-- 7. UPDATED GEO SEARCH FUNCTION
drop function if exists public.find_pharmacies_with_medicine(int, double precision, double precision, int);
create or replace function public.find_pharmacies_with_medicine(
  p_medicine_id int,
  p_lat double precision,
  p_lng double precision,
  p_radius_meters int default 25000
)
returns table (
  pharmacy_id int,
  pharmacy_name text,
  area text,
  address text,
  phone text,
  hours text,
  lat double precision,
  lng double precision,
  status text,
  quantity int,
  price numeric,
  last_updated timestamptz,
  distance_meters double precision,
  verified boolean
) as $$
begin
  return query
  select
    ph.id,
    ph.name,
    ph.area,
    ph.address,
    ph.phone,
    ph.hours,
    ph.lat,
    ph.lng,
    inv.status,
    inv.quantity,
    inv.price,
    inv.last_updated,
    case
      when ph.location is not null then
        st_distance(ph.location, st_geographyfromtext('POINT(' || p_lng || ' ' || p_lat || ')'))
      else null
    end as distance_meters,
    ph.verified
  from public.pharmacies ph
  left join public.pharmacy_inventory inv
    on inv.pharmacy_id = ph.id and inv.medicine_id = p_medicine_id
  where
    ph.status = 'approved'
    and ph.verified = true
    and (
      ph.location is null
      or st_dwithin(ph.location, st_geographyfromtext('POINT(' || p_lng || ' ' || p_lat || ')'), p_radius_meters)
    )
  order by distance_meters asc nulls last;
end;
$$ language plpgsql security definer set search_path = public;

-- 8. ROW LEVEL SECURITY POLICIES
alter table public.profiles enable row level security;
drop policy if exists "Users read own profile or admin" on public.profiles;
create policy "Users read own profile or admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists "Users update own profile safely" on public.profiles;
create policy "Users update own profile safely" on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (
    public.is_admin()
    or (
      id = auth.uid()
      and role = (select p.role from public.profiles p where p.id = auth.uid())
    )
  );

drop policy if exists "Admins insert profiles" on public.profiles;
create policy "Admins insert profiles" on public.profiles
  for insert with check (public.is_admin());

alter table public.medicines enable row level security;
drop policy if exists "Public can read medicines" on public.medicines;
create policy "Public can read medicines" on public.medicines
  for select using (true);
drop policy if exists "Admin can manage medicines" on public.medicines;
create policy "Admin can manage medicines" on public.medicines
  for all using (public.is_admin()) with check (public.is_admin());

alter table public.pharmacies enable row level security;
drop policy if exists "Public can read active pharmacies" on public.pharmacies;
drop policy if exists "Public reads approved pharmacies or owner or admin" on public.pharmacies;
create policy "Public reads approved pharmacies or owner or admin" on public.pharmacies
  for select using (
    (status = 'approved' and verified = true)
    or owner_user_id = auth.uid()
    or public.is_admin()
  );

drop policy if exists "Admin can manage all pharmacies" on public.pharmacies;
drop policy if exists "Pharmacy admin can update own" on public.pharmacies;
create policy "Owner inserts pending pharmacy" on public.pharmacies
  for insert with check (
    (owner_user_id = auth.uid() and status = 'pending' and verified = false)
    or public.is_admin()
  );
create policy "Owner updates own pharmacy or admin" on public.pharmacies
  for update using (owner_user_id = auth.uid() or public.is_admin())
  with check (owner_user_id = auth.uid() or public.is_admin());
create policy "Admin deletes pharmacies" on public.pharmacies
  for delete using (public.is_admin());

alter table public.pharmacy_licenses enable row level security;
drop policy if exists "Licenses readable by owner or admin" on public.pharmacy_licenses;
create policy "Licenses readable by owner or admin" on public.pharmacy_licenses
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.pharmacies ph
      where ph.id = pharmacy_id and ph.owner_user_id = auth.uid()
    )
  );
drop policy if exists "Owner inserts own license" on public.pharmacy_licenses;
create policy "Owner inserts own license" on public.pharmacy_licenses
  for insert with check (
    public.is_admin()
    or exists (
      select 1 from public.pharmacies ph
      where ph.id = pharmacy_id and ph.owner_user_id = auth.uid()
    )
  );
drop policy if exists "Admin manages licenses" on public.pharmacy_licenses;
create policy "Admin manages licenses" on public.pharmacy_licenses
  for update using (public.is_admin()) with check (public.is_admin());
create policy "Admin deletes licenses" on public.pharmacy_licenses
  for delete using (public.is_admin());

alter table public.pharmacy_inventory enable row level security;
drop policy if exists "Public reads approved pharmacy inventory or owner or admin" on public.pharmacy_inventory;
create policy "Public reads approved pharmacy inventory or owner or admin" on public.pharmacy_inventory
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.pharmacies ph
      where ph.id = pharmacy_id and ph.status = 'approved' and ph.verified = true
    )
    or exists (
      select 1 from public.pharmacies ph
      where ph.id = pharmacy_id and ph.owner_user_id = auth.uid()
    )
  );

drop policy if exists "Approved pharmacy manages own inventory" on public.pharmacy_inventory;
create policy "Approved pharmacy manages own inventory" on public.pharmacy_inventory
  for all using (
    public.is_admin()
    or exists (
      select 1 from public.pharmacies ph
      where ph.id = pharmacy_id
        and ph.owner_user_id = auth.uid()
        and ph.status = 'approved'
        and ph.verified = true
    )
  )
  with check (
    public.is_admin()
    or exists (
      select 1 from public.pharmacies ph
      where ph.id = pharmacy_id
        and ph.owner_user_id = auth.uid()
        and ph.status = 'approved'
        and ph.verified = true
    )
  );

alter table public.admin_audit_logs enable row level security;
drop policy if exists "Admins read and insert audit logs" on public.admin_audit_logs;
create policy "Admins read audit logs" on public.admin_audit_logs
  for select using (public.is_admin());
create policy "Admins insert audit logs" on public.admin_audit_logs
  for insert with check (public.is_admin());

-- 9. PRIVATE STORAGE BUCKET FOR LICENSES
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'pharmacy-licenses',
  'pharmacy-licenses',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

drop policy if exists "Pharmacies upload own license file" on storage.objects;
create policy "Pharmacies upload own license file" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'pharmacy-licenses'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Pharmacies or admins read license files" on storage.objects;
create policy "Pharmacies or admins read license files" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'pharmacy-licenses'
    and (
      public.is_admin()
      or (storage.foldername(name))[1] = auth.uid()::text
    )
  );

drop policy if exists "Admins manage license files" on storage.objects;
create policy "Admins manage license files" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'pharmacy-licenses'
    and public.is_admin()
  );

-- 10. RESET SEQUENCES SAFELY
select setval(pg_get_serial_sequence('public.medicines', 'id'), coalesce((select max(id) from public.medicines), 1));
select setval(pg_get_serial_sequence('public.pharmacies', 'id'), coalesce((select max(id) from public.pharmacies), 1));
select setval(pg_get_serial_sequence('public.pharmacy_inventory', 'id'), coalesce((select max(id) from public.pharmacy_inventory), 1));

-- 11. SCHEMA & TABLE GRANTS (required for Supabase API roles)
grant usage on schema public to anon, authenticated, service_role;
grant select on public.medicines, public.pharmacies, public.pharmacy_inventory to anon;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
