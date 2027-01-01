import Head from 'next/head'
import Link from 'next/link'
import { Search, CheckCircle, AlertCircle, XCircle, HelpCircle, Flag, Building2, ShieldCheck, FileText } from 'lucide-react'
import Navbar from '../components/Navbar'
import { usePreferences } from '../lib/preferencesContext'

export default function HelpPage() {
  const { t, lang } = usePreferences()
  const isAm = lang === 'am'
  return (
    <>
      <Head>
        <title>Help & FAQ — MedMap</title>
      </Head>
      <div className="min-h-screen flex flex-col">
        <Navbar subtitle="Help & FAQ" />

        <main id="main-content" className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-8 space-y-8">
          <div>
            <h1 className="font-display font-extrabold text-3xl text-slate-900">{t('helpTitle')}</h1>
            <p className="text-slate-600 text-sm mt-2 leading-relaxed">
              {t('helpSubtitle')}
            </p>
          </div>

          <section aria-labelledby="faq-search" className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3 shadow-sm">
            <h2 id="faq-search" className="font-display font-bold text-lg text-slate-900 flex items-center gap-2">
              <Search size={18} className="text-emerald-700" aria-hidden="true" />
              {t('helpSearchTitle')}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Type either a <strong>brand name</strong> (such as <em>Amoxicillin 500mg</em>) or a <strong>generic name</strong> (such as <em>Amoxicillin</em>) into the search bar on the home page. Select a verified match from the suggestions, then filter by availability status or area, or sort by distance, price, or pharmacy name.
            </p>
          </section>

          <section aria-labelledby="faq-statuses" className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
            <h2 id="faq-statuses" className="font-display font-bold text-lg text-slate-900">{t('helpStatusesTitle')}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
                <div className="font-semibold text-emerald-900 flex items-center gap-1.5"><CheckCircle size={15} /> In Stock</div>
                <p className="text-xs text-emerald-800">The pharmacy recently confirmed this medicine is available.</p>
              </div>
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-1">
                <div className="font-semibold text-amber-900 flex items-center gap-1.5"><AlertCircle size={15} /> Low Stock</div>
                <p className="text-xs text-amber-800">Limited quantity remaining. Call the pharmacy before visiting.</p>
              </div>
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 space-y-1">
                <div className="font-semibold text-red-900 flex items-center gap-1.5"><XCircle size={15} /> Out of Stock</div>
                <p className="text-xs text-red-800">The pharmacy reported 0 units currently available.</p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-100 border border-slate-300 space-y-1">
                <div className="font-semibold text-slate-900 flex items-center gap-1.5"><HelpCircle size={15} /> Not Confirmed</div>
                <p className="text-xs text-slate-700">No recent inventory report (or last updated over 7 days ago). Call to confirm.</p>
              </div>
            </div>
          </section>

          <section aria-labelledby="faq-rx" className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3 shadow-sm">
            <h2 id="faq-rx" className="font-display font-bold text-lg text-slate-900 flex items-center gap-2">
              <FileText size={18} className="text-orange-700" aria-hidden="true" />
              {t('helpRxTitle')}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {isAm ? (
                <>
                  <span className="inline-block px-2 py-0.5 mr-1 rounded-full bg-orange-50 text-orange-800 border border-orange-200 text-xs font-semibold">በሐኪም ትዕዛዝ (Rx)</span>
                  ማለት ይህንን መድኃኒት ከፋርማሲ ለመግዛት <strong>የሐኪም ማዘዣ (prescription)</strong> ያስፈልጋል ማለት ነው። <strong>Rx</strong> የሌለባቸው መድኃኒቶች ያለ ሐኪም ማዘዣ (over-the-counter) ሊገዙ ይችላሉ።
                </>
              ) : (
                <>
                  <span className="inline-block px-2 py-0.5 mr-1.5 rounded-full bg-orange-50 text-orange-800 border border-orange-200 text-xs font-semibold">Rx Required</span>
                  means the medicine needs a <strong>doctor&apos;s prescription</strong> before a pharmacy can sell it to you. Medicines without an <strong>Rx</strong> label are generally available over the counter — if you are unsure, ask a pharmacist.
                </>
              )}
            </p>
          </section>

          <section aria-labelledby="faq-report" className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3 shadow-sm">
            <h2 id="faq-report" className="font-display font-bold text-lg text-slate-900 flex items-center gap-2">
              <Flag size={18} className="text-emerald-700" aria-hidden="true" />
              {t('helpReportTitle')}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              If you visit or call a pharmacy and find that a listed price, stock status, or operating hour is wrong, click <strong>Report inaccurate info</strong> on that pharmacy card. Both the pharmacy and MedMap administrators review your report.
            </p>
          </section>

          <section aria-labelledby="faq-pharmacies" className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3 shadow-sm">
            <h2 id="faq-pharmacies" className="font-display font-bold text-lg text-slate-900 flex items-center gap-2">
              <Building2 size={18} className="text-emerald-700" aria-hidden="true" />
              {t('helpPharmacyTitle')}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Licensed pharmacies can apply at <Link href="/pharmacy/register" className="font-semibold text-emerald-700 hover:underline">Register Pharmacy</Link> by submitting their EFDA license number and uploading a scan or photo of their license. Only verified and approved pharmacies appear in public searches.
            </p>
          </section>

          <section aria-labelledby="faq-safety" className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 space-y-2">
            <h2 id="faq-safety" className="font-display font-bold text-base text-emerald-950 flex items-center gap-2">
              <ShieldCheck size={18} className="text-emerald-800" aria-hidden="true" />
              {t('helpSafetyTitle')}
            </h2>
            <p className="text-xs sm:text-sm text-emerald-900 leading-relaxed">
              MedMap reports medicine availability only. It does not provide medical advice, diagnose conditions, or recommend drug substitutions. Always consult a qualified pharmacist or healthcare professional regarding your medication.
            </p>
          </section>
        </main>
      </div>
    </>
  )
}
