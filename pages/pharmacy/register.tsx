import Head from 'next/head'
import { useState } from 'react'
import { useRouter } from 'next/router'
import { Pill, Building2, User, Mail, Phone, MapPin, FileText, Loader2, CheckCircle } from 'lucide-react'
import toast from 'react-hot-toast'

const ADDIS_AREAS = [
  'Bole', 'Kazanchis', 'Piassa', 'CMC', 'Gerji', 'Megenagna',
  'Lebu', 'Sarbet', 'Lideta', 'Kolfe', 'Yeka', 'Akaki', 'Nifas Silk',
  'Kirkos', 'Arada', 'Addis Ketema', '4 Kilo', '6 Kilo', 'Ayat',
]

export default function PharmacyRegister() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [form, setForm] = useState({
    pharmacy_name: '',
    owner_name: '',
    owner_email: '',
    phone: '',
    area: '',
    address: '',
    license_number: '',
    message: '',
  })

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.license_number.startsWith('EFDA')) {
      toast.error('License number must start with EFDA (e.g. EFDA-PH-2023-XXXX)')
      return
    }
    setLoading(true)
    await new Promise(r => setTimeout(r, 1500))
    setLoading(false)
    setSubmitted(true)
  }

  if (submitted) return (
    <>
      <Head><title>Application Submitted — MedMap</title></Head>
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full text-center space-y-5">
          <div className="w-16 h-16 bg-brand-light rounded-2xl flex items-center justify-center mx-auto">
            <CheckCircle size={32} className="text-brand" />
          </div>
          <div>
            <h1 className="font-display font-bold text-2xl text-gray-900 mb-2">Application Submitted!</h1>
            <p className="text-gray-500 text-sm leading-relaxed">
              Thank you, <strong>{form.owner_name}</strong>. We've received your application for <strong>{form.pharmacy_name}</strong>.
              Our admin team will verify your EFDA license and get back to you at <strong>{form.owner_email}</strong> within 24–48 hours.
            </p>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-5 text-left space-y-2">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">What happens next</p>
            {['Admin reviews your EFDA license number', 'Your pharmacy is added to the MedMap system', 'You receive login credentials via email', 'Start updating your inventory!'].map((s, i) => (
              <div key={i} className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-brand-light text-brand text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">{i + 1}</span>
                <p className="text-sm text-gray-600">{s}</p>
              </div>
            ))}
          </div>
          <a href="/" className="inline-block text-sm text-brand hover:underline">← Back to MedMap</a>
        </div>
      </div>
    </>
  )

  return (
    <>
      <Head><title>Register Pharmacy — MedMap</title></Head>
      <div className="min-h-screen bg-gray-50 py-10 px-4">
        <div className="max-w-xl mx-auto">

          <div className="text-center mb-8">
            <a href="/" className="inline-flex items-center gap-2 mb-4">
              <div className="w-9 h-9 bg-brand rounded-xl flex items-center justify-center">
                <Pill size={17} className="text-white" />
              </div>
              <span className="font-display font-bold text-xl text-brand">MedMap</span>
            </a>
            <h1 className="font-display font-bold text-2xl text-gray-900 mb-1">Join MedMap</h1>
            <p className="text-gray-500 text-sm">Register your pharmacy and reach patients searching for medicines</p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8">
            <form onSubmit={handleSubmit} className="space-y-5">

              <section>
                <h2 className="font-display font-semibold text-sm text-gray-400 uppercase tracking-wide mb-4">Pharmacy Information</h2>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Pharmacy Name *</label>
                    <div className="relative">
                      <Building2 size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input required value={form.pharmacy_name} onChange={e => set('pharmacy_name', e.target.value)}
                        placeholder="e.g. Bole Medical Pharmacy"
                        className="w-full h-10 pl-9 pr-4 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand transition-colors" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">Area / Sub-city *</label>
                      <select required value={form.area} onChange={e => set('area', e.target.value)}
                        className="w-full h-10 px-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand bg-white transition-colors">
                        <option value="">Select area...</option>
                        {ADDIS_AREAS.map(a => <option key={a} value={a}>{a}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">Phone *</label>
                      <div className="relative">
                        <Phone size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input required value={form.phone} onChange={e => set('phone', e.target.value)}
                          placeholder="+251-11-XXX-XXXX"
                          className="w-full h-10 pl-9 pr-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand transition-colors" />
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Street Address *</label>
                    <div className="relative">
                      <MapPin size={15} className="absolute left-3 top-3 text-gray-400" />
                      <input required value={form.address} onChange={e => set('address', e.target.value)}
                        placeholder="e.g. Bole Road, near Edna Mall"
                        className="w-full h-10 pl-9 pr-4 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand transition-colors" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">EFDA License Number *</label>
                    <div className="relative">
                      <FileText size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input required value={form.license_number} onChange={e => set('license_number', e.target.value)}
                        placeholder="EFDA-PH-2023-XXXX"
                        className="w-full h-10 pl-9 pr-4 border border-gray-200 rounded-xl text-sm font-mono focus:outline-none focus:border-brand transition-colors" />
                    </div>
                    <p className="text-xs text-gray-400 mt-1">Must match your official EFDA pharmacy license</p>
                  </div>
                </div>
              </section>

              <div className="border-t border-gray-100 pt-5">
                <h2 className="font-display font-semibold text-sm text-gray-400 uppercase tracking-wide mb-4">Owner / Contact Person</h2>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Full Name *</label>
                    <div className="relative">
                      <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input required value={form.owner_name} onChange={e => set('owner_name', e.target.value)}
                        placeholder="Your full name"
                        className="w-full h-10 pl-9 pr-4 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand transition-colors" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Email Address *</label>
                    <div className="relative">
                      <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input required type="email" value={form.owner_email} onChange={e => set('owner_email', e.target.value)}
                        placeholder="owner@yourpharmacy.et"
                        className="w-full h-10 pl-9 pr-4 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand transition-colors" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Message to Admin (optional)</label>
                    <textarea value={form.message} onChange={e => set('message', e.target.value)}
                      rows={3} placeholder="Any additional info for the MedMap team..."
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand transition-colors resize-none" />
                  </div>
                </div>
              </div>

              <div className="bg-brand-light rounded-xl p-4">
                <p className="text-xs text-brand-dark leading-relaxed">
                  By submitting, you confirm that all information is accurate and your pharmacy holds a valid EFDA license. MedMap reserves the right to verify and suspend listings that violate pharmaceutical regulations.
                </p>
              </div>

              <button type="submit" disabled={loading}
                className="w-full h-11 bg-brand text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 hover:bg-brand-dark transition-colors disabled:opacity-50">
                {loading ? <Loader2 size={16} className="animate-spin" /> : 'Submit Application'}
              </button>
            </form>
          </div>

          <p className="text-center text-xs text-gray-400 mt-6">
            Already registered? <a href="/pharmacy/login" className="text-brand hover:underline">Login here</a>
          </p>
        </div>
      </div>
    </>
  )
}
