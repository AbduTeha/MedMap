import Head from 'next/head'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/router'
import {
  Pill, Building2, Package, Users, CheckCircle, XCircle, Clock,
  Search, Pencil, Trash2, Plus, Eye, ShieldCheck, ShieldX,
  LogOut, BarChart3, AlertCircle, X, Save, Loader2, Phone, MapPin
} from 'lucide-react'
import toast from 'react-hot-toast'
import clsx from 'clsx'
import { MEDICINES, PHARMACIES, generateInventory, CATEGORIES, ADDIS_AREAS, type Medicine, type Pharmacy } from '../../lib/data'

type Tab = 'overview' | 'pharmacies' | 'medicines' | 'requests'

// Re-export ADDIS_AREAS from data.ts (add it if missing)
const AREAS = [
  'Bole','Kazanchis','Piassa','CMC','Gerji','Megenagna',
  'Lebu','Sarbet','Lideta','Kolfe','Yeka','Akaki','Nifas Silk',
  'Kirkos','Arada','Addis Ketema','4 Kilo','6 Kilo','Ayat',
]

export default function AdminDashboard() {
  const router = useRouter()
  const [tab, setTab] = useState<Tab>('overview')
  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([...PHARMACIES])
  const [medicines, setMedicines] = useState<Medicine[]>([...MEDICINES])
  const [searchPharm, setSearchPharm] = useState('')
  const [searchMed, setSearchMed] = useState('')
  const [editPharm, setEditPharm] = useState<Pharmacy | null>(null)
  const [editMed, setEditMed] = useState<Medicine | null>(null)
  const [showAddPharm, setShowAddPharm] = useState(false)
  const [showAddMed, setShowAddMed] = useState(false)
  const [deletePharm, setDeletePharm] = useState<number | null>(null)
  const [deleteMed, setDeleteMed] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)

  const [newPharm, setNewPharm] = useState<Partial<Pharmacy>>({
    name: '', area: '', phone: '', hours: '', address: '', license_number: '',
    owner_name: '', owner_email: '', verified: false, status: 'pending', lat: 9.02, lng: 38.77
  })
  const [newMed, setNewMed] = useState<Partial<Medicine>>({
    name: '', generic: '', category: '', requires_rx: false, description: ''
  })

  useEffect(() => {
    if (!localStorage.getItem('medmap_admin')) router.push('/admin/login')
  }, [router])

  const logout = () => { localStorage.removeItem('medmap_admin'); router.push('/admin/login') }

  const active   = pharmacies.filter(p => p.status === 'active')
  const pending  = pharmacies.filter(p => p.status === 'pending')
  const verified = pharmacies.filter(p => p.verified)

  const approvePharm = (id: number) => {
    setPharmacies(ps => ps.map(p => p.id === id ? { ...p, status: 'active', verified: true } : p))
    toast.success('Pharmacy approved and verified!')
  }
  const suspendPharm = (id: number) => {
    setPharmacies(ps => ps.map(p => p.id === id ? { ...p, status: 'suspended' } : p))
    toast.success('Pharmacy suspended')
  }
  const deletePharmacy = (id: number) => {
    setPharmacies(ps => ps.filter(p => p.id !== id))
    setDeletePharm(null)
    toast.success('Pharmacy deleted')
  }
  const deleteMedicine = (id: number) => {
    setMedicines(ms => ms.filter(m => m.id !== id))
    setDeleteMed(null)
    toast.success('Medicine deleted from master catalog')
  }

  const savePharmEdit = async () => {
    if (!editPharm) return
    setSaving(true); await new Promise(r => setTimeout(r, 500)); setSaving(false)
    setPharmacies(ps => ps.map(p => p.id === editPharm.id ? editPharm : p))
    setEditPharm(null); toast.success('Pharmacy updated!')
  }
  const saveMedEdit = async () => {
    if (!editMed) return
    setSaving(true); await new Promise(r => setTimeout(r, 500)); setSaving(false)
    setMedicines(ms => ms.map(m => m.id === editMed.id ? editMed : m))
    setEditMed(null); toast.success('Medicine updated!')
  }

  const addPharmacy = async () => {
    if (!newPharm.name || !newPharm.license_number) { toast.error('Name and license required'); return }
    const id = Math.max(...pharmacies.map(p => p.id)) + 1
    setPharmacies(ps => [...ps, { ...newPharm, id, created_at: new Date().toISOString() } as Pharmacy])
    setShowAddPharm(false)
    setNewPharm({ name:'',area:'',phone:'',hours:'',address:'',license_number:'',owner_name:'',owner_email:'',verified:false,status:'pending',lat:9.02,lng:38.77 })
    toast.success('Pharmacy added!')
  }
  const addMedicine = async () => {
    if (!newMed.name || !newMed.generic) { toast.error('Name and generic name required'); return }
    const id = Math.max(...medicines.map(m => m.id)) + 1
    setMedicines(ms => [...ms, { ...newMed, id } as Medicine])
    setShowAddMed(false)
    setNewMed({ name:'',generic:'',category:'',requires_rx:false,description:'' })
    toast.success('Medicine added to master catalog!')
  }

  const filteredPharm = pharmacies.filter(p => {
    const q = searchPharm.toLowerCase()
    return !q || p.name.toLowerCase().includes(q) || p.area.toLowerCase().includes(q) || p.owner_name.toLowerCase().includes(q)
  })
  const filteredMed = medicines.filter(m => {
    const q = searchMed.toLowerCase()
    return !q || m.name.toLowerCase().includes(q) || m.generic.toLowerCase().includes(q) || m.category.toLowerCase().includes(q)
  })

  const statusBadge = (status: string) => {
    const map: Record<string, string> = {
      active: 'bg-emerald-50 text-emerald-700',
      pending: 'bg-amber-50 text-amber-700',
      suspended: 'bg-red-50 text-red-700',
    }
    return map[status] || 'bg-gray-100 text-gray-600'
  }

  const TABS: { id: Tab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'overview',   label: 'Overview',   icon: <BarChart3 size={14} /> },
    { id: 'pharmacies', label: 'Pharmacies', icon: <Building2 size={14} />, badge: pending.length || undefined },
    { id: 'medicines',  label: 'Medicines',  icon: <Package size={14} /> },
    { id: 'requests',   label: 'Requests',   icon: <Clock size={14} />,    badge: pending.length || undefined },
  ]

  return (
    <>
      <Head><title>Admin Dashboard — MedMap</title></Head>
      <div className="min-h-screen bg-gray-50 flex flex-col">

        {/* HEADER */}
        <header className="bg-gray-900 px-6 h-16 flex items-center gap-4 sticky top-0 z-40">
          <a href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-brand rounded-lg flex items-center justify-center">
              <Pill size={15} className="text-white" />
            </div>
            <span className="font-display font-bold text-white">MedMap</span>
          </a>
          <span className="text-white/40">|</span>
          <div className="flex items-center gap-1.5 text-white/80 text-sm">
            <ShieldCheck size={14} className="text-brand-mid" /> Admin Dashboard
          </div>
          <button onClick={logout} className="ml-auto h-8 px-3 rounded-lg text-xs text-white/60 hover:text-white hover:bg-white/10 flex items-center gap-1.5 transition-colors">
            <LogOut size={13} /> Logout
          </button>
        </header>

        <div className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 space-y-6">

          {/* TABS */}
          <div className="flex items-center gap-1 border-b border-gray-200">
            {TABS.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)}
                className={clsx('h-10 px-4 text-sm font-medium flex items-center gap-1.5 border-b-2 transition-colors -mb-px relative',
                  tab === t.id ? 'border-brand text-brand' : 'border-transparent text-gray-500 hover:text-gray-700')}>
                {t.icon} {t.label}
                {t.badge ? <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">{t.badge}</span> : null}
              </button>
            ))}
          </div>

          {/* OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Total Pharmacies', value: pharmacies.length, sub: `${active.length} active`, color: 'text-gray-900' },
                  { label: 'Pending Approval', value: pending.length,    sub: 'awaiting review',        color: 'text-amber-700' },
                  { label: 'Verified',          value: verified.length,   sub: 'EFDA confirmed',         color: 'text-emerald-700' },
                  { label: 'Medicines',         value: medicines.length,  sub: 'in master catalog',      color: 'text-brand' },
                ].map(s => (
                  <div key={s.label} className="bg-white border border-gray-200 rounded-xl p-5">
                    <p className="text-xs text-gray-500 mb-1">{s.label}</p>
                    <p className={clsx('font-display font-bold text-3xl', s.color)}>{s.value}</p>
                    <p className="text-xs text-gray-400 mt-1">{s.sub}</p>
                  </div>
                ))}
              </div>
              <div className="bg-white border border-gray-200 rounded-xl p-5">
                <h3 className="font-display font-semibold text-sm text-gray-700 mb-4">Pharmacies by Status</h3>
                <div className="space-y-2">
                  {['active','pending','suspended'].map(s => {
                    const count = pharmacies.filter(p => p.status === s).length
                    return (
                      <div key={s} className="flex items-center gap-3">
                        <span className="w-20 text-xs capitalize text-gray-600">{s}</span>
                        <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                          <div className={clsx('h-full rounded-full', s==='active'?'bg-emerald-500':s==='pending'?'bg-amber-500':'bg-red-500')}
                            style={{ width: `${count/pharmacies.length*100}%` }} />
                        </div>
                        <span className="text-xs font-semibold text-gray-700 w-6 text-right">{count}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {/* PHARMACIES */}
          {tab === 'pharmacies' && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input value={searchPharm} onChange={e => setSearchPharm(e.target.value)} placeholder="Search pharmacies..."
                    className="w-full h-9 pl-9 pr-4 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:border-brand" />
                </div>
                <button onClick={() => setShowAddPharm(true)}
                  className="h-9 px-4 bg-brand text-white rounded-xl text-sm font-semibold flex items-center gap-1.5 hover:bg-brand-dark transition-colors ml-auto">
                  <Plus size={15} /> Add Pharmacy
                </button>
              </div>
              <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 bg-gray-50">
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Pharmacy</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide hidden md:table-cell">Owner</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide hidden lg:table-cell">License</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPharm.map(p => (
                      <tr key={p.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors">
                        <td className="px-4 py-3">
                          <div className="font-medium text-gray-900 text-sm">{p.name}</div>
                          <div className="text-xs text-gray-400 flex items-center gap-1 mt-0.5">
                            <MapPin size={10} />{p.area}
                            {p.verified && <span className="ml-1 text-brand">✓</span>}
                          </div>
                        </td>
                        <td className="px-4 py-3 hidden md:table-cell">
                          <div className="text-sm text-gray-700">{p.owner_name}</div>
                          <div className="text-xs text-gray-400">{p.owner_email}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={clsx('text-xs font-semibold px-2.5 py-1 rounded-lg capitalize', statusBadge(p.status))}>{p.status}</span>
                        </td>
                        <td className="px-4 py-3 hidden lg:table-cell">
                          <span className="font-mono text-xs text-gray-500">{p.license_number}</span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            {p.status === 'pending' && (
                              <button onClick={() => approvePharm(p.id)}
                                className="h-7 px-2.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold flex items-center gap-1 hover:bg-emerald-100 transition-colors">
                                <CheckCircle size={11} /> Approve
                              </button>
                            )}
                            {p.status === 'active' && (
                              <button onClick={() => suspendPharm(p.id)}
                                className="h-7 px-2.5 bg-red-50 text-red-600 border border-red-200 rounded-lg text-xs font-medium flex items-center gap-1 hover:bg-red-100 transition-colors">
                                <ShieldX size={11} /> Suspend
                              </button>
                            )}
                            <button onClick={() => setEditPharm({ ...p })}
                              className="h-7 w-7 flex items-center justify-center rounded-lg text-gray-400 hover:text-brand hover:bg-brand-light transition-colors">
                              <Pencil size={13} />
                            </button>
                            <button onClick={() => setDeletePharm(p.id)}
                              className="h-7 w-7 flex items-center justify-center rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors">
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* MEDICINES */}
          {tab === 'medicines' && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input value={searchMed} onChange={e => setSearchMed(e.target.value)} placeholder="Search medicines..."
                    className="w-full h-9 pl-9 pr-4 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:border-brand" />
                </div>
                <button onClick={() => setShowAddMed(true)}
                  className="h-9 px-4 bg-brand text-white rounded-xl text-sm font-semibold flex items-center gap-1.5 hover:bg-brand-dark transition-colors ml-auto">
                  <Plus size={15} /> Add Medicine
                </button>
              </div>
              <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 bg-gray-50">
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Medicine Name</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide hidden md:table-cell">Generic</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide hidden md:table-cell">Category</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Rx</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {filteredMed.map(m => (
                      <tr key={m.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors">
                        <td className="px-4 py-3 font-medium text-gray-900">{m.name}</td>
                        <td className="px-4 py-3 text-gray-500 hidden md:table-cell">{m.generic}</td>
                        <td className="px-4 py-3 hidden md:table-cell">
                          <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-lg">{m.category}</span>
                        </td>
                        <td className="px-4 py-3">
                          {m.requires_rx
                            ? <span className="text-xs bg-orange-50 text-orange-700 border border-orange-200 px-2 py-0.5 rounded font-medium">Required</span>
                            : <span className="text-xs text-gray-400">No</span>}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <button onClick={() => setEditMed({ ...m })}
                              className="h-7 w-7 flex items-center justify-center rounded-lg text-gray-400 hover:text-brand hover:bg-brand-light transition-colors">
                              <Pencil size={13} />
                            </button>
                            <button onClick={() => setDeleteMed(m.id)}
                              className="h-7 w-7 flex items-center justify-center rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors">
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* PENDING REQUESTS */}
          {tab === 'requests' && (
            <div className="space-y-4">
              <h2 className="font-display font-semibold text-gray-900">Pending Pharmacy Applications</h2>
              {pending.length === 0 ? (
                <div className="bg-white border border-gray-200 rounded-xl p-12 text-center">
                  <CheckCircle size={32} className="text-emerald-400 mx-auto mb-3" />
                  <p className="font-semibold text-gray-700">All caught up!</p>
                  <p className="text-sm text-gray-400 mt-1">No pending pharmacy applications.</p>
                </div>
              ) : pending.map(p => (
                <div key={p.id} className="bg-white border border-amber-200 rounded-xl p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-display font-semibold text-gray-900">{p.name}</h3>
                        <span className="text-xs bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded font-medium">Pending</span>
                      </div>
                      <div className="grid grid-cols-2 gap-x-6 gap-y-1 mt-3">
                        {[
                          ['Owner', p.owner_name],
                          ['Email', p.owner_email],
                          ['Phone', p.phone],
                          ['Area', p.area],
                          ['Address', p.address],
                          ['EFDA License', p.license_number],
                          ['Applied', new Date(p.created_at).toLocaleDateString()],
                        ].map(([k, v]) => (
                          <div key={k} className="text-xs">
                            <span className="text-gray-400">{k}: </span>
                            <span className="text-gray-700 font-medium">{v}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-col gap-2 flex-shrink-0">
                      <button onClick={() => approvePharm(p.id)}
                        className="h-9 px-4 bg-emerald-600 text-white rounded-xl text-sm font-semibold flex items-center gap-1.5 hover:bg-emerald-700 transition-colors">
                        <CheckCircle size={14} /> Approve
                      </button>
                      <button onClick={() => setDeletePharm(p.id)}
                        className="h-9 px-4 border border-red-200 text-red-600 rounded-xl text-sm font-medium flex items-center gap-1.5 hover:bg-red-50 transition-colors">
                        <XCircle size={14} /> Reject
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* EDIT PHARMACY MODAL */}
      {editPharm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4 overflow-y-auto" onClick={() => setEditPharm(null)}>
          <div className="bg-white rounded-2xl w-full max-w-lg my-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="font-display font-bold text-lg text-gray-900">Edit Pharmacy</h2>
              <button onClick={() => setEditPharm(null)} className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100"><X size={16} /></button>
            </div>
            <div className="p-6 grid grid-cols-2 gap-4">
              {[
                { key: 'name', label: 'Name', col: 2 },
                { key: 'owner_name', label: 'Owner Name' },
                { key: 'owner_email', label: 'Email' },
                { key: 'phone', label: 'Phone' },
                { key: 'hours', label: 'Hours' },
                { key: 'address', label: 'Address', col: 2 },
                { key: 'license_number', label: 'EFDA License', col: 2 },
              ].map(f => (
                <div key={f.key} className={f.col === 2 ? 'col-span-2' : ''}>
                  <label className="block text-xs font-medium text-gray-600 mb-1">{f.label}</label>
                  <input value={(editPharm as any)[f.key]} onChange={e => setEditPharm(ep => ep ? { ...ep, [f.key]: e.target.value } : ep)}
                    className="w-full h-9 px-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-brand" />
                </div>
              ))}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Area</label>
                <select value={editPharm.area} onChange={e => setEditPharm(ep => ep ? { ...ep, area: e.target.value } : ep)}
                  className="w-full h-9 px-3 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:border-brand">
                  {AREAS.map(a => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Status</label>
                <select value={editPharm.status} onChange={e => setEditPharm(ep => ep ? { ...ep, status: e.target.value as any } : ep)}
                  className="w-full h-9 px-3 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:border-brand">
                  <option value="active">Active</option>
                  <option value="pending">Pending</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>
              <div className="col-span-2 flex items-center gap-2">
                <input type="checkbox" id="verifiedCheck" checked={editPharm.verified}
                  onChange={e => setEditPharm(ep => ep ? { ...ep, verified: e.target.checked } : ep)}
                  className="w-4 h-4 accent-brand" />
                <label htmlFor="verifiedCheck" className="text-sm text-gray-700">Mark as Verified (EFDA confirmed)</label>
              </div>
            </div>
            <div className="flex gap-3 px-6 pb-6">
              <button onClick={() => setEditPharm(null)} className="flex-1 h-10 border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">Cancel</button>
              <button onClick={savePharmEdit} disabled={saving} className="flex-1 h-10 bg-brand text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-2 hover:bg-brand-dark transition-colors disabled:opacity-50">
                {saving ? <Loader2 size={15} className="animate-spin" /> : <><Save size={14} /> Save Changes</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT MEDICINE MODAL */}
      {editMed && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setEditMed(null)}>
          <div className="bg-white rounded-2xl w-full max-w-md" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="font-display font-bold text-lg text-gray-900">Edit Medicine</h2>
              <button onClick={() => setEditMed(null)} className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100"><X size={16} /></button>
            </div>
            <div className="p-6 space-y-4">
              {[
                { key: 'name', label: 'Brand Name' },
                { key: 'generic', label: 'Generic Name' },
                { key: 'description', label: 'Description' },
              ].map(f => (
                <div key={f.key}>
                  <label className="block text-xs font-medium text-gray-600 mb-1">{f.label}</label>
                  <input value={(editMed as any)[f.key] || ''} onChange={e => setEditMed(em => em ? { ...em, [f.key]: e.target.value } : em)}
                    className="w-full h-9 px-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-brand" />
                </div>
              ))}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Category</label>
                <select value={editMed.category} onChange={e => setEditMed(em => em ? { ...em, category: e.target.value } : em)}
                  className="w-full h-9 px-3 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:border-brand">
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  <option value="Other">Other</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <input type="checkbox" id="rxCheck" checked={editMed.requires_rx}
                  onChange={e => setEditMed(em => em ? { ...em, requires_rx: e.target.checked } : em)}
                  className="w-4 h-4 accent-brand" />
                <label htmlFor="rxCheck" className="text-sm text-gray-700">Requires Prescription (Rx)</label>
              </div>
            </div>
            <div className="flex gap-3 px-6 pb-6">
              <button onClick={() => setEditMed(null)} className="flex-1 h-10 border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">Cancel</button>
              <button onClick={saveMedEdit} disabled={saving} className="flex-1 h-10 bg-brand text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-2 hover:bg-brand-dark transition-colors disabled:opacity-50">
                {saving ? <Loader2 size={15} className="animate-spin" /> : <><Save size={14} /> Save</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD PHARMACY MODAL */}
      {showAddPharm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4 overflow-y-auto" onClick={() => setShowAddPharm(false)}>
          <div className="bg-white rounded-2xl w-full max-w-lg my-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="font-display font-bold text-lg text-gray-900">Add Pharmacy</h2>
              <button onClick={() => setShowAddPharm(false)} className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100"><X size={16} /></button>
            </div>
            <div className="p-6 grid grid-cols-2 gap-4">
              {[
                { key: 'name', label: 'Pharmacy Name *', col: 2 },
                { key: 'owner_name', label: 'Owner Name *' },
                { key: 'owner_email', label: 'Owner Email *' },
                { key: 'phone', label: 'Phone' },
                { key: 'hours', label: 'Hours (e.g. 8am–9pm)' },
                { key: 'address', label: 'Street Address', col: 2 },
                { key: 'license_number', label: 'EFDA License *', col: 2 },
              ].map(f => (
                <div key={f.key} className={f.col === 2 ? 'col-span-2' : ''}>
                  <label className="block text-xs font-medium text-gray-600 mb-1">{f.label}</label>
                  <input value={(newPharm as any)[f.key] || ''} onChange={e => setNewPharm(p => ({ ...p, [f.key]: e.target.value }))}
                    className="w-full h-9 px-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-brand" />
                </div>
              ))}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Area</label>
                <select value={newPharm.area} onChange={e => setNewPharm(p => ({ ...p, area: e.target.value }))}
                  className="w-full h-9 px-3 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:border-brand">
                  <option value="">Select...</option>
                  {AREAS.map(a => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Initial Status</label>
                <select value={newPharm.status} onChange={e => setNewPharm(p => ({ ...p, status: e.target.value as any }))}
                  className="w-full h-9 px-3 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:border-brand">
                  <option value="pending">Pending</option>
                  <option value="active">Active</option>
                </select>
              </div>
              <div className="col-span-2 flex items-center gap-2">
                <input type="checkbox" id="newVerified" checked={!!newPharm.verified}
                  onChange={e => setNewPharm(p => ({ ...p, verified: e.target.checked }))}
                  className="w-4 h-4 accent-brand" />
                <label htmlFor="newVerified" className="text-sm text-gray-700">Mark as Verified immediately</label>
              </div>
            </div>
            <div className="flex gap-3 px-6 pb-6">
              <button onClick={() => setShowAddPharm(false)} className="flex-1 h-10 border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">Cancel</button>
              <button onClick={addPharmacy} className="flex-1 h-10 bg-brand text-white rounded-xl text-sm font-semibold hover:bg-brand-dark transition-colors">Add Pharmacy</button>
            </div>
          </div>
        </div>
      )}

      {/* ADD MEDICINE MODAL */}
      {showAddMed && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setShowAddMed(false)}>
          <div className="bg-white rounded-2xl w-full max-w-md" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="font-display font-bold text-lg text-gray-900">Add to Master Catalog</h2>
              <button onClick={() => setShowAddMed(false)} className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100"><X size={16} /></button>
            </div>
            <div className="p-6 space-y-4">
              {[
                { key: 'name', label: 'Brand Name (e.g. Amoxicillin 500mg) *' },
                { key: 'generic', label: 'Generic Name (e.g. Amoxicillin) *' },
                { key: 'description', label: 'Short Description' },
              ].map(f => (
                <div key={f.key}>
                  <label className="block text-xs font-medium text-gray-600 mb-1">{f.label}</label>
                  <input value={(newMed as any)[f.key] || ''} onChange={e => setNewMed(m => ({ ...m, [f.key]: e.target.value }))}
                    className="w-full h-9 px-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-brand" />
                </div>
              ))}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Category</label>
                <select value={newMed.category} onChange={e => setNewMed(m => ({ ...m, category: e.target.value }))}
                  className="w-full h-9 px-3 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:border-brand">
                  <option value="">Select category...</option>
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  <option value="Other">Other</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <input type="checkbox" id="newRx" checked={!!newMed.requires_rx}
                  onChange={e => setNewMed(m => ({ ...m, requires_rx: e.target.checked }))}
                  className="w-4 h-4 accent-brand" />
                <label htmlFor="newRx" className="text-sm text-gray-700">Requires Prescription (Rx)</label>
              </div>
            </div>
            <div className="flex gap-3 px-6 pb-6">
              <button onClick={() => setShowAddMed(false)} className="flex-1 h-10 border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">Cancel</button>
              <button onClick={addMedicine} className="flex-1 h-10 bg-brand text-white rounded-xl text-sm font-semibold hover:bg-brand-dark transition-colors">Add to Catalog</button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE PHARMACY CONFIRM */}
      {deletePharm !== null && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setDeletePharm(null)}>
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 text-center" onClick={e => e.stopPropagation()}>
            <div className="w-12 h-12 bg-red-50 rounded-xl flex items-center justify-center mx-auto mb-4">
              <Trash2 size={22} className="text-red-500" />
            </div>
            <h3 className="font-display font-bold text-gray-900 mb-2">Delete / Reject Pharmacy?</h3>
            <p className="text-sm text-gray-500 mb-6">This action cannot be undone. The pharmacy will be permanently removed from MedMap.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeletePharm(null)} className="flex-1 h-10 border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">Cancel</button>
              <button onClick={() => deletePharmacy(deletePharm)} className="flex-1 h-10 bg-red-500 text-white rounded-xl text-sm font-semibold hover:bg-red-600 transition-colors">Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE MEDICINE CONFIRM */}
      {deleteMed !== null && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setDeleteMed(null)}>
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 text-center" onClick={e => e.stopPropagation()}>
            <div className="w-12 h-12 bg-red-50 rounded-xl flex items-center justify-center mx-auto mb-4">
              <Trash2 size={22} className="text-red-500" />
            </div>
            <h3 className="font-display font-bold text-gray-900 mb-2">Delete Medicine?</h3>
            <p className="text-sm text-gray-500 mb-6">This will remove the medicine from the master catalog. All pharmacies will lose this medicine from their inventory.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteMed(null)} className="flex-1 h-10 border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">Cancel</button>
              <button onClick={() => deleteMedicine(deleteMed)} className="flex-1 h-10 bg-red-500 text-white rounded-xl text-sm font-semibold hover:bg-red-600 transition-colors">Delete</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
