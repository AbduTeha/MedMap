import type { NextApiRequest, NextApiResponse } from 'next'
import { requireApprovedPharmacy } from '../../../lib/supabaseAdmin'
import type { StockStatus } from '../../../lib/data'

const VALID_STATUSES: StockStatus[] = ['available', 'low', 'out']

function normalizeStockInput(rawQty: unknown, rawStatus: unknown, rawPrice: unknown) {
  const quantity = Number(rawQty)
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 1000000) {
    return { error: 'Quantity must be a whole number of 0 or greater.' }
  }

  let status = String(rawStatus || '') as StockStatus
  if (!VALID_STATUSES.includes(status)) {
    return { error: 'Invalid stock status. Choose available, low, or out.' }
  }

  if (quantity === 0) {
    status = 'out'
  } else if (status === 'out' && quantity > 0) {
    return { error: 'Out of stock items must have quantity 0, or set status to Available / Low Stock.' }
  }

  let price: number | null = null
  if (rawPrice !== undefined && rawPrice !== null && rawPrice !== '') {
    const parsed = Number(rawPrice)
    if (Number.isNaN(parsed) || parsed < 0 || parsed > 1000000) {
      return { error: 'Price must be 0 or greater.' }
    }
    price = Math.round(parsed * 100) / 100
  }

  return { quantity, status, price }
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const ctx = await requireApprovedPharmacy(req, res)
  if (!ctx) return

  const pharmacyId = ctx.pharmacy.id

  if (req.method === 'GET') {
    const [{ data: inventory, error: invErr }, { data: medicines, error: medErr }, { data: reports }] = await Promise.all([
      ctx.admin
        .from('pharmacy_inventory')
        .select('*, medicine:medicines(*)')
        .eq('pharmacy_id', pharmacyId)
        .order('last_updated', { ascending: false }),
      ctx.admin.from('medicines').select('*').order('name', { ascending: true }),
      ctx.admin
        .from('inventory_reports')
        .select('*, medicine:medicines(id, name, generic)')
        .eq('pharmacy_id', pharmacyId)
        .order('created_at', { ascending: false })
        .limit(50),
    ])

    if (invErr || medErr) {
      return res.status(500).json({ error: 'Unable to load pharmacy inventory.' })
    }

    return res.status(200).json({
      pharmacy: ctx.pharmacy,
      inventory: inventory || [],
      medicines: medicines || [],
      reports: reports || [],
    })
  }

  if (req.method === 'POST') {
    const medicineId = Number(req.body?.medicine_id)
    if (!Number.isInteger(medicineId) || medicineId <= 0) {
      return res.status(400).json({ error: 'Please select a valid medicine.' })
    }

    const parsed = normalizeStockInput(req.body?.quantity, req.body?.status, req.body?.price)
    if ('error' in parsed) {
      return res.status(400).json({ error: parsed.error })
    }

    const { data: medExists } = await ctx.admin
      .from('medicines')
      .select('id')
      .eq('id', medicineId)
      .maybeSingle()

    if (!medExists) {
      return res.status(404).json({ error: 'Selected medicine was not found in the catalog.' })
    }

    const { data: existing } = await ctx.admin
      .from('pharmacy_inventory')
      .select('id')
      .eq('pharmacy_id', pharmacyId)
      .eq('medicine_id', medicineId)
      .maybeSingle()

    if (existing) {
      return res.status(409).json({
        error: 'This medicine is already in your inventory. Edit the existing entry instead.',
      })
    }

    const { data, error } = await ctx.admin
      .from('pharmacy_inventory')
      .insert({
        pharmacy_id: pharmacyId,
        medicine_id: medicineId,
        quantity: parsed.quantity,
        status: parsed.status,
        price: parsed.price,
        last_updated: new Date().toISOString(),
      })
      .select('*, medicine:medicines(*)')
      .single()

    if (error) {
      return res.status(500).json({ error: 'Failed to add medicine to inventory.' })
    }

    return res.status(201).json({ item: data })
  }

  if (req.method === 'PATCH') {
    const medicineId = Number(req.body?.medicine_id)
    if (!Number.isInteger(medicineId) || medicineId <= 0) {
      return res.status(400).json({ error: 'Invalid medicine ID.' })
    }

    const parsed = normalizeStockInput(req.body?.quantity, req.body?.status, req.body?.price)
    if ('error' in parsed) {
      return res.status(400).json({ error: parsed.error })
    }

    const { data, error } = await ctx.admin
      .from('pharmacy_inventory')
      .update({
        quantity: parsed.quantity,
        status: parsed.status,
        price: parsed.price,
        last_updated: new Date().toISOString(),
      })
      .eq('pharmacy_id', pharmacyId)
      .eq('medicine_id', medicineId)
      .select('*, medicine:medicines(*)')
      .single()

    if (error || !data) {
      return res.status(404).json({ error: 'Inventory record not found for your pharmacy.' })
    }

    return res.status(200).json({ item: data })
  }

  if (req.method === 'DELETE') {
    const medicineId = Number(req.query.medicineId || req.body?.medicine_id)
    if (!Number.isInteger(medicineId) || medicineId <= 0) {
      return res.status(400).json({ error: 'Invalid medicine ID.' })
    }

    const { error } = await ctx.admin
      .from('pharmacy_inventory')
      .delete()
      .eq('pharmacy_id', pharmacyId)
      .eq('medicine_id', medicineId)

    if (error) {
      return res.status(500).json({ error: 'Unable to remove medicine from inventory.' })
    }

    return res.status(200).json({ ok: true })
  }

  res.setHeader('Allow', 'GET, POST, PATCH, DELETE')
  return res.status(405).json({ error: 'Method not allowed' })
}
