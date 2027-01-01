-- ============================================================
-- MedMap — Complete Production PostgreSQL / Supabase Schema
-- Run this in your Supabase SQL Editor for a fresh installation.
-- If upgrading an existing database, run supabase/migrations/001_production_upgrade.sql instead.
-- ============================================================

create extension if not exists postgis;

-- ============================================================
-- PROFILES (customers, pharmacy owners, admins)
-- ============================================================
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  full_name   text,
  phone       text,
  role        text not null default 'customer' check (role in ('customer', 'pharmacy', 'admin')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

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

-- ============================================================
-- MEDICINES (master catalog — admin managed)
-- ============================================================
create table if not exists public.medicines (
  id            serial primary key,
  name          text not null,
  generic       text not null,
  strength      text not null default '',
  dosage_form   text not null default 'Tablet',
  category      text not null,
  requires_rx   boolean not null default false,
  description   text,
  is_custom     boolean not null default false,
  created_by    uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ============================================================
-- PHARMACIES
-- ============================================================
create table if not exists public.pharmacies (
  id                serial primary key,
  owner_user_id     uuid unique references auth.users(id) on delete set null,
  name              text not null,
  area              text not null,
  address           text not null,
  lat               double precision,
  lng               double precision,
  location          geography(point, 4326),
  phone             text not null,
  hours             text not null default '8am–9pm',
  license_number    text not null unique,
  owner_name        text not null,
  owner_email       text not null unique,
  verified          boolean not null default false,
  status            text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'suspended')),
  low_stock_threshold int not null default 10 check (low_stock_threshold >= 1 and low_stock_threshold <= 10000),
  rejection_reason  text,
  suspension_reason text,
  notes             text,
  reviewed_by       uuid references auth.users(id) on delete set null,
  reviewed_at       timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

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

drop trigger if exists set_pharmacy_location on public.pharmacies;
create trigger set_pharmacy_location
  before insert or update of lat, lng on public.pharmacies
  for each row execute function public.update_pharmacy_location();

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

-- ============================================================
-- PHARMACY LICENSES (private storage references)
-- ============================================================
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

-- ============================================================
-- PHARMACY INVENTORY
-- ============================================================
create table if not exists public.pharmacy_inventory (
  id            serial primary key,
  pharmacy_id   int not null references public.pharmacies(id) on delete cascade,
  medicine_id   int not null references public.medicines(id) on delete cascade,
  quantity            int not null default 0 check (quantity >= 0),
  low_stock_threshold int check (low_stock_threshold is null or (low_stock_threshold >= 1 and low_stock_threshold <= 10000)),
  status              text not null default 'available' check (status in ('available', 'low', 'out')),
  price         numeric(10,2) check (price is null or price >= 0),
  last_updated  timestamptz not null default now(),
  created_at    timestamptz not null default now(),
  unique(pharmacy_id, medicine_id)
);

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

-- ============================================================
-- ADMIN AUDIT LOGS
-- ============================================================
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

-- ============================================================
-- INVENTORY REPORTS (customer-submitted accuracy reports)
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

-- ============================================================
-- INDEXES
-- ============================================================
create index if not exists idx_pharm_inv_pharmacy on public.pharmacy_inventory(pharmacy_id);
create index if not exists idx_pharm_inv_medicine on public.pharmacy_inventory(medicine_id);
create index if not exists idx_pharm_inv_status on public.pharmacy_inventory(status);
create index if not exists idx_pharm_inv_updated on public.pharmacy_inventory(last_updated desc);
create index if not exists idx_pharmacies_status on public.pharmacies(status);
create index if not exists idx_pharmacies_location on public.pharmacies using gist(location);
create index if not exists idx_medicines_generic on public.medicines(lower(generic));
create index if not exists idx_medicines_name on public.medicines(lower(name));
create index if not exists idx_pharmacy_licenses_pharmacy on public.pharmacy_licenses(pharmacy_id);
create index if not exists idx_audit_logs_created on public.admin_audit_logs(created_at desc);

-- ============================================================
-- GEO SEARCH FUNCTION
-- ============================================================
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

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
alter table public.profiles enable row level security;
create policy "Users read own profile or admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy "Users update own profile safely" on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (
    public.is_admin()
    or (
      id = auth.uid()
      and role = (select p.role from public.profiles p where p.id = auth.uid())
    )
  );
create policy "Admins insert profiles" on public.profiles
  for insert with check (public.is_admin());

alter table public.medicines enable row level security;
create policy "Public can read medicines" on public.medicines for select using (true);
create policy "Admin can manage medicines" on public.medicines
  for all using (public.is_admin()) with check (public.is_admin());

alter table public.pharmacies enable row level security;
create policy "Public reads approved pharmacies or owner or admin" on public.pharmacies
  for select using (
    (status = 'approved' and verified = true)
    or owner_user_id = auth.uid()
    or public.is_admin()
  );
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
create policy "Licenses readable by owner or admin" on public.pharmacy_licenses
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.pharmacies ph
      where ph.id = pharmacy_id and ph.owner_user_id = auth.uid()
    )
  );
create policy "Owner inserts own license" on public.pharmacy_licenses
  for insert with check (
    public.is_admin()
    or exists (
      select 1 from public.pharmacies ph
      where ph.id = pharmacy_id and ph.owner_user_id = auth.uid()
    )
  );
create policy "Admin manages licenses" on public.pharmacy_licenses
  for update using (public.is_admin()) with check (public.is_admin());
create policy "Admin deletes licenses" on public.pharmacy_licenses
  for delete using (public.is_admin());

alter table public.pharmacy_inventory enable row level security;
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
create policy "Admins read audit logs" on public.admin_audit_logs
  for select using (public.is_admin());
create policy "Admins insert audit logs" on public.admin_audit_logs
  for insert with check (public.is_admin());

-- ============================================================
-- STORAGE BUCKET & POLICIES FOR PHARMACY LICENSES
-- ============================================================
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

create policy "Pharmacies upload own license file" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'pharmacy-licenses'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Pharmacies or admins read license files" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'pharmacy-licenses'
    and (
      public.is_admin()
      or (storage.foldername(name))[1] = auth.uid()::text
    )
  );

create policy "Admins manage license files" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'pharmacy-licenses'
    and public.is_admin()
  );

-- ============================================================
-- INITIAL SEED DATA (Medicines, Pharmacies, Inventory)
-- ============================================================
insert into public.medicines (id, name, generic, strength, dosage_form, category, requires_rx, description) values
  (1, 'Amoxicillin 500mg', 'Amoxicillin', '500mg', 'Capsule', 'Antibiotics', false, 'Broad-spectrum antibiotic for bacterial infections'),
  (2, 'Paracetamol 500mg', 'Paracetamol', '500mg', 'Tablet', 'Analgesics', false, 'Pain reliever and fever reducer'),
  (3, 'Metformin 500mg', 'Metformin', '500mg', 'Tablet', 'Antidiabetics', true, 'First-line medication for type 2 diabetes'),
  (4, 'Omeprazole 20mg', 'Omeprazole', '20mg', 'Capsule', 'Gastro', false, 'Proton pump inhibitor for acid reflux'),
  (5, 'Insulin Glargine', 'Insulin', '100 IU/ml', 'Injection', 'Antidiabetics', true, 'Long-acting insulin for diabetes management'),
  (6, 'Ibuprofen 400mg', 'Ibuprofen', '400mg', 'Tablet', 'Analgesics', false, 'Anti-inflammatory pain reliever'),
  (7, 'Ciprofloxacin 500mg', 'Ciprofloxacin', '500mg', 'Tablet', 'Antibiotics', true, 'Fluoroquinolone antibiotic'),
  (8, 'Atorvastatin 20mg', 'Atorvastatin', '20mg', 'Tablet', 'Cardiovascular', true, 'Statin for cholesterol management'),
  (9, 'Salbutamol Inhaler', 'Salbutamol', '100mcg/dose', 'Inhaler', 'Respiratory', false, 'Bronchodilator for asthma relief'),
  (10, 'Cetirizine 10mg', 'Cetirizine', '10mg', 'Tablet', 'Antihistamines', false, 'Antihistamine for allergies'),
  (11, 'Azithromycin 250mg', 'Azithromycin', '250mg', 'Tablet', 'Antibiotics', true, 'Macrolide antibiotic for bacterial infections'),
  (12, 'Vitamin C 1000mg', 'Vitamin C', '1000mg', 'Tablet', 'Supplements', false, 'Immune support supplement'),
  (13, 'Losartan 50mg', 'Losartan', '50mg', 'Tablet', 'Cardiovascular', true, 'ARB for high blood pressure'),
  (14, 'Diclofenac 75mg', 'Diclofenac', '75mg', 'Tablet', 'Analgesics', false, 'NSAID for pain and inflammation'),
  (15, 'Multivitamin', 'Multivitamin', 'Standard', 'Tablet', 'Supplements', false, 'Daily vitamin and mineral supplement'),
  (16, 'Prednisolone 5mg', 'Prednisolone', '5mg', 'Tablet', 'Corticosteroids', true, 'Corticosteroid for inflammation'),
  (17, 'Fluconazole 150mg', 'Fluconazole', '150mg', 'Capsule', 'Antifungals', false, 'Antifungal for yeast infections'),
  (18, 'Metronidazole 400mg', 'Metronidazole', '400mg', 'Tablet', 'Antibiotics', true, 'Antibiotic for anaerobic infections'),
  (19, 'Amlodipine 5mg', 'Amlodipine', '5mg', 'Tablet', 'Cardiovascular', true, 'Calcium channel blocker for hypertension'),
  (20, 'Zinc Sulfate 20mg', 'Zinc', '20mg', 'Tablet', 'Supplements', false, 'Mineral supplement for immunity'),
  (21, 'Hydrochlorothiazide 25mg', 'Hydrochlorothiazide', '25mg', 'Tablet', 'Cardiovascular', true, 'Diuretic used for blood pressure control'),
  (22, 'Aspirin 81mg', 'Aspirin', '81mg', 'Tablet', 'Cardiovascular', false, 'Low-dose antiplatelet therapy'),
  (23, 'Loratadine 10mg', 'Loratadine', '10mg', 'Tablet', 'Antihistamines', false, 'Non-drowsy allergy relief'),
  (24, 'Doxycycline 100mg', 'Doxycycline', '100mg', 'Capsule', 'Antibiotics', true, 'Broad-spectrum tetracycline antibiotic'),
  (25, 'Oral Rehydration Salts', 'ORS', '20.5g/sachet', 'Powder', 'Rehydration', false, 'Electrolyte replacement for dehydration'),
  (26, 'Vitamin D3 1000IU', 'Vitamin D3', '1000 IU', 'Capsule', 'Supplements', false, 'Daily vitamin D support'),
  (27, 'Clarithromycin 500mg', 'Clarithromycin', '500mg', 'Tablet', 'Antibiotics', true, 'Macrolide antibiotic'),
  (28, 'Famotidine 20mg', 'Famotidine', '20mg', 'Tablet', 'Gastro', false, 'Acid reducer for reflux and ulcers')
on conflict (id) do update set
  name = excluded.name,
  generic = excluded.generic,
  strength = excluded.strength,
  dosage_form = excluded.dosage_form,
  category = excluded.category,
  requires_rx = excluded.requires_rx,
  description = excluded.description,
  updated_at = now();

insert into public.pharmacies (id, name, area, address, lat, lng, phone, hours, license_number, owner_name, owner_email, verified, status) values
  (1, 'Bole Medhanialem Pharmacy', 'Bole', 'Bole Road, near Medhanialem Church', 9.0227, 38.7997, '+251-11-661-2233', '7am-10pm', 'EFDA-PH-2019-0041', 'Tigist Alemu', 'tigist@bolepharmacy.et', true, 'approved'),
  (2, 'Kazanchis Super Pharmacy', 'Kazanchis', 'Africa Avenue, Kazanchis', 9.0180, 38.7619, '+251-11-550-4411', '24 hours', 'EFDA-PH-2018-0089', 'Dawit Bekele', 'dawit@kazanchisrx.et', true, 'approved'),
  (3, 'Piassa Central Pharmacy', 'Piassa', 'Churchill Avenue, Piassa', 9.0338, 38.7517, '+251-11-111-2050', '8am-9pm', 'EFDA-PH-2017-0012', 'Meron Tadesse', 'meron@piassapharm.et', true, 'approved'),
  (4, 'CMC Pharmacy', 'CMC', 'CMC Road, near CMC Hospital', 9.0375, 38.8100, '+251-11-670-0022', '8am-8pm', 'EFDA-PH-2020-0133', 'Samuel Girma', 'samuel@cmcpharmacy.et', true, 'approved'),
  (5, 'Gerji Pharmacy', 'Gerji', 'Gerji Main Road', 9.0088, 38.8170, '+251-11-663-1144', '7am-10pm', 'EFDA-PH-2023-0501', 'Hiwot Haile', 'hiwot@gerjipharm.et', false, 'pending'),
  (6, 'Megenagna Pharmacy', 'Megenagna', 'Megenagna Square, Ring Road', 9.0296, 38.8012, '+251-11-671-3355', '8am-11pm', 'EFDA-PH-2021-0277', 'Abebe Worku', 'abebe@megenagnapharm.et', true, 'approved'),
  (7, 'Lebu Medical Pharmacy', 'Lebu', 'Lebu Market Area', 8.9751, 38.7236, '+251-11-472-6600', '9am-8pm', 'EFDA-PH-2019-0098', 'Yohannes Desta', 'yohannes@lebupharma.et', true, 'approved'),
  (8, 'Sarbet Wellness Pharmacy', 'Sarbet', 'Sarbet Roundabout, Jimma Road', 8.9973, 38.7616, '+251-11-553-8877', '8am-9pm', 'EFDA-PH-2023-0589', 'Rahel Mengistu', 'rahel@sarbet.et', false, 'pending'),
  (9, 'Bole Atlas Pharmacy', 'Bole Atlas', 'Bole Atlas Avenue', 9.0099, 38.7902, '+251-11-664-2208', '8am-10pm', 'EFDA-PH-2022-0412', 'Selam Tesfaye', 'selam@boleatlas.et', true, 'approved'),
  (10, 'Arat Kilo Health Pharmacy', 'Arat Kilo', 'Arat Kilo Square', 9.0389, 38.7462, '+251-11-123-7788', '7am-9pm', 'EFDA-PH-2020-0781', 'Fitsum Kebede', 'fitsum@aratkilohealth.et', true, 'approved'),
  (11, 'Mekanisa Care Pharmacy', 'Mekanisa', 'Mekanisa Main Street', 8.9895, 38.7558, '+251-11-478-5566', '8am-8pm', 'EFDA-PH-2021-0910', 'Natsnet Fikadu', 'natsnet@mekanisacare.et', true, 'approved'),
  (12, 'CMC Express Pharmacy', 'CMC', 'Next to CMC Mall', 9.0431, 38.8188, '+251-11-671-9088', '24 hours', 'EFDA-PH-2022-0660', 'Henok Assefa', 'henok@cmcexpress.et', true, 'approved')
on conflict (id) do update set
  name = excluded.name,
  area = excluded.area,
  address = excluded.address,
  lat = excluded.lat,
  lng = excluded.lng,
  phone = excluded.phone,
  hours = excluded.hours,
  license_number = excluded.license_number,
  owner_name = excluded.owner_name,
  owner_email = excluded.owner_email,
  verified = excluded.verified,
  status = excluded.status,
  updated_at = now();

insert into public.pharmacy_inventory (pharmacy_id, medicine_id, quantity, status, price) values
  (1, 1, 45, 'available', 140), (1, 2, 120, 'available', 45), (1, 3, 6, 'low', 350), (1, 4, 30, 'available', 160), (1, 5, 3, 'low', 520), (1, 6, 80, 'available', 95),
  (2, 1, 35, 'available', 135), (2, 2, 8, 'low', 50), (2, 7, 24, 'available', 210), (2, 8, 0, 'out', 420), (2, 9, 18, 'available', 260), (2, 10, 60, 'available', 60),
  (3, 2, 90, 'available', 40), (3, 4, 40, 'available', 150), (3, 6, 5, 'low', 100), (3, 11, 22, 'available', 225), (3, 12, 55, 'available', 95), (3, 14, 34, 'available', 85),
  (4, 1, 4, 'low', 155), (4, 3, 28, 'available', 340), (4, 5, 14, 'available', 540), (4, 8, 32, 'available', 430), (4, 13, 25, 'available', 290), (4, 19, 6, 'low', 220),
  (6, 2, 75, 'available', 42), (6, 5, 16, 'available', 505), (6, 6, 48, 'available', 92), (6, 9, 4, 'low', 270), (6, 16, 20, 'available', 180), (6, 21, 5, 'low', 240),
  (7, 1, 28, 'available', 145), (7, 2, 64, 'available', 44), (7, 10, 50, 'available', 58), (7, 12, 42, 'available', 88), (7, 18, 0, 'out', null), (7, 25, 100, 'available', 25),
  (9, 1, 5, 'low', 138), (9, 4, 36, 'available', 158), (9, 6, 60, 'available', 98), (9, 7, 19, 'available', 200), (9, 22, 85, 'available', 35), (9, 26, 44, 'available', 75),
  (10, 2, 110, 'available', 38), (10, 3, 7, 'low', 360), (10, 8, 22, 'available', 410), (10, 11, 27, 'available', 230), (10, 15, 50, 'available', 110), (10, 28, 30, 'available', 120),
  (11, 2, 95, 'available', 41), (11, 5, 3, 'low', 515), (11, 6, 52, 'available', 93), (11, 14, 41, 'available', 84), (11, 23, 38, 'available', 70), (11, 24, 5, 'low', 260),
  (12, 1, 40, 'available', 137), (12, 3, 33, 'available', 345), (12, 4, 29, 'available', 149), (12, 9, 15, 'available', 255), (12, 20, 62, 'available', 72), (12, 27, 4, 'low', 250)
on conflict (pharmacy_id, medicine_id) do update set
  quantity = excluded.quantity,
  status = excluded.status,
  price = excluded.price,
  last_updated = now();

select setval(pg_get_serial_sequence('public.medicines', 'id'), coalesce((select max(id) from public.medicines), 1));
select setval(pg_get_serial_sequence('public.pharmacies', 'id'), coalesce((select max(id) from public.pharmacies), 1));
select setval(pg_get_serial_sequence('public.pharmacy_inventory', 'id'), coalesce((select max(id) from public.pharmacy_inventory), 1));

-- ============================================================
-- SCHEMA & TABLE GRANTS (required for Supabase API roles)
-- ============================================================
grant usage on schema public to anon, authenticated, service_role;
grant select on public.medicines, public.pharmacies, public.pharmacy_inventory to anon;
grant insert on public.inventory_reports to anon;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to anon, authenticated, service_role;
