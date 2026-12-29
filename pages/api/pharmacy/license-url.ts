import type { NextApiRequest, NextApiResponse } from 'next'
import { requireRole } from '../../../lib/supabaseAdmin'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const ctx = await requireRole(req, res, ['pharmacy'])
  if (!ctx) return

  const { data: pharmacy } = await ctx.admin
    .from('pharmacies')
    .select('id')
    .eq('owner_user_id', ctx.user.id)
    .maybeSingle()

  if (!pharmacy) {
    return res.status(404).json({ error: 'Pharmacy record not found.' })
  }

  const { data: license, error } = await ctx.admin
    .from('pharmacy_licenses')
    .select('*')
    .eq('pharmacy_id', pharmacy.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error || !license) {
    return res.status(404).json({ error: 'No uploaded license document found.' })
  }

  const { data: signed, error: signErr } = await ctx.admin.storage
    .from(license.storage_bucket)
    .createSignedUrl(license.storage_path, 120)

  if (signErr || !signed) {
    return res.status(500).json({ error: 'Unable to generate secure document preview URL.' })
  }

  return res.status(200).json({
    signedUrl: signed.signedUrl,
    license,
  })
}
