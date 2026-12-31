import type { NextApiRequest, NextApiResponse } from 'next'
import { authenticateRequest, getSupabaseAdmin } from '../../lib/supabaseAdmin'

const VALID_REASONS = ['out_of_stock', 'wrong_price', 'wrong_hours', 'other']

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  let admin
  try {
    admin = getSupabaseAdmin()
  } catch {
    return res.status(503).json({ error: 'Database service is not configured.' })
  }

  if (req.method === 'POST') {
    const body = req.body || {}
    const pharmacyId = Number(body.pharmacy_id)
    const medicineId = body.medicine_id ? Number(body.medicine_id) : null
    const reason = String(body.reason || '')
    const details = typeof body.details === 'string' ? body.details.trim().slice(0, 500) : null

    if (!Number.isInteger(pharmacyId) || pharmacyId <= 0) {
      return res.status(400).json({ error: 'Invalid pharmacy selected.' })
    }
    if (!VALID_REASONS.includes(reason)) {
      return res.status(400).json({ error: 'Please select a valid reason for this report.' })
    }

    // Attach reporter user if signed in
    let reportedBy: string | null = null
    let reporterEmail: string | null = null
    const authHeader = req.headers.authorization || ''
    if (authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim()
      const { data } = await admin.auth.getUser(token)
      if (data.user) {
        reportedBy = data.user.id
        reporterEmail = data.user.email || null
      }
    }

    const { data, error } = await admin
      .from('inventory_reports')
      .insert({
        pharmacy_id: pharmacyId,
        medicine_id: medicineId,
        reported_by: reportedBy,
        reporter_email: reporterEmail,
        reason,
        details: details || null,
        status: 'open',
      })
      .select('*')
      .single()

    if (error) {
      return res.status(500).json({ error: 'Unable to submit your report right now. Please try again.' })
    }

    return res.status(201).json({
      ok: true,
      report: data,
      message: 'Thank you. Your report has been sent to the pharmacy and MedMap administrators.',
    })
  }

  if (req.method === 'PATCH') {
    const ctx = await authenticateRequest(req, res)
    if (!ctx) return

    const id = Number(req.body?.id)
    const status = String(req.body?.status || '')
    const resolutionNote = typeof req.body?.resolution_note === 'string' ? req.body.resolution_note.trim() : null

    if (!Number.isInteger(id) || id <= 0 || !['resolved', 'dismissed'].includes(status)) {
      return res.status(400).json({ error: 'Valid report ID and status (resolved or dismissed) are required.' })
    }

    const { data: report } = await ctx.admin
      .from('inventory_reports')
      .select('*')
      .eq('id', id)
      .maybeSingle()

    if (!report) {
      return res.status(404).json({ error: 'Report not found.' })
    }

    if (ctx.profile.role === 'pharmacy') {
      const { data: pharm } = await ctx.admin
        .from('pharmacies')
        .select('id')
        .eq('owner_user_id', ctx.user.id)
        .maybeSingle()

      if (!pharm || pharm.id !== report.pharmacy_id) {
        return res.status(403).json({ error: 'You can only update reports for your own pharmacy.' })
      }
    } else if (ctx.profile.role !== 'admin') {
      return res.status(403).json({ error: 'You do not have permission to update reports.' })
    }

    const { data: updated, error } = await ctx.admin
      .from('inventory_reports')
      .update({
        status,
        resolution_note: resolutionNote,
        resolved_by: ctx.user.id,
        resolved_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select('*')
      .single()

    if (error) {
      return res.status(500).json({ error: 'Failed to update report status.' })
    }

    if (ctx.profile.role === 'admin') {
      await ctx.admin.from('admin_audit_logs').insert({
        admin_id: ctx.user.id,
        admin_email: ctx.user.email,
        action: `report_${status}`,
        target_type: 'inventory_report',
        target_id: String(id),
        details: { pharmacy_id: report.pharmacy_id, resolution_note: resolutionNote },
      })
    }

    return res.status(200).json({ report: updated })
  }

  res.setHeader('Allow', 'POST, PATCH')
  return res.status(405).json({ error: 'Method not allowed' })
}
