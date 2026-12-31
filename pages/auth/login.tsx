import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useEffect, useState } from 'react'
import { Mail, Lock, Eye, EyeOff, Loader2, AlertCircle, ArrowRight } from 'lucide-react'
import toast from 'react-hot-toast'
import Navbar from '../../components/Navbar'
import { supabase, isSupabaseConfigured } from '../../lib/supabase'
import { useAuth } from '../../lib/authContext'

export default function CustomerLogin() {
  const router = useRouter()
  const { user, profile, refreshAuth } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({})

  useEffect(() => {
    if (user && profile) {
      if (profile.role === 'admin') router.replace('/admin/dashboard')
      else if (profile.role === 'pharmacy') router.replace('/pharmacy/dashboard')
      else router.replace('/')
    }
  }, [user, profile, router])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setFieldErrors({})

    if (!supabase || !isSupabaseConfigured) {
      setError('Supabase authentication is not configured. Please check environment variables.')
      return
    }

    const trimmedEmail = email.trim().toLowerCase()
    const nextFieldErrors: { email?: string; password?: string } = {}
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextFieldErrors.email = 'Enter a valid email address, for example, name@example.com.'
    }
    if (!password) {
      nextFieldErrors.password = 'Password is required.'
    }
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors)
      return
    }

    setLoading(true)
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: trimmedEmail,
      password,
    })

    if (signInError) {
      setLoading(false)
      setError('The email or password is incorrect. Please try again.')
      return
    }

    await refreshAuth()
    setLoading(false)
    toast.success('Signed in successfully')
    router.push('/')
  }

  return (
    <>
      <Head>
        <title>Sign In — MedMap</title>
      </Head>
      <div className="min-h-screen flex flex-col">
        <Navbar subtitle="Customer account" />

        <main id="main-content" className="flex-1 flex items-center justify-center p-4 py-10">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-xl shadow-slate-900/5 p-6 sm:p-8">
            <div className="mb-6">
              <h1 className="font-display font-extrabold text-2xl text-slate-900">Welcome back</h1>
              <p className="text-sm text-slate-600 mt-1">Sign in to your MedMap customer account</p>
            </div>

            {error && (
              <div role="alert" className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5">
                <AlertCircle size={17} className="flex-shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label htmlFor="customer-email" className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Email address
                </label>
                <div className="relative">
                  <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                  <input
                    id="customer-email"
                    type="email"
                    autoComplete="email"
                    required
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? 'customer-email-err' : undefined}
                    value={email}
                    onChange={e => {
                      setEmail(e.target.value)
                      if (fieldErrors.email) setFieldErrors(fe => ({ ...fe, email: undefined }))
                    }}
                    placeholder="you@example.com"
                    className="w-full h-11 pl-10 pr-4 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                  />
                </div>
                {fieldErrors.email && (
                  <p id="customer-email-err" className="text-xs text-red-600 mt-1">{fieldErrors.email}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="customer-password" className="block text-sm font-semibold text-slate-700">
                    Password
                  </label>
                  <Link href="/auth/reset-password" className="text-xs font-semibold text-emerald-700 hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                  <input
                    id="customer-password"
                    type={showPass ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? 'customer-password-err' : undefined}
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
                {fieldErrors.password && (
                  <p id="customer-password-err" className="text-xs text-red-600 mt-1">{fieldErrors.password}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
              >
                {loading ? <Loader2 size={16} className="animate-spin" /> : <>Sign In <ArrowRight size={15} /></>}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-100 space-y-2 text-center text-sm text-slate-600">
              <p>
                New to MedMap?{' '}
                <Link href="/auth/register" className="font-semibold text-emerald-700 hover:underline">
                  Create a customer account
                </Link>
              </p>
              <p className="text-xs text-slate-500">
                Representing a pharmacy?{' '}
                <Link href="/pharmacy/login" className="font-semibold text-slate-700 hover:underline">
                  Go to Pharmacy Portal
                </Link>
              </p>
            </div>
          </div>
        </main>
      </div>
    </>
  )
}
