import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useState } from 'react'
import { Mail, Phone, Lock, Loader2, CheckCircle, AlertCircle, KeyRound, ArrowLeft } from 'lucide-react'
import Navbar from '../../components/Navbar'
import { usePreferences } from '../../lib/preferencesContext'
import { notifySuccess, notifyError } from '../../lib/notify'

export default function ResetPassword() {
  const router = useRouter()
  const { lang } = usePreferences()
  const isAm = lang === 'am'

  const token = typeof router.query.token === 'string' ? router.query.token : ''

  const [email, setEmail] = useState('')
  const [contactInfo, setContactInfo] = useState('')
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [resetDone, setResetDone] = useState(false)

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    const trimmedEmail = email.trim().toLowerCase()
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid email address, for example, name@example.com.')
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/auth/reset-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmedEmail, contact_info: contactInfo.trim() }),
      })
      const data = await res.json()
      if (!res.ok) {
        const msg = data.error || 'Could not submit your request. Please try again.'
        setError(msg)
        notifyError(msg)
        setLoading(false)
        return
      }
      setSubmitted(true)
      notifySuccess('Password reset request sent to the administrator.', { celebrate: true })
    } catch {
      const msg = 'We could not connect. Check your internet connection and try again.'
      setError(msg)
      notifyError(msg)
    } finally {
      setLoading(false)
    }
  }

  const handleSetNewPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/auth/reset-request', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, new_password: newPassword }),
      })
      const data = await res.json()
      if (!res.ok) {
        const msg = data.error || 'This reset link is invalid or expired.'
        setError(msg)
        notifyError(msg)
        setLoading(false)
        return
      }
      setResetDone(true)
      notifySuccess('Password updated! You can sign in now.', { celebrate: true })
    } catch {
      const msg = 'We could not connect. Check your internet connection and try again.'
      setError(msg)
      notifyError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Head>
        <title>{isAm ? 'የይለፍ ቃል ዳግም ማስጀመር — MedMap' : 'Reset Password — MedMap'}</title>
      </Head>
      <div className="min-h-screen flex flex-col">
        <Navbar subtitle={isAm ? 'የመለያ እገዛ' : 'Account recovery'} />
        <main id="main-content" className="flex-1 flex items-center justify-center p-4 py-10">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-xl p-6 sm:p-8">
            {token ? (
              resetDone ? (
                <div className="text-center space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
                    <CheckCircle size={24} />
                  </div>
                  <h1 className="font-display font-bold text-xl text-slate-900">
                    {isAm ? 'የይለፍ ቃልዎ ተቀይሯል' : 'Password Updated'}
                  </h1>
                  <p className="text-sm text-slate-600">
                    {isAm ? 'አሁን በአዲሱ የይለፍ ቃልዎ መግባት ይችላሉ።' : 'You can now sign in with your new password.'}
                  </p>
                  <div className="flex gap-3">
                    <Link href="/auth/login" className="flex-1 h-10 rounded-xl bg-emerald-700 text-white text-sm font-semibold inline-flex items-center justify-center">
                      {isAm ? 'ደንበኛ መግቢያ' : 'Customer Sign In'}
                    </Link>
                    <Link href="/pharmacy/login" className="flex-1 h-10 rounded-xl border border-slate-200 text-slate-700 text-sm font-semibold inline-flex items-center justify-center">
                      {isAm ? 'ፋርማሲ መግቢያ' : 'Pharmacy Login'}
                    </Link>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSetNewPassword} className="space-y-4" noValidate>
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
                    <KeyRound size={22} />
                  </div>
                  <div>
                    <h1 className="font-display font-extrabold text-xl text-slate-900">
                      {isAm ? 'አዲስ የይለፍ ቃል ያስገቡ' : 'Choose a new password'}
                    </h1>
                    <p className="text-xs text-slate-600 mt-1">
                      {isAm ? 'ይህ ሊንክ ለአንድ ጊዜ ብቻ ያገለግላል።' : 'This one-time link will expire after you save your new password.'}
                    </p>
                  </div>
                  {error && (
                    <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2">
                      <AlertCircle size={15} className="mt-0.5 flex-shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}
                  <div>
                    <label htmlFor="reset-new-pw" className="block text-sm font-semibold text-slate-700 mb-1.5">
                      {isAm ? 'አዲስ የይለፍ ቃል (ቢያንስ 8 ፊደላት)' : 'New Password (min 8 characters)'}
                    </label>
                    <div className="relative">
                      <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        id="reset-new-pw"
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
                    <label htmlFor="reset-confirm-pw" className="block text-sm font-semibold text-slate-700 mb-1.5">
                      {isAm ? 'የይለፍ ቃል ያረጋግጡ' : 'Confirm New Password'}
                    </label>
                    <div className="relative">
                      <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        id="reset-confirm-pw"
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
                    className="w-full h-11 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {loading ? <Loader2 size={16} className="animate-spin" /> : isAm ? 'አዲሱን የይለፍ ቃል አስቀምጥ' : 'Save New Password'}
                  </button>
                </form>
              )
            ) : submitted ? (
              <div className="text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
                  <CheckCircle size={24} />
                </div>
                <h1 className="font-display font-bold text-xl text-slate-900">
                  {isAm ? 'ጥያቄዎ ተልኳል' : 'Request Submitted'}
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {isAm
                    ? 'አስተዳዳሪው ጥያቄዎን በአስተዳዳሪ ገጽ ላይ ያየዋል። የአንድ ጊዜ የይለፍ ቃል ዳግም ማስጀመሪያ ሊንክ (ለ24 ሰዓት የሚሰራ) በሰጡት ስልክ ወይም መገኛ ይልክልዎታል።'
                    : 'Your request now appears in the Admin Console. The administrator will generate a private one-time reset link (valid for 24 hours) and share it with you using the contact detail you provided.'}
                </p>
                <Link href="/auth/login" className="inline-flex h-10 px-5 rounded-xl bg-emerald-700 text-white text-sm font-semibold items-center justify-center gap-1.5">
                  <ArrowLeft size={15} /> {isAm ? 'ወደ መግቢያ ተመለስ' : 'Back to Sign In'}
                </Link>
              </div>
            ) : (
              <form onSubmit={handleRequestSubmit} className="space-y-4" noValidate>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
                  <KeyRound size={22} />
                </div>
                <div>
                  <h1 className="font-display font-extrabold text-2xl text-slate-900">
                    {isAm ? 'የይለፍ ቃል ዳግም ማስጀመሪያ ጠይቅ' : 'Request a password reset'}
                  </h1>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    {isAm
                      ? 'ኢሜይልዎን እና ስልክ ቁጥርዎን ያስገቡ። አስተዳዳሪው የአንድ ጊዜ መቀየሪያ ሊንክ አዘጋጅቶ ይልክልዎታል።'
                      : 'Submit your account email and phone/contact below. A MedMap administrator will review it and send you a one-time reset link.'}
                  </p>
                </div>

                {error && (
                  <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2">
                    <AlertCircle size={15} className="mt-0.5 flex-shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div>
                  <label htmlFor="req-email" className="block text-sm font-semibold text-slate-700 mb-1.5">
                    {isAm ? 'የመለያ ኢሜይል *' : 'Account Email *'}
                  </label>
                  <div className="relative">
                    <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      id="req-email"
                      type="email"
                      required
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-11 pl-10 pr-4 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="req-contact" className="block text-sm font-semibold text-slate-700 mb-1.5">
                    {isAm ? 'ስልክ ቁጥር / መገኛ (ሊንኩን እንዲልክልዎ)' : 'Phone / Telegram / How to send your link'}
                  </label>
                  <div className="relative">
                    <Phone size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      id="req-contact"
                      value={contactInfo}
                      onChange={e => setContactInfo(e.target.value)}
                      placeholder="e.g. +251-9XX-XXX-XXX or @username"
                      className="w-full h-11 pl-10 pr-4 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {loading ? <Loader2 size={16} className="animate-spin" /> : isAm ? 'ጥያቄ ላክ' : 'Send Reset Request'}
                </button>

                <p className="text-center text-sm text-slate-600">
                  <Link href="/auth/login" className="font-semibold text-emerald-700 hover:underline">
                    {isAm ? '← ወደ መግቢያ ተመለስ' : '← Back to Sign In'}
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
