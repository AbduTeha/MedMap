export type StockStatus = 'available' | 'low' | 'out'

export interface Medicine {
  id: number
  name: string
  generic: string
  category: string
  requires_rx: boolean
  description?: string
}

export interface Pharmacy {
  id: number
  name: string
  area: string
  lat: number
  lng: number
  phone: string
  hours: string
  address: string
  verified: boolean
  license_number: string
  status: 'active' | 'pending' | 'suspended'
  owner_name: string
  owner_email: string
  created_at: string
}

export interface InventoryItem {
  pharmacy_id: number
  medicine_id: number
  status: StockStatus
  price: number
  updated_at: string
}

export const MEDICINES: Medicine[] = [
  { id: 1, name: 'Amoxicillin 500mg', generic: 'Amoxicillin', category: 'Antibiotics', requires_rx: false, description: 'Broad-spectrum antibiotic for bacterial infections' },
  { id: 2, name: 'Paracetamol 500mg', generic: 'Paracetamol', category: 'Analgesics', requires_rx: false, description: 'Pain reliever and fever reducer' },
  { id: 3, name: 'Metformin 500mg', generic: 'Metformin', category: 'Antidiabetics', requires_rx: true, description: 'First-line medication for type 2 diabetes' },
  { id: 4, name: 'Omeprazole 20mg', generic: 'Omeprazole', category: 'Gastro', requires_rx: false, description: 'Proton pump inhibitor for acid reflux' },
  { id: 5, name: 'Insulin Glargine', generic: 'Insulin', category: 'Antidiabetics', requires_rx: true, description: 'Long-acting insulin for diabetes management' },
  { id: 6, name: 'Ibuprofen 400mg', generic: 'Ibuprofen', category: 'Analgesics', requires_rx: false, description: 'Anti-inflammatory pain reliever' },
  { id: 7, name: 'Ciprofloxacin 500mg', generic: 'Ciprofloxacin', category: 'Antibiotics', requires_rx: true, description: 'Fluoroquinolone antibiotic' },
  { id: 8, name: 'Atorvastatin 20mg', generic: 'Atorvastatin', category: 'Cardiovascular', requires_rx: true, description: 'Statin for cholesterol management' },
  { id: 9, name: 'Salbutamol Inhaler', generic: 'Salbutamol', category: 'Respiratory', requires_rx: false, description: 'Bronchodilator for asthma relief' },
  { id: 10, name: 'Cetirizine 10mg', generic: 'Cetirizine', category: 'Antihistamines', requires_rx: false, description: 'Antihistamine for allergies' },
  { id: 11, name: 'Azithromycin 250mg', generic: 'Azithromycin', category: 'Antibiotics', requires_rx: true, description: 'Macrolide antibiotic for bacterial infections' },
  { id: 12, name: 'Vitamin C 1000mg', generic: 'Vitamin C', category: 'Supplements', requires_rx: false, description: 'Immune support supplement' },
  { id: 13, name: 'Losartan 50mg', generic: 'Losartan', category: 'Cardiovascular', requires_rx: true, description: 'ARB for high blood pressure' },
  { id: 14, name: 'Diclofenac 75mg', generic: 'Diclofenac', category: 'Analgesics', requires_rx: false, description: 'NSAID for pain and inflammation' },
  { id: 15, name: 'Multivitamin', generic: 'Multivitamin', category: 'Supplements', requires_rx: false, description: 'Daily vitamin and mineral supplement' },
  { id: 16, name: 'Prednisolone 5mg', generic: 'Prednisolone', category: 'Corticosteroids', requires_rx: true, description: 'Corticosteroid for inflammation' },
  { id: 17, name: 'Fluconazole 150mg', generic: 'Fluconazole', category: 'Antifungals', requires_rx: false, description: 'Antifungal for yeast infections' },
  { id: 18, name: 'Metronidazole 400mg', generic: 'Metronidazole', category: 'Antibiotics', requires_rx: true, description: 'Antibiotic for anaerobic infections' },
  { id: 19, name: 'Amlodipine 5mg', generic: 'Amlodipine', category: 'Cardiovascular', requires_rx: true, description: 'Calcium channel blocker for hypertension' },
  { id: 20, name: 'Zinc Sulfate 20mg', generic: 'Zinc', category: 'Supplements', requires_rx: false, description: 'Mineral supplement for immunity' },
  { id: 21, name: 'Hydrochlorothiazide 25mg', generic: 'Hydrochlorothiazide', category: 'Cardiovascular', requires_rx: true, description: 'Diuretic used for blood pressure control' },
  { id: 22, name: 'Aspirin 81mg', generic: 'Aspirin', category: 'Cardiovascular', requires_rx: false, description: 'Low-dose antiplatelet therapy' },
  { id: 23, name: 'Loratadine 10mg', generic: 'Loratadine', category: 'Antihistamines', requires_rx: false, description: 'Non-drowsy allergy relief' },
  { id: 24, name: 'Doxycycline 100mg', generic: 'Doxycycline', category: 'Antibiotics', requires_rx: true, description: 'Broad-spectrum tetracycline antibiotic' },
  { id: 25, name: 'Oral Rehydration Salts', generic: 'ORS', category: 'Rehydration', requires_rx: false, description: 'Electrolyte replacement for dehydration' },
  { id: 26, name: 'Vitamin D3 1000IU', generic: 'Vitamin D3', category: 'Supplements', requires_rx: false, description: 'Daily vitamin D support' },
  { id: 27, name: 'Clarithromycin 500mg', generic: 'Clarithromycin', category: 'Antibiotics', requires_rx: true, description: 'Macrolide antibiotic' },
  { id: 28, name: 'Famotidine 20mg', generic: 'Famotidine', category: 'Gastro', requires_rx: false, description: 'Acid reducer for reflux and ulcers' },
]

export const PHARMACIES: Pharmacy[] = [
  { id: 1, name: 'Bole Medhanialem Pharmacy', area: 'Bole', lat: 9.0227, lng: 38.7997, phone: '+251-11-661-2233', hours: '7am-10pm', address: 'Bole Road, near Medhanialem Church', verified: true, license_number: 'EFDA-PH-2019-0041', status: 'active', owner_name: 'Tigist Alemu', owner_email: 'tigist@bolepharmacy.et', created_at: '2024-01-10' },
  { id: 2, name: 'Kazanchis Super Pharmacy', area: 'Kazanchis', lat: 9.0180, lng: 38.7619, phone: '+251-11-550-4411', hours: '24 hours', address: 'Africa Avenue, Kazanchis', verified: true, license_number: 'EFDA-PH-2018-0089', status: 'active', owner_name: 'Dawit Bekele', owner_email: 'dawit@kazanchisrx.et', created_at: '2024-01-15' },
  { id: 3, name: 'Piassa Central Pharmacy', area: 'Piassa', lat: 9.0338, lng: 38.7517, phone: '+251-11-111-2050', hours: '8am-9pm', address: 'Churchill Avenue, Piassa', verified: true, license_number: 'EFDA-PH-2017-0012', status: 'active', owner_name: 'Meron Tadesse', owner_email: 'meron@piassapharm.et', created_at: '2024-02-01' },
  { id: 4, name: 'CMC Pharmacy', area: 'CMC', lat: 9.0375, lng: 38.8100, phone: '+251-11-670-0022', hours: '8am-8pm', address: 'CMC Road, near CMC Hospital', verified: true, license_number: 'EFDA-PH-2020-0133', status: 'active', owner_name: 'Samuel Girma', owner_email: 'samuel@cmcpharmacy.et', created_at: '2024-02-10' },
  { id: 5, name: 'Gerji Pharmacy', area: 'Gerji', lat: 9.0088, lng: 38.8170, phone: '+251-11-663-1144', hours: '7am-10pm', address: 'Gerji Main Road', verified: false, license_number: 'EFDA-PH-2023-0501', status: 'pending', owner_name: 'Hiwot Haile', owner_email: 'hiwot@gerjipharm.et', created_at: '2024-05-20' },
  { id: 6, name: 'Megenagna Pharmacy', area: 'Megenagna', lat: 9.0296, lng: 38.8012, phone: '+251-11-671-3355', hours: '8am-11pm', address: 'Megenagna Square, Ring Road', verified: true, license_number: 'EFDA-PH-2021-0277', status: 'active', owner_name: 'Abebe Worku', owner_email: 'abebe@megenagnapharm.et', created_at: '2024-03-05' },
  { id: 7, name: 'Lebu Medical Pharmacy', area: 'Lebu', lat: 8.9751, lng: 38.7236, phone: '+251-11-472-6600', hours: '9am-8pm', address: 'Lebu Market Area', verified: true, license_number: 'EFDA-PH-2019-0098', status: 'active', owner_name: 'Yohannes Desta', owner_email: 'yohannes@lebupharma.et', created_at: '2024-01-28' },
  { id: 8, name: 'Sarbet Wellness Pharmacy', area: 'Sarbet', lat: 8.9973, lng: 38.7616, phone: '+251-11-553-8877', hours: '8am-9pm', address: 'Sarbet Roundabout, Jimma Road', verified: false, license_number: 'EFDA-PH-2023-0589', status: 'pending', owner_name: 'Rahel Mengistu', owner_email: 'rahel@sarbet.et', created_at: '2024-06-01' },
  { id: 9, name: 'Bole Atlas Pharmacy', area: 'Bole Atlas', lat: 9.0099, lng: 38.7902, phone: '+251-11-664-2208', hours: '8am-10pm', address: 'Bole Atlas Avenue', verified: true, license_number: 'EFDA-PH-2022-0412', status: 'active', owner_name: 'Selam Tesfaye', owner_email: 'selam@boleatlas.et', created_at: '2024-04-11' },
  { id: 10, name: 'Arat Kilo Health Pharmacy', area: 'Arat Kilo', lat: 9.0389, lng: 38.7462, phone: '+251-11-123-7788', hours: '7am-9pm', address: 'Arat Kilo Square', verified: true, license_number: 'EFDA-PH-2020-0781', status: 'active', owner_name: 'Fitsum Kebede', owner_email: 'fitsum@aratkilohealth.et', created_at: '2024-03-18' },
  { id: 11, name: 'Mekanisa Care Pharmacy', area: 'Mekanisa', lat: 8.9895, lng: 38.7558, phone: '+251-11-478-5566', hours: '8am-8pm', address: 'Mekanisa Main Street', verified: true, license_number: 'EFDA-PH-2021-0910', status: 'active', owner_name: 'Natsnet Fikadu', owner_email: 'natsnet@mekanisacare.et', created_at: '2024-02-22' },
  { id: 12, name: 'CMC Express Pharmacy', area: 'CMC', lat: 9.0431, lng: 38.8188, phone: '+251-11-671-9088', hours: '24 hours', address: 'Next to CMC Mall', verified: true, license_number: 'EFDA-PH-2022-0660', status: 'active', owner_name: 'Henok Assefa', owner_email: 'henok@cmcexpress.et', created_at: '2024-05-02' },
]

function seededRandom(seed: number): number {
  const x = Math.sin(seed) * 10000
  return x - Math.floor(x)
}

export function generateInventory(): Record<number, Record<number, InventoryItem>> {
  const inv: Record<number, Record<number, InventoryItem>> = {}
  PHARMACIES.forEach(p => {
    inv[p.id] = {}
    MEDICINES.forEach(m => {
      const r = seededRandom(p.id * 100 + m.id)
      const status: StockStatus = r < 0.55 ? 'available' : r < 0.78 ? 'low' : 'out'
      const basePrice = m.category === 'Supplements' ? 80 : m.requires_rx ? 320 : 120
      const price = Math.round(basePrice * (0.8 + seededRandom(p.id * m.id) * 0.6))
      inv[p.id][m.id] = {
        pharmacy_id: p.id,
        medicine_id: m.id,
        status,
        price,
        updated_at: new Date().toISOString(),
      }
    })
  })
  return inv
}

export function calcDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lng2 - lng1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2
  return parseFloat((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1))
}

export const CITY_CENTER = { lat: 9.0200, lng: 38.7700 }

export const CATEGORIES = [...new Set(MEDICINES.map(m => m.category))].sort()
