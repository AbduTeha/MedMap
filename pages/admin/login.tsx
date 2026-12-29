import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useEffect, useState } from 'react'
import { Lock, Mail, Eye, EyeOff, Loader2, ShieldCheck, AlertCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import Navbar from '../../components/Navbar'
import { supabase, isSupabaseConfigured } from '../../lib/supabase'
import { useAuth } from '../../lib/authContext'

export default function AdminLogin() {
  const router = useRouter()
  const { user, profile, refreshAuth } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (user && profile?.role === 'admin') {
      router.replace('/admin/dashboard')
    }
  }, [user, profile, router])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!supabase || !isSupabaseConfigured) {
      setError('Supabase is not configured. Add environment variables to sign in.')
      return
    }

    const trimmedEmail = email.trim().toLowerCase()
    if (!trimmedEmail || !password) {
      setError('Please enter your administrator email and password.')
      return
    }

    setLoading(true)
    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email: trimmedEmail,
      password,
    })

    if (signInError || !data.session) {
      setLoading(false)
      setError(signInError?.message || 'Invalid credentials.')
      return
    }

    const meRes = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${data.session.access_token}` },
    })

    if (!meRes.ok) {
      await supabase.auth.signOut()
      setLoading(false)
      setError('Could not verify administrator privileges.')
      return
    }

    const me = await meRes.json()
    if (me.profile?.role !== 'admin') {
      await supabase.auth.signOut()
      setLoading(false)
      setError('Access denied: this account does not have administrator privileges.')
      return
    }

    await refreshAuth()
    setLoading(false)
    toast.success('Signed in to Admin Console')
    router.push('/admin/dashboard')
  }

  return (
    <>
      <Head>
        <title>Admin Login — MedMap</title>
      </Head>
      <div className="min-h-screen flex flex-col bg-slate-900">
        <Navbar dark subtitle="Administrator portal" />

        <main id="main-content" className="flex-1 flex items-center justify-center p-4 py-10">
          <div className="w-full max-w-sm">
            <div className="text-center mb-6">
              <div className="inline-flex items-center gap-1.5 bg-white/10 text-emerald-300 text-xs font-semibold px-3 py-1.5 rounded-full mb-3">
                <ShieldCheck size={14} aria-hidden="true" /> Administrator Console
              </div>
              <h1 className="font-display font-extrabold text-2xl text-white">Sign in as Administrator</h1>
              <p className="text-xs text-slate-400 mt-1">Restricted to authorized platform administrators</p>
            </div>

            <div className="bg-white rounded-3xl p-6 sm:p-7 shadow-2xl">
              {error && (
                <div role="alert" className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2">
                  <AlertCircle size={15} className="flex-shrink-0 mt-0.5" aria-hidden="true" />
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
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="admin@medmap.et"
                      className="w-full h-11 pl-10 pr-4 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                    />
                  </div>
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
                      value={password}
                      onChange={e => setPassword(e.target.value)}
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
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                >
                  {loading ? <Loader2 size={16} className="animate-spin" /> : 'Sign In'}
                </button>
              </form>

              <div className="mt-5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed">
                Admin accounts cannot be created via public signup. Provision administrators in Supabase using{' '}
                <code className="bg-slate-200 px-1 rounded">supabase/seed_admin.sql</code>.
              </div>
            </div>
          </div>
        </main>
      </div>
    </>
  )
}
