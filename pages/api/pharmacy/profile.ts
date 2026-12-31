import type { NextApiRequest, NextApiResponse } from 'next'
import { requireApprovedPharmacy } from '../../../lib/supabaseAdmin'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'PATCH') {
    res.setHeader('Allow', 'PATCH')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const ctx = await requireApprovedPharmacy(req, res)
  if (!ctx) return

  const body = req.body || {}
  const phone = String(body.phone || '').trim()
  const hours = String(body.hours || '').trim()
  const address = String(body.address || '').trim()
  const area = String(body.area || '').trim()

  if (!phone || !hours || !address || !area) {
    return res.status(400).json({ error: 'Phone, hours, area, and address are required.' })
  }

  let lat = ctx.pharmacy.lat
  let lng = ctx.pharmacy.lng
  if (body.lat !== undefined && body.lng !== undefined) {
    if (body.lat === '' || body.lat === null || body.lng === '' || body.lng === null) {
      lat = null
      lng = null
    } else {
      const parsedLat = Number(body.lat)
      const parsedLng = Number(body.lng)
      if (
        Number.isNaN(parsedLat) ||
        Number.isNaN(parsedLng) ||
        parsedLat < -90 ||
        parsedLat > 90 ||
        parsedLng < -180 ||
        parsedLng > 180
      ) {
        return res.status(400).json({ error: 'Coordinates must be valid latitude and longitude values.' })
      }
      lat = parsedLat
      lng = parsedLng
    }
  }

  let lowStockThreshold = ctx.pharmacy.low_stock_threshold ?? 10
  if (body.low_stock_threshold !== undefined && body.low_stock_threshold !== '') {
    const parsedThreshold = Number(body.low_stock_threshold)
    if (!Number.isInteger(parsedThreshold) || parsedThreshold < 1 || parsedThreshold > 10000) {
      return res.status(400).json({ error: 'Low stock threshold must be a whole number between 1 and 10,000.' })
    }
    lowStockThreshold = parsedThreshold
  }

  const { data, error } = await ctx.admin
    .from('pharmacies')
    .update({
      phone,
      hours,
      address,
      area,
      lat,
      lng,
      low_stock_threshold: lowStockThreshold,
      updated_at: new Date().toISOString(),
    })
    .eq('id', ctx.pharmacy.id)
    .select('*')
    .single()

  if (error || !data) {
    return res.status(500).json({ error: 'Failed to update pharmacy profile.' })
  }

  return res.status(200).json({ pharmacy: data })
}
