import type { NextApiRequest, NextApiResponse } from 'next'
import { requireRole } from '../../../lib/supabaseAdmin'
import { sendPharmacyStatusEmail } from '../../../lib/email'

async function logAdminAction(
  admin: any,
  adminId: string,
  adminEmail: string | undefined,
  action: string,
  targetType: string,
  targetId: string | number,
  details: Record<string, unknown> = {}
) {
  await admin.from('admin_audit_logs').insert({
    admin_id: adminId,
    admin_email: adminEmail || null,
    action,
    target_type: targetType,
    target_id: String(targetId),
    details,
  })
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const ctx = await requireRole(req, res, ['admin'])
  if (!ctx) return

  if (req.method === 'POST') {
    const body = req.body || {}
    const name = String(body.name || '').trim()
    const area = String(body.area || '').trim()
    const address = String(body.address || '').trim()
    const phone = String(body.phone || '').trim()
    const hours = String(body.hours || '8am–9pm').trim()
    const licenseNumber = String(body.license_number || '').trim().toUpperCase()
    const ownerName = String(body.owner_name || '').trim()
    const ownerEmail = String(body.owner_email || '').trim().toLowerCase()
    const status = ['pending', 'approved', 'rejected', 'suspended'].includes(body.status) ? body.status : 'pending'
    const verified = status === 'approved' ? true : Boolean(body.verified)

    if (!name || !area || !address || !phone || !licenseNumber || !ownerName || !ownerEmail) {
      return res.status(400).json({ error: 'All required pharmacy fields must be provided.' })
    }

    const lat = body.lat !== undefined && body.lat !== '' && body.lat !== null ? Number(body.lat) : null
    const lng = body.lng !== undefined && body.lng !== '' && body.lng !== null ? Number(body.lng) : null

    const { data, error } = await ctx.admin
      .from('pharmacies')
      .insert({
        name,
        area,
        address,
        phone,
        hours,
        lat,
        lng,
        license_number: licenseNumber,
        owner_name: ownerName,
        owner_email: ownerEmail,
        status,
        verified,
        reviewed_by: status === 'approved' ? ctx.user.id : null,
        reviewed_at: status === 'approved' ? new Date().toISOString() : null,
      })
      .select('*')
      .single()

    if (error || !data) {
      return res.status(400).json({ error: error?.message || 'Unable to create pharmacy.' })
    }

    await logAdminAction(ctx.admin, ctx.user.id, ctx.user.email, 'pharmacy_created', 'pharmacy', data.id, {
      name: data.name,
      status: data.status,
    })

    return res.status(201).json({ pharmacy: data })
  }

  if (req.method === 'PATCH') {
    const id = Number(req.body?.id)
    const action = String(req.body?.action || '')
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : ''

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid pharmacy ID.' })
    }

    const { data: existing, error: fetchErr } = await ctx.admin
      .from('pharmacies')
      .select('*')
      .eq('id', id)
      .single()

    if (fetchErr || !existing) {
      return res.status(404).json({ error: 'Pharmacy not found.' })
    }

    const now = new Date().toISOString()

    if (action === 'approve' || action === 'reactivate') {
      const { data, error } = await ctx.admin
        .from('pharmacies')
        .update({
          status: 'approved',
          verified: true,
          rejection_reason: null,
          suspension_reason: null,
          reviewed_by: ctx.user.id,
          reviewed_at: now,
          updated_at: now,
        })
        .eq('id', id)
        .select('*')
        .single()

      if (error) return res.status(500).json({ error: 'Failed to approve pharmacy.' })

      await ctx.admin
        .from('pharmacy_licenses')
        .update({
          status: 'approved',
          rejection_reason: null,
          reviewed_by: ctx.user.id,
          reviewed_at: now,
          updated_at: now,
        })
        .eq('pharmacy_id', id)
        .eq('status', 'pending')

      await logAdminAction(
        ctx.admin,
        ctx.user.id,
        ctx.user.email,
        action === 'reactivate' ? 'pharmacy_reactivated' : 'pharmacy_approved',
        'pharmacy',
        id,
        { name: existing.name }
      )

      const emailResult = await sendPharmacyStatusEmail({
        to: existing.owner_email,
        pharmacyName: existing.name,
        ownerName: existing.owner_name,
        status: action === 'reactivate' ? 'reactivated' : 'approved',
      })

      return res.status(200).json({ pharmacy: data, emailSent: emailResult.sent, emailNote: emailResult.note })
    }

    if (action === 'reject') {
      if (!reason) {
        return res.status(400).json({ error: 'Please provide a clear rejection reason for the pharmacy.' })
      }

      const { data, error } = await ctx.admin
        .from('pharmacies')
        .update({
          status: 'rejected',
          verified: false,
          rejection_reason: reason,
          reviewed_by: ctx.user.id,
          reviewed_at: now,
          updated_at: now,
        })
        .eq('id', id)
        .select('*')
        .single()

      if (error) return res.status(500).json({ error: 'Failed to reject pharmacy application.' })

      await ctx.admin
        .from('pharmacy_licenses')
        .update({
          status: 'rejected',
          rejection_reason: reason,
          reviewed_by: ctx.user.id,
          reviewed_at: now,
          updated_at: now,
        })
        .eq('pharmacy_id', id)
        .eq('status', 'pending')

      await logAdminAction(ctx.admin, ctx.user.id, ctx.user.email, 'pharmacy_rejected', 'pharmacy', id, {
        name: existing.name,
        reason,
      })

      const emailResult = await sendPharmacyStatusEmail({
        to: existing.owner_email,
        pharmacyName: existing.name,
        ownerName: existing.owner_name,
        status: 'rejected',
        reason,
      })

      return res.status(200).json({ pharmacy: data, emailSent: emailResult.sent, emailNote: emailResult.note })
    }

    if (action === 'suspend') {
      const { data, error } = await ctx.admin
        .from('pharmacies')
        .update({
          status: 'suspended',
          suspension_reason: reason || 'Suspended by administrator',
          reviewed_by: ctx.user.id,
          reviewed_at: now,
          updated_at: now,
        })
        .eq('id', id)
        .select('*')
        .single()

      if (error) return res.status(500).json({ error: 'Failed to suspend pharmacy.' })

      await logAdminAction(ctx.admin, ctx.user.id, ctx.user.email, 'pharmacy_suspended', 'pharmacy', id, {
        name: existing.name,
        reason: reason || null,
      })

      const emailResult = await sendPharmacyStatusEmail({
        to: existing.owner_email,
        pharmacyName: existing.name,
        ownerName: existing.owner_name,
        status: 'suspended',
        reason: reason || undefined,
      })

      return res.status(200).json({ pharmacy: data, emailSent: emailResult.sent, emailNote: emailResult.note })
    }

    if (action === 'edit') {
      const p = req.body?.pharmacy || {}
      const updates = {
        name: String(p.name || existing.name).trim(),
        area: String(p.area || existing.area).trim(),
        address: String(p.address || existing.address).trim(),
        phone: String(p.phone || existing.phone).trim(),
        hours: String(p.hours || existing.hours).trim(),
        license_number: String(p.license_number || existing.license_number).trim().toUpperCase(),
        owner_name: String(p.owner_name || existing.owner_name).trim(),
        lat: p.lat !== undefined && p.lat !== '' && p.lat !== null ? Number(p.lat) : null,
        lng: p.lng !== undefined && p.lng !== '' && p.lng !== null ? Number(p.lng) : null,
        updated_at: now,
      }

      const { data, error } = await ctx.admin
        .from('pharmacies')
        .update(updates)
        .eq('id', id)
        .select('*')
        .single()

      if (error) return res.status(400).json({ error: error.message || 'Failed to update pharmacy.' })

      await logAdminAction(ctx.admin, ctx.user.id, ctx.user.email, 'pharmacy_updated', 'pharmacy', id, {
        name: updates.name,
      })

      return res.status(200).json({ pharmacy: data })
    }

    return res.status(400).json({ error: 'Unknown pharmacy action.' })
  }

  if (req.method === 'DELETE') {
    const id = Number(req.query.id || req.body?.id)
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid pharmacy ID.' })
    }

    const { data: existing } = await ctx.admin.from('pharmacies').select('name').eq('id', id).maybeSingle()
    const { error } = await ctx.admin.from('pharmacies').delete().eq('id', id)
    if (error) return res.status(500).json({ error: 'Failed to delete pharmacy.' })

    await logAdminAction(ctx.admin, ctx.user.id, ctx.user.email, 'pharmacy_deleted', 'pharmacy', id, {
      name: existing?.name || 'Unknown',
    })

    return res.status(200).json({ ok: true })
  }

  res.setHeader('Allow', 'POST, PATCH, DELETE')
  return res.status(405).json({ error: 'Method not allowed' })
}
