import Head from 'next/head'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Mail, Lock, Loader2, CheckCircle, AlertCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import Navbar from '../../components/Navbar'
import { supabase, isSupabaseConfigured } from '../../lib/supabase'
import { friendlyAuthError } from '../../lib/data'
import { notifySuccess } from '../../lib/notify'

export default function ResetPassword() {
  const [mode, setMode] = useState<'request' | 'update'>('request')
  const [email, setEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [updated, setUpdated] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!supabase) return
    const { data: listener } = supabase.auth.onAuthStateChange(event => {
      if (event === 'PASSWORD_RECOVERY') {
        setMode('update')
      }
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!supabase || !isSupabaseConfigured) {
      setError('Password recovery is temporarily unavailable. Please try again later.')
      return
    }
    setLoading(true)
    const redirectTo = `${window.location.origin}/auth/reset-password`
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo,
    })
    setLoading(false)
    if (err) {
      setError(friendlyAuthError(err.message))
      return
    }
    setSent(true)
    notifySuccess('Password reset instructions sent')
  }

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!supabase) return
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    setLoading(true)
    const { error: err } = await supabase.auth.updateUser({ password: newPassword })
    setLoading(false)
    if (err) {
      setError(err.message || 'Unable to update password.')
      return
    }
    setUpdated(true)
    toast.success('Password updated!')
  }

  return (
    <>
      <Head>
        <title>Reset Password — MedMap</title>
      </Head>
      <div className="min-h-screen flex flex-col">
        <Navbar subtitle="Account recovery" />
        <main id="main-content" className="flex-1 flex items-center justify-center p-4 py-10">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-xl p-6 sm:p-8">
            {mode === 'update' ? (
              updated ? (
                <div className="text-center space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
                    <CheckCircle size={24} />
                  </div>
                  <h1 className="font-display font-bold text-xl text-slate-900">Password Updated</h1>
                  <p className="text-sm text-slate-600">You can now sign in with your new password.</p>
                  <Link href="/auth/login" className="inline-flex h-10 px-5 items-center justify-center rounded-xl bg-emerald-700 text-white text-sm font-semibold">
                    Sign In
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleUpdatePassword} className="space-y-4">
                  <h1 className="font-display font-extrabold text-xl text-slate-900">Choose a new password</h1>
                  {error && (
                    <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2">
                      <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}
                  <div>
                    <label htmlFor="new-pass" className="block text-sm font-semibold text-slate-700 mb-1.5">New Password</label>
                    <div className="relative">
                      <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        id="new-pass"
                        type="password"
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={e => setNewPassword(e.target.value)}
                        className="w-full h-11 pl-10 pr-4 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="confirm-pass" className="block text-sm font-semibold text-slate-700 mb-1.5">Confirm Password</label>
                    <div className="relative">
                      <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        id="confirm-pass"
                        type="password"
                        required
                        value={confirmPassword}
                        onChange={e => setConfirmPassword(e.target.value)}
                        className="w-full h-11 pl-10 pr-4 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 bg-emerald-700 text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 hover:bg-emerald-800 disabled:opacity-50"
                  >
                    {loading ? <Loader2 size={16} className="animate-spin" /> : 'Save New Password'}
                  </button>
                </form>
              )
            ) : sent ? (
              <div className="text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
                  <CheckCircle size={24} />
                </div>
                <h1 className="font-display font-bold text-xl text-slate-900">Reset link sent</h1>
                <p className="text-sm text-slate-600">
                  If an account exists for <strong>{email}</strong>, you will receive an email with instructions to reset your password.
                </p>
                <Link href="/auth/login" className="inline-block text-sm font-semibold text-emerald-700 hover:underline">
                  Back to Sign In
                </Link>
              </div>
            ) : (
              <form onSubmit={handleRequestReset} className="space-y-4">
                <div>
                  <h1 className="font-display font-extrabold text-2xl text-slate-900">Reset your password</h1>
                  <p className="text-sm text-slate-600 mt-1">Enter your email address and we will send a recovery link.</p>
                </div>
                {error && (
                  <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2">
                    <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
                    <span>{error}</span>
                  </div>
                )}
                <div>
                  <label htmlFor="reset-email" className="block text-sm font-semibold text-slate-700 mb-1.5">Email Address</label>
                  <div className="relative">
                    <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      id="reset-email"
                      type="email"
                      required
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-11 pl-10 pr-4 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 bg-emerald-700 text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 hover:bg-emerald-800 disabled:opacity-50"
                >
                  {loading ? <Loader2 size={16} className="animate-spin" /> : 'Send Reset Link'}
                </button>
                <p className="text-center text-sm text-slate-600">
                  Remembered it?{' '}
                  <Link href="/auth/login" className="font-semibold text-emerald-700 hover:underline">
                    Back to Sign In
                  </Link>
                </p>
              </form>
            )}
          </div>
        </main>
      </div>
    </>
  )
}
