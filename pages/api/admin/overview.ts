import type { NextApiRequest, NextApiResponse } from 'next'
import { requireRole } from '../../../lib/supabaseAdmin'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const ctx = await requireRole(req, res, ['admin'])
  if (!ctx) return

  const [
    { data: pharmacies, error: pErr },
    { data: licenses, error: lErr },
    { data: medicines, error: mErr },
    { data: profiles, error: prErr },
    { data: inventory, error: iErr },
    { data: auditLogs, error: aErr },
    { data: reports },
    { data: resetRequests },
  ] = await Promise.all([
    ctx.admin.from('pharmacies').select('*').order('created_at', { ascending: false }),
    ctx.admin.from('pharmacy_licenses').select('*').order('created_at', { ascending: false }),
    ctx.admin.from('medicines').select('*').order('name', { ascending: true }),
    ctx.admin.from('profiles').select('*').order('created_at', { ascending: false }),
    ctx.admin
      .from('pharmacy_inventory')
      .select('*, pharmacy:pharmacies(id, name, area, status), medicine:medicines(id, name, generic, strength, dosage_form)')
      .order('last_updated', { ascending: false })
      .limit(200),
    ctx.admin.from('admin_audit_logs').select('*').order('created_at', { ascending: false }).limit(100),
    ctx.admin
      .from('inventory_reports')
      .select('*, pharmacy:pharmacies(id, name, area), medicine:medicines(id, name, generic)')
      .order('created_at', { ascending: false })
      .limit(100),
    ctx.admin
      .from('password_reset_requests')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100),
  ])

  if (pErr || lErr || mErr || prErr || iErr || aErr) {
    return res.status(500).json({ error: 'Failed to load administrator dashboard data.' })
  }

  return res.status(200).json({
    pharmacies: pharmacies || [],
    licenses: licenses || [],
    medicines: medicines || [],
    profiles: profiles || [],
    inventory: inventory || [],
    auditLogs: auditLogs || [],
    reports: reports || [],
    resetRequests: resetRequests || [],
  })
}
