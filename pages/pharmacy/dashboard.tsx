import Head from 'next/head'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Package, Plus, Pencil, Trash2, Search, CheckCircle, AlertCircle, XCircle,
  Save, BarChart3, Clock, X, Loader2, ShieldAlert, FileText, ExternalLink,
  Upload, Building2, LocateFixed, RefreshCw, Flag, type LucideIcon
} from 'lucide-react'
import toast from 'react-hot-toast'
import clsx from 'clsx'
import Navbar from '../../components/Navbar'
import ConfirmDialog from '../../components/ConfirmDialog'
import { useAuth } from '../../lib/authContext'
import { getAuthHeaders } from '../../lib/supabase'
import { useUnsavedChanges } from '../../lib/useUnsavedChanges'
import {
  ADDIS_AREAS,
  CATEGORIES,
  DOSAGE_FORMS,
  formatLastUpdated,
  type InventoryItem,
  type InventoryReport,
  type Medicine,
  type Pharmacy,
  type StockStatus,
} from '../../lib/data'
import { notifySuccess, notifyError } from '../../lib/notify'

const LocationPicker = dynamic(() => import('../../components/LocationPicker'), {
  ssr: false,
  loading: () => <div className="h-[220px] rounded-xl bg-slate-100 animate-pulse" />,
})

type Tab = 'inventory' | 'analytics' | 'reports' | 'profile'

interface InventoryWithMed extends InventoryItem {
  medicine: Medicine
}

interface EditRow {
  medicine_id: number
  quantity: number
  low_stock_threshold: string
  status: StockStatus
  price: string
}

const STATUS_CONFIG: Record<
  StockStatus,
  { label: string; color: string; bg: string; border: string; icon: LucideIcon }
> = {
  available: { label: 'In Stock', color: 'text-emerald-800', bg: 'bg-emerald-50', border: 'border-emerald-200', icon: CheckCircle },
  low: { label: 'Low Stock', color: 'text-amber-800', bg: 'bg-amber-50', border: 'border-amber-200', icon: AlertCircle },
  out: { label: 'Out of Stock', color: 'text-red-800', bg: 'bg-red-50', border: 'border-red-200', icon: XCircle },
}

export default function PharmacyDashboard() {
  const router = useRouter()
  const { loading: authLoading, user, profile, pharmacy: authPharmacy, latestLicense, refreshAuth, signOut } = useAuth()

  const [pharmacy, setPharmacy] = useState<Pharmacy | null>(null)
  const [inventory, setInventory] = useState<InventoryWithMed[]>([])
  const [catalog, setCatalog] = useState<Medicine[]>([])
  const [reports, setReports] = useState<InventoryReport[]>([])
  const [loadingData, setLoadingData] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [tab, setTab] = useState<Tab>('inventory')
  const [search, setSearch] = useState('')
  const [filterCat, setFilterCat] = useState('All')
  const [filterStatus, setFilterStatus] = useState<StockStatus | 'all'>('all')

  const [editRow, setEditRow] = useState<EditRow | null>(null)
  const [savingEdit, setSavingEdit] = useState(false)

  const [showAddModal, setShowAddModal] = useState(false)
  const [addMode, setAddMode] = useState<'catalog' | 'custom'>('catalog')
  const [addForm, setAddForm] = useState<{ medicine_id: number; quantity: number; low_stock_threshold: string; status: StockStatus; price: string }>({
    medicine_id: 0,
    quantity: 10,
    low_stock_threshold: '',
    status: 'available',
    price: '',
  })
  const [customMedForm, setCustomMedForm] = useState({
    name: '',
    generic: '',
    strength: '',
    dosage_form: 'Tablet',
    category: 'Other',
    requires_rx: false,
    description: '',
  })
  const [adding, setAdding] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<InventoryWithMed | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Profile editor state
  const [profileForm, setProfileForm] = useState({
    phone: '',
    hours: '',
    area: '',
    address: '',
    lat: '',
    lng: '',
    low_stock_threshold: '10',
  })
  const [profileDirty, setProfileDirty] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)

  // Resubmission state (for rejected pharmacies)
  const [resubmitForm, setResubmitForm] = useState({
    pharmacy_name: '',
    phone: '',
    area: '',
    address: '',
    hours: '',
    license_number: '',
    notes: '',
  })
  const [replacementFile, setReplacementFile] = useState<{ name: string; type: string; size: number; base64: string } | null>(null)
  const [resubmitting, setResubmitting] = useState(false)
  const [showResubmitForm, setShowResubmitForm] = useState(false)
  const [stoppedApplication, setStoppedApplication] = useState(false)
  const resubmitFileRef = useRef<HTMLInputElement>(null)

  const [previewLoading, setPreviewLoading] = useState(false)
  const [replacingLicense, setReplacingLicense] = useState(false)
  const [showDeleteAccount, setShowDeleteAccount] = useState(false)
  const [deletingAccount, setDeletingAccount] = useState(false)
  const replaceLicenseInputRef = useRef<HTMLInputElement>(null)

  useUnsavedChanges(Boolean(editRow) || profileDirty)

  const loadInventory = useCallback(async () => {
    setLoadingData(true)
    setLoadError('')
    try {
      const headers = await getAuthHeaders()
      const res = await fetch('/api/pharmacy/inventory', { headers })
      const data = await res.json()
      if (!res.ok) {
        setLoadError(data.error || 'Unable to load inventory.')
        setLoadingData(false)
        return
      }
      setPharmacy(data.pharmacy)
      setInventory(data.inventory || [])
      setCatalog(data.medicines || [])
      setReports(data.reports || [])
      setLoadingData(false)
    } catch {
      setLoadError('Network error while loading your inventory.')
      setLoadingData(false)
    }
  }, [])

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.replace('/pharmacy/login')
      return
    }
    if (profile?.role !== 'pharmacy') {
      setLoadingData(false)
      return
    }
    if (authPharmacy) {
      setPharmacy(authPharmacy)
      setProfileForm({
        phone: authPharmacy.phone || '',
        hours: authPharmacy.hours || '',
        area: authPharmacy.area || '',
        address: authPharmacy.address || '',
        lat: authPharmacy.lat !== null && authPharmacy.lat !== undefined ? String(authPharmacy.lat) : '',
        lng: authPharmacy.lng !== null && authPharmacy.lng !== undefined ? String(authPharmacy.lng) : '',
        low_stock_threshold: String(authPharmacy.low_stock_threshold ?? 10),
      })
      setResubmitForm({
        pharmacy_name: authPharmacy.name || '',
        phone: authPharmacy.phone || '',
        area: authPharmacy.area || '',
        address: authPharmacy.address || '',
        hours: authPharmacy.hours || '',
        license_number: authPharmacy.license_number || '',
        notes: authPharmacy.notes || '',
      })
      if (authPharmacy.status === 'approved' && authPharmacy.verified) {
        loadInventory()
      } else {
        setLoadingData(false)
      }
    } else {
      setLoadingData(false)
    }
  }, [authLoading, user, profile, authPharmacy, router, loadInventory])

  useEffect(() => {
    if (!showAddModal) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !adding) setShowAddModal(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showAddModal, adding])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return inventory
      .filter(item => {
        const matchSearch =
          !q ||
          item.medicine.name.toLowerCase().includes(q) ||
          item.medicine.generic.toLowerCase().includes(q) ||
          item.medicine.category.toLowerCase().includes(q)
        const matchCat = filterCat === 'All' || item.medicine.category === filterCat
        const matchStatus = filterStatus === 'all' || item.status === filterStatus
        return matchSearch && matchCat && matchStatus
      })
      .sort((a, b) => a.medicine.name.localeCompare(b.medicine.name))
  }, [inventory, search, filterCat, filterStatus])

  const stats = useMemo(
    () => ({
      total: inventory.length,
      available: inventory.filter(i => i.status === 'available').length,
      low: inventory.filter(i => i.status === 'low').length,
      out: inventory.filter(i => i.status === 'out').length,
    }),
    [inventory]
  )

  const unaddedMedicines = useMemo(() => {
    const existingIds = new Set(inventory.map(i => i.medicine_id))
    return catalog.filter(m => !existingIds.has(m.id))
  }, [catalog, inventory])

  const handlePreviewLicense = async () => {
    setPreviewLoading(true)
    try {
      const headers = await getAuthHeaders()
      const res = await fetch('/api/pharmacy/license-url', { headers })
      const data = await res.json()
      if (!res.ok || !data.signedUrl) {
        notifyError(data.error || 'Could not open license preview.')
        setPreviewLoading(false)
        return
      }
      window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
    } catch {
      notifyError('We could not connect. Check your internet connection and try again.')
    } finally {
      setPreviewLoading(false)
    }
  }

  const handleReplaceLicense = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type)) {
      notifyError('Use JPG, PNG, WebP, or PDF.')
      e.target.value = ''
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      notifyError('File must be 5 MB or smaller.')
      e.target.value = ''
      return
    }
    setReplacingLicense(true)
    const reader = new FileReader()
    reader.onload = async () => {
      try {
        const result = String(reader.result || '')
        const base64 = result.includes(',') ? result.split(',')[1] : result
        const headers = { ...(await getAuthHeaders()), 'Content-Type': 'application/json' }
        const res = await fetch('/api/pharmacy/license', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            license_file: { name: file.name, type: file.type, size: file.size, base64 },
          }),
        })
        const data = await res.json()
        if (!res.ok) {
          notifyError(data.error || 'Could not upload replacement license.')
          return
        }
        await refreshAuth()
        notifySuccess('License file updated!', { celebrate: true })
      } catch {
        notifyError('We could not connect. Check your internet connection and try again.')
      } finally {
        setReplacingLicense(false)
        if (replaceLicenseInputRef.current) replaceLicenseInputRef.current.value = ''
      }
    }
    reader.readAsDataURL(file)
  }

  const handleDeletePharmacyAccount = async () => {
    setDeletingAccount(true)
    try {
      const headers = await getAuthHeaders()
      const res = await fetch('/api/auth/me', { method: 'DELETE', headers })
      const data = await res.json()
      if (!res.ok) {
        notifyError(data.error || 'Could not delete your pharmacy account.')
        setDeletingAccount(false)
        return
      }
      await signOut()
      setShowDeleteAccount(false)
      notifySuccess('Your pharmacy and account have been deleted.')
      router.push('/')
    } catch {
      notifyError('We could not connect. Check your internet connection and try again.')
      setDeletingAccount(false)
    }
  }

  const handleSaveEdit = async () => {
    if (!editRow) return
    if (editRow.quantity < 0 || !Number.isInteger(editRow.quantity)) {
      toast.error('Quantity must be a whole number of 0 or greater.')
      return
    }
    if (editRow.price !== '' && Number(editRow.price) < 0) {
      notifyError('Price cannot be negative.')
      return
    }
    const customThreshold = editRow.low_stock_threshold === '' ? null : Number(editRow.low_stock_threshold)
    if (customThreshold !== null && (!Number.isInteger(customThreshold) || customThreshold < 1 || customThreshold > 10000)) {
      notifyError('Low-stock alert threshold must be between 1 and 10,000 (or leave blank for default).')
      return
    }
    const effectiveThreshold = customThreshold ?? pharmacy?.low_stock_threshold ?? 10
    const nextStatus: StockStatus =
      editRow.quantity === 0 ? 'out' : editRow.quantity <= effectiveThreshold ? 'low' : 'available'

    setSavingEdit(true)
    try {
      const headers = await getAuthHeaders()
      const res = await fetch('/api/pharmacy/inventory', {
        method: 'PATCH',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          medicine_id: editRow.medicine_id,
          quantity: editRow.quantity,
          low_stock_threshold: customThreshold,
          status: editRow.status === 'out' && editRow.quantity > 0 ? nextStatus : editRow.status,
          auto_status: true,
          price: editRow.price === '' ? null : Number(editRow.price),
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Failed to save inventory update.')
        setSavingEdit(false)
        return
      }
      setInventory(prev => prev.map(i => (i.medicine_id === editRow.medicine_id ? data.item : i)))
      setEditRow(null)
      notifySuccess('Stock information updated successfully.')
    } catch {
      notifyError('We couldn’t connect. Check your internet connection and try again.')
    } finally {
      setSavingEdit(false)
    }
  }

  const handleAddMedicine = async (e: React.FormEvent) => {
    e.preventDefault()
    if (addMode === 'catalog' && !addForm.medicine_id) {
      notifyError('Please select a medicine from the catalog or switch to "Add custom medicine".')
      return
    }
    if (addMode === 'custom' && (!customMedForm.name.trim() || !customMedForm.generic.trim())) {
      notifyError('Medicine name and generic name are required.')
      return
    }
    if (addForm.quantity < 0 || !Number.isInteger(addForm.quantity)) {
      notifyError('Quantity must be a whole number of 0 or greater.')
      return
    }
    if (addForm.price !== '' && Number(addForm.price) < 0) {
      notifyError('Price cannot be negative.')
      return
    }

    const customThreshold = addForm.low_stock_threshold === '' ? null : Number(addForm.low_stock_threshold)
    if (customThreshold !== null && (!Number.isInteger(customThreshold) || customThreshold < 1 || customThreshold > 10000)) {
      notifyError('Low-stock alert threshold must be between 1 and 10,000 (or leave blank for default).')
      return
    }

    const threshold = customThreshold ?? pharmacy?.low_stock_threshold ?? 10
    const computedStatus: StockStatus =
      addForm.quantity === 0 ? 'out' : addForm.quantity <= threshold ? 'low' : 'available'

    setAdding(true)
    try {
      const headers = await getAuthHeaders()
      const res = await fetch('/api/pharmacy/inventory', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(addMode === 'custom' ? { custom_medicine: customMedForm } : { medicine_id: addForm.medicine_id }),
          quantity: addForm.quantity,
          low_stock_threshold: customThreshold,
          status: computedStatus,
          auto_status: true,
          price: addForm.price === '' ? null : Number(addForm.price),
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        notifyError(data.error || 'Could not add medicine.')
        setAdding(false)
        return
      }
      setInventory(prev => [data.item, ...prev])
      if (data.createdMedicine) {
        setCatalog(prev => [...prev, data.createdMedicine])
      }
      setShowAddModal(false)
      setAddMode('catalog')
      setAddForm({ medicine_id: 0, quantity: 10, low_stock_threshold: '', status: 'available', price: '' })
      setCustomMedForm({ name: '', generic: '', strength: '', dosage_form: 'Tablet', category: 'Other', requires_rx: false, description: '' })
      notifySuccess('Medicine added to inventory!', { celebrate: true })
    } catch {
      notifyError('We couldn’t connect. Check your internet connection and try again.')
    } finally {
      setAdding(false)
    }
  }

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const headers = await getAuthHeaders()
      const res = await fetch(`/api/pharmacy/inventory?medicineId=${deleteTarget.medicine_id}`, {
        method: 'DELETE',
        headers,
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Could not remove medicine.')
        setDeleting(false)
        return
      }
      setInventory(prev => prev.filter(i => i.medicine_id !== deleteTarget.medicine_id))
      setDeleteTarget(null)
      toast.success('Medicine removed from inventory')
    } catch {
      toast.error('Network error while removing medicine.')
    } finally {
      setDeleting(false)
    }
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingProfile(true)
    try {
      const headers = await getAuthHeaders()
      const res = await fetch('/api/pharmacy/profile', {
        method: 'PATCH',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: profileForm.phone.trim(),
          hours: profileForm.hours.trim(),
          area: profileForm.area,
          address: profileForm.address.trim(),
          lat: profileForm.lat === '' ? null : Number(profileForm.lat),
          lng: profileForm.lng === '' ? null : Number(profileForm.lng),
          low_stock_threshold: Number(profileForm.low_stock_threshold) || 10,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        notifyError(data.error || 'Failed to update profile.')
        setSavingProfile(false)
        return
      }
      setPharmacy(data.pharmacy)
      setProfileDirty(false)
      await refreshAuth()
      notifySuccess('Your pharmacy profile and threshold have been updated.', { celebrate: true })
    } catch {
      notifyError('We couldn’t connect. Check your internet connection and try again.')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleReplacementFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type)) {
      toast.error('Use JPG, PNG, WebP, or PDF.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('File must be 5 MB or smaller.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result || '')
      setReplacementFile({
        name: file.name,
        type: file.type,
        size: file.size,
        base64: result.includes(',') ? result.split(',')[1] : result,
      })
    }
    reader.readAsDataURL(file)
  }

  const handleResubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setResubmitting(true)
    try {
      const headers = await getAuthHeaders()
      const res = await fetch('/api/pharmacy/resubmit', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...resubmitForm,
          license_file: replacementFile,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Could not resubmit application.')
        setResubmitting(false)
        return
      }
      toast.success('Application resubmitted for review!')
      setReplacementFile(null)
      await refreshAuth()
    } catch {
      toast.error('Network error while resubmitting.')
    } finally {
      setResubmitting(false)
    }
  }

  const handleResolveReport = async (reportId: number, status: 'resolved' | 'dismissed') => {
    try {
      const headers = { ...(await getAuthHeaders()), 'Content-Type': 'application/json' }
      const res = await fetch('/api/reports', {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ id: reportId, status }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Could not update report.')
        return
      }
      setReports(prev => prev.map(r => (r.id === reportId ? { ...r, ...data.report } : r)))
      toast.success(`Report marked as ${status}`)
    } catch {
      toast.error('We couldn’t connect. Check your internet connection and try again.')
    }
  }

  if (authLoading || loadingData) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar subtitle="Pharmacy dashboard" />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 size={28} className="animate-spin text-emerald-700" />
        </div>
      </div>
    )
  }

  if (profile?.role !== 'pharmacy') {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar subtitle="Access restricted" />
        <main id="main-content" className="flex-1 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-3xl p-8 text-center space-y-4">
            <ShieldAlert size={36} className="text-red-600 mx-auto" />
            <h1 className="font-display font-bold text-xl text-slate-900">Pharmacy Access Only</h1>
            <p className="text-sm text-slate-600">
              You are currently signed in as a <strong>{profile?.role || 'guest'}</strong>. Sign in with an approved pharmacy account to manage inventory.
            </p>
            <Link href="/" className="inline-flex h-10 px-5 items-center justify-center rounded-xl bg-emerald-700 text-white text-sm font-semibold">
              Return to Medicine Search
            </Link>
          </div>
        </main>
      </div>
    )
  }

  if (!pharmacy) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar subtitle="Pharmacy dashboard" />
        <main id="main-content" className="flex-1 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-3xl p-8 text-center space-y-4">
            <Building2 size={36} className="text-slate-400 mx-auto" />
            <h1 className="font-display font-bold text-xl text-slate-900">No Pharmacy Profile Found</h1>
            <p className="text-sm text-slate-600">Complete the pharmacy registration form to submit your license for verification.</p>
            <Link href="/pharmacy/register" className="inline-flex h-10 px-5 items-center justify-center rounded-xl bg-emerald-700 text-white text-sm font-semibold">
              Register Pharmacy
            </Link>
          </div>
        </main>
      </div>
    )
  }

  // Non-approved application status views
  if (pharmacy.status !== 'approved' || !pharmacy.verified) {
    return (
      <>
        <Head><title>{pharmacy.name} — Application Status</title></Head>
        <div className="min-h-screen flex flex-col">
          <Navbar subtitle="Pharmacy application status" />
          <main id="main-content" className="flex-1 py-10 px-4">
            <div className="max-w-2xl mx-auto space-y-6">
              {pharmacy.status === 'pending' && (
                <div className="bg-white border border-amber-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center flex-shrink-0">
                      <Clock size={24} />
                    </div>
                    <div>
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold mb-2">
                        Status: Pending Verification
                      </span>
                      <h1 className="font-display font-extrabold text-2xl text-slate-900">{pharmacy.name}</h1>
                      <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                        Your pharmacy application and EFDA license are currently under review by an administrator. Inventory management will unlock automatically once approved.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm bg-slate-50 rounded-2xl p-4 border border-slate-200">
                    <div><span className="text-xs text-slate-500 block">License Number</span><span className="font-mono font-semibold text-slate-900">{pharmacy.license_number}</span></div>
                    <div><span className="text-xs text-slate-500 block">Area & Address</span><span className="font-medium text-slate-900">{pharmacy.area} · {pharmacy.address}</span></div>
                    <div><span className="text-xs text-slate-500 block">Submitted</span><span className="font-medium text-slate-900">{new Date(pharmacy.created_at).toLocaleDateString()}</span></div>
                    <div>
                      <span className="text-xs text-slate-500 block">Uploaded License</span>
                      {latestLicense ? (
                        <button
                          type="button"
                          onClick={handlePreviewLicense}
                          disabled={previewLoading}
                          className="text-xs font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1 mt-0.5"
                        >
                          <FileText size={13} /> {latestLicense.file_name} <ExternalLink size={11} />
                        </button>
                      ) : (
                        <span className="text-xs text-slate-500">Attached</span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => refreshAuth()}
                      className="h-10 px-4 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-2"
                    >
                      <RefreshCw size={14} /> Refresh Status
                    </button>
                    <Link href="/" className="h-10 px-4 rounded-xl bg-emerald-700 text-white text-sm font-semibold inline-flex items-center">
                      Browse Public Search
                    </Link>
                  </div>
                </div>
              )}

              {pharmacy.status === 'suspended' && (
                <div className="bg-white border border-red-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-700 flex items-center justify-center flex-shrink-0">
                      <ShieldAlert size={24} />
                    </div>
                    <div>
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-800 text-xs font-semibold mb-2">
                        Status: Suspended
                      </span>
                      <h1 className="font-display font-extrabold text-2xl text-slate-900">{pharmacy.name}</h1>
                      <p className="text-sm text-slate-600 mt-1">
                        This pharmacy account is currently suspended and hidden from customer search results.
                      </p>
                      {pharmacy.suspension_reason && (
                        <div className="mt-3 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-900">
                          <strong>Reason:</strong> {pharmacy.suspension_reason}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {pharmacy.status === 'rejected' && (
                <div className="bg-white border border-red-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-700 flex items-center justify-center flex-shrink-0">
                      <XCircle size={24} />
                    </div>
                    <div className="flex-1">
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-800 text-xs font-semibold mb-2">
                        Status: Rejected
                      </span>
                      <h1 className="font-display font-extrabold text-2xl text-slate-900">{pharmacy.name}</h1>
                      <p className="text-sm text-slate-600 mt-1">
                        Your pharmacy application was not approved. Review the administrator&apos;s feedback below.
                      </p>
                      <div role="alert" className="mt-3 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-900">
                        <strong>Reason for rejection:</strong> {pharmacy.rejection_reason || 'No reason provided.'}
                      </div>
                    </div>
                  </div>

                  {!showResubmitForm ? (
                    <div className="pt-4 border-t border-slate-100 space-y-4">
                      {stoppedApplication ? (
                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                          <p className="text-sm font-semibold text-slate-900">You chose not to continue with this application.</p>
                          <p className="text-xs text-slate-600">
                            Your application remains inactive and hidden from customer searches. You can sign out or come back anytime if you change your mind.
                          </p>
                          <div className="flex flex-wrap gap-3">
                            <button
                              type="button"
                              onClick={async () => {
                                await signOut()
                                router.push('/')
                              }}
                              className="h-10 px-5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-sm font-semibold"
                            >
                              Sign Out &amp; Return Home
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setStoppedApplication(false)
                                setShowResubmitForm(true)
                              }}
                              className="h-10 px-5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 text-sm font-semibold"
                            >
                              Update &amp; Resubmit Instead
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <p className="text-sm font-semibold text-slate-900">
                            Would you like to update your details and upload a new license to continue, or stop here?
                          </p>
                          <div className="flex flex-col sm:flex-row gap-3">
                            <button
                              type="button"
                              onClick={() => setShowResubmitForm(true)}
                              className="flex-1 h-11 px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold"
                            >
                              Yes, Update &amp; Resubmit
                            </button>
                            <button
                              type="button"
                              onClick={() => setStoppedApplication(true)}
                              className="flex-1 h-11 px-5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold"
                            >
                              No, Stop Here
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ) : (
                    <form onSubmit={handleResubmit} className="space-y-4 pt-4 border-t border-slate-100">
                      <div className="flex items-center justify-between">
                        <h2 className="font-display font-bold text-base text-slate-900">Update &amp; Resubmit Application</h2>
                        <button
                          type="button"
                          onClick={() => setShowResubmitForm(false)}
                          className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                        >
                          Cancel
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label htmlFor="re-name" className="block text-xs font-semibold text-slate-700 mb-1">Pharmacy Name *</label>
                          <input id="re-name" required value={resubmitForm.pharmacy_name} onChange={e => setResubmitForm(f => ({ ...f, pharmacy_name: e.target.value }))} className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm" />
                        </div>
                        <div>
                          <label htmlFor="re-license" className="block text-xs font-semibold text-slate-700 mb-1">EFDA License Number *</label>
                          <input id="re-license" required value={resubmitForm.license_number} onChange={e => setResubmitForm(f => ({ ...f, license_number: e.target.value }))} className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm font-mono" />
                        </div>
                        <div>
                          <label htmlFor="re-area" className="block text-xs font-semibold text-slate-700 mb-1">Area *</label>
                          <select id="re-area" required value={resubmitForm.area} onChange={e => setResubmitForm(f => ({ ...f, area: e.target.value }))} className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm bg-white">
                            {ADDIS_AREAS.map(a => <option key={a} value={a}>{a}</option>)}
                          </select>
                        </div>
                        <div>
                          <label htmlFor="re-phone" className="block text-xs font-semibold text-slate-700 mb-1">Phone *</label>
                          <input id="re-phone" required value={resubmitForm.phone} onChange={e => setResubmitForm(f => ({ ...f, phone: e.target.value }))} className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm" />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="re-address" className="block text-xs font-semibold text-slate-700 mb-1">Street Address *</label>
                        <input id="re-address" required value={resubmitForm.address} onChange={e => setResubmitForm(f => ({ ...f, address: e.target.value }))} className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm" />
                      </div>
                      <div>
                        <label htmlFor="re-file" className="block text-xs font-semibold text-slate-700 mb-1">Upload Replacement License (optional if previous file is valid)</label>
                        <div className="flex flex-wrap items-center gap-3">
                          <button type="button" onClick={() => resubmitFileRef.current?.click()} className="h-10 px-4 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-2">
                            <Upload size={14} /> {replacementFile ? replacementFile.name : 'Choose new file'}
                          </button>
                          {latestLicense && (
                            <button type="button" onClick={handlePreviewLicense} className="text-xs font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1">
                              View previous <ExternalLink size={12} />
                            </button>
                          )}
                          <input ref={resubmitFileRef} id="re-file" type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" onChange={handleReplacementFile} className="sr-only" />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="re-notes" className="block text-xs font-semibold text-slate-700 mb-1">Message / Explanation for Administrator</label>
                        <textarea id="re-notes" rows={3} value={resubmitForm.notes} onChange={e => setResubmitForm(f => ({ ...f, notes: e.target.value }))} placeholder="Describe what you updated..." className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" />
                      </div>
                      <button type="submit" disabled={resubmitting} className="h-11 px-6 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50">
                        {resubmitting ? <Loader2 size={15} className="animate-spin" /> : 'Resubmit for Approval'}
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          </main>
        </div>
      </>
    )
  }

  return (
    <>
      <Head>
        <title>{pharmacy.name} — MedMap Dashboard</title>
      </Head>
      <div className="min-h-screen flex flex-col">
        <Navbar subtitle={pharmacy.name} />

        <main id="main-content" className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display font-extrabold text-xl text-slate-900">{pharmacy.name}</h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                  <CheckCircle size={12} /> Verified & Approved
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1">
                {pharmacy.area} · {pharmacy.address} · License <span className="font-mono">{pharmacy.license_number}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={loadInventory}
              className="h-9 px-3.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
            >
              <RefreshCw size={13} /> Refresh
            </button>
          </div>

          {loadError && (
            <div role="alert" className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-center justify-between gap-3">
              <span>{loadError}</span>
              <button type="button" onClick={loadInventory} className="px-3 py-1.5 rounded-lg bg-red-100 font-semibold text-xs">Retry</button>
            </div>
          )}

          {/* STATS */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Total Listed', value: stats.total, color: 'text-slate-900', bg: 'bg-white' },
              { label: 'In Stock', value: stats.available, color: 'text-emerald-800', bg: 'bg-emerald-50' },
              { label: 'Low Stock', value: stats.low, color: 'text-amber-800', bg: 'bg-amber-50' },
              { label: 'Out of Stock', value: stats.out, color: 'text-red-800', bg: 'bg-red-50' },
            ].map(s => (
              <div key={s.label} className={clsx('rounded-2xl border border-slate-200 p-4', s.bg)}>
                <p className="text-xs font-medium text-slate-600">{s.label}</p>
                <p className={clsx('font-display font-extrabold text-2xl mt-1', s.color)}>{s.value}</p>
              </div>
            ))}
          </div>

          {/* TABS */}
          <div role="tablist" aria-label="Pharmacy dashboard sections" className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto">
            {[
              { id: 'inventory' as Tab, label: 'Inventory', icon: Package },
              { id: 'analytics' as Tab, label: 'Analytics', icon: BarChart3 },
              {
                id: 'reports' as Tab,
                label: `Customer Reports${reports.filter(r => r.status === 'open').length ? ` (${reports.filter(r => r.status === 'open').length})` : ''}`,
                icon: Flag,
              },
              { id: 'profile' as Tab, label: 'Profile & License', icon: Building2 },
            ].map(t => {
              const Icon = t.icon
              return (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={tab === t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={clsx(
                    'h-11 px-4 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap inline-flex items-center gap-2 -mb-px',
                    tab === t.id
                      ? 'border-emerald-700 text-emerald-800'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  )}
                >
                  <Icon size={15} aria-hidden="true" />
                  {t.label}
                </button>
              )
            })}
          </div>

          {/* INVENTORY TAB */}
          {tab === 'inventory' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="relative flex-1">
                  <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                  <input
                    aria-label="Search pharmacy inventory"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Search your inventory by brand or generic name..."
                    className="w-full h-10 pl-10 pr-4 border border-slate-300 rounded-xl text-sm bg-white focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <select
                    aria-label="Filter by category"
                    value={filterCat}
                    onChange={e => setFilterCat(e.target.value)}
                    className="h-10 px-3 border border-slate-300 rounded-xl text-sm bg-white focus:outline-none focus:border-emerald-600"
                  >
                    <option value="All">All Categories</option>
                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <select
                    aria-label="Filter by stock status"
                    value={filterStatus}
                    onChange={e => setFilterStatus(e.target.value as StockStatus | 'all')}
                    className="h-10 px-3 border border-slate-300 rounded-xl text-sm bg-white focus:outline-none focus:border-emerald-600"
                  >
                    <option value="all">All Statuses</option>
                    <option value="available">In Stock</option>
                    <option value="low">Low Stock</option>
                    <option value="out">Out of Stock</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setShowAddModal(true)}
                    className="h-10 px-4 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-sm font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus size={16} /> Add Medicine
                  </button>
                </div>
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
                      <th className="px-4 py-3">Medicine</th>
                      <th className="px-4 py-3">Form & Strength</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Qty</th>
                      <th className="px-4 py-3">Price (ETB)</th>
                      <th className="px-4 py-3">Last Updated</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-12 text-slate-500">
                          {inventory.length === 0
                            ? 'Your inventory is empty. Click "Add Medicine" to publish available stock.'
                            : 'No medicines match your current search or filters.'}
                        </td>
                      </tr>
                    ) : (
                      filtered.map(item => {
                        const isEditing = editRow?.medicine_id === item.medicine_id
                        const sc = STATUS_CONFIG[item.status]
                        const StatusIcon = sc.icon
                        return (
                          <tr key={item.medicine_id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/70">
                            <td className="px-4 py-3">
                              <div className="font-semibold text-slate-900">{item.medicine.name}</div>
                              <div className="text-xs text-slate-500">
                                {item.medicine.generic} · {item.medicine.category}
                                {item.medicine.requires_rx && (
                                  <span className="ml-2 px-1.5 py-0.5 rounded bg-orange-50 text-orange-800 border border-orange-200 text-[10px] font-semibold">
                                    Rx
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600">
                              {[item.medicine.dosage_form, item.medicine.strength].filter(Boolean).join(' · ') || '—'}
                            </td>
                            <td className="px-4 py-3">
                              {isEditing ? (
                                <select
                                  aria-label="Stock status"
                                  value={editRow.status}
                                  onChange={e => {
                                    const next = e.target.value as StockStatus
                                    setEditRow(r =>
                                      r
                                        ? {
                                            ...r,
                                            status: next,
                                            quantity: next === 'out' ? 0 : r.quantity === 0 ? 1 : r.quantity,
                                          }
                                        : r
                                    )
                                  }}
                                  className="h-9 px-2 border border-slate-300 rounded-lg text-xs bg-white"
                                >
                                  <option value="available">In Stock</option>
                                  <option value="low">Low Stock</option>
                                  <option value="out">Out of Stock</option>
                                </select>
                              ) : (
                                <span className={clsx('inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border', sc.bg, sc.color, sc.border)}>
                                  <StatusIcon size={12} aria-hidden="true" />
                                  {sc.label}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              {isEditing ? (
                                <div className="space-y-1">
                                  <input
                                    aria-label="Quantity"
                                    type="number"
                                    min={0}
                                    value={editRow.quantity}
                                    onChange={e => {
                                      const qty = Math.max(0, parseInt(e.target.value, 10) || 0)
                                      const effT = editRow.low_stock_threshold === '' ? (pharmacy.low_stock_threshold ?? 10) : (parseInt(editRow.low_stock_threshold, 10) || 10)
                                      setEditRow(r =>
                                        r
                                          ? {
                                              ...r,
                                              quantity: qty,
                                              status: qty === 0 ? 'out' : qty <= effT ? 'low' : 'available',
                                            }
                                          : r
                                      )
                                    }}
                                    className="h-8 w-20 px-2 border border-slate-300 rounded-lg text-xs"
                                  />
                                  <div className="flex items-center gap-1">
                                    <span className="text-[10px] text-slate-500">Low≤</span>
                                    <input
                                      aria-label="Low-stock threshold"
                                      type="number"
                                      min={1}
                                      max={10000}
                                      placeholder={String(pharmacy.low_stock_threshold ?? 10)}
                                      value={editRow.low_stock_threshold}
                                      onChange={e => {
                                        const val = e.target.value
                                        const effT = val === '' ? (pharmacy.low_stock_threshold ?? 10) : (parseInt(val, 10) || 10)
                                        setEditRow(r =>
                                          r
                                            ? {
                                                ...r,
                                                low_stock_threshold: val,
                                                status: r.quantity === 0 ? 'out' : r.quantity <= effT ? 'low' : 'available',
                                              }
                                            : r
                                        )
                                      }}
                                      className="h-7 w-16 px-1.5 border border-slate-300 rounded-md text-[11px]"
                                    />
                                  </div>
                                </div>
                              ) : (
                                <div>
                                  <span className="font-semibold text-slate-800">{item.quantity}</span>
                                  <div className="text-[10px] text-slate-500">
                                    Low ≤ {item.low_stock_threshold ?? pharmacy.low_stock_threshold ?? 10}
                                  </div>
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              {isEditing ? (
                                <input
                                  aria-label="Price in ETB"
                                  type="number"
                                  min={0}
                                  step="0.01"
                                  placeholder="Optional"
                                  value={editRow.price}
                                  onChange={e => setEditRow(r => (r ? { ...r, price: e.target.value } : r))}
                                  className="h-9 w-24 px-2 border border-slate-300 rounded-lg text-xs"
                                />
                              ) : (
                                <span className="text-slate-700 font-medium">
                                  {item.price !== null && item.price !== undefined ? `ETB ${item.price}` : 'Not listed'}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-500" title={new Date(item.last_updated).toLocaleString()}>
                              {formatLastUpdated(item.last_updated)}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1">
                                {isEditing ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={handleSaveEdit}
                                      disabled={savingEdit}
                                      className="h-8 px-3 bg-emerald-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                                    >
                                      {savingEdit ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />} Save
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditRow(null)}
                                      className="h-8 px-2.5 border border-slate-300 rounded-lg text-xs text-slate-700 hover:bg-slate-100"
                                    >
                                      Cancel
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      aria-label={`Edit ${item.medicine.name}`}
                                      onClick={() =>
                                        setEditRow({
                                          medicine_id: item.medicine_id,
                                          quantity: item.quantity,
                                          low_stock_threshold: item.low_stock_threshold ? String(item.low_stock_threshold) : '',
                                          status: item.status,
                                          price: item.price !== null && item.price !== undefined ? String(item.price) : '',
                                        })
                                      }
                                      className="w-8 h-8 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 inline-flex items-center justify-center"
                                    >
                                      <Pencil size={14} />
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Remove ${item.medicine.name}`}
                                      onClick={() => setDeleteTarget(item)}
                                      className="w-8 h-8 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 inline-flex items-center justify-center"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card View */}
              <div className="md:hidden space-y-3">
                {filtered.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
                    {inventory.length === 0 ? 'Your inventory is empty.' : 'No medicines match your filters.'}
                  </div>
                ) : (
                  filtered.map(item => {
                    const isEditing = editRow?.medicine_id === item.medicine_id
                    const sc = STATUS_CONFIG[item.status]
                    const StatusIcon = sc.icon
                    return (
                      <div key={item.medicine_id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-semibold text-slate-900">{item.medicine.name}</h3>
                            <p className="text-xs text-slate-500">
                              {item.medicine.generic} · {[item.medicine.dosage_form, item.medicine.strength].filter(Boolean).join(' ')}
                            </p>
                          </div>
                          <span className={clsx('inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full border', sc.bg, sc.color, sc.border)}>
                            <StatusIcon size={12} /> {sc.label}
                          </span>
                        </div>

                        {isEditing ? (
                          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                            <div>
                              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Qty</label>
                              <input
                                type="number"
                                min={0}
                                value={editRow.quantity}
                                onChange={e => {
                                  const qty = Math.max(0, parseInt(e.target.value, 10) || 0)
                                  const effT = editRow.low_stock_threshold === '' ? (pharmacy.low_stock_threshold ?? 10) : (parseInt(editRow.low_stock_threshold, 10) || 10)
                                  setEditRow(r => (r ? { ...r, quantity: qty, status: qty === 0 ? 'out' : qty <= effT ? 'low' : 'available' } : r))
                                }}
                                className="w-full h-9 px-2 border border-slate-300 rounded-lg text-xs"
                              />
                            </div>
                            <div>
                              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Low ≤</label>
                              <input
                                type="number"
                                min={1}
                                max={10000}
                                placeholder={String(pharmacy.low_stock_threshold ?? 10)}
                                value={editRow.low_stock_threshold}
                                onChange={e => setEditRow(r => (r ? { ...r, low_stock_threshold: e.target.value } : r))}
                                className="w-full h-9 px-2 border border-slate-300 rounded-lg text-xs"
                              />
                            </div>
                            <div>
                              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Price</label>
                              <input
                                type="number"
                                min={0}
                                value={editRow.price}
                                onChange={e => setEditRow(r => (r ? { ...r, price: e.target.value } : r))}
                                className="w-full h-9 px-2 border border-slate-300 rounded-lg text-xs"
                              />
                            </div>
                            <div className="col-span-3 flex gap-2 mt-1">
                              <button type="button" onClick={handleSaveEdit} disabled={savingEdit} className="flex-1 h-9 bg-emerald-700 text-white rounded-lg text-xs font-semibold">
                                {savingEdit ? 'Saving...' : 'Save'}
                              </button>
                              <button type="button" onClick={() => setEditRow(null)} className="flex-1 h-9 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700">
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-600">
                            <div className="flex gap-3">
                              <span>Qty: <strong className="text-slate-900">{item.quantity}</strong></span>
                              <span>Price: <strong className="text-slate-900">{item.price !== null ? `ETB ${item.price}` : 'N/A'}</strong></span>
                              <span>{formatLastUpdated(item.last_updated)}</span>
                            </div>
                            <div className="flex gap-1">
                              <button
                                type="button"
                                aria-label={`Edit ${item.medicine.name}`}
                                onClick={() =>
                                  setEditRow({
                                    medicine_id: item.medicine_id,
                                    quantity: item.quantity,
                                    low_stock_threshold: item.low_stock_threshold ? String(item.low_stock_threshold) : '',
                                    status: item.status,
                                    price: item.price !== null && item.price !== undefined ? String(item.price) : '',
                                  })
                                }
                                className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600"
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                type="button"
                                aria-label={`Remove ${item.medicine.name}`}
                                onClick={() => setDeleteTarget(item)}
                                className="w-8 h-8 rounded-lg border border-red-200 flex items-center justify-center text-red-600"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          )}

          {/* ANALYTICS TAB */}
          {tab === 'analytics' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <h2 className="font-display font-bold text-sm text-slate-900 mb-4">Stock Status Breakdown</h2>
                {stats.total === 0 ? (
                  <p className="text-sm text-slate-500">Add medicines to your inventory to view stock analytics.</p>
                ) : (
                  <div className="space-y-3">
                    {[
                      { label: 'In Stock', value: stats.available, color: 'bg-emerald-600' },
                      { label: 'Low Stock', value: stats.low, color: 'bg-amber-500' },
                      { label: 'Out of Stock', value: stats.out, color: 'bg-red-600' },
                    ].map(s => {
                      const pct = Math.round((s.value / stats.total) * 100)
                      return (
                        <div key={s.label}>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-slate-700 font-medium">{s.label}</span>
                            <span className="font-semibold text-slate-900">{s.value} ({pct}%)</span>
                          </div>
                          <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                            <div className={clsx('h-full rounded-full', s.color)} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <h2 className="font-display font-bold text-sm text-slate-900 mb-4">Inventory by Category</h2>
                <div className="space-y-2">
                  {CATEGORIES.map(cat => {
                    const items = inventory.filter(i => i.medicine.category === cat)
                    if (items.length === 0) return null
                    const avail = items.filter(i => i.status === 'available').length
                    return (
                      <div key={cat} className="flex items-center justify-between text-xs py-1 border-b border-slate-100 last:border-0">
                        <span className="text-slate-700 font-medium">{cat}</span>
                        <div className="flex gap-3">
                          <span className="text-slate-500">{items.length} listed</span>
                          <span className="text-emerald-700 font-semibold">{avail} in stock</span>
                        </div>
                      </div>
                    )
                  })}
                  {inventory.length === 0 && <p className="text-sm text-slate-500">No items listed yet.</p>}
                </div>
              </div>
            </div>
          )}

          {/* CUSTOMER REPORTS TAB */}
          {tab === 'reports' && (
            <div className="space-y-3">
              {reports.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
                  <CheckCircle size={28} className="text-emerald-600 mx-auto mb-2" />
                  <p className="font-semibold text-slate-900">No customer reports</p>
                  <p className="text-xs text-slate-500 mt-1">Customers have not flagged any issues with your listings.</p>
                </div>
              ) : (
                reports.map(r => (
                  <div key={r.id} className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm text-slate-900">
                          {r.medicine?.name || 'General Pharmacy Info'}
                        </span>
                        <span
                          className={clsx(
                            'text-[11px] font-semibold px-2 py-0.5 rounded-full border capitalize',
                            r.status === 'open'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : r.status === 'resolved'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-slate-100 text-slate-700 border-slate-200'
                          )}
                        >
                          {r.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">
                        Reason: <strong>{r.reason.replace(/_/g, ' ')}</strong> · Reported {formatLastUpdated(r.created_at)}
                      </p>
                      {r.details && <p className="text-xs text-slate-700 bg-slate-50 rounded-lg p-2">{r.details}</p>}
                    </div>
                    {r.status === 'open' && (
                      <div className="flex gap-2 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => handleResolveReport(r.id, 'resolved')}
                          className="h-8 px-3 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                        >
                          Mark Resolved
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolveReport(r.id, 'dismissed')}
                          className="h-8 px-3 rounded-lg border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* PROFILE & LICENSE TAB */}
          {tab === 'profile' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <form onSubmit={handleSaveProfile} className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                <h2 className="font-display font-bold text-base text-slate-900">Public Pharmacy Profile</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="prof-phone" className="block text-xs font-semibold text-slate-700 mb-1">Phone *</label>
                    <input
                      id="prof-phone"
                      required
                      value={profileForm.phone}
                      onChange={e => { setProfileForm(p => ({ ...p, phone: e.target.value })); setProfileDirty(true) }}
                      className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-hours" className="block text-xs font-semibold text-slate-700 mb-1">Operating Hours *</label>
                    <input
                      id="prof-hours"
                      required
                      value={profileForm.hours}
                      onChange={e => { setProfileForm(p => ({ ...p, hours: e.target.value })); setProfileDirty(true) }}
                      className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-area" className="block text-xs font-semibold text-slate-700 mb-1">Area *</label>
                    <select
                      id="prof-area"
                      value={profileForm.area}
                      onChange={e => { setProfileForm(p => ({ ...p, area: e.target.value })); setProfileDirty(true) }}
                      className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm bg-white"
                    >
                      {ADDIS_AREAS.map(a => <option key={a} value={a}>{a}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="prof-address" className="block text-xs font-semibold text-slate-700 mb-1">Address *</label>
                    <input
                      id="prof-address"
                      required
                      value={profileForm.address}
                      onChange={e => { setProfileForm(p => ({ ...p, address: e.target.value })); setProfileDirty(true) }}
                      className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-lat" className="block text-xs font-semibold text-slate-700 mb-1">Latitude</label>
                    <input
                      id="prof-lat"
                      type="number"
                      step="any"
                      value={profileForm.lat}
                      onChange={e => { setProfileForm(p => ({ ...p, lat: e.target.value })); setProfileDirty(true) }}
                      className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-lng" className="block text-xs font-semibold text-slate-700 mb-1">Longitude</label>
                    <input
                      id="prof-lng"
                      type="number"
                      step="any"
                      value={profileForm.lng}
                      onChange={e => { setProfileForm(p => ({ ...p, lng: e.target.value })); setProfileDirty(true) }}
                      className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="prof-threshold" className="block text-xs font-semibold text-slate-700 mb-1">
                      Low-Stock Warning Threshold (units) *
                    </label>
                    <input
                      id="prof-threshold"
                      type="number"
                      min={1}
                      max={10000}
                      required
                      value={profileForm.low_stock_threshold}
                      onChange={e => { setProfileForm(p => ({ ...p, low_stock_threshold: e.target.value })); setProfileDirty(true) }}
                      className="w-full sm:w-48 h-10 px-3 border border-slate-300 rounded-xl text-sm"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      When adding or updating stock, quantities at or below this number are automatically marked as Low Stock (0 = Out of Stock).
                    </p>
                  </div>
                  <div className="sm:col-span-2 space-y-1.5">
                    <span className="block text-xs font-semibold text-slate-700">Exact Map Position (click or drag pin)</span>
                    <LocationPicker
                      lat={profileForm.lat ? Number(profileForm.lat) : null}
                      lng={profileForm.lng ? Number(profileForm.lng) : null}
                      onChange={(lat, lng) => {
                        setProfileForm(p => ({ ...p, lat: String(lat), lng: String(lng) }))
                        setProfileDirty(true)
                      }}
                      height={220}
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.geolocation?.getCurrentPosition(pos => {
                        setProfileForm(p => ({ ...p, lat: pos.coords.latitude.toFixed(6), lng: pos.coords.longitude.toFixed(6) }))
                        setProfileDirty(true)
                      })
                    }}
                    className="h-9 px-3 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
                  >
                    <LocateFixed size={13} /> Update from GPS
                  </button>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="h-10 px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50"
                  >
                    {savingProfile ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Save Profile
                  </button>
                </div>
              </form>

              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                <h2 className="font-display font-bold text-base text-slate-900">Verification & License</h2>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Status</span>
                    <span className="font-semibold text-emerald-700 capitalize">{pharmacy.status}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">EFDA License</span>
                    <span className="font-mono text-xs font-semibold text-slate-900">{pharmacy.license_number}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Owner</span>
                    <span className="font-medium text-slate-900">{pharmacy.owner_name}</span>
                  </div>
                </div>
                {latestLicense && (
                  <button
                    type="button"
                    onClick={handlePreviewLicense}
                    disabled={previewLoading}
                    className="w-full h-10 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50 inline-flex items-center justify-center gap-2"
                  >
                    {previewLoading ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />}
                    View Current License <ExternalLink size={12} />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => replaceLicenseInputRef.current?.click()}
                  disabled={replacingLicense}
                  className="w-full h-10 rounded-xl border border-emerald-300 bg-emerald-50 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 inline-flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {replacingLicense ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                  Replace License Document
                </button>
                <input
                  ref={replaceLicenseInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf"
                  onChange={handleReplaceLicense}
                  className="sr-only"
                />

                <div className="pt-4 mt-2 border-t border-slate-100 space-y-2">
                  <Link
                    href="/auth/profile"
                    className="w-full h-9 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center justify-center"
                  >
                    Edit Owner Account &amp; Password
                  </Link>
                  <button
                    type="button"
                    onClick={() => setShowDeleteAccount(true)}
                    className="w-full h-9 rounded-xl border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 inline-flex items-center justify-center gap-1.5"
                  >
                    <Trash2 size={13} /> Delete Pharmacy &amp; Account
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ADD MEDICINE MODAL */}
      {showAddModal && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[3000] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-med-title"
          onClick={() => !adding && setShowAddModal(false)}
        >
          <form onSubmit={handleAddMedicine} className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4 my-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 id="add-med-title" className="font-display font-bold text-lg text-slate-900">Add Medicine to Inventory</h2>
              <button type="button" onClick={() => setShowAddModal(false)} aria-label="Close modal" className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100">
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100">
              <button
                type="button"
                onClick={() => setAddMode('catalog')}
                className={clsx(
                  'h-9 rounded-lg text-xs font-semibold transition-colors',
                  addMode === 'catalog' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                )}
              >
                Choose from catalog
              </button>
              <button
                type="button"
                onClick={() => setAddMode('custom')}
                className={clsx(
                  'h-9 rounded-lg text-xs font-semibold transition-colors',
                  addMode === 'custom' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                )}
              >
                Add custom medicine
              </button>
            </div>

            {addMode === 'catalog' ? (
              <div>
                <label htmlFor="add-med-select" className="block text-sm font-semibold text-slate-700 mb-1.5">Medicine *</label>
                <select
                  id="add-med-select"
                  required
                  value={addForm.medicine_id}
                  onChange={e => setAddForm(f => ({ ...f, medicine_id: Number(e.target.value) }))}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm bg-white"
                >
                  <option value={0}>Select a medicine...</option>
                  {unaddedMedicines.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.generic} · {m.dosage_form})
                    </option>
                  ))}
                </select>
                {unaddedMedicines.length === 0 && (
                  <p className="text-xs text-slate-500 mt-1">All catalog medicines are in your inventory—use &quot;Add custom medicine&quot; to add a new one.</p>
                )}
              </div>
            ) : (
              <div className="space-y-3 border border-slate-200 rounded-xl p-3.5 bg-slate-50">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="cm-name" className="block text-xs font-semibold text-slate-700 mb-1">Medicine / Brand Name *</label>
                    <input
                      id="cm-name"
                      required
                      placeholder="e.g. Augmentin 625mg"
                      value={customMedForm.name}
                      onChange={e => setCustomMedForm(f => ({ ...f, name: e.target.value }))}
                      className="w-full h-9 px-3 border border-slate-300 rounded-lg text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="cm-generic" className="block text-xs font-semibold text-slate-700 mb-1">Generic Name *</label>
                    <input
                      id="cm-generic"
                      required
                      placeholder="e.g. Amoxicillin/Clavulanate"
                      value={customMedForm.generic}
                      onChange={e => setCustomMedForm(f => ({ ...f, generic: e.target.value }))}
                      className="w-full h-9 px-3 border border-slate-300 rounded-lg text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="cm-strength" className="block text-xs font-semibold text-slate-700 mb-1">Strength</label>
                    <input
                      id="cm-strength"
                      placeholder="e.g. 625mg"
                      value={customMedForm.strength}
                      onChange={e => setCustomMedForm(f => ({ ...f, strength: e.target.value }))}
                      className="w-full h-9 px-3 border border-slate-300 rounded-lg text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="cm-form" className="block text-xs font-semibold text-slate-700 mb-1">Dosage Form</label>
                    <select
                      id="cm-form"
                      value={customMedForm.dosage_form}
                      onChange={e => setCustomMedForm(f => ({ ...f, dosage_form: e.target.value }))}
                      className="w-full h-9 px-3 border border-slate-300 rounded-lg text-sm bg-white"
                    >
                      {DOSAGE_FORMS.map(df => <option key={df} value={df}>{df}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <div>
                    <label htmlFor="cm-cat" className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                    <select
                      id="cm-cat"
                      value={customMedForm.category}
                      onChange={e => setCustomMedForm(f => ({ ...f, category: e.target.value }))}
                      className="w-full h-9 px-3 border border-slate-300 rounded-lg text-sm bg-white"
                    >
                      {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 mt-4">
                    <input
                      type="checkbox"
                      checked={customMedForm.requires_rx}
                      onChange={e => setCustomMedForm(f => ({ ...f, requires_rx: e.target.checked }))}
                      className="w-4 h-4 accent-emerald-700"
                    />
                    Requires Prescription (Rx)
                  </label>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="add-qty" className="block text-sm font-semibold text-slate-700 mb-1.5">Quantity *</label>
                <input
                  id="add-qty"
                  type="number"
                  min={0}
                  required
                  value={addForm.quantity}
                  onChange={e => {
                    const qty = Math.max(0, parseInt(e.target.value, 10) || 0)
                    const threshold = addForm.low_stock_threshold === '' ? (pharmacy?.low_stock_threshold ?? 10) : (parseInt(addForm.low_stock_threshold, 10) || 10)
                    const nextStatus: StockStatus = qty === 0 ? 'out' : qty <= threshold ? 'low' : 'available'
                    setAddForm(f => ({ ...f, quantity: qty, status: nextStatus }))
                  }}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <div>
                <label htmlFor="add-threshold" className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Low Stock ≤
                </label>
                <input
                  id="add-threshold"
                  type="number"
                  min={1}
                  max={10000}
                  placeholder={`Default: ${pharmacy?.low_stock_threshold ?? 10}`}
                  value={addForm.low_stock_threshold}
                  onChange={e => setAddForm(f => ({ ...f, low_stock_threshold: e.target.value }))}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <div>
                <label htmlFor="add-price" className="block text-sm font-semibold text-slate-700 mb-1.5">Price (ETB)</label>
                <input
                  id="add-price"
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Optional"
                  value={addForm.price}
                  onChange={e => setAddForm(f => ({ ...f, price: e.target.value }))}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm"
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Status for this medicine:{' '}
              <strong>
                {addForm.quantity === 0
                  ? 'Out of Stock'
                  : addForm.quantity <= (addForm.low_stock_threshold === '' ? (pharmacy?.low_stock_threshold ?? 10) : (parseInt(addForm.low_stock_threshold, 10) || 10))
                    ? 'Low Stock'
                    : 'In Stock'}
              </strong>{' '}
              (low-stock alert at ≤ {addForm.low_stock_threshold === '' ? (pharmacy?.low_stock_threshold ?? 10) : addForm.low_stock_threshold} units)
            </p>

            <div className="flex gap-3 pt-2">
              <button type="button" onClick={() => setShowAddModal(false)} className="flex-1 h-10 border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50">
                Cancel
              </button>
              <button type="submit" disabled={adding || (addMode === 'catalog' && unaddedMedicines.length === 0)} className="flex-1 h-10 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-sm font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-2">
                {adding && <Loader2 size={14} className="animate-spin" />} Add Medicine
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove medicine from inventory?"
        description={`Remove "${deleteTarget?.medicine.name}" from ${pharmacy.name}? Customers will no longer see it listed for your pharmacy.`}
        confirmLabel="Remove"
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={showDeleteAccount}
        title="Delete pharmacy & account permanently?"
        description={`This will permanently remove ${pharmacy.name}, all of its inventory entries, uploaded license files, and your login account. This cannot be undone.`}
        confirmLabel="Yes, Delete Permanently"
        variant="danger"
        loading={deletingAccount}
        onConfirm={handleDeletePharmacyAccount}
        onCancel={() => !deletingAccount && setShowDeleteAccount(false)}
      />
    </>
  )
}
