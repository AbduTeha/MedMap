import crypto from 'crypto'
import type { NextApiRequest, NextApiResponse } from 'next'
import { getSupabaseAdmin } from '../../../lib/supabaseAdmin'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  let admin
  try {
    admin = getSupabaseAdmin()
  } catch {
    return res.status(503).json({ error: 'Password recovery service is temporarily unavailable.' })
  }

  // User submits a password reset request to the admin
  if (req.method === 'POST') {
    const email = String(req.body?.email || '').trim().toLowerCase()
    const contactInfo = String(req.body?.contact_info || '').trim().slice(0, 200)

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Enter a valid email address, for example, name@example.com.' })
    }

    const { data: profile } = await admin
      .from('profiles')
      .select('id, email')
      .ilike('email', email)
      .maybeSingle()

    // Only insert if the account actually exists, but return the same neutral message either way
    if (profile) {
      await admin.from('password_reset_requests').insert({
        user_id: profile.id,
        email: profile.email,
        contact_info: contactInfo || null,
        status: 'pending',
      })
    }

    return res.status(201).json({
      ok: true,
      message:
        'If an account matches that email, your request has been sent to the MedMap administrator. They will share your one-time reset link using the contact detail you provided.',
    })
  }

  // User completes password reset using the one-time link token from the admin
  if (req.method === 'PUT') {
    const rawToken = String(req.body?.token || '').trim()
    const newPassword = String(req.body?.new_password || '')

    if (!rawToken || rawToken.length < 20) {
      return res.status(400).json({ error: 'This reset link is invalid or incomplete.' })
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters long.' })
    }

    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex')

    const { data: requestRow } = await admin
      .from('password_reset_requests')
      .select('*')
      .eq('reset_token_hash', tokenHash)
      .eq('status', 'approved')
      .maybeSingle()

    if (!requestRow || !requestRow.user_id) {
      return res.status(400).json({ error: 'This reset link is invalid or has already been used.' })
    }

    if (requestRow.expires_at && new Date(requestRow.expires_at).getTime() < Date.now()) {
      return res.status(400).json({ error: 'This reset link has expired. Please submit a new request.' })
    }

    const { error: updateErr } = await admin.auth.admin.updateUserById(requestRow.user_id, {
      password: newPassword,
    })

    if (updateErr) {
      return res.status(500).json({ error: 'Could not update your password right now. Please try again.' })
    }

    await admin
      .from('password_reset_requests')
      .update({
        status: 'used',
        used_at: new Date().toISOString(),
        reset_token_hash: null,
      })
      .eq('id', requestRow.id)

    return res.status(200).json({
      ok: true,
      message: 'Your password has been updated. You can now sign in with your new password.',
    })
  }

  res.setHeader('Allow', 'POST, PUT')
  return res.status(405).json({ error: 'Method not allowed' })
}
