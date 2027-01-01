import Head from 'next/head'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { useState, useRef } from 'react'
import {
  Building2, User, Mail, Phone, MapPin, FileText, Lock, Eye, EyeOff,
  Loader2, CheckCircle, Upload, X, AlertCircle, LocateFixed, FileCheck2
} from 'lucide-react'
import toast from 'react-hot-toast'
import Navbar from '../../components/Navbar'
import { ADDIS_AREAS, AREA_COORDINATES } from '../../lib/data'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/authContext'
import { useUnsavedChanges } from '../../lib/useUnsavedChanges'
import { notifySuccess, notifyError } from '../../lib/notify'

const LocationPicker = dynamic(() => import('../../components/LocationPicker'), {
  ssr: false,
  loading: () => <div className="h-[240px] rounded-xl bg-slate-100 animate-pulse" />,
})

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
const MAX_SIZE_BYTES = 5 * 1024 * 1024

interface SelectedFile {
  name: string
  type: string
  size: number
  base64: string
  previewUrl: string | null
}

export default function PharmacyRegister() {
  const { refreshAuth } = useAuth()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const showError = (msg: string) => {
    setError(msg)
    notifyError(msg)
  }

  const [loading, setLoading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [selectedFile, setSelectedFile] = useState<SelectedFile | null>(null)
  const [readingFile, setReadingFile] = useState(false)

  const [form, setForm] = useState({
    pharmacy_name: '',
    owner_name: '',
    owner_email: '',
    password: '',
    confirm_password: '',
    phone: '',
    area: '',
    address: '',
    hours: '8am–9pm',
    lat: '',
    lng: '',
    license_number: '',
    notes: '',
  })

  const set = (k: keyof typeof form, v: string) => setForm(f => ({ ...f, [k]: v }))

  const isDirty = Boolean(
    !submitted &&
      (form.pharmacy_name ||
        form.owner_name ||
        form.owner_email ||
        form.phone ||
        form.address ||
        form.license_number ||
        selectedFile)
  )
  const { allowNavigation } = useUnsavedChanges(isDirty)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('')
    const file = e.target.files?.[0]
    if (!file) return

    if (!ALLOWED_TYPES.includes(file.type)) {
      showError('Invalid file format. Please upload a JPG, PNG, WebP image, or PDF document.')
      e.target.value = ''
      return
    }
    if (file.size > MAX_SIZE_BYTES) {
      showError('File size exceeds the 5 MB limit. Please upload a smaller file.')
      e.target.value = ''
      return
    }

    setReadingFile(true)
    setUploadProgress(20)
    const reader = new FileReader()
    reader.onprogress = evt => {
      if (evt.lengthComputable) {
        setUploadProgress(Math.round((evt.loaded / evt.total) * 100))
      }
    }
    reader.onload = () => {
      const result = String(reader.result || '')
      const base64 = result.includes(',') ? result.split(',')[1] : result
      const previewUrl = file.type.startsWith('image/') ? result : URL.createObjectURL(file)
      setSelectedFile({
        name: file.name,
        type: file.type,
        size: file.size,
        base64,
        previewUrl,
      })
      setUploadProgress(100)
      setReadingFile(false)
    }
    reader.onerror = () => {
      setReadingFile(false)
      setUploadProgress(0)
      setError('Could not read the selected file. Please try another file.')
    }
    reader.readAsDataURL(file)
  }

  const removeFile = () => {
    if (selectedFile?.previewUrl && selectedFile.type === 'application/pdf') {
      URL.revokeObjectURL(selectedFile.previewUrl)
    }
    setSelectedFile(null)
    setUploadProgress(0)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const fillFromGPS = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      pos => {
        setForm(f => ({
          ...f,
          lat: pos.coords.latitude.toFixed(6),
          lng: pos.coords.longitude.toFixed(6),
        }))
        toast.success('Coordinates filled from your current location')
      },
      () => toast.error('Unable to access your GPS location. You can select an area or enter coordinates manually.')
    )
  }

  const fillAreaCenter = () => {
    if (!form.area || !AREA_COORDINATES[form.area]) {
      toast.error('Select an area first to use its center coordinates.')
      return
    }
    const coords = AREA_COORDINATES[form.area]
    setForm(f => ({ ...f, lat: String(coords.lat), lng: String(coords.lng) }))
    toast.success(`Filled approximate coordinates for ${form.area}`)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!form.pharmacy_name.trim() || !form.owner_name.trim() || !form.owner_email.trim() || !form.phone.trim() || !form.area || !form.address.trim() || !form.license_number.trim()) {
      showError('Please fill in all required fields marked with *.')
      return
    }

    if (!/^EFDA/i.test(form.license_number.trim())) {
      showError('License number must start with EFDA (e.g. EFDA-PH-2024-0042).')
      return
    }

    if (form.password.length < 8) {
      showError('Password must be at least 8 characters long.')
      return
    }

    if (form.password !== form.confirm_password) {
      showError('Passwords do not match.')
      return
    }

    if (!selectedFile) {
      showError('Please upload your official EFDA pharmacy license document (JPG, PNG, WebP, or PDF).')
      return
    }

    setLoading(true)
    setUploadProgress(35)

    try {
      const res = await fetch('/api/pharmacy/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pharmacy_name: form.pharmacy_name.trim(),
          owner_name: form.owner_name.trim(),
          owner_email: form.owner_email.trim().toLowerCase(),
          password: form.password,
          phone: form.phone.trim(),
          area: form.area,
          address: form.address.trim(),
          hours: form.hours.trim() || '8am–9pm',
          lat: form.lat ? Number(form.lat) : null,
          lng: form.lng ? Number(form.lng) : null,
          license_number: form.license_number.trim().toUpperCase(),
          notes: form.notes.trim() || null,
          license_file: {
            name: selectedFile.name,
            type: selectedFile.type,
            size: selectedFile.size,
            base64: selectedFile.base64,
          },
        }),
      })

      setUploadProgress(85)
      const data = await res.json()

      if (!res.ok) {
        showError(data.error || 'Registration failed. Please verify your details and try again.')
        setLoading(false)
        setUploadProgress(100)
        return
      }

      // Sign in so the pharmacy owner can check their application status immediately
      if (supabase) {
        await supabase.auth.signInWithPassword({
          email: form.owner_email.trim().toLowerCase(),
          password: form.password,
        })
        await refreshAuth()
      }

      setUploadProgress(100)
      setLoading(false)
      allowNavigation()
      setSubmitted(true)
      window.scrollTo({ top: 0, behavior: 'smooth' })
      notifySuccess('Application submitted for verification!', { celebrate: true })
    } catch {
      setLoading(false)
      showError('We could not connect. Check your internet connection and try again.')
    }
  }

  return (
    <>
      <Head>
        <title>Register Pharmacy — MedMap</title>
      </Head>
      <div className="min-h-screen flex flex-col">
        <Navbar subtitle="Pharmacy onboarding" />

        <main id="main-content" className="flex-1 py-8 px-4">
          {submitted ? (
            <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-3xl shadow-xl p-8 text-center space-y-5 mt-6">
              <div className="w-16 h-16 bg-emerald-50 rounded-2xl flex items-center justify-center mx-auto text-emerald-700">
                <CheckCircle size={32} />
              </div>
              <div>
                <span className="inline-block px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold mb-2">
                  Status: Pending Review
                </span>
                <h1 className="font-display font-extrabold text-2xl text-slate-900">Application Submitted</h1>
                <p className="text-slate-600 text-sm leading-relaxed mt-2">
                  Thank you, <strong>{form.owner_name}</strong>. Your registration and EFDA license document for{' '}
                  <strong>{form.pharmacy_name}</strong> have been securely uploaded.
                </p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-left space-y-2.5">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">What happens next</p>
                {[
                  'An administrator reviews your pharmacy details and previews your uploaded license.',
                  'Once approved, your pharmacy appears as verified in customer medicine searches.',
                  'You can sign in anytime to view your live application status or manage inventory after approval.',
                ].map((stepText, idx) => (
                  <div key={idx} className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <p className="text-sm text-slate-700">{stepText}</p>
                  </div>
                ))}
              </div>
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <Link
                  href="/pharmacy/dashboard"
                  className="flex-1 h-11 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold flex items-center justify-center"
                >
                  View Application Status
                </Link>
                <Link
                  href="/"
                  className="flex-1 h-11 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-semibold flex items-center justify-center"
                >
                  Back to Search
                </Link>
              </div>
            </div>
          ) : (
            <div className="max-w-2xl mx-auto">
              <div className="mb-6">
                <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-slate-900">
                  Register Your Pharmacy
                </h1>
                <p className="text-slate-600 text-sm mt-1">
                  Submit your pharmacy details and official license for administrator verification.
                </p>
              </div>

              <div className="bg-white rounded-3xl border border-slate-200 shadow-xl shadow-slate-900/5 p-6 sm:p-8">
                {error && (
                  <div role="alert" className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5">
                    <AlertCircle size={18} className="flex-shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-7" noValidate>
                  <section aria-labelledby="section-pharmacy-info" className="space-y-4">
                    <h2 id="section-pharmacy-info" className="font-display font-bold text-xs text-slate-500 uppercase tracking-wider">
                      1. Pharmacy Information
                    </h2>

                    <div>
                      <label htmlFor="ph-name" className="block text-sm font-semibold text-slate-700 mb-1.5">
                        Pharmacy Name *
                      </label>
                      <div className="relative">
                        <Building2 size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                        <input
                          id="ph-name"
                          required
                          value={form.pharmacy_name}
                          onChange={e => set('pharmacy_name', e.target.value)}
                          placeholder="e.g. Bole Medical Pharmacy"
                          className="w-full h-11 pl-10 pr-4 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="ph-area" className="block text-sm font-semibold text-slate-700 mb-1.5">
                          Area / Sub-city *
                        </label>
                        <select
                          id="ph-area"
                          required
                          value={form.area}
                          onChange={e => set('area', e.target.value)}
                          className="w-full h-11 px-3 border border-slate-300 rounded-xl text-sm bg-white focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                        >
                          <option value="">Select area...</option>
                          {ADDIS_AREAS.map(a => (
                            <option key={a} value={a}>{a}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="ph-phone" className="block text-sm font-semibold text-slate-700 mb-1.5">
                          Phone Number *
                        </label>
                        <div className="relative">
                          <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                          <input
                            id="ph-phone"
                            type="tel"
                            required
                            value={form.phone}
                            onChange={e => set('phone', e.target.value)}
                            placeholder="+251-11-XXX-XXXX"
                            className="w-full h-11 pl-10 pr-4 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="ph-address" className="block text-sm font-semibold text-slate-700 mb-1.5">
                          Physical Street Address *
                        </label>
                        <div className="relative">
                          <MapPin size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                          <input
                            id="ph-address"
                            required
                            value={form.address}
                            onChange={e => set('address', e.target.value)}
                            placeholder="e.g. Bole Road, near Edna Mall"
                            className="w-full h-11 pl-10 pr-4 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="ph-hours" className="block text-sm font-semibold text-slate-700 mb-1.5">
                          Operating Hours
                        </label>
                        <input
                          id="ph-hours"
                          value={form.hours}
                          onChange={e => set('hours', e.target.value)}
                          placeholder="e.g. 8am–9pm or 24 hours"
                          className="w-full h-11 px-4 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                        />
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700">
                          Location Coordinates (optional — helps customers find you on the map)
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={fillFromGPS}
                            className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1"
                          >
                            <LocateFixed size={13} /> Use GPS
                          </button>
                          <button
                            type="button"
                            onClick={fillAreaCenter}
                            className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            Use Area Center
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="ph-lat" className="block text-xs text-slate-600 mb-1">Latitude</label>
                          <input
                            id="ph-lat"
                            type="number"
                            step="any"
                            value={form.lat}
                            onChange={e => set('lat', e.target.value)}
                            placeholder="9.0200"
                            className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm bg-white focus:outline-none focus:border-emerald-600"
                          />
                        </div>
                        <div>
                          <label htmlFor="ph-lng" className="block text-xs text-slate-600 mb-1">Longitude</label>
                          <input
                            id="ph-lng"
                            type="number"
                            step="any"
                            value={form.lng}
                            onChange={e => set('lng', e.target.value)}
                            placeholder="38.7700"
                            className="w-full h-10 px-3 border border-slate-300 rounded-xl text-sm bg-white focus:outline-none focus:border-emerald-600"
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <p className="text-[11px] text-slate-600">
                          Click on the map or drag the pin onto your exact pharmacy entrance so customers get accurate directions.
                        </p>
                        <LocationPicker
                          lat={form.lat ? Number(form.lat) : null}
                          lng={form.lng ? Number(form.lng) : null}
                          onChange={(lat, lng) => setForm(f => ({ ...f, lat: String(lat), lng: String(lng) }))}
                          height={220}
                        />
                      </div>
                    </div>
                  </section>

                  <section aria-labelledby="section-license" className="pt-5 border-t border-slate-100 space-y-4">
                    <h2 id="section-license" className="font-display font-bold text-xs text-slate-500 uppercase tracking-wider">
                      2. License Verification
                    </h2>

                    <div>
                      <label htmlFor="ph-license" className="block text-sm font-semibold text-slate-700 mb-1.5">
                        EFDA Pharmacy License Number *
                      </label>
                      <div className="relative">
                        <FileText size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                        <input
                          id="ph-license"
                          required
                          value={form.license_number}
                          onChange={e => set('license_number', e.target.value)}
                          placeholder="EFDA-PH-2024-XXXX"
                          className="w-full h-11 pl-10 pr-4 border border-slate-300 rounded-xl text-sm font-mono focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                        />
                      </div>
                      <p className="text-xs text-slate-500 mt-1">Must begin with EFDA and match your official license document.</p>
                    </div>

                    <div>
                      <label htmlFor="ph-license-file" className="block text-sm font-semibold text-slate-700 mb-1.5">
                        Official License Document * (JPG, PNG, WebP, or PDF · max 5 MB)
                      </label>

                      {!selectedFile ? (
                        <label
                          htmlFor="ph-license-file"
                          className="mt-1 flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-emerald-600 rounded-2xl p-6 cursor-pointer bg-slate-50 hover:bg-emerald-50/40 transition-colors text-center"
                        >
                          <Upload size={24} className="text-emerald-700 mb-2" aria-hidden="true" />
                          <span className="text-sm font-semibold text-slate-800">Click to select your license file</span>
                          <span className="text-xs text-slate-500 mt-1">Stored privately; visible only to you and reviewing administrators</span>
                          <input
                            ref={fileInputRef}
                            id="ph-license-file"
                            type="file"
                            accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                            onChange={handleFileChange}
                            className="sr-only"
                          />
                        </label>
                      ) : (
                        <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50 space-y-3">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <FileCheck2 size={20} className="text-emerald-700 flex-shrink-0" />
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-900 truncate">{selectedFile.name}</p>
                                <p className="text-xs text-slate-500">
                                  {(selectedFile.size / 1024).toFixed(1)} KB · {selectedFile.type}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="h-8 px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                Replace
                              </button>
                              <button
                                type="button"
                                onClick={removeFile}
                                aria-label="Remove uploaded license file"
                                className="w-8 h-8 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 flex items-center justify-center"
                              >
                                <X size={16} />
                              </button>
                            </div>
                            <input
                              ref={fileInputRef}
                              id="ph-license-file"
                              type="file"
                              accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                              onChange={handleFileChange}
                              className="sr-only"
                            />
                          </div>

                          {selectedFile.type.startsWith('image/') && selectedFile.previewUrl && (
                            <div className="rounded-xl overflow-hidden border border-slate-200 bg-white max-h-60 flex items-center justify-center">
                              <img
                                src={selectedFile.previewUrl}
                                alt={`Preview of uploaded license ${selectedFile.name}`}
                                className="max-h-60 w-auto object-contain"
                              />
                            </div>
                          )}

                          {selectedFile.type === 'application/pdf' && selectedFile.previewUrl && (
                            <div className="rounded-xl overflow-hidden border border-slate-200 bg-white">
                              <iframe
                                src={selectedFile.previewUrl}
                                title="PDF license preview"
                                className="w-full h-56"
                              />
                            </div>
                          )}
                        </div>
                      )}

                      {(readingFile || (loading && uploadProgress > 0)) && (
                        <div className="mt-2" aria-live="polite">
                          <div className="flex justify-between text-xs text-slate-600 mb-1">
                            <span>{readingFile ? 'Reading file...' : 'Uploading & submitting application...'}</span>
                            <span>{uploadProgress}%</span>
                          </div>
                          <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-600 transition-all duration-300"
                              style={{ width: `${uploadProgress}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </section>

                  <section aria-labelledby="section-account" className="pt-5 border-t border-slate-100 space-y-4">
                    <h2 id="section-account" className="font-display font-bold text-xs text-slate-500 uppercase tracking-wider">
                      3. Representative Account Credentials
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="ph-owner" className="block text-sm font-semibold text-slate-700 mb-1.5">
                          Representative Full Name *
                        </label>
                        <div className="relative">
                          <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                          <input
                            id="ph-owner"
                            required
                            value={form.owner_name}
                            onChange={e => set('owner_name', e.target.value)}
                            placeholder="Full name"
                            className="w-full h-11 pl-10 pr-4 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="ph-email" className="block text-sm font-semibold text-slate-700 mb-1.5">
                          Email Address *
                        </label>
                        <div className="relative">
                          <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                          <input
                            id="ph-email"
                            type="email"
                            required
                            value={form.owner_email}
                            onChange={e => set('owner_email', e.target.value)}
                            placeholder="owner@yourpharmacy.et"
                            className="w-full h-11 pl-10 pr-4 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="ph-pass" className="block text-sm font-semibold text-slate-700 mb-1.5">
                          Password * (min 8 chars)
                        </label>
                        <div className="relative">
                          <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                          <input
                            id="ph-pass"
                            type={showPass ? 'text' : 'password'}
                            required
                            minLength={8}
                            value={form.password}
                            onChange={e => set('password', e.target.value)}
                            placeholder="Create password"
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
                        <label htmlFor="ph-confirm" className="block text-sm font-semibold text-slate-700 mb-1.5">
                          Confirm Password *
                        </label>
                        <div className="relative">
                          <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                          <input
                            id="ph-confirm"
                            type={showPass ? 'text' : 'password'}
                            required
                            value={form.confirm_password}
                            onChange={e => set('confirm_password', e.target.value)}
                            placeholder="Re-enter password"
                            className="w-full h-11 pl-10 pr-4 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="ph-notes" className="block text-sm font-semibold text-slate-700 mb-1.5">
                        Notes to Administrator (optional)
                      </label>
                      <textarea
                        id="ph-notes"
                        rows={3}
                        value={form.notes}
                        onChange={e => set('notes', e.target.value)}
                        placeholder="Any additional context for license verification..."
                        className="w-full px-4 py-3 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100 resize-none"
                      />
                    </div>
                  </section>

                  <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-xs text-emerald-900 leading-relaxed">
                    By submitting, you confirm that all submitted details and your EFDA license document are genuine.
                    Pending or rejected pharmacies cannot publish inventory to customers until approved by an administrator.
                  </div>

                  {error && (
                    <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5">
                      <AlertCircle size={17} className="flex-shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading || readingFile}
                    className="w-full h-12 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                  >
                    {loading ? <Loader2 size={17} className="animate-spin" /> : 'Submit Pharmacy Application'}
                  </button>
                </form>

                <p className="text-center text-sm text-slate-600 mt-6 pt-5 border-t border-slate-100">
                  Already submitted an application?{' '}
                  <Link href="/pharmacy/login" className="font-semibold text-emerald-700 hover:underline">
                    Sign in to Pharmacy Portal
                  </Link>
                </p>
              </div>
            </div>
          )}
        </main>
      </div>
    </>
  )
}
