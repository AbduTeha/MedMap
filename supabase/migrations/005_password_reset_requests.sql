-- ============================================================
-- MedMap Migration 005: In-App Password Reset Requests
-- Supports zero-email password recovery:
--   1. User submits a reset request with email + contact phone.
--   2. Admin approves & generates a 24h single-use reset link.
--   3. Only the SHA-256 hash of the token is stored in Postgres.
-- ============================================================

create table if not exists public.password_reset_requests (
  id                serial primary key,
  user_id           uuid references auth.users(id) on delete cascade,
  email             text not null,
  contact_info      text,
  status            text not null default 'pending' check (status in ('pending', 'approved', 'used', 'dismissed')),
  reset_token_hash  text,
  expires_at        timestamptz,
  approved_by       uuid references auth.users(id) on delete set null,
  approved_at       timestamptz,
  used_at           timestamptz,
  created_at        timestamptz not null default now()
);

create index if not exists idx_pw_reset_status on public.password_reset_requests(status);
create index if not exists idx_pw_reset_token on public.password_reset_requests(reset_token_hash);

alter table public.password_reset_requests enable row level security;

drop policy if exists "Admins manage reset requests" on public.password_reset_requests;
create policy "Admins manage reset requests" on public.password_reset_requests
  for all using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.password_reset_requests to authenticated, service_role;
grant usage, select on sequence public.password_reset_requests_id_seq to authenticated, service_role;
