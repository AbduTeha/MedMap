-- ============================================================
-- MedMap — Supabase PostgreSQL Schema
-- Run this in your Supabase SQL Editor to set up the database
-- ============================================================

-- Enable PostGIS extension for geo queries
create extension if not exists postgis;

-- ============================================================
-- MEDICINES (master catalog — admin managed)
-- ============================================================
create table medicines (
  id            serial primary key,
  name          text not null,           -- brand name e.g. "Amoxicillin 500mg"
  generic       text not null,           -- generic name e.g. "Amoxicillin"
  category      text not null,
  requires_rx   boolean default false,
  description   text,
  created_at    timestamptz default now(),
  updated_at    timestamptz default now()
);

-- ============================================================
-- PHARMACIES
-- ============================================================
create table pharmacies (
  id              serial primary key,
  name            text not null,
  area            text not null,
  address         text not null,
  lat             double precision not null,
  lng             double precision not null,
  location        geography(point, 4326),  -- PostGIS column for geo queries
  phone           text,
  hours           text default '8am–9pm',
  license_number  text not null unique,
  owner_name      text not null,
  owner_email     text not null unique,
  verified        boolean default false,
  status          text default 'pending' check (status in ('active','pending','suspended')),
  created_at      timestamptz default now(),
  updated_at      timestamptz default now()
);

-- Auto-update the PostGIS location column from lat/lng
create or replace function update_pharmacy_location()
returns trigger as $$
begin
  new.location = st_geographyfromtext('POINT(' || new.lng || ' ' || new.lat || ')');
  return new;
end;
$$ language plpgsql;

create trigger set_pharmacy_location
  before insert or update of lat, lng on pharmacies
  for each row execute function update_pharmacy_location();

-- ============================================================
-- INVENTORY
-- ============================================================
create table inventory (
  id            serial primary key,
  pharmacy_id   int not null references pharmacies(id) on delete cascade,
  medicine_id   int not null references medicines(id) on delete cascade,
  status        text not null default 'available' check (status in ('available','low','out')),
  price         numeric(10,2),
  updated_at    timestamptz default now(),
  unique(pharmacy_id, medicine_id)
);

-- ============================================================
-- USERS (patients)
-- ============================================================
create table user_profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  full_name   text,
  phone       text,
  role        text default 'patient' check (role in ('patient','pharmacy_admin','admin')),
  pharmacy_id int references pharmacies(id),  -- null for patients
  created_at  timestamptz default now()
);

-- ============================================================
-- OTP REQUESTS (pharmacy login)
-- ============================================================
create table otp_requests (
  id          serial primary key,
  email       text not null,
  otp_hash    text not null,   -- store bcrypt hash, never plaintext
  expires_at  timestamptz not null,
  used        boolean default false,
  created_at  timestamptz default now()
);

-- ============================================================
-- ORDERS (Phase 3 — delivery)
-- ============================================================
create table orders (
  id              serial primary key,
  user_id         uuid references auth.users(id),
  pharmacy_id     int references pharmacies(id),
  medicine_id     int references medicines(id),
  quantity        int default 1,
  total_price     numeric(10,2),
  status          text default 'pending' check (status in ('pending','confirmed','dispatched','delivered','cancelled')),
  delivery_address text,
  prescription_url text,   -- uploaded prescription image
  notes           text,
  created_at      timestamptz default now(),
  updated_at      timestamptz default now()
);

-- ============================================================
-- SEARCH ANALYTICS (optional — tracks popular searches)
-- ============================================================
create table search_logs (
  id          serial primary key,
  query       text not null,
  medicine_id int references medicines(id),
  user_lat    double precision,
  user_lng    double precision,
  result_count int,
  created_at  timestamptz default now()
);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

-- Medicines: public read, admin write
alter table medicines enable row level security;
create policy "Public can read medicines" on medicines for select using (true);
create policy "Admin can manage medicines" on medicines for all using (auth.jwt() ->> 'role' = 'admin');

-- Pharmacies: public read of active, pharmacy admin can update own
alter table pharmacies enable row level security;
create policy "Public can read active pharmacies" on pharmacies for select using (status = 'active');
create policy "Admin can manage all pharmacies" on pharmacies for all using (auth.jwt() ->> 'role' = 'admin');
create policy "Pharmacy admin can update own" on pharmacies for update using (
  owner_email = auth.jwt() ->> 'email'
);

-- Inventory: public read, pharmacy admin write
alter table inventory enable row level security;
create policy "Public can read inventory" on inventory for select using (true);
create policy "Pharmacy can manage own inventory" on inventory for all using (
  pharmacy_id in (
    select id from pharmacies where owner_email = auth.jwt() ->> 'email'
  )
);
create policy "Admin can manage all inventory" on inventory for all using (auth.jwt() ->> 'role' = 'admin');

-- ============================================================
-- INDEXES FOR PERFORMANCE
-- ============================================================
create index idx_inventory_pharmacy on inventory(pharmacy_id);
create index idx_inventory_medicine on inventory(medicine_id);
create index idx_inventory_status on inventory(status);
create index idx_pharmacies_status on pharmacies(status);
create index idx_pharmacies_location on pharmacies using gist(location);
create index idx_medicines_generic on medicines(lower(generic));
create index idx_search_logs_query on search_logs(lower(query));

-- ============================================================
-- SAMPLE FUNCTION: find pharmacies with medicine near point
-- ============================================================
-- Usage: select * from find_pharmacies_with_medicine(1, 9.02, 38.77, 10000)
create or replace function find_pharmacies_with_medicine(
  p_medicine_id int,
  p_lat double precision,
  p_lng double precision,
  p_radius_meters int default 10000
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
  price numeric,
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
    inv.price,
    st_distance(ph.location, st_geographyfromtext('POINT(' || p_lng || ' ' || p_lat || ')')) as distance_meters,
    ph.verified
  from pharmacies ph
  join inventory inv on inv.pharmacy_id = ph.id
  where
    inv.medicine_id = p_medicine_id
    and ph.status = 'active'
    and st_dwithin(ph.location, st_geographyfromtext('POINT(' || p_lng || ' ' || p_lat || ')'), p_radius_meters)
  order by distance_meters asc;
end;
$$ language plpgsql security definer;

-- ============================================================
-- SAMPLE DATA
-- ============================================================
insert into medicines (id, name, generic, category, requires_rx, description) values
  (1, 'Amoxicillin 500mg', 'Amoxicillin', 'Antibiotics', false, 'Broad-spectrum antibiotic for bacterial infections'),
  (2, 'Paracetamol 500mg', 'Paracetamol', 'Analgesics', false, 'Pain reliever and fever reducer'),
  (3, 'Metformin 500mg', 'Metformin', 'Antidiabetics', true, 'First-line medication for type 2 diabetes'),
  (4, 'Omeprazole 20mg', 'Omeprazole', 'Gastro', false, 'Proton pump inhibitor for acid reflux'),
  (5, 'Insulin Glargine', 'Insulin', 'Antidiabetics', true, 'Long-acting insulin for diabetes management'),
  (6, 'Ibuprofen 400mg', 'Ibuprofen', 'Analgesics', false, 'Anti-inflammatory pain reliever'),
  (7, 'Ciprofloxacin 500mg', 'Ciprofloxacin', 'Antibiotics', true, 'Fluoroquinolone antibiotic'),
  (8, 'Atorvastatin 20mg', 'Atorvastatin', 'Cardiovascular', true, 'Statin for cholesterol management'),
  (9, 'Salbutamol Inhaler', 'Salbutamol', 'Respiratory', false, 'Bronchodilator for asthma relief'),
  (10, 'Cetirizine 10mg', 'Cetirizine', 'Antihistamines', false, 'Antihistamine for allergies'),
  (11, 'Azithromycin 250mg', 'Azithromycin', 'Antibiotics', true, 'Macrolide antibiotic for bacterial infections'),
  (12, 'Vitamin C 1000mg', 'Vitamin C', 'Supplements', false, 'Immune support supplement'),
  (13, 'Losartan 50mg', 'Losartan', 'Cardiovascular', true, 'ARB for high blood pressure'),
  (14, 'Diclofenac 75mg', 'Diclofenac', 'Analgesics', false, 'NSAID for pain and inflammation'),
  (15, 'Multivitamin', 'Multivitamin', 'Supplements', false, 'Daily vitamin and mineral supplement'),
  (16, 'Prednisolone 5mg', 'Prednisolone', 'Corticosteroids', true, 'Corticosteroid for inflammation'),
  (17, 'Fluconazole 150mg', 'Fluconazole', 'Antifungals', false, 'Antifungal for yeast infections'),
  (18, 'Metronidazole 400mg', 'Metronidazole', 'Antibiotics', true, 'Antibiotic for anaerobic infections'),
  (19, 'Amlodipine 5mg', 'Amlodipine', 'Cardiovascular', true, 'Calcium channel blocker for hypertension'),
  (20, 'Zinc Sulfate 20mg', 'Zinc', 'Supplements', false, 'Mineral supplement for immunity'),
  (21, 'Hydrochlorothiazide 25mg', 'Hydrochlorothiazide', 'Cardiovascular', true, 'Diuretic used for blood pressure control'),
  (22, 'Aspirin 81mg', 'Aspirin', 'Cardiovascular', false, 'Low-dose antiplatelet therapy'),
  (23, 'Loratadine 10mg', 'Loratadine', 'Antihistamines', false, 'Non-drowsy allergy relief'),
  (24, 'Doxycycline 100mg', 'Doxycycline', 'Antibiotics', true, 'Broad-spectrum tetracycline antibiotic'),
  (25, 'Oral Rehydration Salts', 'ORS', 'Rehydration', false, 'Electrolyte replacement for dehydration'),
  (26, 'Vitamin D3 1000IU', 'Vitamin D3', 'Supplements', false, 'Daily vitamin D support'),
  (27, 'Clarithromycin 500mg', 'Clarithromycin', 'Antibiotics', true, 'Macrolide antibiotic'),
  (28, 'Famotidine 20mg', 'Famotidine', 'Gastro', false, 'Acid reducer for reflux and ulcers')
on conflict (id) do update set
  name = excluded.name,
  generic = excluded.generic,
  category = excluded.category,
  requires_rx = excluded.requires_rx,
  description = excluded.description,
  updated_at = now();

insert into pharmacies (id, name, area, address, lat, lng, phone, hours, license_number, owner_name, owner_email, verified, status) values
  (1, 'Bole Medhanialem Pharmacy', 'Bole', 'Bole Road, near Medhanialem Church', 9.0227, 38.7997, '+251-11-661-2233', '7am-10pm', 'EFDA-PH-2019-0041', 'Tigist Alemu', 'tigist@bolepharmacy.et', true, 'active'),
  (2, 'Kazanchis Super Pharmacy', 'Kazanchis', 'Africa Avenue, Kazanchis', 9.0180, 38.7619, '+251-11-550-4411', '24 hours', 'EFDA-PH-2018-0089', 'Dawit Bekele', 'dawit@kazanchisrx.et', true, 'active'),
  (3, 'Piassa Central Pharmacy', 'Piassa', 'Churchill Avenue, Piassa', 9.0338, 38.7517, '+251-11-111-2050', '8am-9pm', 'EFDA-PH-2017-0012', 'Meron Tadesse', 'meron@piassapharm.et', true, 'active'),
  (4, 'CMC Pharmacy', 'CMC', 'CMC Road, near CMC Hospital', 9.0375, 38.8100, '+251-11-670-0022', '8am-8pm', 'EFDA-PH-2020-0133', 'Samuel Girma', 'samuel@cmcpharmacy.et', true, 'active'),
  (5, 'Gerji Pharmacy', 'Gerji', 'Gerji Main Road', 9.0088, 38.8170, '+251-11-663-1144', '7am-10pm', 'EFDA-PH-2023-0501', 'Hiwot Haile', 'hiwot@gerjipharm.et', false, 'pending'),
  (6, 'Megenagna Pharmacy', 'Megenagna', 'Megenagna Square, Ring Road', 9.0296, 38.8012, '+251-11-671-3355', '8am-11pm', 'EFDA-PH-2021-0277', 'Abebe Worku', 'abebe@megenagnapharm.et', true, 'active'),
  (7, 'Lebu Medical Pharmacy', 'Lebu', 'Lebu Market Area', 8.9751, 38.7236, '+251-11-472-6600', '9am-8pm', 'EFDA-PH-2019-0098', 'Yohannes Desta', 'yohannes@lebupharma.et', true, 'active'),
  (8, 'Sarbet Wellness Pharmacy', 'Sarbet', 'Sarbet Roundabout, Jimma Road', 8.9973, 38.7616, '+251-11-553-8877', '8am-9pm', 'EFDA-PH-2023-0589', 'Rahel Mengistu', 'rahel@sarbet.et', false, 'pending'),
  (9, 'Bole Atlas Pharmacy', 'Bole Atlas', 'Bole Atlas Avenue', 9.0099, 38.7902, '+251-11-664-2208', '8am-10pm', 'EFDA-PH-2022-0412', 'Selam Tesfaye', 'selam@boleatlas.et', true, 'active'),
  (10, 'Arat Kilo Health Pharmacy', 'Arat Kilo', 'Arat Kilo Square', 9.0389, 38.7462, '+251-11-123-7788', '7am-9pm', 'EFDA-PH-2020-0781', 'Fitsum Kebede', 'fitsum@aratkilohealth.et', true, 'active'),
  (11, 'Mekanisa Care Pharmacy', 'Mekanisa', 'Mekanisa Main Street', 8.9895, 38.7558, '+251-11-478-5566', '8am-8pm', 'EFDA-PH-2021-0910', 'Natsnet Fikadu', 'natsnet@mekanisacare.et', true, 'active'),
  (12, 'CMC Express Pharmacy', 'CMC', 'Next to CMC Mall', 9.0431, 38.8188, '+251-11-671-9088', '24 hours', 'EFDA-PH-2022-0660', 'Henok Assefa', 'henok@cmcexpress.et', true, 'active')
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

insert into inventory (pharmacy_id, medicine_id, status, price) values
  (1, 1, 'available', 140), (1, 2, 'available', 45), (1, 3, 'low', 350), (1, 4, 'available', 160), (1, 5, 'low', 520), (1, 6, 'available', 95),
  (2, 1, 'available', 135), (2, 2, 'low', 50), (2, 7, 'available', 210), (2, 8, 'out', 420), (2, 9, 'available', 260), (2, 10, 'available', 60),
  (3, 2, 'available', 40), (3, 4, 'available', 150), (3, 6, 'low', 100), (3, 11, 'available', 225), (3, 12, 'available', 95), (3, 14, 'available', 85),
  (4, 1, 'low', 155), (4, 3, 'available', 340), (4, 5, 'available', 540), (4, 8, 'available', 430), (4, 13, 'available', 290), (4, 19, 'low', 220),
  (6, 2, 'available', 42), (6, 5, 'available', 505), (6, 6, 'available', 92), (6, 9, 'low', 270), (6, 16, 'available', 180), (6, 21, 'low', 240),
  (7, 1, 'available', 145), (7, 2, 'available', 44), (7, 10, 'available', 58), (7, 12, 'available', 88), (7, 18, 'out', 0), (7, 25, 'available', 25),
  (9, 1, 'low', 138), (9, 4, 'available', 158), (9, 6, 'available', 98), (9, 7, 'available', 200), (9, 22, 'available', 35), (9, 26, 'available', 75),
  (10, 2, 'available', 38), (10, 3, 'low', 360), (10, 8, 'available', 410), (10, 11, 'available', 230), (10, 15, 'available', 110), (10, 28, 'available', 120),
  (11, 2, 'available', 41), (11, 5, 'low', 515), (11, 6, 'available', 93), (11, 14, 'available', 84), (11, 23, 'available', 70), (11, 24, 'low', 260),
  (12, 1, 'available', 137), (12, 3, 'available', 345), (12, 4, 'available', 149), (12, 9, 'available', 255), (12, 20, 'available', 72), (12, 27, 'low', 250)
on conflict (pharmacy_id, medicine_id) do update set
  status = excluded.status,
  price = excluded.price,
  updated_at = now();
