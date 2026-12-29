import type { NextApiRequest, NextApiResponse } from 'next'
import { requireRole } from '../../../lib/supabaseAdmin'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const ctx = await requireRole(req, res, ['admin'])
  if (!ctx) return

  if (req.method === 'POST') {
    const body = req.body || {}
    const name = String(body.name || '').trim()
    const generic = String(body.generic || '').trim()
    const strength = String(body.strength || '').trim()
    const dosageForm = String(body.dosage_form || 'Tablet').trim()
    const category = String(body.category || 'Other').trim()
    const requiresRx = Boolean(body.requires_rx)
    const description = typeof body.description === 'string' ? body.description.trim() : null

    if (!name || !generic) {
      return res.status(400).json({ error: 'Medicine brand/display name and generic name are required.' })
    }

    const { data, error } = await ctx.admin
      .from('medicines')
      .insert({
        name,
        generic,
        strength,
        dosage_form: dosageForm,
        category,
        requires_rx: requiresRx,
        description,
      })
      .select('*')
      .single()

    if (error || !data) {
      return res.status(500).json({ error: 'Failed to create medicine.' })
    }

    await ctx.admin.from('admin_audit_logs').insert({
      admin_id: ctx.user.id,
      admin_email: ctx.user.email,
      action: 'medicine_created',
      target_type: 'medicine',
      target_id: String(data.id),
      details: { name: data.name, generic: data.generic },
    })

    return res.status(201).json({ medicine: data })
  }

  if (req.method === 'PATCH') {
    const body = req.body || {}
    const id = Number(body.id)
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid medicine ID.' })
    }

    const name = String(body.name || '').trim()
    const generic = String(body.generic || '').trim()
    if (!name || !generic) {
      return res.status(400).json({ error: 'Medicine name and generic name are required.' })
    }

    const { data, error } = await ctx.admin
      .from('medicines')
      .update({
        name,
        generic,
        strength: String(body.strength || '').trim(),
        dosage_form: String(body.dosage_form || 'Tablet').trim(),
        category: String(body.category || 'Other').trim(),
        requires_rx: Boolean(body.requires_rx),
        description: typeof body.description === 'string' ? body.description.trim() : null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select('*')
      .single()

    if (error || !data) {
      return res.status(500).json({ error: 'Failed to update medicine.' })
    }

    await ctx.admin.from('admin_audit_logs').insert({
      admin_id: ctx.user.id,
      admin_email: ctx.user.email,
      action: 'medicine_updated',
      target_type: 'medicine',
      target_id: String(id),
      details: { name: data.name },
    })

    return res.status(200).json({ medicine: data })
  }

  if (req.method === 'DELETE') {
    const id = Number(req.query.id || req.body?.id)
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid medicine ID.' })
    }

    const { data: existing } = await ctx.admin.from('medicines').select('name').eq('id', id).maybeSingle()
    const { error } = await ctx.admin.from('medicines').delete().eq('id', id)
    if (error) {
      return res.status(500).json({ error: 'Failed to delete medicine.' })
    }

    await ctx.admin.from('admin_audit_logs').insert({
      admin_id: ctx.user.id,
      admin_email: ctx.user.email,
      action: 'medicine_deleted',
      target_type: 'medicine',
      target_id: String(id),
      details: { name: existing?.name || 'Unknown' },
    })

    return res.status(200).json({ ok: true })
  }

  res.setHeader('Allow', 'POST, PATCH, DELETE')
  return res.status(405).json({ error: 'Method not allowed' })
}
