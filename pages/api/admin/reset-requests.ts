import crypto from 'crypto'
import type { NextApiRequest, NextApiResponse } from 'next'
import { requireRole } from '../../../lib/supabaseAdmin'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const ctx = await requireRole(req, res, ['admin'])
  if (!ctx) return

  if (req.method === 'GET') {
    const { data, error } = await ctx.admin
      .from('password_reset_requests')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100)

    if (error) {
      return res.status(500).json({ error: 'Could not load password reset requests.' })
    }
    return res.status(200).json({ requests: data || [] })
  }

  if (req.method === 'POST') {
    const id = Number(req.body?.id)
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid request ID.' })
    }

    const { data: row } = await ctx.admin
      .from('password_reset_requests')
      .select('*')
      .eq('id', id)
      .maybeSingle()

    if (!row || !row.user_id) {
      return res.status(404).json({ error: 'Password reset request not found.' })
    }

    const rawToken = crypto.randomBytes(24).toString('hex')
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex')
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()

    const { error } = await ctx.admin
      .from('password_reset_requests')
      .update({
        status: 'approved',
        reset_token_hash: tokenHash,
        expires_at: expiresAt,
        approved_by: ctx.user.id,
        approved_at: new Date().toISOString(),
      })
      .eq('id', id)

    if (error) {
      return res.status(500).json({ error: 'Could not generate reset link.' })
    }

    const proto = (req.headers['x-forwarded-proto'] as string) || 'http'
    const host = req.headers.host || 'localhost:3000'
    const resetLink = `${proto}://${host}/auth/reset-password?token=${rawToken}`

    await ctx.admin.from('admin_audit_logs').insert({
      admin_id: ctx.user.id,
      admin_email: ctx.user.email,
      action: 'password_reset_link_generated',
      target_type: 'profile',
      target_id: String(row.user_id),
      details: { email: row.email, expires_at: expiresAt },
    })

    return res.status(200).json({ ok: true, resetLink, expiresAt, email: row.email })
  }

  if (req.method === 'DELETE') {
    const id = Number(req.query.id || req.body?.id)
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid request ID.' })
    }
    const { error } = await ctx.admin
      .from('password_reset_requests')
      .update({ status: 'dismissed', reset_token_hash: null })
      .eq('id', id)

    if (error) {
      return res.status(500).json({ error: 'Could not dismiss request.' })
    }
    return res.status(200).json({ ok: true })
  }

  res.setHeader('Allow', 'GET, POST, DELETE')
  return res.status(405).json({ error: 'Method not allowed' })
}
