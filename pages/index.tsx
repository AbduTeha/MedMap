import Head from 'next/head'
import dynamic from 'next/dynamic'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Search, MapPin, Clock, Phone, Navigation, CheckCircle, AlertCircle, XCircle,
  HelpCircle, X, Loader2, LocateFixed, Info, List, Map as MapIcon, ShieldCheck,
  Star, History, Flag, type LucideIcon
} from 'lucide-react'
import toast from 'react-hot-toast'
import clsx from 'clsx'
import Navbar from '../components/Navbar'
import type { MapPharmacyItem } from '../components/MapView'
import {
  ADDIS_AREAS,
  CITY_CENTER,
  calcDistance,
  formatLastUpdated,
  isInventoryStale,
  isPharmacyOpenNow,
  type DisplayStockStatus,
  type Medicine,
  type ReportReason,
  type StockStatus,
} from '../lib/data'
import { getAuthHeaders, isSupabaseConfigured } from '../lib/supabase'
import { notifySuccess, notifyError } from '../lib/notify'

const MapView = dynamic(() => import('../components/MapView'), {
  ssr: false,
  loading: () => <div className="flex-1 h-full bg-[#dcebe5] animate-pulse" />,
})

type FilterType = 'all' | DisplayStockStatus
type SortType = 'distance' | 'price' | 'name'

interface SearchPharmacyRow {
  id: number
  name: string
  area: string
  address: string
  lat: number | null
  lng: number | null
  phone: string
  hours: string
  verified: boolean
  status: string
  inventory: {
    id: number
    quantity: number
    status: StockStatus
    price: number | null
    last_updated: string
  } | null
}

const STATUS_CONFIG: Record<
  DisplayStockStatus,
  { label: string; color: string; bg: string; border: string; icon: LucideIcon }
> = {
  available: { label: 'In Stock', color: 'text-emerald-800', bg: 'bg-emerald-50', border: 'border-emerald-200', icon: CheckCircle },
  low: { label: 'Low Stock', color: 'text-amber-800', bg: 'bg-amber-50', border: 'border-amber-200', icon: AlertCircle },
  out: { label: 'Out of Stock', color: 'text-red-800', bg: 'bg-red-50', border: 'border-red-200', icon: XCircle },
  unconfirmed: { label: 'Not Confirmed', color: 'text-slate-700', bg: 'bg-slate-100', border: 'border-slate-300', icon: HelpCircle },
}

export default function Home() {
  const [query, setQuery] = useState('')
  const [suggestions, setSuggestions] = useState<Medicine[]>([])
  const [fuzzySuggestions, setFuzzySuggestions] = useState<Medicine[]>([])
  const [showAC, setShowAC] = useState(false)
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState(-1)
  const [loadingSuggestions, setLoadingSuggestions] = useState(false)

  const [favorites, setFavorites] = useState<Medicine[]>([])
  const [recentSearches, setRecentSearches] = useState<Medicine[]>([])

  const [reportTarget, setReportTarget] = useState<MapPharmacyItem | null>(null)
  const [reportReason, setReportReason] = useState<ReportReason>('out_of_stock')
  const [reportDetails, setReportDetails] = useState('')
  const [submittingReport, setSubmittingReport] = useState(false)

  const [quickPicks, setQuickPicks] = useState<Medicine[]>([])
  const [platformStats, setPlatformStats] = useState({ approvedPharmacies: 0, medicinesCount: 0 })
  const [configError, setConfigError] = useState('')

  const [selectedMed, setSelectedMed] = useState<Medicine | null>(null)
  const [rawResults, setRawResults] = useState<SearchPharmacyRow[]>([])
  const [loadingResults, setLoadingResults] = useState(false)
  const [searchError, setSearchError] = useState('')

  const [filterStatus, setFilterStatus] = useState<FilterType>('all')
  const [filterArea, setFilterArea] = useState('All')
  const [sortBy, setSortBy] = useState<SortType>('distance')
  const [selectedPharmId, setSelectedPharmId] = useState<number | null>(null)

  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [locationSource, setLocationSource] = useState<'gps' | 'map' | 'default'>('default')
  const [pickLocationMode, setPickLocationMode] = useState(false)
  const [locating, setLocating] = useState(false)
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list')

  const inputRef = useRef<HTMLInputElement>(null)
  const acContainerRef = useRef<HTMLDivElement>(null)

  // Initial catalog quick picks & stats
  useEffect(() => {
    let active = true
    async function loadInit() {
      if (!isSupabaseConfigured) {
        setConfigError('Live medicine search is temporarily unavailable. Please try again shortly.')
        return
      }
      try {
        const res = await fetch('/api/search')
        const data = await res.json()
        if (!active) return
        if (!res.ok) {
          setConfigError(data.error || 'Unable to connect to medicine database.')
          return
        }
        setQuickPicks(data.quickPicks || [])
        setPlatformStats(data.stats || { approvedPharmacies: 0, medicinesCount: 0 })
      } catch {
        if (active) setConfigError('Network error while connecting to MedMap database.')
      }
    }
    loadInit()
    return () => {
      active = false
    }
  }, [])

  // Load saved favorites, search history & remembered location; otherwise auto-request GPS once
  useEffect(() => {
    try {
      const favRaw = localStorage.getItem('medmap_favorites')
      if (favRaw) setFavorites(JSON.parse(favRaw))
      const histRaw = localStorage.getItem('medmap_history')
      if (histRaw) setRecentSearches(JSON.parse(histRaw))
      const locRaw = localStorage.getItem('medmap_user_location')
      if (locRaw) {
        const parsed = JSON.parse(locRaw)
        if (typeof parsed?.lat === 'number' && typeof parsed?.lng === 'number') {
          setUserCoords({ lat: parsed.lat, lng: parsed.lng })
          setLocationSource(parsed.source === 'map' ? 'map' : 'gps')
          return
        }
      }
    } catch {
      // Ignore storage errors
    }

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      setLocating(true)
      navigator.geolocation.getCurrentPosition(
        pos => {
          const coords = { lat: Number(pos.coords.latitude.toFixed(6)), lng: Number(pos.coords.longitude.toFixed(6)) }
          setUserCoords(coords)
          setLocationSource('gps')
          try {
            localStorage.setItem('medmap_user_location', JSON.stringify({ ...coords, source: 'gps' }))
          } catch {
            // Ignore storage errors
          }
          setLocating(false)
        },
        () => {
          setLocating(false)
        },
        { timeout: 6000, maximumAge: 120000 }
      )
    }
  }, [])

  // Debounced medicine autocomplete
  useEffect(() => {
    const cleaned = query.trim().replace(/\s+/g, ' ')
    if (cleaned.length < 2 || (selectedMed && cleaned === selectedMed.name)) {
      setSuggestions([])
      setFuzzySuggestions([])
      setShowAC(false)
      setActiveSuggestionIdx(-1)
      return
    }

    const timer = setTimeout(async () => {
      setLoadingSuggestions(true)
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(cleaned)}`)
        const data = await res.json()
        if (res.ok) {
          setSuggestions(data.medicines || [])
          setFuzzySuggestions(data.fuzzySuggestions || [])
          setShowAC(true)
          setActiveSuggestionIdx(-1)
        }
      } catch {
        // Silent autocomplete fallback
      } finally {
        setLoadingSuggestions(false)
      }
    }, 220)

    return () => clearTimeout(timer)
  }, [query, selectedMed])

  // Close autocomplete on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (acContainerRef.current && !acContainerRef.current.contains(e.target as Node)) {
        setShowAC(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  const doSearch = useCallback(async (med: Medicine) => {
    setSelectedMed(med)
    setQuery(med.name)
    setShowAC(false)
    setFuzzySuggestions([])
    setFilterStatus('all')
    setFilterArea('All')
    setSelectedPharmId(null)
    setSearchError('')
    setLoadingResults(true)

    setRecentSearches(prev => {
      const next = [med, ...prev.filter(item => item.id !== med.id)].slice(0, 6)
      try {
        localStorage.setItem('medmap_history', JSON.stringify(next))
      } catch {
        // Ignore storage errors
      }
      return next
    })

    try {
      const res = await fetch(`/api/search?medicineId=${med.id}`)
      const data = await res.json()
      if (!res.ok) {
        setSearchError(data.error || 'Could not load pharmacy availability.')
        setRawResults([])
        setLoadingResults(false)
        return
      }
      setRawResults(data.results || [])
    } catch {
      setSearchError('We couldn’t connect. Check your internet connection and try again.')
      setRawResults([])
    } finally {
      setLoadingResults(false)
    }
  }, [])

  const toggleFavorite = (med: Medicine) => {
    setFavorites(prev => {
      const exists = prev.some(f => f.id === med.id)
      const next = exists ? prev.filter(f => f.id !== med.id) : [med, ...prev]
      try {
        localStorage.setItem('medmap_favorites', JSON.stringify(next))
      } catch {
        // Ignore storage errors
      }
      toast.success(exists ? `Removed ${med.name} from favorites` : `Saved ${med.name} to favorites`)
      return next
    })
  }

  const clearHistory = () => {
    setRecentSearches([])
    try {
      localStorage.removeItem('medmap_history')
    } catch {
      // Ignore storage errors
    }
  }

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reportTarget) return
    setSubmittingReport(true)
    try {
      const headers = { ...(await getAuthHeaders()), 'Content-Type': 'application/json' }
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          pharmacy_id: reportTarget.id,
          medicine_id: selectedMed?.id ?? null,
          reason: reportReason,
          details: reportDetails.trim() || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        notifyError(data.error || 'Unable to submit report.')
        setSubmittingReport(false)
        return
      }
      notifySuccess(data.message || 'Report submitted. Thank you!', { celebrate: true })
      setReportTarget(null)
      setReportDetails('')
    } catch {
      notifyError('We couldn’t connect. Check your internet connection and try again.')
    } finally {
      setSubmittingReport(false)
    }
  }

  const clearSearch = () => {
    setQuery('')
    setSelectedMed(null)
    setRawResults([])
    setSuggestions([])
    setShowAC(false)
    setSelectedPharmId(null)
    setSearchError('')
    inputRef.current?.focus()
  }

  const requestUserLocation = () => {
    if (!navigator.geolocation) {
      notifyError('GPS location is not supported by your browser. Try picking your spot on the map.')
      return
    }
    setLocating(true)
    setPickLocationMode(false)
    navigator.geolocation.getCurrentPosition(
      pos => {
        const coords = { lat: Number(pos.coords.latitude.toFixed(6)), lng: Number(pos.coords.longitude.toFixed(6)) }
        setUserCoords(coords)
        setLocationSource('gps')
        try {
          localStorage.setItem('medmap_user_location', JSON.stringify({ ...coords, source: 'gps' }))
        } catch {
          // Ignore storage errors
        }
        setLocating(false)
        notifySuccess('Pharmacies are now sorted by distance from your GPS location.')
      },
      () => {
        setLocating(false)
        notifyError('Could not access GPS. Click "Pin on map" to choose your location manually.')
      },
      { enableHighAccuracy: true, timeout: 8000 }
    )
  }

  const handlePickMapLocation = (coords: { lat: number; lng: number }) => {
    setUserCoords(coords)
    setLocationSource('map')
    setPickLocationMode(false)
    try {
      localStorage.setItem('medmap_user_location', JSON.stringify({ ...coords, source: 'map' }))
    } catch {
      // Ignore storage errors
    }
    notifySuccess('Location pinned! Pharmacies are now sorted closest to your pin.')
  }

  const refOrigin = userCoords || CITY_CENTER

  const mappedResults: (MapPharmacyItem & { stale: boolean })[] = useMemo(() => {
    return rawResults.map(ph => {
      const inv = ph.inventory
      const stale = !inv || isInventoryStale(inv.last_updated)
      const displayStatus: DisplayStockStatus = !inv
        ? 'unconfirmed'
        : stale && inv.status !== 'out'
          ? 'unconfirmed'
          : inv.status

      const distance =
        ph.lat !== null && ph.lng !== null
          ? calcDistance(refOrigin.lat, refOrigin.lng, ph.lat, ph.lng)
          : null

      return {
        id: ph.id,
        name: ph.name,
        area: ph.area,
        address: ph.address,
        phone: ph.phone,
        hours: ph.hours,
        lat: ph.lat,
        lng: ph.lng,
        verified: ph.verified,
        displayStatus,
        quantity: inv ? inv.quantity : null,
        price: inv ? inv.price : null,
        lastUpdated: inv ? inv.last_updated : null,
        distance,
        stale,
      }
    })
  }, [rawResults, refOrigin.lat, refOrigin.lng])

  const filteredResults = useMemo(() => {
    return mappedResults
      .filter(r => (filterStatus === 'all' ? true : r.displayStatus === filterStatus))
      .filter(r => (filterArea === 'All' ? true : r.area === filterArea))
      .sort((a, b) => {
        if (sortBy === 'name') {
          return a.name.localeCompare(b.name)
        }
        if (sortBy === 'price') {
          const pa = a.price ?? Number.MAX_SAFE_INTEGER
          const pb = b.price ?? Number.MAX_SAFE_INTEGER
          if (pa !== pb) return pa - pb
        }
        const da = a.distance ?? Number.MAX_SAFE_INTEGER
        const db = b.distance ?? Number.MAX_SAFE_INTEGER
        return da - db
      })
  }, [mappedResults, filterStatus, filterArea, sortBy])

  const counts = useMemo(
    () => ({
      available: mappedResults.filter(r => r.displayStatus === 'available').length,
      low: mappedResults.filter(r => r.displayStatus === 'low').length,
      out: mappedResults.filter(r => r.displayStatus === 'out').length,
      unconfirmed: mappedResults.filter(r => r.displayStatus === 'unconfirmed').length,
    }),
    [mappedResults]
  )

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showAC || suggestions.length === 0) {
      if (e.key === 'Enter' && suggestions[0]) {
        e.preventDefault()
        doSearch(suggestions[0])
      }
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveSuggestionIdx(i => (i + 1) % suggestions.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveSuggestionIdx(i => (i <= 0 ? suggestions.length - 1 : i - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const chosen = suggestions[activeSuggestionIdx >= 0 ? activeSuggestionIdx : 0]
      if (chosen) doSearch(chosen)
    } else if (e.key === 'Escape') {
      setShowAC(false)
    }
  }

  return (
    <>
      <Head>
        <title>MedMap — Find Medicine Availability Near You</title>
      </Head>

      <div className="min-h-screen xl:h-screen xl:overflow-hidden flex flex-col">
        <Navbar subtitle="Medicine availability finder" />

        {/* SEARCH BAR SUBHEADER */}
        <section aria-label="Medicine search" className="bg-white/95 border-b border-slate-200 px-4 lg:px-6 py-3 sticky top-16 z-[1400] backdrop-blur-md flex-shrink-0">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div ref={acContainerRef} className="relative flex-1 max-w-2xl">
              <label htmlFor="medicine-search-input" className="sr-only">
                Search medicine by brand or generic name
              </label>
              <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                ref={inputRef}
                id="medicine-search-input"
                role="combobox"
                aria-expanded={showAC}
                aria-controls="medicine-autocomplete-list"
                aria-autocomplete="list"
                value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={handleInputKeyDown}
                onFocus={() => suggestions.length > 0 && setShowAC(true)}
                placeholder="Search by brand or generic name (e.g. Amoxicillin, Paracetamol)..."
                className="w-full h-11 pl-11 pr-10 rounded-2xl border border-slate-300 bg-white text-sm shadow-sm outline-none transition focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
              />
              {loadingSuggestions ? (
                <Loader2 size={15} className="animate-spin absolute right-3.5 top-1/2 -translate-y-1/2 text-emerald-700" />
              ) : (
                query && (
                  <button
                    type="button"
                    onClick={clearSearch}
                    aria-label="Clear medicine search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                  >
                    <X size={15} />
                  </button>
                )
              )}

              {showAC && (
                <div
                  id="medicine-autocomplete-list"
                  role="listbox"
                  className="absolute top-[50px] left-0 right-0 bg-white border border-slate-200 rounded-2xl shadow-2xl z-[2000] overflow-hidden"
                >
                  {suggestions.length > 0 ? (
                    <ul>
                      {suggestions.map((m, idx) => (
                        <li key={m.id} role="option" aria-selected={idx === activeSuggestionIdx}>
                          <button
                            type="button"
                            onClick={() => doSearch(m)}
                            className={clsx(
                              'w-full px-4 py-3 flex items-center gap-3 text-left border-b border-slate-100 last:border-b-0 transition-colors',
                              idx === activeSuggestionIdx ? 'bg-emerald-50' : 'hover:bg-slate-50'
                            )}
                          >
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-semibold text-slate-900 truncate">{m.name}</div>
                              <div className="text-xs text-slate-500">
                                {m.generic} · {[m.dosage_form, m.strength].filter(Boolean).join(' · ')} · {m.category}
                              </div>
                            </div>
                            {m.requires_rx && (
                              <span className="text-[10px] bg-orange-50 text-orange-800 border border-orange-200 px-2 py-0.5 rounded-full font-semibold flex-shrink-0">
                                Rx Required
                              </span>
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="p-4 space-y-2.5 text-sm">
                      <p className="text-slate-700 font-medium">
                        No medicine found with this name. Check the spelling or try another name.
                      </p>
                      {fuzzySuggestions.length > 0 && (
                        <div className="space-y-1.5 pt-1 border-t border-slate-100">
                          <p className="text-xs font-semibold text-slate-500">Did you mean (verified catalog matches)?</p>
                          <div className="flex flex-wrap gap-1.5">
                            {fuzzySuggestions.map(fm => (
                              <button
                                key={fm.id}
                                type="button"
                                onClick={() => doSearch(fm)}
                                className="h-8 px-3 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold hover:bg-emerald-100"
                              >
                                {fm.name}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-2 flex-wrap">
              <button
                type="button"
                onClick={requestUserLocation}
                disabled={locating}
                className={clsx(
                  'h-10 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors',
                  locationSource === 'gps'
                    ? 'border-blue-300 bg-blue-50 text-blue-800'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                )}
              >
                {locating ? <Loader2 size={14} className="animate-spin" /> : <LocateFixed size={14} className={locationSource === 'gps' ? 'text-blue-700' : 'text-emerald-700'} />}
                {locationSource === 'gps' ? 'Using GPS' : 'Use my GPS'}
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !pickLocationMode
                  setPickLocationMode(next)
                  if (next) setMobileView('map')
                }}
                className={clsx(
                  'h-10 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors',
                  pickLocationMode || locationSource === 'map'
                    ? 'border-blue-500 bg-blue-600 text-white'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                )}
              >
                <MapPin size={14} />
                {pickLocationMode ? 'Cancel pinning' : 'Pin on map'}
              </button>

              <div className="xl:hidden inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5">
                <button
                  type="button"
                  onClick={() => setMobileView('list')}
                  className={clsx(
                    'h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1',
                    mobileView === 'list' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  )}
                >
                  <List size={13} /> List
                </button>
                <button
                  type="button"
                  onClick={() => setMobileView('map')}
                  className={clsx(
                    'h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1',
                    mobileView === 'map' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  )}
                >
                  <MapIcon size={13} /> Map
                </button>
              </div>
            </div>
          </div>
        </section>

        {configError && (
          <div role="alert" className="bg-amber-50 border-b border-amber-200 px-4 lg:px-6 py-3 text-xs sm:text-sm text-amber-900 flex items-center gap-2">
            <AlertCircle size={16} className="flex-shrink-0" />
            <span>{configError}</span>
          </div>
        )}

        <main id="main-content" className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-[460px_1fr]">
          {/* SIDEBAR RESULTS */}
          <aside
            aria-label="Search results"
            className={clsx(
              'min-h-0 xl:h-full xl:overflow-y-auto flex-col bg-white/85 backdrop-blur-xl border-r border-slate-200',
              mobileView === 'map' ? 'hidden xl:flex' : 'flex'
            )}
          >
            <div className="p-5 border-b border-slate-200 space-y-4">
              {selectedMed ? (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold mb-2">
                        <ShieldCheck size={12} /> Verified pharmacy listings
                      </div>
                      <h1 className="font-display font-extrabold text-2xl text-slate-900 tracking-tight">
                        {selectedMed.name}
                      </h1>
                      <p className="text-xs font-medium text-slate-600 mt-1">
                        Generic: <strong className="text-slate-800">{selectedMed.generic}</strong>
                        {selectedMed.strength && <> · Strength: <strong className="text-slate-800">{selectedMed.strength}</strong></>}
                        {selectedMed.dosage_form && <> · Form: <strong className="text-slate-800">{selectedMed.dosage_form}</strong></>}
                      </p>
                      {selectedMed.description && (
                        <p className="mt-2 text-sm text-slate-600 leading-relaxed">{selectedMed.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleFavorite(selectedMed)}
                        aria-label={favorites.some(f => f.id === selectedMed.id) ? 'Remove from favorites' : 'Save to favorites'}
                        className={clsx(
                          'h-8 px-2.5 rounded-full border text-xs font-semibold inline-flex items-center gap-1 transition-colors',
                          favorites.some(f => f.id === selectedMed.id)
                            ? 'bg-amber-50 border-amber-300 text-amber-800'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        )}
                      >
                        <Star size={12} className={favorites.some(f => f.id === selectedMed.id) ? 'fill-amber-500 text-amber-500' : ''} />
                        {favorites.some(f => f.id === selectedMed.id) ? 'Saved' : 'Save'}
                      </button>
                      {selectedMed.requires_rx && (
                        <span className="text-[11px] bg-orange-50 text-orange-800 border border-orange-200 px-2.5 py-1 rounded-full font-semibold">
                          Rx Required
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5">
                      <div className="text-[11px] font-medium text-emerald-800">In Stock</div>
                      <div className="text-xl font-extrabold text-emerald-900">{counts.available}</div>
                    </div>
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5">
                      <div className="text-[11px] font-medium text-amber-800">Low Stock</div>
                      <div className="text-xl font-extrabold text-amber-900">{counts.low}</div>
                    </div>
                    <div className="rounded-xl bg-slate-100 border border-slate-200 p-2.5">
                      <div className="text-[11px] font-medium text-slate-700">Total Verified</div>
                      <div className="text-xl font-extrabold text-slate-900">{mappedResults.length}</div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex gap-1.5 flex-wrap" role="group" aria-label="Filter by availability status">
                      {(['all', 'available', 'low', 'out', 'unconfirmed'] as FilterType[]).map(f => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setFilterStatus(f)}
                          className={clsx(
                            'h-8 px-3 rounded-full text-xs font-semibold border transition-all',
                            filterStatus === f
                              ? 'border-emerald-700 bg-emerald-700 text-white shadow-sm'
                              : 'border-slate-200 text-slate-700 bg-white hover:border-emerald-400'
                          )}
                        >
                          {f === 'all' ? 'All' : STATUS_CONFIG[f].label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <select
                        aria-label="Filter by area"
                        value={filterArea}
                        onChange={e => setFilterArea(e.target.value)}
                        className="h-9 px-2.5 border border-slate-200 rounded-xl text-xs bg-white text-slate-700"
                      >
                        <option value="All">All Areas</option>
                        {ADDIS_AREAS.map(a => <option key={a} value={a}>{a}</option>)}
                      </select>
                      <select
                        aria-label="Sort results"
                        value={sortBy}
                        onChange={e => setSortBy(e.target.value as SortType)}
                        className="h-9 px-2.5 border border-slate-200 rounded-xl text-xs bg-white text-slate-700"
                      >
                        <option value="distance">
                          Sort: Nearest ({locationSource === 'gps' ? 'Your GPS' : locationSource === 'map' ? 'Pinned spot' : 'City center'})
                        </option>
                        <option value="price">Sort: Lowest Price</option>
                        <option value="name">Sort: Pharmacy Name (A–Z)</option>
                      </select>
                    </div>
                  </div>
                </>
              ) : (
                <div className="space-y-4">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                    <MapPin size={12} /> Verified Pharmacy Network
                  </div>
                  <div>
                    <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-slate-900 tracking-tight">
                      Check medicine availability before you travel
                    </h1>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                      Search by brand or generic name to see verified pharmacies, reported stock levels, prices, and update times.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-white border border-slate-200 p-3 shadow-sm">
                      <div className="text-[11px] uppercase tracking-wide text-slate-500">Approved pharmacies</div>
                      <div className="mt-1 text-2xl font-extrabold text-slate-900">{platformStats.approvedPharmacies}</div>
                    </div>
                    <div className="rounded-2xl bg-white border border-slate-200 p-3 shadow-sm">
                      <div className="text-[11px] uppercase tracking-wide text-slate-500">Catalog medicines</div>
                      <div className="mt-1 text-2xl font-extrabold text-slate-900">{platformStats.medicinesCount}</div>
                    </div>
                  </div>
                </div>
              )}

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-[11px] text-slate-600 flex items-start gap-2">
                <Info size={14} className="text-slate-500 flex-shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  MedMap reports pharmacy stock availability only and does not provide medical advice, diagnosis, or drug substitutions.
                </span>
              </div>
            </div>

            <div className="p-4 pb-8" aria-live="polite">
              {loadingResults ? (
                <div className="py-16 flex flex-col items-center justify-center text-slate-500 gap-2">
                  <Loader2 size={24} className="animate-spin text-emerald-700" />
                  <span className="text-sm font-medium">Checking verified pharmacy inventories...</span>
                </div>
              ) : searchError ? (
                <div role="alert" className="p-5 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm text-center space-y-3">
                  <p>{searchError}</p>
                  {selectedMed && (
                    <button type="button" onClick={() => doSearch(selectedMed)} className="px-4 py-2 rounded-xl bg-red-100 font-semibold text-xs">
                      Try Again
                    </button>
                  )}
                </div>
              ) : selectedMed ? (
                filteredResults.length === 0 ? (
                  <div className="py-12 flex flex-col items-center justify-center text-center px-6">
                    <XCircle size={28} className="text-slate-400" />
                    <p className="mt-3 font-semibold text-slate-900">No pharmacies match these filters</p>
                    <p className="text-sm text-slate-500 mt-1">Try changing the availability filter or area selection.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredResults.map(p => {
                      const sc = STATUS_CONFIG[p.displayStatus]
                      const StatusIcon = sc.icon
                      return (
                        <article
                          key={p.id}
                          id={`card-${p.id}`}
                          className={clsx(
                            'rounded-2xl p-4 border transition-all bg-white',
                            selectedPharmId === p.id
                              ? 'border-emerald-600 shadow-lg ring-4 ring-emerald-100'
                              : 'border-slate-200 hover:border-slate-300'
                          )}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <button
                              type="button"
                              onClick={() => setSelectedPharmId(p.id)}
                              className="text-left min-w-0 flex-1 focus:outline-none focus-visible:underline"
                            >
                              <div className="flex items-center gap-2 flex-wrap">
                                <h2 className="font-display font-bold text-base text-slate-900">{p.name}</h2>
                                {p.verified && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                                    <CheckCircle size={11} aria-hidden="true" /> Verified
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-600 mt-0.5">
                                {p.area}
                                {p.distance !== null ? ` · ${p.distance} km away` : ''}
                              </p>
                            </button>

                            <span className={clsx('inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full border flex-shrink-0', sc.bg, sc.color, sc.border)}>
                              <StatusIcon size={12} aria-hidden="true" />
                              {sc.label}
                            </span>
                          </div>

                          <div className="mt-3 grid gap-1.5 text-xs text-slate-600">
                            <div className="flex items-center gap-2">
                              <MapPin size={12} className="text-slate-400 flex-shrink-0" aria-hidden="true" />
                              <span>{p.address}</span>
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <Clock size={12} className="text-slate-400 flex-shrink-0" aria-hidden="true" />
                              {(() => {
                                const open = isPharmacyOpenNow(p.hours)
                                if (open === null) return <span>Hours: {p.hours}</span>
                                return (
                                  <>
                                    <span className={open ? 'font-semibold text-emerald-700' : 'font-semibold text-red-700'}>
                                      {open ? 'Open now' : 'Closed'}
                                    </span>
                                    <span className="text-slate-500">({p.hours})</span>
                                  </>
                                )
                              })()}
                              <span>·</span>
                              <span
                                className={p.displayStatus === 'unconfirmed' ? 'text-slate-700 font-medium' : ''}
                                title={p.lastUpdated ? new Date(p.lastUpdated).toLocaleString() : undefined}
                              >
                                {!p.lastUpdated
                                  ? 'Not listed by this pharmacy yet'
                                  : p.stale
                                    ? `Last updated ${formatLastUpdated(p.lastUpdated)} — call to confirm`
                                    : `Updated ${formatLastUpdated(p.lastUpdated)}`}
                              </span>
                            </div>
                            <div className="flex items-center justify-between pt-1">
                              <span>
                                Price:{' '}
                                <strong className="text-slate-900">
                                  {p.price !== null ? `ETB ${p.price}` : 'Not listed'}
                                </strong>
                              </span>
                              {p.quantity !== null && p.displayStatus !== 'unconfirmed' && (
                                <span>
                                  Reported qty: <strong className="text-slate-900">{p.quantity}</strong>
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="mt-3 flex gap-2">
                            {p.lat !== null && p.lng !== null && (
                              <a
                                href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex-1 h-9 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                              >
                                <Navigation size={12} aria-hidden="true" /> Directions
                              </a>
                            )}
                            <a
                              href={`tel:${p.phone}`}
                              className="flex-1 h-9 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                            >
                              <Phone size={12} aria-hidden="true" /> {p.phone}
                            </a>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setReportTarget(p)
                              setReportReason('out_of_stock')
                              setReportDetails('')
                            }}
                            className="mt-2.5 text-[11px] font-medium text-slate-500 hover:text-red-700 inline-flex items-center gap-1"
                          >
                            <Flag size={11} aria-hidden="true" /> Report inaccurate info
                          </button>
                        </article>
                      )
                    })}
                  </div>
                )
              ) : (
                <div className="py-6 space-y-6 px-2">
                  {favorites.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                        <Star size={12} className="text-amber-500 fill-amber-500" /> Saved Favorites
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {favorites.map(m => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => doSearch(m)}
                            className="h-8 px-3 rounded-full border border-amber-200 bg-amber-50 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                          >
                            {m.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {recentSearches.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                          <History size={12} /> Recent Searches
                        </div>
                        <button type="button" onClick={clearHistory} className="text-[11px] font-semibold text-slate-500 hover:text-slate-800">
                          Clear
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {recentSearches.map(m => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => doSearch(m)}
                            className="h-8 px-3 rounded-full border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-emerald-500 hover:text-emerald-800"
                          >
                            {m.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-2 flex flex-col items-center justify-center text-center">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                      <Search size={22} />
                    </div>
                    <p className="mt-3 font-display font-bold text-slate-900 text-base">Quick medicine lookups</p>
                    <p className="text-xs text-slate-500 mt-1 max-w-sm">
                      Choose a common medicine below or type any brand or generic name above.
                    </p>
                    <div className="flex flex-wrap gap-2 justify-center mt-4">
                      {quickPicks.map(m => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => doSearch(m)}
                          className="h-9 px-3.5 rounded-full border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-emerald-500 hover:text-emerald-800 hover:bg-emerald-50 transition-all"
                        >
                          {m.name}
                        </button>
                      ))}
                      {quickPicks.length === 0 && !configError && (
                        <p className="text-xs text-slate-400">No medicines found in the database yet.</p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </aside>

          {/* MAP PANEL */}
          <div className={clsx('relative z-0 min-h-[420px] xl:min-h-0 xl:h-full', mobileView === 'list' ? 'hidden xl:block' : 'block')}>
            <MapView
              pharmacies={selectedMed ? filteredResults : []}
              selectedMedId={selectedMed?.id ?? null}
              selectedPharmId={selectedPharmId}
              onSelectPharm={id => {
                setSelectedPharmId(id)
                setMobileView('list')
                setTimeout(() => {
                  document.getElementById(`card-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
                }, 50)
              }}
              center={refOrigin}
              userCoords={userCoords}
              pickLocationMode={pickLocationMode}
              onPickLocation={handlePickMapLocation}
            />

            {!selectedMed && !pickLocationMode && (
              <div className="absolute inset-0 pointer-events-none flex items-start justify-center p-6">
                <div className="rounded-2xl border border-white/80 bg-white/90 backdrop-blur-xl shadow-lg px-4 py-3 text-center">
                  <div className="text-[11px] uppercase tracking-widest text-slate-500">Addis Ababa</div>
                  <div className="mt-0.5 text-sm font-semibold text-slate-800">
                    Search a medicine to view verified pharmacy locations
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
      {/* REPORT INACCURATE INFO MODAL */}
      {reportTarget && (
        <div
          className="fixed inset-0 z-[3000] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
          onClick={() => !submittingReport && setReportTarget(null)}
        >
          <form onSubmit={submitReport} className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 id="report-modal-title" className="font-display font-bold text-lg text-slate-900">
                Report Inaccurate Information
              </h2>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                aria-label="Close report dialog"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Reporting listing for <strong>{reportTarget.name}</strong>
              {selectedMed ? <> regarding <strong>{selectedMed.name}</strong></> : null}.
            </p>
            <div>
              <label htmlFor="report-reason" className="block text-sm font-semibold text-slate-700 mb-1.5">
                What looks inaccurate? *
              </label>
              <select
                id="report-reason"
                value={reportReason}
                onChange={e => setReportReason(e.target.value as ReportReason)}
                className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm bg-white"
              >
                <option value="out_of_stock">Medicine was actually out of stock</option>
                <option value="wrong_price">Listed price did not match</option>
                <option value="wrong_hours">Pharmacy was closed / wrong hours</option>
                <option value="other">Other accuracy issue</option>
              </select>
            </div>
            <div>
              <label htmlFor="report-details" className="block text-sm font-semibold text-slate-700 mb-1.5">
                Additional details (optional)
              </label>
              <textarea
                id="report-details"
                rows={3}
                value={reportDetails}
                onChange={e => setReportDetails(e.target.value)}
                placeholder="Share what you observed so the pharmacy and admin team can fix it..."
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div className="flex gap-3 pt-1">
              <button type="button" onClick={() => setReportTarget(null)} className="flex-1 h-10 border border-slate-200 rounded-xl text-sm font-semibold text-slate-700">
                Cancel
              </button>
              <button type="submit" disabled={submittingReport} className="flex-1 h-10 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50">
                {submittingReport && <Loader2 size={14} className="animate-spin" />} Submit Report
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  )
}
