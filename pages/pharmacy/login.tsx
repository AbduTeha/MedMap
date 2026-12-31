import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useEffect, useState } from 'react'
import { Mail, Lock, Eye, EyeOff, Loader2, AlertCircle, ArrowRight, Building2 } from 'lucide-react'
import toast from 'react-hot-toast'
import Navbar from '../../components/Navbar'
import { supabase, isSupabaseConfigured } from '../../lib/supabase'
import { useAuth } from '../../lib/authContext'
import { friendlyAuthError } from '../../lib/data'
import { notifySuccess } from '../../lib/notify'

export default function PharmacyLogin() {
  const router = useRouter()
  const { user, profile, refreshAuth } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (user && profile) {
      if (profile.role === 'pharmacy') {
        router.replace('/pharmacy/dashboard')
      } else if (profile.role === 'admin') {
        router.replace('/admin/dashboard')
      }
    }
  }, [user, profile, router])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!supabase || !isSupabaseConfigured) {
      setError('Sign-in service is temporarily unavailable. Please try again later.')
      return
    }

    const trimmedEmail = email.trim().toLowerCase()
    if (!trimmedEmail || !password) {
      setError('Please enter your pharmacy account email and password.')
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
      setError('Unable to verify your pharmacy account. Please try again.')
      return
    }

    const me = await meRes.json()
    if (me.profile?.role !== 'pharmacy') {
      await supabase.auth.signOut()
      setLoading(false)
      setError('This account is not registered as a pharmacy account.')
      return
    }

    await refreshAuth()
    setLoading(false)
    notifySuccess('Signed in to Pharmacy Portal')
    router.push('/pharmacy/dashboard')
  }

  return (
    <>
      <Head>
        <title>Pharmacy Login — MedMap</title>
      </Head>
      <div className="min-h-screen flex flex-col">
        <Navbar subtitle="Pharmacy portal" />

        <main id="main-content" className="flex-1 flex items-center justify-center p-4 py-10">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-xl shadow-slate-900/5 p-6 sm:p-8">
            <div className="mb-6">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold mb-3">
                <Building2 size={13} aria-hidden="true" /> Pharmacy Portal
              </div>
              <h1 className="font-display font-extrabold text-2xl text-slate-900">Sign in to your pharmacy</h1>
              <p className="text-sm text-slate-600 mt-1">Check your verification status or manage live inventory</p>
            </div>

            {error && (
              <div role="alert" className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5">
                <AlertCircle size={17} className="flex-shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label htmlFor="pharm-email" className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                  <input
                    id="pharm-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="owner@yourpharmacy.et"
                    className="w-full h-11 pl-10 pr-4 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="pharm-password" className="block text-sm font-semibold text-slate-700">
                    Password
                  </label>
                  <Link href="/auth/reset-password" className="text-xs font-semibold text-emerald-700 hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                  <input
                    id="pharm-password"
                    type={showPass ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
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
                {loading ? <Loader2 size={16} className="animate-spin" /> : <>Sign In <ArrowRight size={15} /></>}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-100 text-center space-y-2">
              <p className="text-sm text-slate-600">
                Need to register a new pharmacy?{' '}
                <Link href="/pharmacy/register" className="font-semibold text-emerald-700 hover:underline">
                  Apply to join MedMap
                </Link>
              </p>
            </div>
          </div>
        </main>
      </div>
    </>
  )
}
