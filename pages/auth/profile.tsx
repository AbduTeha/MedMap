import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useEffect, useState } from 'react'
import { User, Phone, Mail, Lock, Save, Trash2, Loader2, Star, History, ShieldAlert } from 'lucide-react'
import Navbar from '../../components/Navbar'
import ConfirmDialog from '../../components/ConfirmDialog'
import { useAuth } from '../../lib/authContext'
import { getAuthHeaders, supabase } from '../../lib/supabase'
import { notifySuccess, notifyError } from '../../lib/notify'
import { useUnsavedChanges } from '../../lib/useUnsavedChanges'
import { friendlyAuthError, type Medicine } from '../../lib/data'

export default function CustomerProfilePage() {
  const router = useRouter()
  const { loading: authLoading, user, profile, refreshAuth, signOut } = useAuth()

  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [dirty, setDirty] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPass, setSavingPass] = useState(false)

  const [favorites, setFavorites] = useState<Medicine[]>([])
  const [history, setHistory] = useState<Medicine[]>([])

  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const { allowNavigation } = useUnsavedChanges(dirty)

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.replace('/auth/login')
      return
    }
    if (profile) {
      setFullName(profile.full_name || '')
      setPhone(profile.phone || '')
      setDirty(false)
    }
    try {
      const fav = localStorage.getItem('medmap_favorites')
      if (fav) setFavorites(JSON.parse(fav))
      const hist = localStorage.getItem('medmap_history')
      if (hist) setHistory(JSON.parse(hist))
    } catch {
      // Ignore storage errors
    }
  }, [authLoading, user, profile, router])

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!fullName.trim()) {
      notifyError('Full name is required.')
      return
    }
    setSavingProfile(true)
    try {
      const headers = { ...(await getAuthHeaders()), 'Content-Type': 'application/json' }
      const res = await fetch('/api/auth/me', {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ full_name: fullName.trim(), phone: phone.trim() }),
      })
      const data = await res.json()
      if (!res.ok) {
        notifyError(data.error || 'Could not update your profile.')
        setSavingProfile(false)
        return
      }
      setDirty(false)
      await refreshAuth()
      notifySuccess('Your profile has been updated.', { celebrate: true })
    } catch {
      notifyError('We could not connect. Check your internet connection and try again.')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!supabase) return
    if (newPassword.length < 8) {
      notifyError('New password must be at least 8 characters long.')
      return
    }
    if (newPassword !== confirmPassword) {
      notifyError('Passwords do not match.')
      return
    }
    setSavingPass(true)
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    setSavingPass(false)
    if (error) {
      notifyError(friendlyAuthError(error.message))
      return
    }
    setNewPassword('')
    setConfirmPassword('')
    notifySuccess('Your password has been updated.', { celebrate: true })
  }

  const handleDeleteAccount = async () => {
    setDeleting(true)
    try {
      const headers = await getAuthHeaders()
      const res = await fetch('/api/auth/me', { method: 'DELETE', headers })
      const data = await res.json()
      if (!res.ok) {
        notifyError(data.error || 'Could not delete your account.')
        setDeleting(false)
        return
      }
      try {
        localStorage.removeItem('medmap_favorites')
        localStorage.removeItem('medmap_history')
      } catch {
        // Ignore storage errors
      }
      await signOut()
      setShowDeleteDialog(false)
      allowNavigation()
      notifySuccess('Your account has been permanently deleted.')
      router.push('/')
    } catch {
      notifyError('We could not connect. Check your internet connection and try again.')
      setDeleting(false)
    }
  }

  const removeFavorite = (id: number) => {
    const next = favorites.filter(f => f.id !== id)
    setFavorites(next)
    try {
      localStorage.setItem('medmap_favorites', JSON.stringify(next))
    } catch {
      // Ignore storage errors
    }
    notifySuccess('Removed from saved favorites')
  }

  const clearHistory = () => {
    setHistory([])
    try {
      localStorage.removeItem('medmap_history')
    } catch {
      // Ignore storage errors
    }
    notifySuccess('Recent search history cleared')
  }

  if (authLoading || !user || !profile) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar subtitle="My profile" />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 size={28} className="animate-spin text-emerald-700" />
        </div>
      </div>
    )
  }

  return (
    <>
      <Head>
        <title>My Profile — MedMap</title>
      </Head>
      <div className="min-h-screen flex flex-col">
        <Navbar subtitle="My account & settings" />

        <main id="main-content" className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-slate-900">My Profile</h1>
              <p className="text-sm text-slate-600 mt-0.5">Update your personal details, password, saved medicines, or delete your account.</p>
            </div>
            {profile.role === 'pharmacy' && (
              <Link href="/pharmacy/dashboard" className="h-9 px-4 rounded-xl bg-emerald-700 text-white text-xs font-semibold inline-flex items-center">
                Go to Pharmacy Dashboard
              </Link>
            )}
            {profile.role === 'admin' && (
              <Link href="/admin/dashboard" className="h-9 px-4 rounded-xl bg-emerald-700 text-white text-xs font-semibold inline-flex items-center">
                Go to Admin Console
              </Link>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Personal details */}
            <form onSubmit={handleSaveProfile} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
              <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                <User size={16} className="text-emerald-700" /> Personal Information
              </h2>
              <div>
                <label htmlFor="my-email" className="block text-xs font-semibold text-slate-600 mb-1">Email Address</label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input id="my-email" disabled value={profile.email} className="w-full h-10 pl-9 pr-3 border border-slate-200 rounded-xl text-sm bg-slate-50 text-slate-500" />
                </div>
              </div>
              <div>
                <label htmlFor="my-name" className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
                <input
                  id="my-name"
                  required
                  value={fullName}
                  onChange={e => { setFullName(e.target.value); setDirty(true) }}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label htmlFor="my-phone" className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
                <div className="relative">
                  <Phone size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="my-phone"
                    type="tel"
                    value={phone}
                    onChange={e => { setPhone(e.target.value); setDirty(true) }}
                    placeholder="+251-9XX-XXX-XXX"
                    className="w-full h-10 pl-9 pr-3 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>
              <button type="submit" disabled={savingProfile} className="h-10 px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50">
                {savingProfile ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Save Changes
              </button>
            </form>

            {/* Password update */}
            <form onSubmit={handleChangePassword} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
              <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                <Lock size={16} className="text-emerald-700" /> Change Password
              </h2>
              <div>
                <label htmlFor="new-pw" className="block text-xs font-semibold text-slate-700 mb-1">New Password (min 8 characters)</label>
                <input
                  id="new-pw"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label htmlFor="confirm-pw" className="block text-xs font-semibold text-slate-700 mb-1">Confirm New Password</label>
                <input
                  id="confirm-pw"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600"
                />
              </div>
              <button type="submit" disabled={savingPass} className="h-10 px-5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50">
                {savingPass ? <Loader2 size={15} className="animate-spin" /> : <Lock size={14} />} Update Password
              </button>
            </form>
          </div>

          {/* Saved favorites & history */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
              <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                <Star size={16} className="text-amber-500" /> Saved Favorites ({favorites.length})
              </h2>
              {favorites.length === 0 ? (
                <p className="text-xs text-slate-500">You have not saved any favorite medicines yet.</p>
              ) : (
                <div className="space-y-2">
                  {favorites.map(m => (
                    <div key={m.id} className="flex items-center justify-between gap-2 text-sm py-1.5 border-b border-slate-100 last:border-0">
                      <span className="font-medium text-slate-800">{m.name}</span>
                      <button type="button" onClick={() => removeFavorite(m.id)} className="text-xs font-semibold text-red-600 hover:underline">
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                  <History size={16} className="text-slate-600" /> Recent Searches ({history.length})
                </h2>
                {history.length > 0 && (
                  <button type="button" onClick={clearHistory} className="text-xs font-semibold text-red-600 hover:underline">
                    Clear all
                  </button>
                )}
              </div>
              {history.length === 0 ? (
                <p className="text-xs text-slate-500">Your recent searches will appear here.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {history.map(m => (
                    <span key={m.id} className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium">
                      {m.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Delete account */}
          {profile.role !== 'admin' && (
            <div className="bg-white border border-red-200 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <ShieldAlert size={20} className="text-red-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-display font-bold text-base text-red-900">Delete Account</h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Permanently deletes your MedMap account{profile.role === 'pharmacy' ? ', pharmacy listing, license files, and inventory' : ' and profile data'}. This cannot be undone.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDeleteDialog(true)}
                className="h-10 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 flex-shrink-0"
              >
                <Trash2 size={15} /> Delete My Account
              </button>
            </div>
          )}
        </main>
      </div>

      <ConfirmDialog
        open={showDeleteDialog}
        title="Permanently delete your account?"
        description="All of your profile data (and any pharmacy listing/inventory if applicable) will be permanently deleted. This action cannot be undone."
        confirmLabel="Yes, Delete Account"
        variant="danger"
        loading={deleting}
        onConfirm={handleDeleteAccount}
        onCancel={() => !deleting && setShowDeleteDialog(false)}
      />
    </>
  )
}
