import type { NextApiRequest, NextApiResponse } from 'next'
import { authenticateRequest } from '../../../lib/supabaseAdmin'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    const ctx = await authenticateRequest(req, res)
    if (!ctx) return

    let pharmacy = null
    let latestLicense = null

    if (ctx.profile.role === 'pharmacy') {
      const { data: pharm } = await ctx.admin
        .from('pharmacies')
        .select('*')
        .eq('owner_user_id', ctx.user.id)
        .maybeSingle()

      pharmacy = pharm || null

      if (pharmacy) {
        const { data: lic } = await ctx.admin
          .from('pharmacy_licenses')
          .select('*')
          .eq('pharmacy_id', pharmacy.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle()
        latestLicense = lic || null
      }
    }

    return res.status(200).json({
      user: {
        id: ctx.user.id,
        email: ctx.user.email,
      },
      profile: ctx.profile,
      pharmacy,
      latestLicense,
    })
  }

  if (req.method === 'PATCH') {
    const ctx = await authenticateRequest(req, res)
    if (!ctx) return

    const fullName = typeof req.body?.full_name === 'string' ? req.body.full_name.trim() : undefined
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : undefined

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() }
    if (fullName !== undefined) updates.full_name = fullName
    if (phone !== undefined) updates.phone = phone

    const { data, error } = await ctx.admin
      .from('profiles')
      .update(updates)
      .eq('id', ctx.user.id)
      .select('*')
      .single()

    if (error) {
      return res.status(500).json({ error: 'Unable to update your profile.' })
    }

    return res.status(200).json({ profile: data })
  }

  if (req.method === 'DELETE') {
    const ctx = await authenticateRequest(req, res)
    if (!ctx) return

    if (ctx.profile.role === 'admin') {
      return res.status(400).json({
        error: 'Administrator accounts cannot be deleted from here. Ask another administrator to update your role first.',
      })
    }

    try {
      // If pharmacy owner, clean up stored license files & pharmacy record first
      if (ctx.profile.role === 'pharmacy') {
        const { data: pharmacy } = await ctx.admin
          .from('pharmacies')
          .select('id')
          .eq('owner_user_id', ctx.user.id)
          .maybeSingle()

        if (pharmacy) {
          const { data: licenses } = await ctx.admin
            .from('pharmacy_licenses')
            .select('storage_bucket, storage_path')
            .eq('pharmacy_id', pharmacy.id)

          if (licenses && licenses.length > 0) {
            const paths = licenses.map(l => l.storage_path).filter(Boolean)
            if (paths.length > 0) {
              await ctx.admin.storage.from('pharmacy-licenses').remove(paths)
            }
          }

          await ctx.admin.from('pharmacies').delete().eq('id', pharmacy.id)
        }
      }

      const { error: delErr } = await ctx.admin.auth.admin.deleteUser(ctx.user.id)
      if (delErr) {
        return res.status(500).json({ error: 'We could not delete your account right now. Please try again.' })
      }

      return res.status(200).json({ ok: true })
    } catch {
      return res.status(500).json({ error: 'An error occurred while deleting your account. Please try again.' })
    }
  }

  res.setHeader('Allow', 'GET, PATCH, DELETE')
  return res.status(405).json({ error: 'Method not allowed' })
}
