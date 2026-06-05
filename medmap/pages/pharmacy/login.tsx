import Head from 'next/head'
import { useState } from 'react'
import { useRouter } from 'next/router'
import { Pill, Mail, Phone, ArrowRight, ShieldCheck, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'

type Step = 'contact' | 'otp' | 'pending'

export default function PharmacyLogin() {
  const router = useRouter()
  const [step, setStep] = useState<Step>('contact')
  const [contact, setContact] = useState('')
  const [otp, setOtp] = useState('')
  const [loading, setLoading] = useState(false)

  // For demo: any active pharmacy email logs in with OTP "123456"
  const DEMO_EMAILS = [
    'tigist@bolepharmacy.et',
    'dawit@kazanchisrx.et',
    'meron@piassapharm.et',
    'samuel@cmcpharmacy.et',
    'abebe@megenagnapharm.et',
    'yohannes@lebupharma.et',
  ]

  const handleSendOTP = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    await new Promise(r => setTimeout(r, 1200))
    setLoading(false)

    const isPending = ['hiwot@gerjipharm.et', 'rahel@sarbet.et'].includes(contact.toLowerCase())
    if (isPending) { setStep('pending'); return }

    const isKnown = DEMO_EMAILS.includes(contact.toLowerCase())
    if (!isKnown && !contact.includes('@')) {
      toast.error('Please enter a valid email address')
      return
    }
    toast.success('OTP sent! (Demo: use 123456)')
    setStep('otp')
  }

  const handleVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    await new Promise(r => setTimeout(r, 1000))
    setLoading(false)
    if (otp !== '123456') {
      toast.error('Incorrect OTP. Demo code is 123456')
      return
    }
    // Store session (in real app: JWT / Supabase session)
    localStorage.setItem('medmap_pharmacy_email', contact)
    const pharmId = DEMO_EMAILS.indexOf(contact.toLowerCase()) + 1
    localStorage.setItem('medmap_pharmacy_id', String(pharmId || 1))
    toast.success('Logged in!')
    router.push('/pharmacy/dashboard')
  }

  return (
    <>
      <Head><title>Pharmacy Login — MedMap</title></Head>
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md">

          {/* Logo */}
          <div className="text-center mb-8">
            <a href="/" className="inline-flex items-center gap-2 mb-6">
              <div className="w-10 h-10 bg-brand rounded-xl flex items-center justify-center">
                <Pill size={20} className="text-white" />
              </div>
              <span className="font-display font-bold text-2xl text-brand">MedMap</span>
            </a>
            <h1 className="font-display font-bold text-2xl text-gray-900 mb-1">Pharmacy Portal</h1>
            <p className="text-gray-500 text-sm">Manage your inventory and reach more patients</p>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8">

            {step === 'contact' && (
              <form onSubmit={handleSendOTP} className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Email Address</label>
                  <div className="relative">
                    <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="email"
                      required
                      value={contact}
                      onChange={e => setContact(e.target.value)}
                      placeholder="you@yourpharmacy.et"
                      className="w-full h-11 pl-10 pr-4 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/10 transition-all"
                    />
                  </div>
                  <p className="text-xs text-gray-400 mt-1.5">We'll send a one-time code to verify your identity</p>
                </div>

                <button
                  type="submit"
                  disabled={loading || !contact}
                  className="w-full h-11 bg-brand text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 hover:bg-brand-dark transition-colors disabled:opacity-50"
                >
                  {loading ? <Loader2 size={16} className="animate-spin" /> : <>Send OTP <ArrowRight size={15} /></>}
                </button>

                <div className="pt-2 border-t border-gray-100 text-center">
                  <p className="text-xs text-gray-400">Not registered yet?</p>
                  <a href="/pharmacy/register" className="text-sm font-medium text-brand hover:underline">Apply to join MedMap →</a>
                </div>

                {/* Demo hint */}
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                  <p className="text-xs text-amber-800 font-medium mb-1">Demo credentials</p>
                  <p className="text-xs text-amber-700">Email: <code className="bg-amber-100 px-1 rounded">dawit@kazanchisrx.et</code></p>
                  <p className="text-xs text-amber-700 mt-0.5">OTP: <code className="bg-amber-100 px-1 rounded">123456</code></p>
                </div>
              </form>
            )}

            {step === 'otp' && (
              <form onSubmit={handleVerifyOTP} className="space-y-5">
                <div className="text-center mb-2">
                  <div className="w-12 h-12 bg-brand-light rounded-xl flex items-center justify-center mx-auto mb-3">
                    <ShieldCheck size={24} className="text-brand" />
                  </div>
                  <p className="text-sm text-gray-600">Enter the 6-digit code sent to</p>
                  <p className="font-semibold text-gray-900 text-sm mt-0.5">{contact}</p>
                </div>

                <div>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={otp}
                    onChange={e => setOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    className="w-full h-14 text-center text-2xl font-mono font-bold tracking-[0.4em] border border-gray-200 rounded-xl focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/10 transition-all"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || otp.length !== 6}
                  className="w-full h-11 bg-brand text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 hover:bg-brand-dark transition-colors disabled:opacity-50"
                >
                  {loading ? <Loader2 size={16} className="animate-spin" /> : 'Verify & Login'}
                </button>

                <button type="button" onClick={() => setStep('contact')} className="w-full text-sm text-gray-500 hover:text-gray-700">
                  ← Use different email
                </button>
              </form>
            )}

            {step === 'pending' && (
              <div className="text-center py-4 space-y-4">
                <div className="w-14 h-14 bg-amber-50 rounded-2xl flex items-center justify-center mx-auto">
                  <ShieldCheck size={28} className="text-amber-600" />
                </div>
                <div>
                  <h3 className="font-display font-semibold text-gray-900 mb-2">Application Under Review</h3>
                  <p className="text-sm text-gray-500 leading-relaxed">
                    Your pharmacy registration is pending admin approval. Our team will verify your EFDA license and contact you within 24–48 hours.
                  </p>
                </div>
                <div className="bg-gray-50 rounded-xl p-4 text-left">
                  <p className="text-xs font-medium text-gray-600 mb-1">Need help?</p>
                  <p className="text-xs text-gray-500">Contact us at <a href="mailto:pharmacies@medmap.et" className="text-brand">pharmacies@medmap.et</a></p>
                </div>
                <button onClick={() => setStep('contact')} className="text-sm text-brand hover:underline">← Back to login</button>
              </div>
            )}

          </div>
        </div>
      </div>
    </>
  )
}
