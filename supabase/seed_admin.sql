-- ============================================================
-- MedMap — Secure Admin Provisioning Script
-- Run this in Supabase SQL Editor AFTER creating the admin user
-- in Supabase Authentication -> Users (never allow public admin signup).
--
-- Replace 'admin@medmap.et' with your real admin email address.
-- ============================================================

update public.profiles
set
  role = 'admin',
  full_name = coalesce(nullif(full_name, ''), 'MedMap Administrator'),
  updated_at = now()
where lower(email) = lower('admin@medmap.et');

-- Verify the promotion succeeded:
select id, email, full_name, role, created_at
from public.profiles
where role = 'admin';
