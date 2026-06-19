import Head from 'next/head'
import { useState, useEffect, useRef, useCallback } from 'react'
import dynamic from 'next/dynamic'
import { Search, MapPin, Clock, Phone, Navigation, CheckCircle, AlertCircle, XCircle, Pill, X, Sparkles, ShieldCheck } from 'lucide-react'
import { MEDICINES, PHARMACIES, generateInventory, calcDistance, CITY_CENTER, type Medicine, type Pharmacy, type InventoryItem, type StockStatus } from '../lib/data'
import clsx from 'clsx'

const MapView = dynamic(() => import('../components/MapView'), { ssr: false, loading: () => <div className="flex-1 bg-[#dcebe5] animate-pulse" /> })

type FilterType = 'all' | 'available' | 'low' | 'out'

interface PharmacyResult extends Pharmacy {
  inv: InventoryItem
  distance: number
}

const STATUS_CONFIG: Record<StockStatus, { label: string; color: string; bg: string; icon: React.ComponentType<any> }> = {
  available: { label: 'Available', color: 'text-emerald-700', bg: 'bg-emerald-50', icon: CheckCircle },
  low: { label: 'Low stock', color: 'text-amber-700', bg: 'bg-amber-50', icon: AlertCircle },
  out: { label: 'Out of stock', color: 'text-red-700', bg: 'bg-red-50', icon: XCircle },
}

const QUICK_PICKS = ['Amoxicillin', 'Paracetamol', 'Metformin', 'Insulin', 'Ibuprofen', 'Omeprazole']

export default function Home() {
  const [query, setQuery] = useState('')
  const [suggestions, setSuggestions] = useState<Medicine[]>([])
  const [showAC, setShowAC] = useState(false)
  const [selectedMed, setSelectedMed] = useState<Medicine | null>(null)
  const [results, setResults] = useState<PharmacyResult[]>([])
  const [filter, setFilter] = useState<FilterType>('all')
  const [selectedPharmId, setSelectedPharmId] = useState<number | null>(null)
  const [inventory] = useState(() => generateInventory())
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (query.length < 2) {
      setSuggestions([])
      setShowAC(false)
      return
    }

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

  const clearSearch = () => {
    setQuery('')
    setSelectedMed(null)
    setResults([])
    setShowAC(false)
    setSelectedPharmId(null)
    inputRef.current?.focus()
  }

  const filteredResults = results.filter(r => (filter === 'all' ? true : r.inv.status === filter))
  const availableCount = results.filter(r => r.inv.status === 'available').length

  const isOpen = (hours: string) => {
    if (hours === '24 hours') return true
    const now = new Date()
    const h = now.getHours()
    const m = hours.match(/(\d+)am.*?(\d+)pm/)
    if (!m) return true
    return h >= parseInt(m[1]) && h < (parseInt(m[2]) + 12)
  }

  return (
    <>
      <Head>
        <title>MedMap - Find Medicines in Addis Ababa</title>
      </Head>

      <div className="min-h-screen flex flex-col overflow-hidden">
        <header className="px-4 lg:px-6 h-[72px] flex items-center gap-4 flex-shrink-0 z-50 border-b border-white/60 bg-[var(--surface)] backdrop-blur-xl shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
          <a href="/" className="flex items-center gap-3 flex-shrink-0">
            <div className="w-10 h-10 rounded-2xl bg-[linear-gradient(135deg,var(--brand),var(--brand-mid))] flex items-center justify-center shadow-lg shadow-emerald-900/10">
              <Pill size={18} className="text-white" />
            </div>
            <div className="hidden sm:block">
              <div className="font-display font-extrabold text-lg tracking-tight text-slate-900">MedMap</div>
              <div className="text-[11px] text-slate-500">Live medicine availability</div>
            </div>
          </a>

          <div className="flex-1 max-w-2xl relative">
            <div className="relative">
              <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                ref={inputRef}
                value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && suggestions[0]) doSearch(suggestions[0]) }}
                onFocus={() => suggestions.length > 0 && setShowAC(true)}
                placeholder="Search a medicine, brand name, or generic"
                className="w-full h-12 pl-11 pr-10 rounded-2xl border border-slate-200 bg-white/85 text-sm shadow-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
              />
              {query && (
                <button onClick={clearSearch} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700">
                  <X size={15} />
                </button>
              )}
            </div>

            {showAC && (
              <div className="absolute top-[54px] left-0 right-0 bg-white border border-slate-200 rounded-2xl shadow-2xl shadow-slate-900/10 z-[2000] overflow-hidden">
                {suggestions.map(m => (
                  <button key={m.id} onClick={() => doSearch(m)} className="w-full px-4 py-3 flex items-center gap-3 hover:bg-emerald-50 transition-colors text-left border-b border-slate-100 last:border-b-0">
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">{m.name}</div>
                      <div className="text-xs text-slate-500">{m.category}</div>
                    </div>
                    {m.requires_rx && (
                      <span className="text-[10px] bg-orange-50 text-orange-700 border border-orange-200 px-2 py-1 rounded-full font-semibold flex-shrink-0">Rx</span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="hidden xl:flex items-center gap-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5 px-3 h-9 rounded-full bg-white border border-slate-200 shadow-sm">
              <ShieldCheck size={14} className="text-emerald-600" />
              Verified listings
            </span>
          </div>
        </header>

        <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-[420px_1fr]">
          <aside className="min-h-0 flex flex-col bg-[rgba(255,255,255,0.72)] backdrop-blur-xl border-r border-white/70 shadow-[12px_0_40px_rgba(15,23,42,0.05)]">
            <div className="p-5 border-b border-slate-200/70">
              {selectedMed ? (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold mb-3">
                        <Sparkles size={12} />
                        Live results
                      </div>
                      <h1 className="font-display font-extrabold text-2xl text-slate-900 tracking-tight">{selectedMed.name}</h1>
                      <p className="mt-2 text-sm text-slate-600 leading-relaxed">{selectedMed.description}</p>
                    </div>
                    {selectedMed.requires_rx && <span className="text-[10px] bg-orange-50 text-orange-700 border border-orange-200 px-2 py-1 rounded-full font-semibold flex-shrink-0">Rx required</span>}
                  </div>

                  <div className="grid grid-cols-2 gap-3 mt-5">
                    <div className="rounded-2xl bg-white border border-slate-200 p-3 shadow-sm">
                      <div className="text-[11px] uppercase tracking-wide text-slate-500">Available</div>
                      <div className="mt-1 text-2xl font-extrabold text-slate-900">{availableCount}</div>
                    </div>
                    <div className="rounded-2xl bg-white border border-slate-200 p-3 shadow-sm">
                      <div className="text-[11px] uppercase tracking-wide text-slate-500">Total active</div>
                      <div className="mt-1 text-2xl font-extrabold text-slate-900">{results.length}</div>
                    </div>
                  </div>

                  <div className="flex gap-2 flex-wrap mt-4">
                    {(['all', 'available', 'low', 'out'] as FilterType[]).map(f => (
                      <button
                        key={f}
                        onClick={() => setFilter(f)}
                        className={clsx(
                          'h-9 px-4 rounded-full text-xs font-semibold border transition-all',
                          filter === f
                            ? 'border-emerald-600 bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                            : 'border-slate-200 text-slate-600 bg-white hover:border-emerald-300 hover:text-emerald-700'
                        )}
                      >
                        {f === 'all' ? 'All' : STATUS_CONFIG[f].label}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                    <MapPin size={12} />
                    Addis Ababa coverage
                  </div>
                  <div>
                    <h1 className="font-display font-extrabold text-3xl text-slate-900 tracking-tight">Find medicines near you without the clutter</h1>
                    <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                      Search a medicine to see nearby pharmacies, stock levels, estimated prices, and directions in one calm view.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-white border border-slate-200 p-3 shadow-sm">
                      <div className="text-[11px] uppercase tracking-wide text-slate-500">Active pharmacies</div>
                      <div className="mt-1 text-2xl font-extrabold text-slate-900">{PHARMACIES.filter(p => p.status === 'active').length}</div>
                    </div>
                    <div className="rounded-2xl bg-white border border-slate-200 p-3 shadow-sm">
                      <div className="text-[11px] uppercase tracking-wide text-slate-500">Medicines</div>
                      <div className="mt-1 text-2xl font-extrabold text-slate-900">{MEDICINES.length}</div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-4">
              {selectedMed ? (
                filteredResults.length === 0 ? (
                  <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center px-6">
                    <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center">
                      <XCircle size={24} className="text-slate-400" />
                    </div>
                    <p className="mt-4 font-semibold text-slate-900">No pharmacies match this filter</p>
                    <p className="text-sm text-slate-500 mt-1">Try switching to a different stock status.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredResults.map(p => {
                      const sc = STATUS_CONFIG[p.inv.status]
                      const open = isOpen(p.hours)

                      return (
                        <button
                          key={p.id}
                          id={`card-${p.id}`}
                          onClick={() => setSelectedPharmId(p.id)}
                          className={clsx(
                            'w-full text-left rounded-3xl p-4 border transition-all bg-white/90 hover:-translate-y-0.5 hover:shadow-lg',
                            selectedPharmId === p.id
                              ? 'border-emerald-500 shadow-lg shadow-emerald-900/10 ring-4 ring-emerald-100'
                              : 'border-slate-200'
                          )}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="font-display font-bold text-base text-slate-900 truncate">{p.name}</h3>
                                {p.verified && <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700"><CheckCircle size={11} /> Verified</span>}
                              </div>
                              <p className="text-xs text-slate-500 mt-1">{p.area} · {p.distance} km away</p>
                            </div>
                            <span className={clsx('text-[11px] font-semibold px-2.5 py-1.5 rounded-full flex-shrink-0', sc.bg, sc.color)}>
                              {sc.label}
                            </span>
                          </div>

                          <div className="mt-4 grid gap-2 text-xs text-slate-600">
                            <div className="flex items-center gap-2">
                              <Clock size={12} className="text-slate-400" />
                              <span className={open ? 'text-emerald-600 font-medium' : 'text-red-500 font-medium'}>
                                {open ? 'Open now' : 'Closed'}
                              </span>
                              <span className="text-slate-400">· {p.hours}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <MapPin size={12} className="text-slate-400" />
                              <span className="truncate">{p.address}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-900">ETB {p.inv.price}</span>
                              <span>per unit</span>
                            </div>
                          </div>

                          <div className="mt-4 flex gap-2">
                            <a
                              href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={e => e.stopPropagation()}
                              className="flex-1 h-9 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[linear-gradient(135deg,var(--brand),var(--brand-mid))] text-white text-xs font-semibold shadow-sm shadow-emerald-900/10"
                            >
                              <Navigation size={12} /> Directions
                            </a>
                            <a
                              href={`tel:${p.phone}`}
                              onClick={e => e.stopPropagation()}
                              className="flex-1 h-9 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-slate-600 text-xs font-semibold"
                            >
                              <Phone size={12} /> Call
                            </a>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                )
              ) : (
                <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-6">
                  <div className="w-16 h-16 rounded-[1.5rem] bg-[linear-gradient(135deg,rgba(14,122,95,0.12),rgba(31,173,134,0.18))] flex items-center justify-center">
                    <MapPin size={28} className="text-emerald-700" />
                  </div>
                  <p className="mt-5 font-display font-bold text-slate-900 text-lg">Search a medicine to start</p>
                  <p className="text-sm text-slate-500 mt-2 leading-relaxed max-w-sm">
                    The map will highlight pharmacies that carry it and sort them by distance.
                  </p>
                  <div className="flex flex-wrap gap-2 justify-center mt-5">
                    {QUICK_PICKS.map(name => (
                      <button
                        key={name}
                        onClick={() => {
                          const med = MEDICINES.find(m => m.generic === name || m.name.includes(name))
                          if (med) doSearch(med)
                        }}
                        className="h-9 px-3.5 rounded-full border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:border-emerald-300 hover:text-emerald-700 hover:bg-emerald-50 transition-all"
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>

          <div className="relative min-h-[420px] xl:min-h-0">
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
              <div className="absolute inset-0 pointer-events-none flex items-start justify-center p-6">
                <div className="pointer-events-none rounded-3xl border border-white/70 bg-white/80 backdrop-blur-xl shadow-xl shadow-slate-900/10 px-4 py-3 text-center">
                  <div className="text-[11px] uppercase tracking-[0.2em] text-slate-500">Addis Ababa</div>
                  <div className="mt-1 text-sm font-semibold text-slate-800">A cleaner map experience starts here</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
