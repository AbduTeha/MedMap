import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useEffect, useState } from 'react'
import { Lock, Mail, Eye, EyeOff, Loader2, ShieldCheck, AlertCircle } from 'lucide-react'
import Navbar from '../../components/Navbar'
import { supabase, isSupabaseConfigured } from '../../lib/supabase'
import { useAuth } from '../../lib/authContext'
import { friendlyAuthError } from '../../lib/data'
import { notifySuccess } from '../../lib/notify'

export default function AdminLogin() {
  const router = useRouter()
  const { user, profile, refreshAuth } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({})

  useEffect(() => {
    if (user && profile?.role === 'admin') {
      router.replace('/admin/dashboard')
    }
  }, [user, profile, router])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setFieldErrors({})

    if (!supabase || !isSupabaseConfigured) {
      setError('Sign-in service is temporarily unavailable. Please try again later.')
      return
    }

    const trimmedEmail = email.trim().toLowerCase()
    const nextErrors: { email?: string; password?: string } = {}
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Enter a valid email address, for example, name@example.com.'
    }
    if (!password) {
      nextErrors.password = 'Password is required.'
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      return
    }

    setLoading(true)
    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email: trimmedEmail,
      password,
    })

    if (signInError || !data.session) {
      setLoading(false)
      setError(friendlyAuthError(signInError?.message))
      return
    }

    const meRes = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${data.session.access_token}` },
    })

    if (!meRes.ok) {
      await supabase.auth.signOut()
      setLoading(false)
      setError('We could not verify your account right now. Please try again.')
      return
    }

    const me = await meRes.json()
    if (me.profile?.role !== 'admin') {
      await supabase.auth.signOut()
      setLoading(false)
      setError('You do not have permission to access the Administrator Console.')
      return
    }

    await refreshAuth()
    setLoading(false)
    notifySuccess('Signed in to Admin Console')
    router.push('/admin/dashboard')
  }

  return (
    <>
      <Head>
        <title>Admin Login — MedMap</title>
      </Head>
      <div className="min-h-screen flex flex-col">
        <Navbar subtitle="Administrator portal" />

        <main id="main-content" className="flex-1 flex items-center justify-center p-4 py-10">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-xl shadow-slate-900/5 p-6 sm:p-8">
            <div className="mb-6">
              <div className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold px-3 py-1 rounded-full mb-3">
                <ShieldCheck size={14} aria-hidden="true" /> Administrator Portal
              </div>
              <h1 className="font-display font-extrabold text-2xl text-slate-900">Sign in to Admin Console</h1>
              <p className="text-sm text-slate-600 mt-1">Manage verified pharmacies, catalog items, and reports.</p>
            </div>

            {error && (
              <div role="alert" className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5">
                <AlertCircle size={17} className="flex-shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4" noValidate>
              <div>
                <label htmlFor="admin-email" className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Administrator Email
                </label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                  <input
                    id="admin-email"
                    type="email"
                    required
                    autoComplete="email"
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? 'admin-email-err' : undefined}
                    value={email}
                    onChange={e => {
                      setEmail(e.target.value)
                      if (fieldErrors.email) setFieldErrors(fe => ({ ...fe, email: undefined }))
                    }}
                    placeholder="you@medmap.et"
                    className="w-full h-11 pl-10 pr-4 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                  />
                </div>
                {fieldErrors.email && <p id="admin-email-err" className="text-xs text-red-600 mt-1">{fieldErrors.email}</p>}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="admin-password" className="block text-sm font-semibold text-slate-700">
                    Password
                  </label>
                  <Link href="/auth/reset-password" className="text-xs font-semibold text-emerald-700 hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                  <input
                    id="admin-password"
                    type={showPass ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? 'admin-password-err' : undefined}
                    value={password}
                    onChange={e => {
                      setPassword(e.target.value)
                      if (fieldErrors.password) setFieldErrors(fe => ({ ...fe, password: undefined }))
                    }}
                    placeholder="Enter your password"
                    className="w-full h-11 pl-10 pr-11 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(s => !s)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {fieldErrors.password && <p id="admin-password-err" className="text-xs text-red-600 mt-1">{fieldErrors.password}</p>}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
              >
                {loading ? <Loader2 size={16} className="animate-spin" /> : 'Sign In'}
              </button>
            </form>

            <div className="mt-5 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed text-center">
              Authorized administrators only. Contact your system administrator if you need access.
            </div>
          </div>
        </main>
      </div>
    </>
  )
}
