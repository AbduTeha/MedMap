import type { NextApiRequest, NextApiResponse } from 'next'
import { requireRole } from '../../../lib/supabaseAdmin'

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
    .maybeSingle()

  if (pharmErr || !pharmacy) {
    return res.status(404).json({ error: 'Pharmacy profile not found.' })
  }

  const licenseFile = req.body?.license_file
  if (
    !licenseFile ||
    typeof licenseFile.base64 !== 'string' ||
    typeof licenseFile.name !== 'string' ||
    typeof licenseFile.type !== 'string'
  ) {
    return res.status(400).json({ error: 'Please select a valid license document (JPG, PNG, WebP, or PDF).' })
  }

  if (!ALLOWED_MIME_TYPES.includes(licenseFile.type)) {
    return res.status(400).json({ error: 'Unsupported file format. Upload a JPG, PNG, WebP, or PDF file.' })
  }

  const buffer = Buffer.from(licenseFile.base64, 'base64')
  if (buffer.length === 0 || buffer.length > MAX_FILE_BYTES) {
    return res.status(400).json({ error: 'License document must be 5 MB or smaller.' })
  }

  const storagePath = `${ctx.user.id}/${Date.now()}-${sanitizeFileName(licenseFile.name)}`
  const { error: uploadErr } = await ctx.admin.storage
    .from('pharmacy-licenses')
    .upload(storagePath, buffer, {
      contentType: licenseFile.type,
      upsert: false,
    })

  if (uploadErr) {
    return res.status(500).json({ error: 'Could not upload your new license file. Please try again.' })
  }

  const { data: license, error: licErr } = await ctx.admin
    .from('pharmacy_licenses')
    .insert({
      pharmacy_id: pharmacy.id,
      uploaded_by: ctx.user.id,
      storage_bucket: 'pharmacy-licenses',
      storage_path: storagePath,
      file_name: licenseFile.name,
      mime_type: licenseFile.type,
      file_size: buffer.length,
      status: 'pending',
    })
    .select('*')
    .single()

  if (licErr || !license) {
    await ctx.admin.storage.from('pharmacy-licenses').remove([storagePath])
    return res.status(500).json({ error: 'Could not save the new license record. Please try again.' })
  }

  return res.status(201).json({ ok: true, license })
}
