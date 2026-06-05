import Head from 'next/head'
import { useState, useEffect, useRef, useCallback } from 'react'
import dynamic from 'next/dynamic'
import { Search, MapPin, Clock, Phone, Navigation, CheckCircle, AlertCircle, XCircle, ChevronDown, Pill, Menu, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { MEDICINES, PHARMACIES, generateInventory, calcDistance, CITY_CENTER, type Medicine, type Pharmacy, type InventoryItem, type StockStatus } from '../lib/data'
import clsx from 'clsx'

const MapView = dynamic(() => import('../components/MapView'), { ssr: false, loading: () => <div className="flex-1 bg-gray-100 animate-pulse" /> })

type FilterType = 'all' | 'available' | 'low' | 'out'

interface PharmacyResult extends Pharmacy {
  inv: InventoryItem
  distance: number
}

const STATUS_CONFIG: Record<StockStatus, { label: string; color: string; bg: string; icon: React.ComponentType<any> }> = {
  available: { label: 'Available',    color: 'text-emerald-700', bg: 'bg-emerald-50',  icon: CheckCircle },
  low:       { label: 'Low Stock',    color: 'text-amber-700',   bg: 'bg-amber-50',    icon: AlertCircle },
  out:       { label: 'Out of Stock', color: 'text-red-700',     bg: 'bg-red-50',      icon: XCircle },
}

export default function Home() {
  const [query, setQuery] = useState('')
  const [suggestions, setSuggestions] = useState<Medicine[]>([])
  const [showAC, setShowAC] = useState(false)
  const [selectedMed, setSelectedMed] = useState<Medicine | null>(null)
  const [results, setResults] = useState<PharmacyResult[]>([])
  const [filter, setFilter] = useState<FilterType>('all')
  const [selectedPharmId, setSelectedPharmId] = useState<number | null>(null)
  const [inventory] = useState(() => generateInventory())
  const [mapCenter, setMapCenter] = useState(CITY_CENTER)
  const inputRef = useRef<HTMLInputElement>(null)

  // Autocomplete
  useEffect(() => {
    if (query.length < 2) { setSuggestions([]); setShowAC(false); return }
    const q = query.toLowerCase()
    const matches = MEDICINES.filter(m => m.name.toLowerCase().includes(q) || m.generic.toLowerCase().includes(q)).slice(0, 7)
    setSuggestions(matches)
    setShowAC(matches.length > 0)
  }, [query])

  const doSearch = useCallback((med: Medicine) => {
    setSelectedMed(med)
    setQuery(med.name)
    setShowAC(false)
    setFilter('all')
    setSelectedPharmId(null)
    const pharmResults: PharmacyResult[] = PHARMACIES
      .filter(p => p.status === 'active')
      .map(p => ({
        ...p,
        inv: inventory[p.id][med.id],
        distance: calcDistance(CITY_CENTER.lat, CITY_CENTER.lng, p.lat, p.lng),
      }))
      .sort((a, b) => a.distance - b.distance)
    setResults(pharmResults)
  }, [inventory])

  const quickSearch = (name: string) => {
    const med = MEDICINES.find(m => m.generic === name || m.name.includes(name))
    if (med) doSearch(med)
  }

  const clearSearch = () => {
    setQuery(''); setSelectedMed(null); setResults([]); setShowAC(false); setSelectedPharmId(null)
  }

  const filteredResults = results.filter(r => {
    if (filter === 'all') return true
    return r.inv.status === filter
  })

  const availableCount = results.filter(r => r.inv.status === 'available').length

  const isOpen = (hours: string) => {
    if (hours === '24 hours') return true
    const now = new Date(); const h = now.getHours()
    const m = hours.match(/(\d+)am.*?(\d+)pm/)
    if (!m) return true
    return h >= parseInt(m[1]) && h < (parseInt(m[2]) + 12)
  }

  return (
    <>
      <Head><title>MedMap — Find Medicines in Addis Ababa</title></Head>
      <div className="h-screen flex flex-col overflow-hidden">

        {/* TOPBAR */}
        <header className="bg-white border-b border-gray-200 px-4 h-[60px] flex items-center gap-3 flex-shrink-0 z-50">
          <a href="/" className="flex items-center gap-2 flex-shrink-0">
            <div className="w-8 h-8 bg-brand rounded-lg flex items-center justify-center">
              <Pill size={16} className="text-white" />
            </div>
            <span className="font-display font-bold text-lg text-brand hidden sm:block">MedMap</span>
          </a>

          {/* Search */}
          <div className="flex-1 max-w-xl relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              ref={inputRef}
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && suggestions[0]) doSearch(suggestions[0]) }}
              onFocus={() => suggestions.length > 0 && setShowAC(true)}
              placeholder="Search medicine (e.g. Amoxicillin, Paracetamol...)"
              className="w-full h-10 pl-9 pr-9 border border-gray-200 rounded-xl text-sm bg-gray-50 focus:bg-white focus:border-brand focus:outline-none transition-colors"
            />
            {query && (
              <button onClick={clearSearch} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                <X size={14} />
              </button>
            )}
            {/* Autocomplete */}
            {showAC && (
              <div className="absolute top-12 left-0 right-0 bg-white border border-gray-200 rounded-xl shadow-lg z-[2000] overflow-hidden">
                {suggestions.map(m => (
                  <button key={m.id} onClick={() => doSearch(m)} className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-brand-light transition-colors text-left">
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-gray-900 truncate">{m.name}</div>
                      <div className="text-xs text-gray-500">{m.category}</div>
                    </div>
                    {m.requires_rx && <span className="text-[10px] bg-orange-50 text-orange-700 border border-orange-200 px-2 py-0.5 rounded font-medium flex-shrink-0">Rx Required</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <a href="/pharmacy/login" className="hidden sm:flex items-center gap-1.5 h-9 px-4 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:border-brand hover:text-brand transition-colors">
              Pharmacy Login
            </a>
            <a href="/admin/login" className="hidden sm:flex items-center gap-1.5 h-9 px-4 rounded-xl bg-brand text-white text-sm font-medium hover:bg-brand-dark transition-colors">
              Admin
            </a>
          </div>
        </header>

        {/* MAIN */}
        <div className="flex-1 flex overflow-hidden">

          {/* SIDEBAR */}
          <aside className="w-[340px] xl:w-[380px] flex-shrink-0 bg-white border-r border-gray-200 flex flex-col overflow-hidden">

            {selectedMed ? (
              <>
                {/* Result header */}
                <div className="px-4 pt-4 pb-3 border-b border-gray-100 flex-shrink-0">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <h2 className="font-display font-semibold text-sm text-gray-900">{selectedMed.name}</h2>
                      <p className="text-xs text-gray-500 mt-0.5">{selectedMed.description}</p>
                    </div>
                    {selectedMed.requires_rx && (
                      <span className="text-[10px] bg-orange-50 text-orange-700 border border-orange-200 px-2 py-1 rounded-lg font-semibold flex-shrink-0">Rx Required</span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 mb-3">
                    Found at <span className="font-semibold text-gray-800">{availableCount}</span> of {results.length} active pharmacies
                  </p>
                  {/* Filters */}
                  <div className="flex gap-1.5 flex-wrap">
                    {(['all', 'available', 'low', 'out'] as FilterType[]).map(f => (
                      <button
                        key={f}
                        onClick={() => setFilter(f)}
                        className={clsx(
                          'h-7 px-3 rounded-lg text-xs font-medium border transition-all',
                          filter === f
                            ? 'border-brand bg-brand-light text-brand'
                            : 'border-gray-200 text-gray-500 hover:border-gray-300'
                        )}
                      >
                        {f === 'all' ? 'All' : f === 'available' ? '● Available' : f === 'low' ? '● Low Stock' : '● Out of Stock'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Pharmacy list */}
                <div className="flex-1 overflow-y-auto p-3 space-y-2">
                  {filteredResults.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-40 text-center gap-2">
                      <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center">
                        <XCircle size={20} className="text-gray-400" />
                      </div>
                      <p className="text-sm text-gray-500">No pharmacies match this filter.</p>
                    </div>
                  ) : filteredResults.map(p => {
                    const sc = STATUS_CONFIG[p.inv.status]
                    const open = isOpen(p.hours)
                    return (
                      <div
                        key={p.id}
                        id={`card-${p.id}`}
                        onClick={() => setSelectedPharmId(p.id)}
                        className={clsx(
                          'border rounded-xl p-3.5 cursor-pointer transition-all',
                          selectedPharmId === p.id
                            ? 'border-brand border-2 shadow-sm shadow-brand/10'
                            : 'border-gray-200 hover:border-brand/50 hover:shadow-sm'
                        )}
                      >
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div>
                            <h3 className="font-display font-semibold text-sm text-gray-900 leading-tight">{p.name}</h3>
                            {p.verified && (
                              <span className="text-[11px] text-brand flex items-center gap-1 mt-0.5">
                                <CheckCircle size={10} /> Verified
                              </span>
                            )}
                          </div>
                          <span className={clsx('text-[11px] font-semibold px-2 py-1 rounded-lg flex-shrink-0', sc.bg, sc.color)}>
                            {sc.label}
                          </span>
                        </div>
                        <div className="space-y-1.5 mb-3">
                          <div className="flex items-center gap-1.5 text-xs text-gray-500">
                            <MapPin size={11} />
                            <span>{p.area}</span>
                            <span className="font-semibold text-brand ml-1">{p.distance} km</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-xs">
                            <Clock size={11} className="text-gray-400" />
                            <span className={open ? 'text-emerald-600 font-medium' : 'text-red-500 font-medium'}>
                              {open ? 'Open now' : 'Closed'}
                            </span>
                            <span className="text-gray-400">· {p.hours}</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-gray-500">
                            <span className="font-semibold text-gray-700">ETB {p.inv.price}</span>
                            <span>per unit</span>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <a
                            href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={e => e.stopPropagation()}
                            className="flex-1 h-8 flex items-center justify-center gap-1.5 bg-brand text-white text-xs font-semibold rounded-lg hover:bg-brand-dark transition-colors"
                          >
                            <Navigation size={11} /> Directions
                          </a>
                          <a
                            href={`tel:${p.phone}`}
                            onClick={e => e.stopPropagation()}
                            className="flex-1 h-8 flex items-center justify-center gap-1.5 border border-gray-200 text-gray-600 text-xs font-medium rounded-lg hover:border-brand hover:text-brand transition-colors"
                          >
                            <Phone size={11} /> {p.phone.split('-').slice(-1)[0]}
                          </a>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </>
            ) : (
              /* Empty state */
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-4">
                <div className="w-14 h-14 bg-brand-light rounded-2xl flex items-center justify-center">
                  <MapPin size={26} className="text-brand" />
                </div>
                <div>
                  <h2 className="font-display font-semibold text-gray-900 mb-1">Find medicines near you</h2>
                  <p className="text-sm text-gray-500 leading-relaxed">Search any medicine to see which pharmacies in Addis Ababa have it in stock right now.</p>
                </div>
                <div className="flex flex-wrap gap-2 justify-center mt-2">
                  {['Amoxicillin', 'Paracetamol', 'Metformin', 'Insulin', 'Ibuprofen', 'Omeprazole'].map(name => (
                    <button key={name} onClick={() => quickSearch(name)}
                      className="h-8 px-3 rounded-lg border border-gray-200 text-xs text-gray-600 hover:border-brand hover:text-brand hover:bg-brand-light transition-all">
                      {name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </aside>

          {/* MAP */}
          <div className="flex-1 relative">
            <MapView
              pharmacies={selectedMed ? PHARMACIES.filter(p => p.status === 'active') : []}
              inventory={inventory}
              selectedMedId={selectedMed?.id ?? null}
              selectedPharmId={selectedPharmId}
              onSelectPharm={id => {
                setSelectedPharmId(id)
                const card = document.getElementById(`card-${id}`)
                card?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
              }}
              center={CITY_CENTER}
            />
            {!selectedMed && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="bg-white/90 backdrop-blur-sm rounded-2xl px-6 py-4 text-center shadow-lg border border-gray-100">
                  <p className="font-display font-semibold text-gray-800 text-sm">Search a medicine to see pharmacies</p>
                  <p className="text-xs text-gray-500 mt-1">Map shows Addis Ababa</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
