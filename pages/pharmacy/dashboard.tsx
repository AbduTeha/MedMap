import Head from 'next/head'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/router'
import {
  Pill, Package, Plus, Pencil, Trash2, Search, LogOut,
  CheckCircle, AlertCircle, XCircle, ChevronDown, Save,
  BarChart3, Clock, X, Loader2
} from 'lucide-react'
import toast from 'react-hot-toast'
import clsx from 'clsx'
import { MEDICINES, PHARMACIES, generateInventory, CATEGORIES, type Medicine, type Pharmacy, type InventoryItem, type StockStatus } from '../../lib/data'

type Tab = 'inventory' | 'analytics'

const STATUS_CONFIG = {
  available: { label: 'Available',    color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200', dot: 'bg-emerald-500' },
  low:       { label: 'Low Stock',    color: 'text-amber-700',   bg: 'bg-amber-50',   border: 'border-amber-200',   dot: 'bg-amber-500' },
  out:       { label: 'Out of Stock', color: 'text-red-700',     bg: 'bg-red-50',     border: 'border-red-200',     dot: 'bg-red-500' },
}

interface EditRow {
  medicine_id: number
  status: StockStatus
  price: number
}

interface AddMedForm {
  medicine_id: number
  status: StockStatus
  price: number
}

export default function PharmacyDashboard() {
  const router = useRouter()
  const [pharmacy, setPharmacy] = useState<Pharmacy | null>(null)
  const [inventory, setInventory] = useState<Record<number, InventoryItem>>({})
  const [tab, setTab] = useState<Tab>('inventory')
  const [search, setSearch] = useState('')
  const [filterCat, setFilterCat] = useState('All')
  const [filterStatus, setFilterStatus] = useState<StockStatus | 'all'>('all')
  const [editRow, setEditRow] = useState<EditRow | null>(null)
  const [showAddModal, setShowAddModal] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<number | null>(null)
  const [addForm, setAddForm] = useState<AddMedForm>({ medicine_id: 0, status: 'available', price: 100 })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const pid = parseInt(localStorage.getItem('medmap_pharmacy_id') || '0')
    if (!pid) { router.push('/pharmacy/login'); return }
    const pharm = PHARMACIES.find(p => p.id === pid)
    if (!pharm) { router.push('/pharmacy/login'); return }
    setPharmacy(pharm)
    const allInv = generateInventory()
    setInventory(allInv[pid])
  }, [router])

  const inventoryList = Object.entries(inventory).map(([mid, inv]) => {
    const med = MEDICINES.find(m => m.id === parseInt(mid))
    return med ? { ...inv, medicine: med } : null
  }).filter(Boolean) as (InventoryItem & { medicine: Medicine })[]

  const filtered = inventoryList
    .filter(item => {
      const q = search.toLowerCase()
      const matchSearch = !q || item.medicine.name.toLowerCase().includes(q) || item.medicine.generic.toLowerCase().includes(q)
      const matchCat = filterCat === 'All' || item.medicine.category === filterCat
      const matchStatus = filterStatus === 'all' || item.status === filterStatus
      return matchSearch && matchCat && matchStatus
    })
    .sort((a, b) => a.medicine.name.localeCompare(b.medicine.name))

  const stats = {
    total: inventoryList.length,
    available: inventoryList.filter(i => i.status === 'available').length,
    low: inventoryList.filter(i => i.status === 'low').length,
    out: inventoryList.filter(i => i.status === 'out').length,
  }

  const handleSaveEdit = async () => {
    if (!editRow) return
    setSaving(true)
    await new Promise(r => setTimeout(r, 600))
    setInventory(prev => ({
      ...prev,
      [editRow.medicine_id]: {
        ...prev[editRow.medicine_id],
        status: editRow.status,
        price: editRow.price,
        updated_at: new Date().toISOString(),
      }
    }))
    setSaving(false)
    setEditRow(null)
    toast.success('Inventory updated!')
  }

  const handleDelete = (mid: number) => {
    setInventory(prev => { const n = { ...prev }; delete n[mid]; return n })
    setShowDeleteConfirm(null)
    toast.success('Medicine removed from your inventory')
  }

  const handleAdd = () => {
    if (!addForm.medicine_id) { toast.error('Select a medicine'); return }
    if (inventory[addForm.medicine_id]) { toast.error('Medicine already in inventory'); return }
    setInventory(prev => ({
      ...prev,
      [addForm.medicine_id]: {
        pharmacy_id: pharmacy!.id,
        medicine_id: addForm.medicine_id,
        status: addForm.status,
        price: addForm.price,
        updated_at: new Date().toISOString(),
      }
    }))
    setShowAddModal(false)
    setAddForm({ medicine_id: 0, status: 'available', price: 100 })
    toast.success('Medicine added to inventory!')
  }

  const availableMedicines = MEDICINES.filter(m => !inventory[m.id])

  const logout = () => {
    localStorage.removeItem('medmap_pharmacy_email')
    localStorage.removeItem('medmap_pharmacy_id')
    router.push('/pharmacy/login')
  }

  if (!pharmacy) return <div className="min-h-screen bg-gray-50 flex items-center justify-center"><Loader2 size={24} className="animate-spin text-brand" /></div>

  return (
    <>
      <Head><title>{pharmacy.name} — MedMap Dashboard</title></Head>
      <div className="min-h-screen bg-gray-50 flex flex-col">

        {/* HEADER */}
        <header className="bg-white border-b border-gray-200 px-6 h-16 flex items-center gap-4 sticky top-0 z-40">
          <a href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-brand rounded-lg flex items-center justify-center">
              <Pill size={15} className="text-white" />
            </div>
            <span className="font-display font-bold text-brand hidden sm:block">MedMap</span>
          </a>
          <div className="h-6 w-px bg-gray-200" />
          <div>
            <span className="font-display font-semibold text-sm text-gray-900">{pharmacy.name}</span>
            {pharmacy.verified && <span className="ml-2 text-xs text-brand">✓ Verified</span>}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <a href="/" className="h-8 px-3 rounded-lg text-xs font-medium text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-colors hidden sm:flex items-center">
              View on Map
            </a>
            <button onClick={logout} className="h-8 px-3 rounded-lg text-xs font-medium text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors flex items-center gap-1.5">
              <LogOut size={13} /> Logout
            </button>
          </div>
        </header>

        <div className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-6 space-y-6">

          {/* STATS */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Total Medicines', value: stats.total, color: 'text-gray-900', bg: 'bg-white' },
              { label: 'Available',       value: stats.available, color: 'text-emerald-700', bg: 'bg-emerald-50' },
              { label: 'Low Stock',       value: stats.low,       color: 'text-amber-700',   bg: 'bg-amber-50' },
              { label: 'Out of Stock',    value: stats.out,       color: 'text-red-700',     bg: 'bg-red-50' },
            ].map(s => (
              <div key={s.label} className={clsx('rounded-xl border border-gray-200 p-4', s.bg)}>
                <p className="text-xs text-gray-500 mb-1">{s.label}</p>
                <p className={clsx('font-display font-bold text-2xl', s.color)}>{s.value}</p>
              </div>
            ))}
          </div>

          {/* TABS */}
          <div className="flex items-center gap-1 border-b border-gray-200">
            {(['inventory', 'analytics'] as Tab[]).map(t => (
              <button key={t} onClick={() => setTab(t)}
                className={clsx('h-10 px-4 text-sm font-medium capitalize border-b-2 transition-colors -mb-px',
                  tab === t ? 'border-brand text-brand' : 'border-transparent text-gray-500 hover:text-gray-700')}>
                {t === 'inventory' ? <><Package size={14} className="inline mr-1.5" />Inventory</> : <><BarChart3 size={14} className="inline mr-1.5" />Analytics</>}
              </button>
            ))}
          </div>

          {tab === 'inventory' && (
            <div className="space-y-4">
              {/* Toolbar */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[200px]">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search medicines..."
                    className="w-full h-9 pl-9 pr-4 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand bg-white transition-colors" />
                </div>
                <select value={filterCat} onChange={e => setFilterCat(e.target.value)}
                  className="h-9 px-3 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:border-brand">
                  <option value="All">All Categories</option>
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <select value={filterStatus} onChange={e => setFilterStatus(e.target.value as StockStatus | 'all')}
                  className="h-9 px-3 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:border-brand">
                  <option value="all">All Status</option>
                  <option value="available">Available</option>
                  <option value="low">Low Stock</option>
                  <option value="out">Out of Stock</option>
                </select>
                <button onClick={() => setShowAddModal(true)}
                  className="h-9 px-4 bg-brand text-white rounded-xl text-sm font-semibold flex items-center gap-1.5 hover:bg-brand-dark transition-colors ml-auto">
                  <Plus size={15} /> Add Medicine
                </button>
              </div>

              {/* Table */}
              <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 bg-gray-50">
                      <th className="text-left px-4 py-3 font-semibold text-xs text-gray-500 uppercase tracking-wide">Medicine</th>
                      <th className="text-left px-4 py-3 font-semibold text-xs text-gray-500 uppercase tracking-wide hidden md:table-cell">Category</th>
                      <th className="text-left px-4 py-3 font-semibold text-xs text-gray-500 uppercase tracking-wide">Status</th>
                      <th className="text-left px-4 py-3 font-semibold text-xs text-gray-500 uppercase tracking-wide">Price (ETB)</th>
                      <th className="text-left px-4 py-3 font-semibold text-xs text-gray-500 uppercase tracking-wide hidden lg:table-cell">Last Updated</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.length === 0 ? (
                      <tr><td colSpan={6} className="text-center py-12 text-sm text-gray-400">No medicines match your filters</td></tr>
                    ) : filtered.map(item => {
                      const isEditing = editRow?.medicine_id === item.medicine_id
                      const sc = STATUS_CONFIG[item.status]
                      return (
                        <tr key={item.medicine_id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors">
                          <td className="px-4 py-3">
                            <div className="font-medium text-gray-900">{item.medicine.name}</div>
                            {item.medicine.requires_rx && <span className="text-[10px] bg-orange-50 text-orange-700 px-1.5 py-0.5 rounded font-medium">Rx</span>}
                          </td>
                          <td className="px-4 py-3 text-gray-500 text-xs hidden md:table-cell">{item.medicine.category}</td>
                          <td className="px-4 py-3">
                            {isEditing ? (
                              <select value={editRow.status} onChange={e => setEditRow(r => r ? { ...r, status: e.target.value as StockStatus } : r)}
                                className="h-8 px-2 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-brand">
                                <option value="available">Available</option>
                                <option value="low">Low Stock</option>
                                <option value="out">Out of Stock</option>
                              </select>
                            ) : (
                              <span className={clsx('text-xs font-semibold px-2.5 py-1 rounded-lg', sc.bg, sc.color)}>
                                <span className={clsx('w-1.5 h-1.5 rounded-full inline-block mr-1.5', sc.dot)} />
                                {sc.label}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {isEditing ? (
                              <input type="number" min={1} max={9999} value={editRow.price}
                                onChange={e => setEditRow(r => r ? { ...r, price: parseInt(e.target.value) || r.price } : r)}
                                className="h-8 w-24 px-2 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-brand" />
                            ) : (
                              <span className="font-medium text-gray-700">{item.price}</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-gray-400 hidden lg:table-cell">
                            {new Date(item.updated_at).toLocaleString('en-ET', { dateStyle: 'short', timeStyle: 'short' })}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1">
                              {isEditing ? (
                                <>
                                  <button onClick={handleSaveEdit} disabled={saving}
                                    className="h-7 px-3 bg-brand text-white rounded-lg text-xs font-semibold flex items-center gap-1 hover:bg-brand-dark transition-colors">
                                    {saving ? <Loader2 size={11} className="animate-spin" /> : <Save size={11} />} Save
                                  </button>
                                  <button onClick={() => setEditRow(null)} className="h-7 px-2 border border-gray-200 rounded-lg text-xs text-gray-500 hover:bg-gray-100 transition-colors">
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button onClick={() => setEditRow({ medicine_id: item.medicine_id, status: item.status, price: item.price })}
                                    className="h-7 w-7 flex items-center justify-center rounded-lg text-gray-400 hover:text-brand hover:bg-brand-light transition-colors">
                                    <Pencil size={13} />
                                  </button>
                                  <button onClick={() => setShowDeleteConfirm(item.medicine_id)}
                                    className="h-7 w-7 flex items-center justify-center rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors">
                                    <Trash2 size={13} />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'analytics' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white border border-gray-200 rounded-xl p-5">
                <h3 className="font-display font-semibold text-sm text-gray-700 mb-4">Stock Status Breakdown</h3>
                <div className="space-y-3">
                  {[
                    { label: 'Available', value: stats.available, color: 'bg-emerald-500', max: stats.total },
                    { label: 'Low Stock', value: stats.low,       color: 'bg-amber-500',   max: stats.total },
                    { label: 'Out of Stock', value: stats.out,    color: 'bg-red-500',     max: stats.total },
                  ].map(s => (
                    <div key={s.label}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-gray-600">{s.label}</span>
                        <span className="font-semibold text-gray-900">{s.value} ({Math.round(s.value / stats.total * 100)}%)</span>
                      </div>
                      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div className={clsx('h-full rounded-full transition-all', s.color)} style={{ width: `${s.value / s.max * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="bg-white border border-gray-200 rounded-xl p-5">
                <h3 className="font-display font-semibold text-sm text-gray-700 mb-4">By Category</h3>
                <div className="space-y-2">
                  {CATEGORIES.map(cat => {
                    const catItems = inventoryList.filter(i => i.medicine.category === cat)
                    const avail = catItems.filter(i => i.status === 'available').length
                    return (
                      <div key={cat} className="flex items-center justify-between text-xs">
                        <span className="text-gray-600">{cat}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-gray-400">{catItems.length} items</span>
                          <span className="text-emerald-600 font-medium">{avail} available</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
              <div className="bg-white border border-gray-200 rounded-xl p-5 sm:col-span-2">
                <h3 className="font-display font-semibold text-sm text-gray-700 mb-1">Pharmacy Details</h3>
                <p className="text-xs text-gray-400 mb-4">Your public profile on MedMap</p>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  {[
                    ['Pharmacy Name', pharmacy.name],
                    ['Area', pharmacy.area],
                    ['Phone', pharmacy.phone],
                    ['Hours', pharmacy.hours],
                    ['Address', pharmacy.address],
                    ['EFDA License', pharmacy.license_number],
                    ['Status', pharmacy.status],
                    ['Verified', pharmacy.verified ? 'Yes ✓' : 'Pending'],
                  ].map(([k, v]) => (
                    <div key={k} className="bg-gray-50 rounded-lg p-3">
                      <p className="text-xs text-gray-400 mb-0.5">{k}</p>
                      <p className="font-medium text-gray-800 text-xs">{v}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ADD MEDICINE MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setShowAddModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display font-bold text-lg text-gray-900">Add Medicine</h2>
              <button onClick={() => setShowAddModal(false)} className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100"><X size={16} /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Medicine *</label>
                <select value={addForm.medicine_id} onChange={e => setAddForm(f => ({ ...f, medicine_id: parseInt(e.target.value) }))}
                  className="w-full h-10 px-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand bg-white">
                  <option value={0}>Select a medicine...</option>
                  {availableMedicines.map(m => <option key={m.id} value={m.id}>{m.name} ({m.category})</option>)}
                </select>
                {availableMedicines.length === 0 && <p className="text-xs text-gray-400 mt-1">All medicines are already in your inventory</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Initial Stock Status</label>
                <select value={addForm.status} onChange={e => setAddForm(f => ({ ...f, status: e.target.value as StockStatus }))}
                  className="w-full h-10 px-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand bg-white">
                  <option value="available">Available</option>
                  <option value="low">Low Stock</option>
                  <option value="out">Out of Stock</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Price (ETB)</label>
                <input type="number" min={1} value={addForm.price} onChange={e => setAddForm(f => ({ ...f, price: parseInt(e.target.value) || 0 }))}
                  className="w-full h-10 px-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand" />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowAddModal(false)} className="flex-1 h-10 border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">Cancel</button>
              <button onClick={handleAdd} className="flex-1 h-10 bg-brand text-white rounded-xl text-sm font-semibold hover:bg-brand-dark transition-colors">Add Medicine</button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRM */}
      {showDeleteConfirm !== null && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setShowDeleteConfirm(null)}>
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 text-center" onClick={e => e.stopPropagation()}>
            <div className="w-12 h-12 bg-red-50 rounded-xl flex items-center justify-center mx-auto mb-4">
              <Trash2 size={22} className="text-red-500" />
            </div>
            <h3 className="font-display font-bold text-gray-900 mb-2">Remove Medicine?</h3>
            <p className="text-sm text-gray-500 mb-6">This medicine will be removed from your public inventory and will no longer appear in search results for your pharmacy.</p>
            <div className="flex gap-3">
              <button onClick={() => setShowDeleteConfirm(null)} className="flex-1 h-10 border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">Cancel</button>
              <button onClick={() => handleDelete(showDeleteConfirm)} className="flex-1 h-10 bg-red-500 text-white rounded-xl text-sm font-semibold hover:bg-red-600 transition-colors">Remove</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
