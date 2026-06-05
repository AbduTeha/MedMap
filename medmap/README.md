# 💊 MedMap — Find Medicines in Addis Ababa

> Search any medicine and find the nearest pharmacies in Addis Ababa with live stock availability.

---

## 🗂 Project Structure

```
medmap/
├── pages/
│   ├── index.tsx                  # Patient map & search
│   ├── pharmacy/
│   │   ├── login.tsx              # OTP login for pharmacies
│   │   ├── register.tsx           # Pharmacy application form
│   │   └── dashboard.tsx          # Pharmacy inventory CRUD
│   └── admin/
│       ├── login.tsx              # Admin login
│       └── dashboard.tsx          # Admin: manage pharmacies & medicines
├── components/
│   └── MapView.tsx                # Leaflet map component
├── lib/
│   ├── data.ts                    # Mock data + types
│   └── supabase.ts                # Supabase client
├── supabase/
│   └── schema.sql                 # Full PostgreSQL schema (run this in Supabase)
├── styles/
│   └── globals.css
└── .env.local.example             # Environment variables template
```

---

## 🚀 Quick Start (Demo Mode)

```bash
# 1. Install dependencies
npm install

# 2. Run dev server (no Supabase needed for demo)
npm run dev

# 3. Open http://localhost:3000
```

The app runs fully on **mock data** — no backend needed for the hackathon demo.

---

## 🔑 Demo Credentials

### Patient
Just open the app — no login required. Search any medicine.

### Pharmacy Login
Go to `/pharmacy/login`
- Email: `dawit@kazanchisrx.et`
- OTP: `123456`

Other pharmacy emails (all use OTP `123456`):
- `tigist@bolepharmacy.et`
- `meron@piassapharm.et`
- `samuel@cmcpharmacy.et`
- `abebe@megenagnapharm.et`
- `yohannes@lebupharma.et`

### Admin Login
Go to `/admin/login`
- Email: `admin@medmap.et`
- Password: `medmap2024`

---

## 🗺 Pages & Features

### `/` — Patient Search
- Search medicine by name or generic (autocomplete)
- Map with colored pins: 🟢 Available · 🟡 Low Stock · 🔴 Out of Stock
- Pharmacy cards: distance, open/close status, price, directions, call
- Filter by stock status
- Quick search buttons

### `/pharmacy/login`
- OTP-based login (email → 6-digit code)
- Pending pharmacies shown awaiting approval message

### `/pharmacy/register`
- Full pharmacy registration form
- EFDA license required
- Submits for admin review

### `/pharmacy/dashboard`
- Inventory table with inline edit (status + price)
- Add new medicines from master catalog
- Delete medicines from your inventory
- Analytics tab: stock breakdown, by category, pharmacy details

### `/admin/login`
- Email + password admin login

### `/admin/dashboard`
- **Overview**: stats, charts
- **Pharmacies**: full CRUD — add, edit, approve, suspend, delete
- **Medicines**: full CRUD on master catalog
- **Requests**: pending pharmacy applications, one-click approve/reject

---

## 🔌 Connecting to Supabase (Real Backend)

### Step 1: Create Supabase project
1. Go to https://supabase.com and create a new project
2. Choose a region close to Ethiopia (e.g. EU West)

### Step 2: Run the schema
1. Open **SQL Editor** in your Supabase dashboard
2. Paste the contents of `supabase/schema.sql`
3. Run it

### Step 3: Add environment variables
```bash
cp .env.local.example .env.local
```
Fill in your values from the Supabase dashboard (Settings → API):
```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
```

### Step 4: Seed data
You can run the seed SQL or manually add pharmacies/medicines in the Supabase table editor.

---

## 🧱 Tech Stack

| Layer | Tech |
|-------|------|
| Framework | Next.js 14 (Pages Router) |
| Styling | Tailwind CSS |
| Map | Leaflet + React-Leaflet |
| Database | Supabase (PostgreSQL + PostGIS) |
| Auth | Supabase Auth |
| Icons | Lucide React |
| Toasts | React Hot Toast |
| Hosting | Vercel |

---

## 📦 Deploy to Vercel

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel

# Set env vars in Vercel dashboard or:
vercel env add NEXT_PUBLIC_SUPABASE_URL
vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY
vercel env add SUPABASE_SERVICE_ROLE_KEY
```

---

## 🗺 Roadmap

- [x] Medicine search + map (MVP)
- [x] Real-time stock status
- [x] Pharmacy dashboard (inventory CRUD)
- [x] Admin dashboard (pharmacy + medicine management)
- [x] OTP pharmacy login
- [x] Pharmacy registration + approval flow
- [ ] Connect to Supabase (real backend)
- [ ] Amharic language support
- [ ] Medicine price comparison
- [ ] Stock alerts (notify when medicine restocked)
- [ ] Delivery order flow
- [ ] Prescription upload + verification
- [ ] Mobile app (React Native / Expo)

---

## 📋 License
Built at hackathon. All rights reserved — MedMap Team.
