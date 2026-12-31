import type { NextApiRequest, NextApiResponse } from 'next'
import { createClient } from '@supabase/supabase-js'

function getPublicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
  if (!url || !anon || url.includes('your_supabase') || anon.includes('your_supabase')) {
    return null
  }
  return createClient(url, anon, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

function levenshtein(a: string, b: string): number {
  const m = a.length
  const n = b.length
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0))
  for (let i = 0; i <= m; i++) dp[i][0] = i
  for (let j = 0; j <= n; j++) dp[0][j] = j
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
    }
  }
  return dp[m][n]
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const supabase = getPublicClient()
  if (!supabase) {
    return res.status(503).json({
      error: 'Database is not configured yet. Add Supabase environment variables to search live availability.',
    })
  }

  const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim().replace(/\s+/g, ' ') : ''
  const medicineId = req.query.medicineId ? Number(req.query.medicineId) : null

  if (medicineId && Number.isInteger(medicineId) && medicineId > 0) {
    const [{ data: medicine, error: medErr }, { data: pharmacies, error: pharmErr }, { data: inventory, error: invErr }] =
      await Promise.all([
        supabase.from('medicines').select('*').eq('id', medicineId).maybeSingle(),
        supabase
          .from('pharmacies')
          .select('id, name, area, address, lat, lng, phone, hours, verified, status, created_at')
          .eq('status', 'approved')
          .eq('verified', true),
        supabase
          .from('pharmacy_inventory')
          .select('id, pharmacy_id, medicine_id, quantity, status, price, last_updated')
          .eq('medicine_id', medicineId),
      ])

    if (medErr || pharmErr || invErr) {
      return res.status(500).json({ error: 'Unable to load medicine availability at the moment.' })
    }

    if (!medicine) {
      return res.status(404).json({ error: 'Medicine not found.' })
    }

    const invMap = new Map((inventory || []).map(item => [item.pharmacy_id, item]))
    const results = (pharmacies || []).map(ph => ({
      ...ph,
      inventory: invMap.get(ph.id) || null,
    }))

    return res.status(200).json({ medicine, results })
  }

  if (rawQuery) {
    const escaped = rawQuery.replace(/[%_,]/g, '')
    const { data, error } = await supabase
      .from('medicines')
      .select('*')
      .or(`name.ilike.%${escaped}%,generic.ilike.%${escaped}%,category.ilike.%${escaped}%`)
      .order('name', { ascending: true })
      .limit(12)

    if (error) {
      return res.status(500).json({ error: 'Medicine search failed. Please try again.' })
    }

    if ((data || []).length > 0) {
      return res.status(200).json({ medicines: data || [], fuzzySuggestions: [] })
    }

    // No exact match — provide close spelling suggestions without assuming interchangeability
    const { data: allMeds } = await supabase.from('medicines').select('*').limit(100)
    const lowerQ = rawQuery.toLowerCase()
    const fuzzy = (allMeds || [])
      .map(med => {
        const dName = levenshtein(lowerQ, med.name.toLowerCase().slice(0, lowerQ.length + 3))
        const dGen = levenshtein(lowerQ, med.generic.toLowerCase())
        return { med, score: Math.min(dName, dGen) }
      })
      .filter(x => x.score <= 3)
      .sort((a, b) => a.score - b.score)
      .slice(0, 4)
      .map(x => x.med)

    return res.status(200).json({ medicines: [], fuzzySuggestions: fuzzy })
  }

  // Initial overview stats + quick-pick medicines
  const [{ data: medicines, count: medCount }, { count: pharmCount }] = await Promise.all([
    supabase.from('medicines').select('*', { count: 'exact' }).order('id', { ascending: true }).limit(8),
    supabase
      .from('pharmacies')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'approved')
      .eq('verified', true),
  ])

  return res.status(200).json({
    quickPicks: medicines || [],
    stats: {
      approvedPharmacies: pharmCount || 0,
      medicinesCount: medCount || 0,
    },
  })
}
