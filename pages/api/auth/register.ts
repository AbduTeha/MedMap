import type { NextApiRequest, NextApiResponse } from 'next'
import { getSupabaseAdmin } from '../../../lib/supabaseAdmin'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  let admin
  try {
    admin = getSupabaseAdmin()
  } catch {
    return res.status(503).json({ error: 'Registration service is temporarily unavailable. Please try again later.' })
  }

  const fullName = String(req.body?.full_name || '').trim()
  const email = String(req.body?.email || '').trim().toLowerCase()
  const phone = String(req.body?.phone || '').trim()
  const password = String(req.body?.password || '')

  if (!fullName) {
    return res.status(400).json({ error: 'Full name is required.' })
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Enter a valid email address, for example, name@example.com.' })
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long.' })
  }

  // Create customer account pre-confirmed so no verification email is needed
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: fullName,
      phone,
    },
  })

  if (createError || !created.user) {
    const msg = (createError?.message || '').toLowerCase()
    if (msg.includes('already') || msg.includes('registered') || msg.includes('exists')) {
      return res.status(409).json({
        error: 'An account with this email address already exists. Try signing in instead.',
      })
    }
    return res.status(400).json({
      error: 'We could not create your account right now. Please check your details and try again.',
    })
  }

  // Guarantee customer profile exists with role = 'customer'
  await admin.from('profiles').upsert({
    id: created.user.id,
    email,
    full_name: fullName,
    phone: phone || null,
    role: 'customer',
    updated_at: new Date().toISOString(),
  })

  return res.status(201).json({
    ok: true,
    user: { id: created.user.id, email: created.user.email },
  })
}
