# MedMap — Medicine Availability Finder

MedMap helps customers locate verified pharmacies where specific medicines are available, view stock status, prices, and last-updated timestamps, and explore pharmacy locations on an interactive map.

---

## 1. Actors & Features

### Customer
- Search medicines by **brand name** or **generic name** (case-insensitive, trimmed, debounced autocomplete with keyboard navigation).
- View medicine **strength**, **dosage form**, **category**, **prescription (Rx)** requirement, and description.
- View **verified & approved pharmacies only**, sorted by distance (optional browser GPS or Addis Ababa city center) or lowest price.
- Clearly distinguish between **In Stock**, **Low Stock**, **Out of Stock**, and **Not Confirmed** (missing or stale > 7 days inventory).
- View prices (when provided), reported quantity, operating hours, contact phone (`tel:` link), Google Maps directions, and last inventory update time.
- Register, sign in, reset password, and sign out via Supabase Authentication (`/auth/register`, `/auth/login`, `/auth/reset-password`).

### Pharmacy
- Register an account with pharmacy details, optional GPS coordinates, EFDA license number, and **private license document upload** (JPG, PNG, WebP, or PDF up to 5 MB) with preview & replacement before submission (`/pharmacy/register`).
- Track live application status (`pending`, `approved`, `rejected`, `suspended`) and view **rejection explanations** with full **re-submission** support (`/pharmacy/dashboard`).
- Once approved and verified, manage persistent inventory in PostgreSQL (`quantity`, `status`, `price`, `last_updated`), view stock analytics, and update pharmacy profile & hours.

### Administrator
- Secure login restricted to accounts with `role = 'admin'` (`/admin/login`).
- View platform statistics (pharmacies by status, registered customers, catalog medicines, inventory records).
- Review pending pharmacy applications, **preview uploaded license documents via short-lived signed URLs**, **approve**, or **reject with a mandatory explanation**.
- Suspend, reactivate, edit, or delete pharmacies (with confirmation dialogs).
- Full CRUD on the master medicine catalog (`name`, `generic`, `strength`, `dosage_form`, `category`, `requires_rx`, `description`).
- Monitor pharmacy inventory across the platform, manage user roles, and inspect **admin audit logs**.

---

## 2. Technology Stack

- **Framework:** Next.js 14 (Pages Router) + React 18 + TypeScript
- **Styling:** Tailwind CSS
- **Maps:** Leaflet + React-Leaflet
- **Database, Auth & Storage:** Supabase (PostgreSQL + PostGIS, Supabase Auth, Private Supabase Storage)
- **Icons & Notifications:** Lucide React, React Hot Toast

---

## 3. Installation

```bash
npm install
```

---

## 4. Environment Variables

Copy `.env.local.example` to `.env.local` and fill in your Supabase project credentials from **Supabase Dashboard → Settings → API**:

```bash
cp .env.local.example .env.local
```

Required variables in `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
```

> **Security note:** `SUPABASE_SERVICE_ROLE_KEY` is only ever read inside server-side API routes (`lib/supabaseAdmin.ts` / `pages/api/**`) and is never exposed to client bundles.

---

## 5. Supabase Setup & Database Migration

1. Create a Supabase project at [https://supabase.com](https://supabase.com).
2. Open **SQL Editor** in your Supabase Dashboard:
   - **Fresh installation:** Run the full contents of `supabase/schema.sql`.
   - **Upgrading an existing database:** Run `supabase/migrations/001_production_upgrade.sql` (migrates `user_profiles` → `profiles`, `inventory` → `pharmacy_inventory`, adds `strength`/`dosage_form`, `pharmacy_licenses`, `admin_audit_logs`, PostGIS geo search, RLS policies, and the private storage bucket).

---

## 6. Storage Configuration (`pharmacy-licenses`)

Both `supabase/schema.sql` and `supabase/migrations/001_production_upgrade.sql` automatically create and configure the private storage bucket:

- **Bucket ID:** `pharmacy-licenses`
- **Public:** `false` (private)
- **Max file size:** `5242880` bytes (5 MB)
- **Allowed MIME types:** `image/jpeg`, `image/png`, `image/webp`, `application/pdf`
- **Access control:** Storage RLS restricts uploads/reads to the owning pharmacy (`<auth.uid()>/...`) and administrators (`public.is_admin()`). Previews in the app are served via short-lived (120s) server-generated signed URLs.

---

## 7. Authentication & Secure Admin Provisioning

- Public sign-ups always receive the `customer` role via the `handle_new_user()` database trigger. Public users **cannot** register as administrators.
- Pharmacy accounts are created via `POST /api/pharmacy/register` as `pending` (`verified = false`) and cannot publish inventory until approved by an administrator.
- **Provisioning the first Administrator:**
  1. In **Supabase Dashboard → Authentication → Users**, create a user (e.g., `admin@medmap.et`) with a strong password and confirm their email.
  2. Open **SQL Editor** and run `supabase/seed_admin.sql` (updating the email inside the script to match your admin user).

---

## 8. Running the Application

```bash
# Development server
npm run dev

# Type checking, linting, and production build
npx tsc --noEmit
npm run lint
npm run build
npm start
```

Open [http://localhost:3000](http://localhost:3000).

---

## 9. Manual & Automated Testing Checklist

### Build & Code Quality Checks
```bash
npx tsc --noEmit
npm run lint
npm run build
```

### End-to-End Actor Verification (requires configured Supabase project)
1. **Customer Flow:**
   - Register at `/auth/register`, verify sign-in at `/auth/login`, test password reset at `/auth/reset-password`, and sign out.
   - Search by brand (`Amoxicillin 500mg`) and generic (`Amoxicillin`) on `/`.
   - Test status filters (`In Stock`, `Low Stock`, `Out of Stock`, `Not Confirmed`), area filter, sort by distance/price, GPS location toggle, map pin selection, and verify pending/rejected/suspended pharmacies do **not** appear.
2. **Pharmacy Flow:**
   - Register at `/pharmacy/register` with a valid JPG/PNG/PDF license file (verify preview, replace, size/type validation).
   - Confirm `/pharmacy/dashboard` displays **Pending Verification** and blocks inventory actions until approved.
   - Test rejection explanation display and resubmission when rejected.
   - After admin approval, add medicine, update quantity/status/price, verify persistence after browser refresh, test duplicate prevention, delete item with confirmation, and update profile hours/location.
3. **Administrator Flow:**
   - Confirm non-admin accounts are rejected at `/admin/login` and `/api/admin/*` returns `401`/`403`.
   - Log in as admin, review pending applications, preview uploaded license document, reject with a reason, approve an application, suspend and reactivate a pharmacy, perform medicine catalog CRUD, inspect inventory monitor, users, and `admin_audit_logs`.
