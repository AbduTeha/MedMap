import type { NextApiRequest, NextApiResponse } from 'next'
import { requireRole } from '../../../lib/supabaseAdmin'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const ctx = await requireRole(req, res, ['admin'])
  if (!ctx) return

  const pharmacyId = Number(req.query.pharmacyId)
  if (!Number.isInteger(pharmacyId) || pharmacyId <= 0) {
    return res.status(400).json({ error: 'Invalid pharmacy ID.' })
  }

  const { data: license, error } = await ctx.admin
    .from('pharmacy_licenses')
    .select('*')
    .eq('pharmacy_id', pharmacyId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error || !license) {
    return res.status(404).json({ error: 'No license document uploaded for this pharmacy.' })
  }

  const { data: signed, error: signErr } = await ctx.admin.storage
    .from(license.storage_bucket)
    .createSignedUrl(license.storage_path, 120)

  if (signErr || !signed) {
    return res.status(500).json({ error: 'Could not generate license preview link.' })
  }

  return res.status(200).json({ signedUrl: signed.signedUrl, license })
}
