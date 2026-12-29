import type { NextApiRequest, NextApiResponse } from 'next'
import { requireRole } from '../../../lib/supabaseAdmin'
import { AREA_COORDINATES } from '../../../lib/data'

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '8mb',
    },
  },
}

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
const MAX_FILE_BYTES = 5 * 1024 * 1024

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100) || 'license'
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const ctx = await requireRole(req, res, ['pharmacy'])
  if (!ctx) return

  const { data: pharmacy, error: pharmErr } = await ctx.admin
    .from('pharmacies')
    .select('*')
    .eq('owner_user_id', ctx.user.id)
    .single()

  if (pharmErr || !pharmacy) {
    return res.status(404).json({ error: 'Pharmacy application not found.' })
  }

  if (pharmacy.status !== 'rejected') {
    return res.status(400).json({ error: 'Only rejected applications can be resubmitted.' })
  }

  const body = req.body || {}
  const pharmacyName = String(body.pharmacy_name || pharmacy.name).trim()
  const phone = String(body.phone || pharmacy.phone).trim()
  const area = String(body.area || pharmacy.area).trim()
  const address = String(body.address || pharmacy.address).trim()
  const hours = String(body.hours || pharmacy.hours).trim()
  const licenseNumber = String(body.license_number || pharmacy.license_number).trim().toUpperCase()
  const notes = typeof body.notes === 'string' ? body.notes.trim() : pharmacy.notes

  if (!pharmacyName || !phone || !area || !address || !licenseNumber) {
    return res.status(400).json({ error: 'Please complete all required pharmacy fields.' })
  }

  if (!/^EFDA/i.test(licenseNumber)) {
    return res.status(400).json({ error: 'License number must start with EFDA.' })
  }

  let lat = pharmacy.lat
  let lng = pharmacy.lng
  if (body.lat !== undefined && body.lng !== undefined && body.lat !== '' && body.lng !== '') {
    const parsedLat = Number(body.lat)
    const parsedLng = Number(body.lng)
    if (Number.isNaN(parsedLat) || Number.isNaN(parsedLng) || parsedLat < -90 || parsedLat > 90 || parsedLng < -180 || parsedLng > 180) {
      return res.status(400).json({ error: 'Invalid location coordinates.' })
    }
    lat = parsedLat
    lng = parsedLng
  } else if (lat === null && AREA_COORDINATES[area]) {
    lat = AREA_COORDINATES[area].lat
    lng = AREA_COORDINATES[area].lng
  }

  const licenseFile = body.license_file
  if (licenseFile) {
    if (
      typeof licenseFile.base64 !== 'string' ||
      typeof licenseFile.name !== 'string' ||
      typeof licenseFile.type !== 'string' ||
      !ALLOWED_MIME_TYPES.includes(licenseFile.type)
    ) {
      return res.status(400).json({ error: 'Unsupported license file format. Use JPG, PNG, WebP, or PDF.' })
    }
    const buffer = Buffer.from(licenseFile.base64, 'base64')
    if (buffer.length === 0 || buffer.length > MAX_FILE_BYTES) {
      return res.status(400).json({ error: 'License file must be up to 5 MB.' })
    }

    const storagePath = `${ctx.user.id}/${Date.now()}-${sanitizeFileName(licenseFile.name)}`
    const { error: uploadErr } = await ctx.admin.storage
      .from('pharmacy-licenses')
      .upload(storagePath, buffer, { contentType: licenseFile.type, upsert: false })

    if (uploadErr) {
      return res.status(500).json({ error: 'Failed to upload replacement license file.' })
    }

    const { error: licErr } = await ctx.admin.from('pharmacy_licenses').insert({
      pharmacy_id: pharmacy.id,
      uploaded_by: ctx.user.id,
      storage_bucket: 'pharmacy-licenses',
      storage_path: storagePath,
      file_name: licenseFile.name,
      mime_type: licenseFile.type,
      file_size: buffer.length,
      status: 'pending',
    })

    if (licErr) {
      return res.status(500).json({ error: 'Failed to save replacement license record.' })
    }
  }

  const { data: updated, error: updateErr } = await ctx.admin
    .from('pharmacies')
    .update({
      name: pharmacyName,
      phone,
      area,
      address,
      hours,
      lat,
      lng,
      license_number: licenseNumber,
      notes,
      status: 'pending',
      verified: false,
      rejection_reason: null,
      reviewed_by: null,
      reviewed_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', pharmacy.id)
    .select('*')
    .single()

  if (updateErr) {
    return res.status(500).json({ error: 'Unable to resubmit application.' })
  }

  return res.status(200).json({ ok: true, pharmacy: updated })
}
