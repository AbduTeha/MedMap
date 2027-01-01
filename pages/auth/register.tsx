import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useState } from 'react'
import { User, Mail, Phone, Lock, Eye, EyeOff, Loader2, AlertCircle, CheckCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import Navbar from '../../components/Navbar'
import { supabase, isSupabaseConfigured } from '../../lib/supabase'
import { friendlyAuthError } from '../../lib/data'
import { notifySuccess, notifyError } from '../../lib/notify'
import { useAuth } from '../../lib/authContext'
import { useUnsavedChanges } from '../../lib/useUnsavedChanges'

export default function CustomerRegister() {
  const router = useRouter()
  const { refreshAuth } = useAuth()
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    confirm_password: '',
  })
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [needsConfirmation, setNeedsConfirmation] = useState(false)

  const isDirty = Boolean(
    !needsConfirmation &&
      (form.full_name || form.email || form.phone || form.password || form.confirm_password)
  )
  const { allowNavigation } = useUnsavedChanges(isDirty)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!supabase || !isSupabaseConfigured) {
      setError('Account registration is temporarily unavailable. Please try again later.')
      return
    }

    const fullName = form.full_name.trim()
    const email = form.email.trim().toLowerCase()
    const phone = form.phone.trim()

    if (!fullName || !email || !form.password) {
      setError('Please complete all required fields.')
      return
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters long.')
      return
    }
    if (form.password !== form.confirm_password) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName,
          email,
          phone,
          password: form.password,
        }),
      })
      const data = await res.json()

      if (!res.ok) {
        const msg = data.error || 'Unable to create your account. Please try again.'
        setError(msg)
        notifyError(msg)
        setLoading(false)
        return
      }

      // Sign in immediately without needing email verification
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password: form.password,
      })

      if (signInError) {
        setNeedsConfirmation(false)
        setLoading(false)
        allowNavigation()
        notifySuccess('Account created! Please sign in with your email and password.')
        router.push('/auth/login')
        return
      }

      await refreshAuth()
      setLoading(false)
      allowNavigation()
      notifySuccess('Account created! Welcome to MedMap.', { celebrate: true })
      router.push('/')
    } catch {
      const msg = 'We could not connect. Check your internet connection and try again.'
      setError(msg)
      notifyError(msg)
      setLoading(false)
    }
  }

  return (
    <>
      <Head>
        <title>Create Customer Account — MedMap</title>
      </Head>
      <div className="min-h-screen flex flex-col">
        <Navbar subtitle="Customer registration" />

        <main id="main-content" className="flex-1 flex items-center justify-center p-4 py-10">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-xl shadow-slate-900/5 p-6 sm:p-8">
            {needsConfirmation ? (
              <div className="text-center space-y-4 py-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
                  <CheckCircle size={28} />
                </div>
                <h1 className="font-display font-extrabold text-xl text-slate-900">Check your email</h1>
                <p className="text-sm text-slate-600 leading-relaxed">
                  We sent a verification link to <strong>{form.email}</strong>. Confirm your email address and then sign in.
                </p>
                <Link
                  href="/auth/login"
                  className="inline-flex h-10 px-5 items-center justify-center rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800"
                >
                  Go to Sign In
                </Link>
              </div>
            ) : (
              <>
                <div className="mb-6">
                  <h1 className="font-display font-extrabold text-2xl text-slate-900">Create customer account</h1>
                  <p className="text-sm text-slate-600 mt-1">Search verified pharmacies and track medicine availability</p>
                </div>

                {error && (
                  <div role="alert" className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5">
                    <AlertCircle size={17} className="flex-shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                  <div>
                    <label htmlFor="reg-name" className="block text-sm font-semibold text-slate-700 mb-1.5">
                      Full Name *
                    </label>
                    <div className="relative">
                      <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                      <input
                        id="reg-name"
                        required
                        value={form.full_name}
                        onChange={e => setForm(f => ({ ...f, full_name: e.target.value }))}
                        placeholder="Abebe Kebede"
                        className="w-full h-11 pl-10 pr-4 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="reg-email" className="block text-sm font-semibold text-slate-700 mb-1.5">
                      Email Address *
                    </label>
                    <div className="relative">
                      <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                      <input
                        id="reg-email"
                        type="email"
                        required
                        value={form.email}
                        onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                        placeholder="you@example.com"
                        className="w-full h-11 pl-10 pr-4 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="reg-phone" className="block text-sm font-semibold text-slate-700 mb-1.5">
                      Phone Number (optional)
                    </label>
                    <div className="relative">
                      <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                      <input
                        id="reg-phone"
                        type="tel"
                        value={form.phone}
                        onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                        placeholder="+251-9XX-XXX-XXX"
                        className="w-full h-11 pl-10 pr-4 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="reg-pass" className="block text-sm font-semibold text-slate-700 mb-1.5">
                      Password * (minimum 8 characters)
                    </label>
                    <div className="relative">
                      <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                      <input
                        id="reg-pass"
                        type={showPass ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={form.password}
                        onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                        placeholder="At least 8 characters"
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

                  <div>
                    <label htmlFor="reg-confirm" className="block text-sm font-semibold text-slate-700 mb-1.5">
                      Confirm Password *
                    </label>
                    <div className="relative">
                      <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                      <input
                        id="reg-confirm"
                        type={showPass ? 'text' : 'password'}
                        required
                        value={form.confirm_password}
                        onChange={e => setForm(f => ({ ...f, confirm_password: e.target.value }))}
                        placeholder="Re-enter your password"
                        className="w-full h-11 pl-10 pr-4 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                  >
                    {loading ? <Loader2 size={16} className="animate-spin" /> : 'Create Account'}
                  </button>
                </form>

                <p className="mt-6 pt-5 border-t border-slate-100 text-center text-sm text-slate-600">
                  Already have an account?{' '}
                  <Link href="/auth/login" className="font-semibold text-emerald-700 hover:underline">
                    Sign in
                  </Link>
                </p>
              </>
            )}
          </div>
        </main>
      </div>
    </>
  )
}
