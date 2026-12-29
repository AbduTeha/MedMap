import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js'
import type { NextApiRequest, NextApiResponse } from 'next'
import type { Pharmacy, Profile, UserRole } from './data'

export function getSupabaseAdmin(): SupabaseClient {
  if (typeof window !== 'undefined') {
    throw new Error('supabaseAdmin cannot be used in browser code')
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !serviceKey || supabaseUrl.includes('your_supabase') || serviceKey.includes('your_supabase')) {
    throw new Error('Supabase server environment variables are not configured')
  }

  return createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

export interface AuthenticatedContext {
  user: User
  profile: Profile
  admin: SupabaseClient
}

export async function authenticateRequest(
  req: NextApiRequest,
  res: NextApiResponse
): Promise<AuthenticatedContext | null> {
  const authHeader = req.headers.authorization || ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''

  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in again.' })
    return null
  }

  let admin: SupabaseClient
  try {
    admin = getSupabaseAdmin()
  } catch {
    res.status(503).json({ error: 'Server authentication service is not configured.' })
    return null
  }

  const { data: userData, error: userError } = await admin.auth.getUser(token)
  if (userError || !userData.user) {
    res.status(401).json({ error: 'Your session has expired or is invalid. Please sign in again.' })
    return null
  }

  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('*')
    .eq('id', userData.user.id)
    .single()

  if (profileError || !profile) {
    res.status(403).json({ error: 'User profile not found.' })
    return null
  }

  return { user: userData.user, profile: profile as Profile, admin }
}

export async function requireRole(
  req: NextApiRequest,
  res: NextApiResponse,
  allowedRoles: UserRole[]
): Promise<AuthenticatedContext | null> {
  const ctx = await authenticateRequest(req, res)
  if (!ctx) return null

  if (!allowedRoles.includes(ctx.profile.role)) {
    res.status(403).json({ error: 'You do not have permission to perform this action.' })
    return null
  }

  return ctx
}

export async function requireApprovedPharmacy(
  req: NextApiRequest,
  res: NextApiResponse
): Promise<(AuthenticatedContext & { pharmacy: Pharmacy }) | null> {
  const ctx = await requireRole(req, res, ['pharmacy'])
  if (!ctx) return null

  const { data: pharmacy, error } = await ctx.admin
    .from('pharmacies')
    .select('*')
    .eq('owner_user_id', ctx.user.id)
    .single()

  if (error || !pharmacy) {
    res.status(404).json({ error: 'No pharmacy profile found for this account.' })
    return null
  }

  const typed = pharmacy as Pharmacy
  if (typed.status === 'pending') {
    res.status(403).json({ error: 'Your pharmacy application is still pending administrator review.' })
    return null
  }
  if (typed.status === 'rejected') {
    res.status(403).json({ error: 'Your pharmacy application was rejected. Please review the feedback and resubmit.' })
    return null
  }
  if (typed.status === 'suspended') {
    res.status(403).json({ error: 'Your pharmacy account is currently suspended. Please contact an administrator.' })
    return null
  }
  if (typed.status !== 'approved' || !typed.verified) {
    res.status(403).json({ error: 'Only approved and verified pharmacies can manage inventory.' })
    return null
  }

  return { ...ctx, pharmacy: typed }
}
