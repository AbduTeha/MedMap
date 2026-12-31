import Head from 'next/head'
import Link from 'next/link'
import { MapPinOff, Search, HelpCircle } from 'lucide-react'
import Navbar from '../components/Navbar'

export default function NotFoundPage() {
  return (
    <>
      <Head>
        <title>Page Not Found — MedMap</title>
      </Head>
      <div className="min-h-screen flex flex-col">
        <Navbar subtitle="Page not found" />
        <main id="main-content" className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-3xl p-8 text-center shadow-sm space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
              <MapPinOff size={28} aria-hidden="true" />
            </div>
            <h1 className="font-display font-extrabold text-2xl text-slate-900">We couldn’t find that page</h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              The link you opened may have moved or no longer exists. Head back to search medicines or visit our Help page.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Link
                href="/"
                className="flex-1 h-10 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Search size={15} /> Find Medicines
              </Link>
              <Link
                href="/help"
                className="flex-1 h-10 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <HelpCircle size={15} /> Help & FAQ
              </Link>
            </div>
          </div>
        </main>
      </div>
    </>
  )
}
