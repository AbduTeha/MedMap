import type { NextApiRequest, NextApiResponse } from 'next'
import { requireApprovedPharmacy } from '../../../lib/supabaseAdmin'
import type { StockStatus } from '../../../lib/data'

const VALID_STATUSES: StockStatus[] = ['available', 'low', 'out']

function normalizeThreshold(raw: unknown): { value: number | null } | { error: string } {
  if (raw === undefined || raw === null || raw === '') {
    return { value: null }
  }
  const num = Number(raw)
  if (!Number.isInteger(num) || num < 1 || num > 10000) {
    return { error: 'Low-stock threshold must be a whole number between 1 and 10,000.' }
  }
  return { value: num }
}

function normalizeStockInput(rawQty: unknown, rawStatus: unknown, rawPrice: unknown, lowStockThreshold = 10, autoStatus = false) {
  const quantity = Number(rawQty)
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 1000000) {
    return { error: 'Quantity must be a whole number of 0 or greater.' }
  }

  let status = String(rawStatus || '') as StockStatus
  if (autoStatus || !VALID_STATUSES.includes(status)) {
    status = quantity === 0 ? 'out' : quantity <= lowStockThreshold ? 'low' : 'available'
  }

  if (quantity === 0) {
    status = 'out'
  } else if (status === 'out' && quantity > 0) {
    status = quantity <= lowStockThreshold ? 'low' : 'available'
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
    const parsedThreshold = normalizeThreshold(req.body?.low_stock_threshold)
    if ('error' in parsedThreshold) {
      return res.status(400).json({ error: parsedThreshold.error })
    }
    const threshold = parsedThreshold.value ?? ctx.pharmacy.low_stock_threshold ?? 10
    const parsed = normalizeStockInput(
      req.body?.quantity,
      req.body?.status,
      req.body?.price,
      threshold,
      Boolean(req.body?.auto_status)
    )
    if ('error' in parsed) {
      return res.status(400).json({ error: parsed.error })
    }

    let medicineId = Number(req.body?.medicine_id)
    let createdMedicine = null

    if (req.body?.custom_medicine) {
      const cm = req.body.custom_medicine
      const name = String(cm.name || '').trim()
      const generic = String(cm.generic || '').trim()
      const strength = String(cm.strength || '').trim()
      const dosageForm = String(cm.dosage_form || 'Tablet').trim()
      const category = String(cm.category || 'Other').trim()
      const requiresRx = Boolean(cm.requires_rx)
      const description = typeof cm.description === 'string' ? cm.description.trim() : null

      if (!name || !generic) {
        return res.status(400).json({ error: 'Medicine name and generic name are required.' })
      }

      // Reuse existing catalog item if an exact match already exists
      const { data: dup } = await ctx.admin
        .from('medicines')
        .select('*')
        .ilike('name', name)
        .limit(1)
        .maybeSingle()

      if (dup) {
        medicineId = dup.id
      } else {
        const { data: inserted, error: insErr } = await ctx.admin
          .from('medicines')
          .insert({
            name,
            generic,
            strength,
            dosage_form: dosageForm,
            category,
            requires_rx: requiresRx,
            description,
            is_custom: true,
            created_by: ctx.user.id,
          })
          .select('*')
          .single()

        if (insErr || !inserted) {
          return res.status(500).json({ error: 'Could not add the new medicine. Please check your entries and try again.' })
        }
        medicineId = inserted.id
        createdMedicine = inserted
      }
    } else {
      if (!Number.isInteger(medicineId) || medicineId <= 0) {
        return res.status(400).json({ error: 'Please select a medicine or add a custom one.' })
      }

      const { data: medExists } = await ctx.admin
        .from('medicines')
        .select('id')
        .eq('id', medicineId)
        .maybeSingle()

      if (!medExists) {
        return res.status(404).json({ error: 'Selected medicine was not found in the catalog.' })
      }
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
        low_stock_threshold: parsedThreshold.value,
        status: parsed.status,
        price: parsed.price,
        last_updated: new Date().toISOString(),
      })
      .select('*, medicine:medicines(*)')
      .single()

    if (error) {
      return res.status(500).json({ error: 'Failed to add medicine to inventory.' })
    }

    return res.status(201).json({ item: data, createdMedicine })
  }

  if (req.method === 'PATCH') {
    const medicineId = Number(req.body?.medicine_id)
    if (!Number.isInteger(medicineId) || medicineId <= 0) {
      return res.status(400).json({ error: 'Invalid medicine ID.' })
    }

    const parsedThreshold = normalizeThreshold(req.body?.low_stock_threshold)
    if ('error' in parsedThreshold) {
      return res.status(400).json({ error: parsedThreshold.error })
    }
    const threshold = parsedThreshold.value ?? ctx.pharmacy.low_stock_threshold ?? 10
    const parsed = normalizeStockInput(
      req.body?.quantity,
      req.body?.status,
      req.body?.price,
      threshold,
      Boolean(req.body?.auto_status)
    )
    if ('error' in parsed) {
      return res.status(400).json({ error: parsed.error })
    }

    const { data, error } = await ctx.admin
      .from('pharmacy_inventory')
      .update({
        quantity: parsed.quantity,
        low_stock_threshold: parsedThreshold.value,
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
