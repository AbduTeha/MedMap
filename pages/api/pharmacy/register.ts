import type { NextApiRequest, NextApiResponse } from 'next'
import { getSupabaseAdmin } from '../../../lib/supabaseAdmin'
import { AREA_COORDINATES } from '../../../lib/data'

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '8mb',
    },
  },
}

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
const MAX_FILE_BYTES = 5 * 1024 * 1024 // 5 MB

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100) || 'license'
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  let admin
  try {
    admin = getSupabaseAdmin()
  } catch {
    return res.status(503).json({ error: 'Server database configuration is missing.' })
  }

  const body = req.body || {}
  const pharmacyName = String(body.pharmacy_name || '').trim()
  const ownerName = String(body.owner_name || '').trim()
  const ownerEmail = String(body.owner_email || '').trim().toLowerCase()
  const password = String(body.password || '')
  const phone = String(body.phone || '').trim()
  const area = String(body.area || '').trim()
  const address = String(body.address || '').trim()
  const hours = String(body.hours || '8am–9pm').trim()
  const licenseNumber = String(body.license_number || '').trim().toUpperCase()
  const notes = typeof body.notes === 'string' ? body.notes.trim() : null

  const rawLat = body.lat !== undefined && body.lat !== null && body.lat !== '' ? Number(body.lat) : null
  const rawLng = body.lng !== undefined && body.lng !== null && body.lng !== '' ? Number(body.lng) : null

  if (!pharmacyName || !ownerName || !ownerEmail || !password || !phone || !area || !address || !licenseNumber) {
    return res.status(400).json({ error: 'Please complete all required pharmacy and owner fields.' })
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' })
  }

  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long.' })
  }

  if (!/^EFDA/i.test(licenseNumber)) {
    return res.status(400).json({ error: 'License number must start with EFDA (e.g., EFDA-PH-2024-0012).' })
  }

  let lat = rawLat
  let lng = rawLng
  if (lat !== null || lng !== null) {
    if (
      lat === null ||
      lng === null ||
      Number.isNaN(lat) ||
      Number.isNaN(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return res.status(400).json({ error: 'Location coordinates must be valid latitude and longitude values.' })
    }
  } else if (AREA_COORDINATES[area]) {
    lat = AREA_COORDINATES[area].lat
    lng = AREA_COORDINATES[area].lng
  }

  const licenseFile = body.license_file
  if (
    !licenseFile ||
    typeof licenseFile.base64 !== 'string' ||
    typeof licenseFile.name !== 'string' ||
    typeof licenseFile.type !== 'string'
  ) {
    return res.status(400).json({ error: 'Please upload a valid pharmacy license document (JPG, PNG, WebP, or PDF).' })
  }

  if (!ALLOWED_MIME_TYPES.includes(licenseFile.type)) {
    return res.status(400).json({ error: 'Unsupported license file format. Use JPG, PNG, WebP, or PDF.' })
  }

  const buffer = Buffer.from(licenseFile.base64, 'base64')
  if (buffer.length === 0 || buffer.length > MAX_FILE_BYTES) {
    return res.status(400).json({ error: 'License document must be between 1 byte and 5 MB.' })
  }

  // Check duplicates before creating user
  const { data: existingByEmail } = await admin
    .from('pharmacies')
    .select('id')
    .ilike('owner_email', ownerEmail)
    .maybeSingle()

  if (existingByEmail) {
    return res.status(409).json({ error: 'A pharmacy application with this email already exists.' })
  }

  const { data: existingByLicense } = await admin
    .from('pharmacies')
    .select('id')
    .ilike('license_number', licenseNumber)
    .maybeSingle()

  if (existingByLicense) {
    return res.status(409).json({ error: 'This EFDA license number is already registered.' })
  }

  // 1. Create auth user
  const { data: createdUser, error: createUserError } = await admin.auth.admin.createUser({
    email: ownerEmail,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: ownerName,
      phone,
    },
  })

  if (createUserError || !createdUser.user) {
    const msg = createUserError?.message || 'Unable to create user account.'
    if (msg.toLowerCase().includes('already') || msg.toLowerCase().includes('registered')) {
      return res.status(409).json({ error: 'An account with this email already exists. Please use a different email or log in.' })
    }
    return res.status(400).json({ error: msg })
  }

  const userId = createdUser.user.id
  let storagePath = ''
  let createdPharmacyId: number | null = null

  try {
    // 2. Ensure profile has role = 'pharmacy'
    const { error: profileErr } = await admin.from('profiles').upsert({
      id: userId,
      email: ownerEmail,
      full_name: ownerName,
      phone,
      role: 'pharmacy',
      updated_at: new Date().toISOString(),
    })
    if (profileErr) throw new Error('Failed to create pharmacy profile.')

    // 3. Upload license file to private bucket
    const safeName = sanitizeFileName(licenseFile.name)
    storagePath = `${userId}/${Date.now()}-${safeName}`
    const { error: uploadErr } = await admin.storage
      .from('pharmacy-licenses')
      .upload(storagePath, buffer, {
        contentType: licenseFile.type,
        upsert: false,
      })

    if (uploadErr) {
      throw new Error(`License upload failed: ${uploadErr.message}`)
    }

    // 4. Insert pharmacy record as pending
    const { data: pharmacy, error: pharmErr } = await admin
      .from('pharmacies')
      .insert({
        owner_user_id: userId,
        name: pharmacyName,
        area,
        address,
        lat,
        lng,
        phone,
        hours,
        license_number: licenseNumber,
        owner_name: ownerName,
        owner_email: ownerEmail,
        verified: false,
        status: 'pending',
        notes,
      })
      .select('*')
      .single()

    if (pharmErr || !pharmacy) {
      throw new Error(pharmErr?.message || 'Failed to save pharmacy registration.')
    }
    createdPharmacyId = pharmacy.id

    // 5. Insert pharmacy_licenses record
    const { error: licErr } = await admin.from('pharmacy_licenses').insert({
      pharmacy_id: pharmacy.id,
      uploaded_by: userId,
      storage_bucket: 'pharmacy-licenses',
      storage_path: storagePath,
      file_name: licenseFile.name,
      mime_type: licenseFile.type,
      file_size: buffer.length,
      status: 'pending',
    })

    if (licErr) {
      throw new Error('Failed to save license verification metadata.')
    }

    return res.status(201).json({
      ok: true,
      pharmacy,
      message: 'Application submitted! Your EFDA license is now pending administrator verification.',
    })
  } catch (err) {
    // Rollback on failure
    if (createdPharmacyId) {
      await admin.from('pharmacies').delete().eq('id', createdPharmacyId)
    }
    if (storagePath) {
      await admin.storage.from('pharmacy-licenses').remove([storagePath])
    }
    await admin.auth.admin.deleteUser(userId)

    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Registration failed. Please try again.',
    })
  }
}
