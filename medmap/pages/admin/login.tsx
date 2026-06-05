import Head from 'next/head'
import { useState } from 'react'
import { useRouter } from 'next/router'
import { Pill, Lock, User, Loader2, ShieldCheck } from 'lucide-react'
import toast from 'react-hot-toast'

export default function AdminLogin() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  // Demo credentials
  const ADMIN_EMAIL = 'admin@medmap.et'
  const ADMIN_PASS  = 'medmap2024'

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    await new Promise(r => setTimeout(r, 1000))
    setLoading(false)
    if (email !== ADMIN_EMAIL || password !== ADMIN_PASS) {
      toast.error('Invalid credentials')
      return
    }
    localStorage.setItem('medmap_admin', 'true')
    toast.success('Welcome, Admin!')
    router.push('/admin/dashboard')
  }

  return (
    <>
      <Head><title>Admin Login — MedMap</title></Head>
      <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
        <div className="w-full max-w-sm">
          <div className="text-center mb-8">
            <a href="/" className="inline-flex items-center gap-2 mb-6">
              <div className="w-11 h-11 bg-brand rounded-xl flex items-center justify-center">
                <Pill size={22} className="text-white" />
              </div>
              <span className="font-display font-bold text-2xl text-white">MedMap</span>
            </a>
            <div className="inline-flex items-center gap-1.5 bg-white/10 text-white/80 text-xs px-3 py-1.5 rounded-full mb-3">
              <ShieldCheck size={12} /> Admin Portal
            </div>
            <h1 className="font-display font-bold text-xl text-white">Sign in to Admin</h1>
          </div>

          <div className="bg-white rounded-2xl p-7 shadow-xl">
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
                <div className="relative">
                  <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
                    placeholder="admin@medmap.et"
                    className="w-full h-11 pl-9 pr-4 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand transition-colors" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Password</label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input type="password" required value={password} onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-11 pl-9 pr-4 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand transition-colors" />
                </div>
              </div>
              <button type="submit" disabled={loading}
                className="w-full h-11 bg-brand text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 hover:bg-brand-dark transition-colors disabled:opacity-50 mt-2">
                {loading ? <Loader2 size={16} className="animate-spin" /> : 'Sign In'}
              </button>
            </form>

            <div className="mt-5 bg-gray-50 rounded-xl p-3 border border-gray-100">
              <p className="text-xs font-medium text-gray-500 mb-1">Demo credentials</p>
              <p className="text-xs text-gray-600">Email: <code className="bg-gray-200 px-1 rounded">admin@medmap.et</code></p>
              <p className="text-xs text-gray-600 mt-0.5">Password: <code className="bg-gray-200 px-1 rounded">medmap2024</code></p>
            </div>
          </div>

          <p className="text-center text-xs text-gray-500 mt-5">
            <a href="/" className="hover:text-gray-300 transition-colors">← Back to MedMap</a>
          </p>
        </div>
      </div>
    </>
  )
}
