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
