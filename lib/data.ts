export type UserRole = 'customer' | 'pharmacy' | 'admin'
export type StockStatus = 'available' | 'low' | 'out'
export type DisplayStockStatus = StockStatus | 'unconfirmed'
export type PharmacyStatus = 'pending' | 'approved' | 'rejected' | 'suspended'
export type LicenseStatus = 'pending' | 'approved' | 'rejected'

export interface Profile {
  id: string
  email: string
  full_name: string | null
  phone: string | null
  role: UserRole
  created_at: string
  updated_at?: string
}

export interface Medicine {
  id: number
  name: string
  generic: string
  strength: string
  dosage_form: string
  category: string
  requires_rx: boolean
  description?: string | null
  is_custom?: boolean
  created_by?: string | null
  created_at?: string
  updated_at?: string
}

export interface Pharmacy {
  id: number
  owner_user_id: string | null
  name: string
  area: string
  lat: number | null
  lng: number | null
  phone: string
  hours: string
  address: string
  verified: boolean
  license_number: string
  status: PharmacyStatus
  low_stock_threshold?: number
  owner_name: string
  owner_email: string
  rejection_reason?: string | null
  suspension_reason?: string | null
  notes?: string | null
  reviewed_by?: string | null
  reviewed_at?: string | null
  created_at: string
  updated_at?: string
}

export interface PharmacyLicense {
  id: number
  pharmacy_id: number
  uploaded_by: string | null
  storage_bucket: string
  storage_path: string
  file_name: string
  mime_type: string
  file_size: number
  status: LicenseStatus
  rejection_reason?: string | null
  reviewed_by?: string | null
  reviewed_at?: string | null
  created_at: string
  updated_at?: string
}

export interface InventoryItem {
  id?: number
  pharmacy_id: number
  medicine_id: number
  quantity: number
  low_stock_threshold?: number | null
  status: StockStatus
  price: number | null
  last_updated: string
  created_at?: string
}

export interface AdminAuditLog {
  id: number
  admin_id: string | null
  admin_email: string | null
  action: string
  target_type: string
  target_id: string
  details: Record<string, unknown>
  created_at: string
}

export type ReportReason = 'out_of_stock' | 'wrong_price' | 'wrong_hours' | 'other'
export type ReportStatus = 'open' | 'resolved' | 'dismissed'

export interface InventoryReport {
  id: number
  pharmacy_id: number
  medicine_id: number | null
  reported_by: string | null
  reporter_email: string | null
  reason: ReportReason
  details: string | null
  status: ReportStatus
  resolution_note: string | null
  resolved_by: string | null
  resolved_at: string | null
  created_at: string
  pharmacy?: { id: number; name: string; area: string }
  medicine?: { id: number; name: string; generic: string }
}

export const ADDIS_AREAS = [
  'Bole',
  'Bole Atlas',
  'Kazanchis',
  'Piassa',
  'CMC',
  'Gerji',
  'Megenagna',
  'Lebu',
  'Sarbet',
  'Arat Kilo',
  'Mekanisa',
  'Lideta',
  'Kolfe',
  'Yeka',
  'Akaki',
  'Nifas Silk',
  'Kirkos',
  'Arada',
  'Addis Ketema',
  '4 Kilo',
  '6 Kilo',
  'Ayat',
] as const

export const AREA_COORDINATES: Record<string, { lat: number; lng: number }> = {
  Bole: { lat: 9.0192, lng: 38.7955 },
  'Bole Atlas': { lat: 9.0099, lng: 38.7902 },
  Kazanchis: { lat: 9.018, lng: 38.7619 },
  Piassa: { lat: 9.0338, lng: 38.7517 },
  CMC: { lat: 9.0375, lng: 38.81 },
  Gerji: { lat: 9.0088, lng: 38.817 },
  Megenagna: { lat: 9.0296, lng: 38.8012 },
  Lebu: { lat: 8.9751, lng: 38.7236 },
  Sarbet: { lat: 8.9973, lng: 38.7616 },
  'Arat Kilo': { lat: 9.0389, lng: 38.7462 },
  Mekanisa: { lat: 8.9895, lng: 38.7558 },
  Lideta: { lat: 9.0124, lng: 38.7379 },
  Kolfe: { lat: 9.0205, lng: 38.7052 },
  Yeka: { lat: 9.0412, lng: 38.7924 },
  Akaki: { lat: 8.8825, lng: 38.7867 },
  'Nifas Silk': { lat: 8.9693, lng: 38.7501 },
  Kirkos: { lat: 9.0054, lng: 38.7568 },
  Arada: { lat: 9.0331, lng: 38.7504 },
  'Addis Ketema': { lat: 9.0315, lng: 38.7294 },
  '4 Kilo': { lat: 9.0389, lng: 38.7462 },
  '6 Kilo': { lat: 9.0468, lng: 38.7613 },
  Ayat: { lat: 9.0235, lng: 38.8592 },
}

export const CATEGORIES = [
  'Analgesics',
  'Antibiotics',
  'Antidiabetics',
  'Antifungals',
  'Antihistamines',
  'Cardiovascular',
  'Corticosteroids',
  'Gastro',
  'Rehydration',
  'Respiratory',
  'Supplements',
  'Other',
] as const

export const DOSAGE_FORMS = [
  'Tablet',
  'Capsule',
  'Syrup',
  'Suspension',
  'Injection',
  'Inhaler',
  'Drops',
  'Cream / Ointment',
  'Powder',
  'Suppository',
  'Other',
] as const

export const CITY_CENTER = { lat: 9.02, lng: 38.77 }

// Inventory older than 7 days is flagged as unconfirmed for safety
export const STALE_INVENTORY_DAYS = 7

export function isInventoryStale(lastUpdated?: string | null): boolean {
  if (!lastUpdated) return true
  const ms = Date.now() - new Date(lastUpdated).getTime()
  if (Number.isNaN(ms)) return true
  return ms > STALE_INVENTORY_DAYS * 24 * 60 * 60 * 1000
}

export function formatLastUpdated(iso?: string | null): string {
  if (!iso) return 'Not updated'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'Unknown'
  const diffMs = Date.now() - date.getTime()
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function calcDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2
  return parseFloat((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1))
}

export function isPharmacyOpenNow(hours?: string | null): boolean | null {
  if (!hours) return null
  const normalized = hours.toLowerCase().trim()
  if (normalized.includes('24')) return true
  const match = normalized.match(/(\d{1,2})\s*(?::\d{2})?\s*(am|pm)\s*[–-]\s*(\d{1,2})\s*(?::\d{2})?\s*(am|pm)/)
  if (!match) return null
  let openHour = parseInt(match[1], 10) % 12
  if (match[2] === 'pm') openHour += 12
  let closeHour = parseInt(match[3], 10) % 12
  if (match[4] === 'pm') closeHour += 12
  const currentHour = new Date().getHours()
  if (closeHour <= openHour) return currentHour >= openHour || currentHour < closeHour
  return currentHour >= openHour && currentHour < closeHour
}

export function friendlyAuthError(raw?: string | null): string {
  const msg = (raw || '').toLowerCase()
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return 'Too many requests were sent recently. Please wait a few minutes and try again.'
  }
  if (msg.includes('invalid login') || msg.includes('invalid credentials')) {
    return 'The email or password is incorrect. Please check your details and try again.'
  }
  if (msg.includes('email not confirmed')) {
    return 'Please confirm your email address using the link we sent to your inbox before signing in.'
  }
  if (msg.includes('already registered') || msg.includes('already exists')) {
    return 'An account with this email address already exists. Try signing in instead.'
  }
  if (msg.includes('network') || msg.includes('fetch')) {
    return 'We could not connect. Check your internet connection and try again.'
  }
  return 'Something went wrong while completing your request. Please try again.'
}
