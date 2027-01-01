import type { NextApiRequest, NextApiResponse } from 'next'
import { requireRole } from '../../../lib/supabaseAdmin'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'POST') {
    const ctx = await requireRole(req, res, ['admin'])
    if (!ctx) return

    const userId = String(req.body?.id || '').trim()
    const newPassword = String(req.body?.new_password || '')

    if (!userId) {
      return res.status(400).json({ error: 'Valid user ID is required.' })
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'Temporary password must be at least 8 characters long.' })
    }

    const { data: targetProfile } = await ctx.admin
      .from('profiles')
      .select('email')
      .eq('id', userId)
      .maybeSingle()

    if (!targetProfile) {
      return res.status(404).json({ error: 'User account not found.' })
    }

    const { error } = await ctx.admin.auth.admin.updateUserById(userId, {
      password: newPassword,
    })

    if (error) {
      return res.status(500).json({ error: 'Could not reset the password right now. Please try again.' })
    }

    await ctx.admin.from('admin_audit_logs').insert({
      admin_id: ctx.user.id,
      admin_email: ctx.user.email,
      action: 'user_password_reset',
      target_type: 'profile',
      target_id: userId,
      details: { email: targetProfile.email },
    })

    return res.status(200).json({
      ok: true,
      message: `Password updated for ${targetProfile.email}. Share the temporary password securely.`,
    })
  }

  if (req.method !== 'PATCH') {
    res.setHeader('Allow', 'POST, PATCH')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const ctx = await requireRole(req, res, ['admin'])
  if (!ctx) return

  const userId = String(req.body?.id || '').trim()
  const role = String(req.body?.role || '').trim()

  if (!userId || !['customer', 'pharmacy', 'admin'].includes(role)) {
    return res.status(400).json({ error: 'Valid user ID and role are required.' })
  }

  if (userId === ctx.user.id && role !== 'admin') {
    return res.status(400).json({ error: 'You cannot remove your own administrator role.' })
  }

  const { data, error } = await ctx.admin
    .from('profiles')
    .update({ role, updated_at: new Date().toISOString() })
    .eq('id', userId)
    .select('*')
    .single()

  if (error || !data) {
    return res.status(500).json({ error: 'Unable to update user role.' })
  }

  await ctx.admin.from('admin_audit_logs').insert({
    admin_id: ctx.user.id,
    admin_email: ctx.user.email,
    action: 'user_role_updated',
    target_type: 'profile',
    target_id: userId,
    details: { email: data.email, role },
  })

  return res.status(200).json({ profile: data })
}
