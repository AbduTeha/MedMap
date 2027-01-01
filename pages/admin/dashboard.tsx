import Head from 'next/head'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/router'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Building2, Package, Users, CheckCircle, XCircle, Clock, Search, Pencil, Trash2,
  Plus, Eye, ShieldCheck, ShieldX, BarChart3, X, Save, Loader2, MapPin, RefreshCw,
  ClipboardList, Boxes, ExternalLink, ShieldAlert, RotateCcw, Flag, KeyRound, Copy, Link2, type LucideIcon
} from 'lucide-react'
import toast from 'react-hot-toast'
import clsx from 'clsx'
import Navbar from '../../components/Navbar'
import ConfirmDialog from '../../components/ConfirmDialog'
import Pagination from '../../components/Pagination'
import { useAuth } from '../../lib/authContext'
import { getAuthHeaders } from '../../lib/supabase'
import {
  ADDIS_AREAS,
  CATEGORIES,
  DOSAGE_FORMS,
  formatLastUpdated,
  type AdminAuditLog,
  type InventoryReport,
  type Medicine,
  type Pharmacy,
  type PharmacyLicense,
  type PharmacyStatus,
  type Profile,
  type UserRole,
} from '../../lib/data'
import { notifySuccess, notifyError } from '../../lib/notify'

const LocationPicker = dynamic(() => import('../../components/LocationPicker'), {
  ssr: false,
  loading: () => <div className="h-[200px] rounded-xl bg-slate-100 animate-pulse" />,
})

type Tab = 'overview' | 'requests' | 'pharmacies' | 'medicines' | 'inventory' | 'reports' | 'users' | 'audit'

interface MonitorInventoryRow {
  id: number
  pharmacy_id: number
  medicine_id: number
  quantity: number
  status: string
  price: number | null
  last_updated: string
  pharmacy?: { id: number; name: string; area: string; status: string }
  medicine?: { id: number; name: string; generic: string; strength: string; dosage_form: string }
}

type ConfirmActionState =
  | { type: 'approve'; pharmacy: Pharmacy }
  | { type: 'reject'; pharmacy: Pharmacy }
  | { type: 'suspend'; pharmacy: Pharmacy }
  | { type: 'reactivate'; pharmacy: Pharmacy }
  | { type: 'delete_pharm'; pharmacy: Pharmacy }
  | { type: 'delete_med'; medicine: Medicine }
  | null

export default function AdminDashboard() {
  const router = useRouter()
  const { loading: authLoading, user, profile } = useAuth()

  const [tab, setTab] = useState<Tab>('overview')
  const [loadingData, setLoadingData] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([])
  const [licenses, setLicenses] = useState<PharmacyLicense[]>([])
  const [medicines, setMedicines] = useState<Medicine[]>([])
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [inventoryRows, setInventoryRows] = useState<MonitorInventoryRow[]>([])
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([])
  const [reports, setReports] = useState<InventoryReport[]>([])
  const [resetRequests, setResetRequests] = useState<Array<{
    id: number
    user_id: string | null
    email: string
    contact_info: string | null
    status: 'pending' | 'approved' | 'used' | 'dismissed'
    created_at: string
  }>>([])
  const [generatedLinks, setGeneratedLinks] = useState<Record<number, string>>({})
  const [generatingLinkId, setGeneratingLinkId] = useState<number | null>(null)

  const [searchPharm, setSearchPharm] = useState('')
  const [filterPharmStatus, setFilterPharmStatus] = useState<'all' | PharmacyStatus>('all')
  const [searchMed, setSearchMed] = useState('')
  const [searchInv, setSearchInv] = useState('')
  const [searchUser, setSearchUser] = useState('')
  const [filterRole, setFilterRole] = useState<'all' | UserRole>('all')

  const PAGE_SIZE = 10
  const [pagePharm, setPagePharm] = useState(1)
  const [pageMed, setPageMed] = useState(1)
  const [pageInv, setPageInv] = useState(1)
  const [pageReports, setPageReports] = useState(1)
  const [pageUsers, setPageUsers] = useState(1)
  const [pageAudit, setPageAudit] = useState(1)

  const [confirmState, setConfirmState] = useState<ConfirmActionState>(null)
  const [confirmLoading, setConfirmLoading] = useState(false)

  // License preview modal
  const [licenseModal, setLicenseModal] = useState<{
    pharmacy: Pharmacy
    signedUrl: string
    license: PharmacyLicense
  } | null>(null)
  const [loadingLicenseId, setLoadingLicenseId] = useState<number | null>(null)

  // Edit / Add modals
  const [editPharm, setEditPharm] = useState<Pharmacy | null>(null)
  const [savingPharm, setSavingPharm] = useState(false)

  const [medModal, setMedModal] = useState<{ mode: 'add' | 'edit'; data: Partial<Medicine> } | null>(null)
  const [savingMed, setSavingMed] = useState(false)

  const [resetTarget, setResetTarget] = useState<Profile | null>(null)
  const [tempPassword, setTempPassword] = useState('')
  const [resettingPass, setResettingPass] = useState(false)

  const loadOverview = useCallback(async () => {
    setLoadingData(true)
    setLoadError('')
    try {
      const headers = await getAuthHeaders()
      const res = await fetch('/api/admin/overview', { headers })
      const data = await res.json()
      if (!res.ok) {
        setLoadError(data.error || 'Failed to load administrator data.')
        setLoadingData(false)
        return
      }
      setPharmacies(data.pharmacies || [])
      setLicenses(data.licenses || [])
      setMedicines(data.medicines || [])
      setProfiles(data.profiles || [])
      setInventoryRows(data.inventory || [])
      setAuditLogs(data.auditLogs || [])
      setReports(data.reports || [])
      setResetRequests(data.resetRequests || [])
    } catch {
      setLoadError('Network error while loading administrator console.')
    } finally {
      setLoadingData(false)
    }
  }, [])

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.replace('/admin/login')
      return
    }
    if (profile?.role === 'admin') {
      loadOverview()
    } else {
      setLoadingData(false)
    }
  }, [authLoading, user, profile, router, loadOverview])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (licenseModal) setLicenseModal(null)
        if (editPharm && !savingPharm) setEditPharm(null)
        if (medModal && !savingMed) setMedModal(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [licenseModal, editPharm, savingPharm, medModal, savingMed])

  const stats = useMemo(() => {
    const pending = pharmacies.filter(p => p.status === 'pending')
    const approved = pharmacies.filter(p => p.status === 'approved')
    const rejected = pharmacies.filter(p => p.status === 'rejected')
    const suspended = pharmacies.filter(p => p.status === 'suspended')
    const customers = profiles.filter(u => u.role === 'customer')
    return {
      totalPharmacies: pharmacies.length,
      pendingCount: pending.length,
      approvedCount: approved.length,
      rejectedCount: rejected.length,
      suspendedCount: suspended.length,
      customerCount: customers.length,
      medicineCount: medicines.length,
      inventoryCount: inventoryRows.length,
      pendingList: pending,
    }
  }, [pharmacies, profiles, medicines, inventoryRows])

  const licenseByPharmacy = useMemo(() => {
    const map = new Map<number, PharmacyLicense>()
    for (const lic of licenses) {
      if (!map.has(lic.pharmacy_id)) map.set(lic.pharmacy_id, lic)
    }
    return map
  }, [licenses])

  const openLicensePreview = async (pharmacy: Pharmacy) => {
    setLoadingLicenseId(pharmacy.id)
    try {
      const headers = await getAuthHeaders()
      const res = await fetch(`/api/admin/license-url?pharmacyId=${pharmacy.id}`, { headers })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'No license document available for this pharmacy.')
        setLoadingLicenseId(null)
        return
      }
      setLicenseModal({ pharmacy, signedUrl: data.signedUrl, license: data.license })
    } catch {
      toast.error('Network error while loading license preview.')
    } finally {
      setLoadingLicenseId(null)
    }
  }

  const executeConfirmedAction = async (reason?: string) => {
    if (!confirmState) return
    setConfirmLoading(true)
    try {
      const headers = { ...(await getAuthHeaders()), 'Content-Type': 'application/json' }

      if (confirmState.type === 'approve' || confirmState.type === 'reactivate' || confirmState.type === 'reject' || confirmState.type === 'suspend') {
        const res = await fetch('/api/admin/pharmacies', {
          method: 'PATCH',
          headers,
          body: JSON.stringify({
            id: confirmState.pharmacy.id,
            action: confirmState.type,
            reason,
          }),
        })
        const data = await res.json()
        if (!res.ok) {
          notifyError(data.error || 'Action failed.')
          setConfirmLoading(false)
          return
        }
        const baseMsg =
          confirmState.type === 'approve'
            ? 'Pharmacy approved and verified!'
            : confirmState.type === 'reactivate'
              ? 'Pharmacy reactivated!'
              : confirmState.type === 'reject'
                ? 'Application rejected. The reason is now visible in the pharmacy portal.'
                : 'Pharmacy suspended.'
        notifySuccess(baseMsg, { celebrate: true })
      } else if (confirmState.type === 'delete_pharm') {
        const res = await fetch(`/api/admin/pharmacies?id=${confirmState.pharmacy.id}`, {
          method: 'DELETE',
          headers,
        })
        const data = await res.json()
        if (!res.ok) {
          toast.error(data.error || 'Failed to delete pharmacy.')
          setConfirmLoading(false)
          return
        }
        toast.success('Pharmacy deleted')
      } else if (confirmState.type === 'delete_med') {
        const res = await fetch(`/api/admin/medicines?id=${confirmState.medicine.id}`, {
          method: 'DELETE',
          headers,
        })
        const data = await res.json()
        if (!res.ok) {
          toast.error(data.error || 'Failed to delete medicine.')
          setConfirmLoading(false)
          return
        }
        toast.success('Medicine deleted from catalog')
      }

      setConfirmState(null)
      await loadOverview()
    } catch {
      toast.error('Network error while performing action.')
    } finally {
      setConfirmLoading(false)
    }
  }

  const handleSavePharmacyEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editPharm) return
    setSavingPharm(true)
    try {
      const headers = { ...(await getAuthHeaders()), 'Content-Type': 'application/json' }
      const res = await fetch('/api/admin/pharmacies', {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ id: editPharm.id, action: 'edit', pharmacy: editPharm }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Failed to save pharmacy.')
        setSavingPharm(false)
        return
      }
      setEditPharm(null)
      toast.success('Pharmacy details updated')
      await loadOverview()
    } catch {
      toast.error('Network error while saving pharmacy.')
    } finally {
      setSavingPharm(false)
    }
  }

  const handleSaveMedicine = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!medModal) return
    if (!medModal.data.name?.trim() || !medModal.data.generic?.trim()) {
      toast.error('Brand/display name and generic name are required.')
      return
    }
    setSavingMed(true)
    try {
      const headers = { ...(await getAuthHeaders()), 'Content-Type': 'application/json' }
      const res = await fetch('/api/admin/medicines', {
        method: medModal.mode === 'add' ? 'POST' : 'PATCH',
        headers,
        body: JSON.stringify(medModal.data),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Could not save medicine.')
        setSavingMed(false)
        return
      }
      setMedModal(null)
      toast.success(medModal.mode === 'add' ? 'Medicine added to catalog' : 'Medicine updated')
      await loadOverview()
    } catch {
      toast.error('Network error while saving medicine.')
    } finally {
      setSavingMed(false)
    }
  }

  const handleGenerateResetLink = async (requestId: number) => {
    setGeneratingLinkId(requestId)
    try {
      const headers = { ...(await getAuthHeaders()), 'Content-Type': 'application/json' }
      const res = await fetch('/api/admin/reset-requests', {
        method: 'POST',
        headers,
        body: JSON.stringify({ id: requestId }),
      })
      const data = await res.json()
      if (!res.ok || !data.resetLink) {
        notifyError(data.error || 'Could not generate reset link.')
        setGeneratingLinkId(null)
        return
      }
      setGeneratedLinks(prev => ({ ...prev, [requestId]: data.resetLink }))
      notifySuccess('One-time reset link generated! Copy and send it to the user.', { celebrate: true })
      await loadOverview()
    } catch {
      notifyError('We could not connect. Check your internet connection and try again.')
    } finally {
      setGeneratingLinkId(null)
    }
  }

  const handleDismissResetRequest = async (requestId: number) => {
    try {
      const headers = await getAuthHeaders()
      const res = await fetch(`/api/admin/reset-requests?id=${requestId}`, {
        method: 'DELETE',
        headers,
      })
      if (!res.ok) {
        notifyError('Could not dismiss request.')
        return
      }
      notifySuccess('Reset request dismissed.')
      await loadOverview()
    } catch {
      notifyError('We could not connect. Check your internet connection and try again.')
    }
  }

  const handleResetUserPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!resetTarget) return
    if (tempPassword.length < 8) {
      notifyError('Temporary password must be at least 8 characters long.')
      return
    }
    setResettingPass(true)
    try {
      const headers = { ...(await getAuthHeaders()), 'Content-Type': 'application/json' }
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers,
        body: JSON.stringify({ id: resetTarget.id, new_password: tempPassword }),
      })
      const data = await res.json()
      if (!res.ok) {
        notifyError(data.error || 'Could not reset password.')
        setResettingPass(false)
        return
      }
      setResetTarget(null)
      setTempPassword('')
      notifySuccess(data.message || 'Temporary password set!', { celebrate: true })
      await loadOverview()
    } catch {
      notifyError('We could not connect. Check your internet connection and try again.')
    } finally {
      setResettingPass(false)
    }
  }

  const handleRoleChange = async (targetUser: Profile, newRole: UserRole) => {
    try {
      const headers = { ...(await getAuthHeaders()), 'Content-Type': 'application/json' }
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ id: targetUser.id, role: newRole }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Could not update role.')
        return
      }
      toast.success(`Updated role for ${targetUser.email} to ${newRole}`)
      await loadOverview()
    } catch {
      toast.error('Network error while updating user role.')
    }
  }

  const handleReportAction = async (reportId: number, status: 'resolved' | 'dismissed') => {
    try {
      const headers = { ...(await getAuthHeaders()), 'Content-Type': 'application/json' }
      const res = await fetch('/api/reports', {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ id: reportId, status }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Failed to update report.')
        return
      }
      toast.success(`Report marked as ${status}`)
      await loadOverview()
    } catch {
      toast.error('We couldn’t connect. Check your internet connection and try again.')
    }
  }

  const filteredPharmacies = useMemo(() => {
    const q = searchPharm.trim().toLowerCase()
    return pharmacies
      .filter(p => (filterPharmStatus === 'all' ? true : p.status === filterPharmStatus))
      .filter(
        p =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.area.toLowerCase().includes(q) ||
          p.owner_name.toLowerCase().includes(q) ||
          p.license_number.toLowerCase().includes(q)
      )
  }, [pharmacies, filterPharmStatus, searchPharm])

  const filteredMedicines = useMemo(() => {
    const q = searchMed.trim().toLowerCase()
    return medicines.filter(
      m =>
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.generic.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
    )
  }, [medicines, searchMed])

  const filteredInventory = useMemo(() => {
    const q = searchInv.trim().toLowerCase()
    return inventoryRows.filter(
      row =>
        !q ||
        row.pharmacy?.name.toLowerCase().includes(q) ||
        row.medicine?.name.toLowerCase().includes(q) ||
        row.medicine?.generic.toLowerCase().includes(q)
    )
  }, [inventoryRows, searchInv])

  const filteredUsers = useMemo(() => {
    const q = searchUser.trim().toLowerCase()
    return profiles
      .filter(u => (filterRole === 'all' ? true : u.role === filterRole))
      .filter(
        u =>
          !q ||
          u.email.toLowerCase().includes(q) ||
          (u.full_name || '').toLowerCase().includes(q) ||
          (u.phone || '').toLowerCase().includes(q)
      )
  }, [profiles, filterRole, searchUser])

  const paginatedPharmacies = filteredPharmacies.slice((pagePharm - 1) * PAGE_SIZE, pagePharm * PAGE_SIZE)
  const paginatedMedicines = filteredMedicines.slice((pageMed - 1) * PAGE_SIZE, pageMed * PAGE_SIZE)
  const paginatedInventory = filteredInventory.slice((pageInv - 1) * PAGE_SIZE, pageInv * PAGE_SIZE)
  const paginatedReports = reports.slice((pageReports - 1) * PAGE_SIZE, pageReports * PAGE_SIZE)
  const paginatedUsers = filteredUsers.slice((pageUsers - 1) * PAGE_SIZE, pageUsers * PAGE_SIZE)
  const paginatedAuditLogs = auditLogs.slice((pageAudit - 1) * PAGE_SIZE, pageAudit * PAGE_SIZE)

  const statusBadge = (status: PharmacyStatus) => {
    const map: Record<PharmacyStatus, string> = {
      approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      pending: 'bg-amber-50 text-amber-800 border-amber-200',
      rejected: 'bg-red-50 text-red-800 border-red-200',
      suspended: 'bg-slate-200 text-slate-800 border-slate-300',
    }
    return map[status]
  }

  if (authLoading || loadingData) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar subtitle="Administrator console" />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 size={28} className="animate-spin text-emerald-700" />
        </div>
      </div>
    )
  }

  if (profile?.role !== 'admin') {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar subtitle="Access restricted" />
        <main id="main-content" className="flex-1 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-3xl p-8 text-center space-y-4">
            <ShieldAlert size={36} className="text-red-600 mx-auto" />
            <h1 className="font-display font-bold text-xl text-slate-900">Administrator Access Required</h1>
            <p className="text-sm text-slate-600">
              You do not have administrator permissions to view this console.
            </p>
            <Link href="/" className="inline-flex h-10 px-5 items-center justify-center rounded-xl bg-emerald-700 text-white text-sm font-semibold">
              Return to MedMap
            </Link>
          </div>
        </main>
      </div>
    )
  }

  const TABS: { id: Tab; label: string; icon: LucideIcon; badge?: number }[] = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'requests', label: 'Applications', icon: Clock, badge: stats.pendingCount || undefined },
    { id: 'pharmacies', label: 'Pharmacies', icon: Building2 },
    { id: 'medicines', label: 'Medicines', icon: Package },
    { id: 'inventory', label: 'Inventory Monitor', icon: Boxes },
    { id: 'reports', label: 'Reports', icon: Flag, badge: reports.filter(r => r.status === 'open').length || undefined },
    { id: 'users', label: 'Users', icon: Users, badge: resetRequests.filter(r => r.status === 'pending').length || undefined },
    { id: 'audit', label: 'Audit Logs', icon: ClipboardList },
  ]

  return (
    <>
      <Head>
        <title>Admin Console — MedMap</title>
      </Head>
      <div className="min-h-screen flex flex-col bg-slate-50">
        <Navbar subtitle="Administrator console" />

        <main id="main-content" className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display font-extrabold text-2xl text-slate-900">Platform Administration</h1>
              <p className="text-xs text-slate-600 mt-0.5">Verify pharmacy licenses, manage catalog & monitor platform activity</p>
            </div>
            <button
              type="button"
              onClick={loadOverview}
              className="h-9 px-3.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1.5"
            >
              <RefreshCw size={13} /> Refresh Data
            </button>
          </div>

          {loadError && (
            <div role="alert" className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-center justify-between">
              <span>{loadError}</span>
              <button type="button" onClick={loadOverview} className="px-3 py-1 rounded-lg bg-red-100 text-xs font-semibold">Retry</button>
            </div>
          )}

          {/* TABS */}
          <div role="tablist" aria-label="Admin sections" className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto">
            {TABS.map(t => {
              const Icon = t.icon
              return (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={tab === t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={clsx(
                    'h-11 px-4 text-sm font-semibold flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap -mb-px',
                    tab === t.id
                      ? 'border-emerald-700 text-emerald-800'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  )}
                >
                  <Icon size={15} />
                  {t.label}
                  {t.badge ? (
                    <span className="ml-1 px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold">
                      {t.badge}
                    </span>
                  ) : null}
                </button>
              )
            })}
          </div>

          {/* OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: 'Total Pharmacies', value: stats.totalPharmacies, sub: `${stats.approvedCount} approved`, color: 'text-slate-900' },
                  { label: 'Pending Review', value: stats.pendingCount, sub: `${stats.rejectedCount} rejected · ${stats.suspendedCount} suspended`, color: 'text-amber-700' },
                  { label: 'Registered Customers', value: stats.customerCount, sub: `${profiles.length} total accounts`, color: 'text-emerald-800' },
                  { label: 'Catalog & Stock', value: stats.medicineCount, sub: `${stats.inventoryCount} inventory records`, color: 'text-emerald-700' },
                ].map(card => (
                  <div key={card.label} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                    <p className="text-xs font-medium text-slate-500">{card.label}</p>
                    <p className={clsx('font-display font-extrabold text-3xl mt-1', card.color)}>{card.value}</p>
                    <p className="text-xs text-slate-500 mt-1">{card.sub}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                  <h2 className="font-display font-bold text-sm text-slate-900 mb-4">Pharmacies by Verification Status</h2>
                  <div className="space-y-3">
                    {(
                      [
                        { key: 'approved', label: 'Approved', count: stats.approvedCount, bar: 'bg-emerald-600' },
                        { key: 'pending', label: 'Pending', count: stats.pendingCount, bar: 'bg-amber-500' },
                        { key: 'rejected', label: 'Rejected', count: stats.rejectedCount, bar: 'bg-red-600' },
                        { key: 'suspended', label: 'Suspended', count: stats.suspendedCount, bar: 'bg-slate-500' },
                      ] as const
                    ).map(item => {
                      const pct = stats.totalPharmacies > 0 ? Math.round((item.count / stats.totalPharmacies) * 100) : 0
                      return (
                        <div key={item.key} className="flex items-center gap-3">
                          <span className="w-24 text-xs font-medium text-slate-700">{item.label}</span>
                          <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                            <div className={clsx('h-full rounded-full', item.bar)} style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-xs font-semibold text-slate-800 w-10 text-right">{item.count}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-display font-bold text-sm text-slate-900">Recent Admin Audit Activity</h2>
                    <button type="button" onClick={() => setTab('audit')} className="text-xs font-semibold text-emerald-700 hover:underline">
                      View all
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    {auditLogs.slice(0, 5).map(log => (
                      <div key={log.id} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
                        <div>
                          <span className="font-semibold text-slate-900">{log.action.replace(/_/g, ' ')}</span>
                          <span className="text-slate-500 ml-2">({log.target_type} #{log.target_id})</span>
                        </div>
                        <span className="text-slate-400">{formatLastUpdated(log.created_at)}</span>
                      </div>
                    ))}
                    {auditLogs.length === 0 && <p className="text-sm text-slate-500">No audit events recorded yet.</p>}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* PENDING APPLICATIONS */}
          {tab === 'requests' && (
            <div className="space-y-4">
              <h2 className="font-display font-bold text-lg text-slate-900">Pending Pharmacy Applications ({stats.pendingCount})</h2>
              {stats.pendingList.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
                  <CheckCircle size={32} className="text-emerald-600 mx-auto mb-3" />
                  <p className="font-semibold text-slate-900">All applications reviewed</p>
                  <p className="text-sm text-slate-500 mt-1">No pending pharmacy registrations awaiting verification.</p>
                </div>
              ) : (
                stats.pendingList.map(p => {
                  const lic = licenseByPharmacy.get(p.id)
                  return (
                    <div key={p.id} className="bg-white border border-amber-200 rounded-2xl p-5 shadow-sm">
                      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                        <div className="flex-1 space-y-3">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-display font-bold text-lg text-slate-900">{p.name}</h3>
                            <span className="text-xs bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-0.5 rounded-full font-semibold">
                              Pending Review
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                            <div><span className="text-slate-500">Owner:</span> <strong className="text-slate-900">{p.owner_name}</strong></div>
                            <div><span className="text-slate-500">Email:</span> <strong className="text-slate-900">{p.owner_email}</strong></div>
                            <div><span className="text-slate-500">Phone:</span> <strong className="text-slate-900">{p.phone}</strong></div>
                            <div><span className="text-slate-500">Area:</span> <strong className="text-slate-900">{p.area}</strong></div>
                            <div><span className="text-slate-500">Address:</span> <strong className="text-slate-900">{p.address}</strong></div>
                            <div><span className="text-slate-500">EFDA License:</span> <strong className="font-mono text-slate-900">{p.license_number}</strong></div>
                          </div>
                          {p.notes && (
                            <p className="text-xs bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-700">
                              <strong>Applicant notes:</strong> {p.notes}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap lg:flex-col gap-2 flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => openLicensePreview(p)}
                            disabled={loadingLicenseId === p.id || !lic}
                            className="h-9 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                          >
                            {loadingLicenseId === p.id ? <Loader2 size={14} className="animate-spin" /> : <Eye size={14} />}
                            {lic ? 'Preview License' : 'No File Uploaded'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmState({ type: 'approve', pharmacy: p })}
                            className="h-9 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                          >
                            <CheckCircle size={14} /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmState({ type: 'reject', pharmacy: p })}
                            className="h-9 px-4 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                          >
                            <XCircle size={14} /> Reject with Reason
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          )}

          {/* PHARMACIES TAB */}
          {tab === 'pharmacies' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    aria-label="Search pharmacies"
                    value={searchPharm}
                    onChange={e => { setSearchPharm(e.target.value); setPagePharm(1) }}
                    placeholder="Search by pharmacy name, area, owner, or license..."
                    className="w-full h-10 pl-10 pr-4 border border-slate-300 rounded-xl text-sm bg-white"
                  />
                </div>
                <select
                  aria-label="Filter pharmacies by status"
                  value={filterPharmStatus}
                  onChange={e => { setFilterPharmStatus(e.target.value as 'all' | PharmacyStatus); setPagePharm(1) }}
                  className="h-10 px-3 border border-slate-300 rounded-xl text-sm bg-white"
                >
                  <option value="all">All Statuses</option>
                  <option value="approved">Approved</option>
                  <option value="pending">Pending</option>
                  <option value="rejected">Rejected</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>

              <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
                      <th className="px-4 py-3">Pharmacy</th>
                      <th className="px-4 py-3">Owner</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">License</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedPharmacies.map(p => (
                      <tr key={p.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{p.name}</div>
                          <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                            <MapPin size={11} /> {p.area} · {p.address}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-slate-800">{p.owner_name}</div>
                          <div className="text-xs text-slate-500">{p.owner_email}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={clsx('inline-block text-xs font-semibold px-2.5 py-1 rounded-full border capitalize', statusBadge(p.status))}>
                            {p.status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-mono text-xs text-slate-700">{p.license_number}</div>
                          {licenseByPharmacy.has(p.id) && (
                            <button
                              type="button"
                              onClick={() => openLicensePreview(p)}
                              className="text-xs font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1 mt-0.5"
                            >
                              <Eye size={11} /> Preview file
                            </button>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {p.status === 'pending' && (
                              <>
                                <button type="button" onClick={() => setConfirmState({ type: 'approve', pharmacy: p })} className="h-8 px-2.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold">
                                  Approve
                                </button>
                                <button type="button" onClick={() => setConfirmState({ type: 'reject', pharmacy: p })} className="h-8 px-2.5 rounded-lg bg-red-50 text-red-700 border border-red-200 text-xs font-semibold">
                                  Reject
                                </button>
                              </>
                            )}
                            {p.status === 'approved' && (
                              <button type="button" onClick={() => setConfirmState({ type: 'suspend', pharmacy: p })} className="h-8 px-2.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold inline-flex items-center gap-1">
                                <ShieldX size={12} /> Suspend
                              </button>
                            )}
                            {(p.status === 'suspended' || p.status === 'rejected') && (
                              <button type="button" onClick={() => setConfirmState({ type: 'reactivate', pharmacy: p })} className="h-8 px-2.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold inline-flex items-center gap-1">
                                <RotateCcw size={12} /> Reactivate
                              </button>
                            )}
                            <button type="button" aria-label={`Edit ${p.name}`} onClick={() => setEditPharm({ ...p })} className="w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 inline-flex items-center justify-center">
                              <Pencil size={14} />
                            </button>
                            <button type="button" aria-label={`Delete ${p.name}`} onClick={() => setConfirmState({ type: 'delete_pharm', pharmacy: p })} className="w-8 h-8 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 inline-flex items-center justify-center">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <Pagination currentPage={pagePharm} totalItems={filteredPharmacies.length} pageSize={PAGE_SIZE} onPageChange={setPagePharm} />
              </div>

              <div className="md:hidden space-y-3">
                {paginatedPharmacies.map(p => (
                  <div key={p.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-slate-900">{p.name}</h3>
                        <p className="text-xs text-slate-500">{p.area} · {p.owner_name}</p>
                      </div>
                      <span className={clsx('text-xs font-semibold px-2.5 py-0.5 rounded-full border capitalize', statusBadge(p.status))}>
                        {p.status}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                      {licenseByPharmacy.has(p.id) && (
                        <button type="button" onClick={() => openLicensePreview(p)} className="h-8 px-3 rounded-lg border border-slate-200 text-xs font-semibold">
                          Preview License
                        </button>
                      )}
                      {p.status === 'approved' && (
                        <button type="button" onClick={() => setConfirmState({ type: 'suspend', pharmacy: p })} className="h-8 px-3 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold">
                          Suspend
                        </button>
                      )}
                      {(p.status === 'suspended' || p.status === 'rejected') && (
                        <button type="button" onClick={() => setConfirmState({ type: 'reactivate', pharmacy: p })} className="h-8 px-3 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold">
                          Reactivate
                        </button>
                      )}
                      <button type="button" onClick={() => setEditPharm({ ...p })} className="h-8 px-3 rounded-lg border border-slate-200 text-xs font-semibold">
                        Edit
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* MEDICINES CATALOG TAB */}
          {tab === 'medicines' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    aria-label="Search medicine catalog"
                    value={searchMed}
                    onChange={e => { setSearchMed(e.target.value); setPageMed(1) }}
                    placeholder="Search medicine catalog..."
                    className="w-full h-10 pl-10 pr-4 border border-slate-300 rounded-xl text-sm bg-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setMedModal({
                      mode: 'add',
                      data: { name: '', generic: '', strength: '', dosage_form: 'Tablet', category: 'Antibiotics', requires_rx: false, description: '' },
                    })
                  }
                  className="h-10 px-4 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 sm:ml-auto"
                >
                  <Plus size={16} /> Add Medicine
                </button>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto shadow-sm">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
                      <th className="px-4 py-3">Medicine</th>
                      <th className="px-4 py-3">Generic</th>
                      <th className="px-4 py-3">Strength & Form</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Rx</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedMedicines.map(m => (
                      <tr key={m.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {m.name}
                          {m.is_custom && (
                            <span className="ml-2 px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 text-[10px] font-semibold">
                              Custom
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{m.generic}</td>
                        <td className="px-4 py-3 text-xs text-slate-600">{[m.strength, m.dosage_form].filter(Boolean).join(' · ')}</td>
                        <td className="px-4 py-3"><span className="text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded-lg">{m.category}</span></td>
                        <td className="px-4 py-3">{m.requires_rx ? <span className="text-xs bg-orange-50 text-orange-800 border border-orange-200 px-2 py-0.5 rounded font-semibold">Rx</span> : <span className="text-xs text-slate-400">No</span>}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex gap-1">
                            <button type="button" aria-label={`Edit ${m.name}`} onClick={() => setMedModal({ mode: 'edit', data: { ...m } })} className="w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 inline-flex items-center justify-center">
                              <Pencil size={14} />
                            </button>
                            <button type="button" aria-label={`Delete ${m.name}`} onClick={() => setConfirmState({ type: 'delete_med', medicine: m })} className="w-8 h-8 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 inline-flex items-center justify-center">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <Pagination currentPage={pageMed} totalItems={filteredMedicines.length} pageSize={PAGE_SIZE} onPageChange={setPageMed} />
              </div>
            </div>
          )}

          {/* INVENTORY MONITOR TAB */}
          {tab === 'inventory' && (
            <div className="space-y-4">
              <div className="relative max-w-md">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  aria-label="Filter monitored inventory"
                  value={searchInv}
                  onChange={e => { setSearchInv(e.target.value); setPageInv(1) }}
                  placeholder="Filter by pharmacy or medicine..."
                  className="w-full h-10 pl-10 pr-4 border border-slate-300 rounded-xl text-sm bg-white"
                />
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto shadow-sm">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
                      <th className="px-4 py-3">Pharmacy</th>
                      <th className="px-4 py-3">Medicine</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Qty</th>
                      <th className="px-4 py-3">Price</th>
                      <th className="px-4 py-3">Last Updated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedInventory.map(row => (
                      <tr key={row.id} className="border-b border-slate-100 last:border-0">
                        <td className="px-4 py-3 font-medium text-slate-900">{row.pharmacy?.name || `#${row.pharmacy_id}`}</td>
                        <td className="px-4 py-3 text-slate-700">{row.medicine?.name || `#${row.medicine_id}`}</td>
                        <td className="px-4 py-3 capitalize text-xs font-semibold">{row.status}</td>
                        <td className="px-4 py-3">{row.quantity}</td>
                        <td className="px-4 py-3">{row.price !== null ? `ETB ${row.price}` : '—'}</td>
                        <td className="px-4 py-3 text-xs text-slate-500">{formatLastUpdated(row.last_updated)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <Pagination currentPage={pageInv} totalItems={filteredInventory.length} pageSize={PAGE_SIZE} onPageChange={setPageInv} />
              </div>
            </div>
          )}

          {/* REPORTS TAB */}
          {tab === 'reports' && (
            <div className="space-y-3">
              <h2 className="font-display font-bold text-lg text-slate-900">
                Customer Accuracy Reports ({reports.filter(r => r.status === 'open').length} open)
              </h2>
              {reports.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-slate-500">
                  No customer reports submitted yet.
                </div>
              ) : (
                <>
                {paginatedReports.map(r => (
                  <div key={r.id} className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm text-slate-900">{r.pharmacy?.name || `Pharmacy #${r.pharmacy_id}`}</span>
                        {r.medicine && <span className="text-xs text-slate-600">· {r.medicine.name}</span>}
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
                        Reason: <strong>{r.reason.replace(/_/g, ' ')}</strong> · {formatLastUpdated(r.created_at)}
                        {r.reporter_email ? ` · by ${r.reporter_email}` : ''}
                      </p>
                      {r.details && <p className="text-xs text-slate-700 bg-slate-50 rounded-lg p-2">{r.details}</p>}
                    </div>
                    {r.status === 'open' && (
                      <div className="flex gap-2 flex-shrink-0">
                        <button type="button" onClick={() => handleReportAction(r.id, 'resolved')} className="h-8 px-3 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800">
                          Resolve
                        </button>
                        <button type="button" onClick={() => handleReportAction(r.id, 'dismissed')} className="h-8 px-3 rounded-lg border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50">
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))}
                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <Pagination currentPage={pageReports} totalItems={reports.length} pageSize={PAGE_SIZE} onPageChange={setPageReports} />
                </div>
                </>
              )}
            </div>
          )}

          {/* USERS TAB */}
          {tab === 'users' && (
            <div className="space-y-5">
              {/* Pending Password Reset Requests */}
              {resetRequests.filter(r => r.status === 'pending' || generatedLinks[r.id]).length > 0 && (
                <div className="bg-white border border-amber-200 rounded-2xl p-5 space-y-3 shadow-sm">
                  <div className="flex items-center gap-2">
                    <Link2 size={16} className="text-amber-700" />
                    <h2 className="font-display font-bold text-sm text-slate-900">
                      Password Reset Requests ({resetRequests.filter(r => r.status === 'pending').length} pending)
                    </h2>
                  </div>
                  <div className="space-y-2.5">
                    {resetRequests
                      .filter(r => r.status === 'pending' || generatedLinks[r.id])
                      .map(req => {
                        const link = generatedLinks[req.id]
                        return (
                          <div key={req.id} className="border border-slate-200 rounded-xl p-3.5 bg-slate-50 space-y-2">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div className="text-xs">
                                <div className="font-semibold text-slate-900">{req.email}</div>
                                <div className="text-slate-600 mt-0.5">
                                  Contact: <strong>{req.contact_info || 'Not provided'}</strong> · {formatLastUpdated(req.created_at)}
                                </div>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  disabled={generatingLinkId === req.id}
                                  onClick={() => handleGenerateResetLink(req.id)}
                                  className="h-8 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                                >
                                  {generatingLinkId === req.id ? <Loader2 size={12} className="animate-spin" /> : <Link2 size={12} />}
                                  {link ? 'Regenerate Link' : 'Generate Reset Link'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDismissResetRequest(req.id)}
                                  className="h-8 px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                >
                                  Dismiss
                                </button>
                              </div>
                            </div>
                            {link && (
                              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-200">
                                <input
                                  readOnly
                                  value={link}
                                  aria-label="Generated one-time reset link"
                                  className="flex-1 h-9 px-3 rounded-lg border border-emerald-300 bg-white text-xs font-mono text-slate-800"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(link)
                                    notifySuccess('Reset link copied! Send it to the user via SMS, Telegram, or phone.')
                                  }}
                                  className="h-9 px-3 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-semibold inline-flex items-center justify-center gap-1 hover:bg-emerald-100"
                                >
                                  <Copy size={13} /> Copy Link
                                </button>
                              </div>
                            )}
                          </div>
                        )
                      })}
                  </div>
                </div>
              )}
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    aria-label="Search users"
                    value={searchUser}
                    onChange={e => { setSearchUser(e.target.value); setPageUsers(1) }}
                    placeholder="Search users by name, email, or phone..."
                    className="w-full h-10 pl-10 pr-4 border border-slate-300 rounded-xl text-sm bg-white"
                  />
                </div>
                <select
                  aria-label="Filter by role"
                  value={filterRole}
                  onChange={e => { setFilterRole(e.target.value as 'all' | UserRole); setPageUsers(1) }}
                  className="h-10 px-3 border border-slate-300 rounded-xl text-sm bg-white"
                >
                  <option value="all">All Roles</option>
                  <option value="customer">Customers</option>
                  <option value="pharmacy">Pharmacies</option>
                  <option value="admin">Administrators</option>
                </select>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto shadow-sm">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
                      <th className="px-4 py-3">User</th>
                      <th className="px-4 py-3">Phone</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Joined</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedUsers.map(u => (
                      <tr key={u.id} className="border-b border-slate-100 last:border-0">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{u.full_name || 'Unnamed User'}</div>
                          <div className="text-xs text-slate-500">{u.email}</div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">{u.phone || '—'}</td>
                        <td className="px-4 py-3">
                          <select
                            aria-label={`Role for ${u.email}`}
                            value={u.role}
                            disabled={u.id === user?.id}
                            onChange={e => handleRoleChange(u, e.target.value as UserRole)}
                            className="h-8 px-2 border border-slate-300 rounded-lg text-xs bg-white disabled:opacity-60"
                          >
                            <option value="customer">customer</option>
                            <option value="pharmacy">pharmacy</option>
                            <option value="admin">admin</option>
                          </select>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">{new Date(u.created_at).toLocaleDateString()}</td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setResetTarget(u)
                              setTempPassword('')
                            }}
                            className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1"
                          >
                            <KeyRound size={12} aria-hidden="true" /> Reset Password
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <Pagination currentPage={pageUsers} totalItems={filteredUsers.length} pageSize={PAGE_SIZE} onPageChange={setPageUsers} />
              </div>
            </div>
          )}

          {/* AUDIT LOGS TAB */}
          {tab === 'audit' && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto shadow-sm">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Admin</th>
                    <th className="px-4 py-3">Target</th>
                    <th className="px-4 py-3">Details</th>
                    <th className="px-4 py-3">Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedAuditLogs.map(log => (
                    <tr key={log.id} className="border-b border-slate-100 last:border-0">
                      <td className="px-4 py-3 font-semibold text-slate-900 capitalize">{log.action.replace(/_/g, ' ')}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{log.admin_email || log.admin_id || 'System'}</td>
                      <td className="px-4 py-3 text-xs text-slate-700">{log.target_type} #{log.target_id}</td>
                      <td className="px-4 py-3 text-xs text-slate-500 font-mono">{JSON.stringify(log.details)}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{new Date(log.created_at).toLocaleString()}</td>
                    </tr>
                  ))}
                  {auditLogs.length === 0 && (
                    <tr><td colSpan={5} className="text-center py-10 text-slate-500">No audit log records yet.</td></tr>
                  )}
                </tbody>
              </table>
              <Pagination currentPage={pageAudit} totalItems={auditLogs.length} pageSize={PAGE_SIZE} onPageChange={setPageAudit} />
            </div>
          )}
        </main>
      </div>

      {/* LICENSE PREVIEW MODAL */}
      {licenseModal && (
        <div
          className="fixed inset-0 z-[3000] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lic-modal-title"
          onClick={() => setLicenseModal(null)}
        >
          <div className="bg-white rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 id="lic-modal-title" className="font-display font-bold text-lg text-slate-900">
                  License Document — {licenseModal.pharmacy.name}
                </h2>
                <p className="text-xs text-slate-500">
                  EFDA #{licenseModal.pharmacy.license_number} · {licenseModal.license.file_name}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={licenseModal.signedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-3 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
                >
                  Open in Tab <ExternalLink size={12} />
                </a>
                <button type="button" onClick={() => setLicenseModal(null)} aria-label="Close preview" className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100">
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="p-6 bg-slate-100 flex items-center justify-center max-h-[70vh] overflow-auto">
              {licenseModal.license.mime_type === 'application/pdf' ? (
                <iframe src={licenseModal.signedUrl} title="Pharmacy license PDF" className="w-full h-[60vh] rounded-xl bg-white" />
              ) : (
                <img src={licenseModal.signedUrl} alt={`License for ${licenseModal.pharmacy.name}`} className="max-h-[60vh] w-auto rounded-xl shadow" />
              )}
            </div>
            {licenseModal.pharmacy.status === 'pending' && (
              <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-3 bg-white">
                <button
                  type="button"
                  onClick={() => {
                    const p = licenseModal.pharmacy
                    setLicenseModal(null)
                    setConfirmState({ type: 'reject', pharmacy: p })
                  }}
                  className="h-10 px-4 rounded-xl border border-red-200 text-red-700 text-sm font-semibold hover:bg-red-50"
                >
                  Reject with Reason
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const p = licenseModal.pharmacy
                    setLicenseModal(null)
                    setConfirmState({ type: 'approve', pharmacy: p })
                  }}
                  className="h-10 px-5 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800"
                >
                  Approve Pharmacy
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* EDIT PHARMACY MODAL */}
      {editPharm && (
        <div className="fixed inset-0 z-[3000] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true" onClick={() => !savingPharm && setEditPharm(null)}>
          <form onSubmit={handleSavePharmacyEdit} className="bg-white rounded-2xl w-full max-w-lg p-6 space-y-4 my-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg text-slate-900">Edit Pharmacy Details</h2>
              <button type="button" onClick={() => setEditPharm(null)} aria-label="Close" className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100"><X size={16} /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pharmacy Name *</label>
                <input required value={editPharm.name} onChange={e => setEditPharm(ep => (ep ? { ...ep, name: e.target.value } : ep))} className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Owner Name *</label>
                <input required value={editPharm.owner_name} onChange={e => setEditPharm(ep => (ep ? { ...ep, owner_name: e.target.value } : ep))} className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phone *</label>
                <input required value={editPharm.phone} onChange={e => setEditPharm(ep => (ep ? { ...ep, phone: e.target.value } : ep))} className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Area *</label>
                <select value={editPharm.area} onChange={e => setEditPharm(ep => (ep ? { ...ep, area: e.target.value } : ep))} className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm bg-white">
                  {ADDIS_AREAS.map(a => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Hours</label>
                <input value={editPharm.hours} onChange={e => setEditPharm(ep => (ep ? { ...ep, hours: e.target.value } : ep))} className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm" />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Address *</label>
                <input required value={editPharm.address} onChange={e => setEditPharm(ep => (ep ? { ...ep, address: e.target.value } : ep))} className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm" />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">EFDA License *</label>
                <input required value={editPharm.license_number} onChange={e => setEditPharm(ep => (ep ? { ...ep, license_number: e.target.value } : ep))} className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm font-mono" />
              </div>
              <div className="col-span-2 space-y-1.5">
                <span className="block text-xs font-semibold text-slate-700">Exact Map Position (click or drag pin)</span>
                <LocationPicker
                  lat={editPharm.lat}
                  lng={editPharm.lng}
                  onChange={(lat, lng) => setEditPharm(ep => (ep ? { ...ep, lat, lng } : ep))}
                  height={190}
                />
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button type="button" onClick={() => setEditPharm(null)} className="flex-1 h-10 border border-slate-200 rounded-xl text-sm font-semibold text-slate-700">Cancel</button>
              <button type="submit" disabled={savingPharm} className="flex-1 h-10 bg-emerald-700 text-white rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5">
                {savingPharm ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ADD / EDIT MEDICINE MODAL */}
      {medModal && (
        <div className="fixed inset-0 z-[3000] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" onClick={() => !savingMed && setMedModal(null)}>
          <form onSubmit={handleSaveMedicine} className="bg-white rounded-2xl w-full max-w-md p-6 space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg text-slate-900">
                {medModal.mode === 'add' ? 'Add Medicine to Catalog' : 'Edit Catalog Medicine'}
              </h2>
              <button type="button" onClick={() => setMedModal(null)} aria-label="Close" className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100"><X size={16} /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Display / Brand Name *</label>
                <input required value={medModal.data.name || ''} onChange={e => setMedModal(m => (m ? { ...m, data: { ...m.data, name: e.target.value } } : m))} className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Generic Name *</label>
                <input required value={medModal.data.generic || ''} onChange={e => setMedModal(m => (m ? { ...m, data: { ...m.data, generic: e.target.value } } : m))} className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Strength</label>
                  <input placeholder="e.g. 500mg" value={medModal.data.strength || ''} onChange={e => setMedModal(m => (m ? { ...m, data: { ...m.data, strength: e.target.value } } : m))} className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Dosage Form</label>
                  <select value={medModal.data.dosage_form || 'Tablet'} onChange={e => setMedModal(m => (m ? { ...m, data: { ...m.data, dosage_form: e.target.value } } : m))} className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm bg-white">
                    {DOSAGE_FORMS.map(df => <option key={df} value={df}>{df}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                <select value={medModal.data.category || 'Other'} onChange={e => setMedModal(m => (m ? { ...m, data: { ...m.data, category: e.target.value } } : m))} className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm bg-white">
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea rows={2} value={medModal.data.description || ''} onChange={e => setMedModal(m => (m ? { ...m, data: { ...m.data, description: e.target.value } } : m))} className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" />
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={Boolean(medModal.data.requires_rx)} onChange={e => setMedModal(m => (m ? { ...m, data: { ...m.data, requires_rx: e.target.checked } } : m))} className="w-4 h-4 accent-emerald-700" />
                Requires Prescription (Rx)
              </label>
            </div>
            <div className="flex gap-3 pt-2">
              <button type="button" onClick={() => setMedModal(null)} className="flex-1 h-10 border border-slate-200 rounded-xl text-sm font-semibold text-slate-700">Cancel</button>
              <button type="submit" disabled={savingMed} className="flex-1 h-10 bg-emerald-700 text-white rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5">
                {savingMed ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Save Medicine
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ADMIN RESET USER PASSWORD MODAL */}
      {resetTarget && (
        <div
          className="fixed inset-0 z-[3000] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-user-pw-title"
          onClick={() => !resettingPass && setResetTarget(null)}
        >
          <form onSubmit={handleResetUserPassword} className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 id="reset-user-pw-title" className="font-display font-bold text-lg text-slate-900">
                Reset User Password
              </h2>
              <button type="button" onClick={() => setResetTarget(null)} aria-label="Close" className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100">
                <X size={16} />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Set a temporary password for <strong>{resetTarget.full_name || resetTarget.email}</strong> ({resetTarget.email}). Share it securely so they can sign in and change it in <strong>My Profile</strong>.
            </p>
            <div>
              <label htmlFor="admin-temp-pw" className="block text-xs font-semibold text-slate-700 mb-1">
                Temporary Password (min 8 characters) *
              </label>
              <input
                id="admin-temp-pw"
                type="text"
                required
                minLength={8}
                placeholder="Enter a temporary password"
                value={tempPassword}
                onChange={e => setTempPassword(e.target.value)}
                className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm font-mono"
              />
            </div>
            <div className="flex gap-3 pt-1">
              <button type="button" onClick={() => setResetTarget(null)} className="flex-1 h-10 border border-slate-200 rounded-xl text-sm font-semibold text-slate-700">
                Cancel
              </button>
              <button type="submit" disabled={resettingPass} className="flex-1 h-10 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50">
                {resettingPass && <Loader2 size={14} className="animate-spin" />} Set Password
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CONFIRMATION DIALOG */}
      <ConfirmDialog
        open={Boolean(confirmState)}
        title={
          confirmState?.type === 'approve'
            ? `Approve ${confirmState.pharmacy.name}?`
            : confirmState?.type === 'reactivate'
              ? `Reactivate ${confirmState.pharmacy.name}?`
              : confirmState?.type === 'reject'
                ? `Reject ${confirmState.pharmacy.name}?`
                : confirmState?.type === 'suspend'
                  ? `Suspend ${confirmState.pharmacy.name}?`
                  : confirmState?.type === 'delete_pharm'
                    ? `Delete ${confirmState.pharmacy.name}?`
                    : confirmState?.type === 'delete_med'
                      ? `Delete ${confirmState.medicine.name}?`
                      : ''
        }
        description={
          confirmState?.type === 'approve'
            ? 'This pharmacy will be marked verified and its inventory will become visible in customer searches.'
            : confirmState?.type === 'reactivate'
              ? 'This pharmacy will be restored to approved status and appear in customer searches.'
              : confirmState?.type === 'reject'
                ? 'Provide a clear explanation so the pharmacy owner knows what to correct and resubmit.'
                : confirmState?.type === 'suspend'
                  ? 'Suspended pharmacies cannot manage inventory and are hidden from customer search results.'
                  : confirmState?.type === 'delete_pharm'
                    ? 'This permanently removes the pharmacy and all of its inventory records.'
                    : confirmState?.type === 'delete_med'
                      ? 'This removes the medicine from the master catalog and from all pharmacy inventories.'
                      : ''
        }
        confirmLabel={
          confirmState?.type === 'approve'
            ? 'Approve Pharmacy'
            : confirmState?.type === 'reactivate'
              ? 'Reactivate'
              : confirmState?.type === 'reject'
                ? 'Reject Application'
                : confirmState?.type === 'suspend'
                  ? 'Suspend Pharmacy'
                  : 'Delete'
        }
        variant={
          confirmState?.type === 'approve' || confirmState?.type === 'reactivate'
            ? 'primary'
            : confirmState?.type === 'suspend'
              ? 'warning'
              : 'danger'
        }
        requireReason={confirmState?.type === 'reject'}
        reasonLabel="Rejection Explanation"
        reasonPlaceholder="e.g. Uploaded license image is blurry or EFDA license number does not match..."
        loading={confirmLoading}
        onConfirm={executeConfirmedAction}
        onCancel={() => !confirmLoading && setConfirmState(null)}
      />
    </>
  )
}
