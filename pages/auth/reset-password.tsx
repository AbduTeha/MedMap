import Head from 'next/head'
import Link from 'next/link'
import { KeyRound, ShieldCheck, ArrowLeft, UserCog } from 'lucide-react'
import Navbar from '../../components/Navbar'
import { usePreferences } from '../../lib/preferencesContext'

export default function ResetPassword() {
  const { lang } = usePreferences()
  const isAm = lang === 'am'

  return (
    <>
      <Head>
        <title>{isAm ? 'የይለፍ ቃል ዳግም ማስጀመር — MedMap' : 'Reset Password — MedMap'}</title>
      </Head>
      <div className="min-h-screen flex flex-col">
        <Navbar subtitle={isAm ? 'የመለያ እገዛ' : 'Account recovery'} />
        <main id="main-content" className="flex-1 flex items-center justify-center p-4 py-10">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-xl p-6 sm:p-8 space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
              <KeyRound size={24} aria-hidden="true" />
            </div>

            <div>
              <h1 className="font-display font-extrabold text-2xl text-slate-900">
                {isAm ? 'የይለፍ ቃልዎን ረስተዋል?' : 'Forgot your password?'}
              </h1>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                {isAm
                  ? 'MedMap የይለፍ ቃል ዳግም ማስጀመሪያ ኢሜይል አይልክም። መለያዎን በፍጥነት እና በደህንነት ለማስመለስ እባክዎ የMedMap አስተዳዳሪን ያነጋግሩ።'
                  : 'To avoid email delays and delivery errors, password resets are handled directly by a MedMap administrator.'}
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3 text-sm text-slate-700">
              <div className="flex items-start gap-2.5">
                <ShieldCheck size={17} className="text-emerald-700 flex-shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {isAm
                    ? '1. የመለያዎን ኢሜይል ለMedMap አስተዳዳሪ ይላኩ።'
                    : '1. Contact a MedMap administrator and provide your account email address.'}
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <KeyRound size={17} className="text-emerald-700 flex-shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {isAm
                    ? '2. አስተዳዳሪው ጊዜያዊ የይለፍ ቃል ይሰጥዎታል።'
                    : '2. They will set a temporary password for your account.'}
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <UserCog size={17} className="text-emerald-700 flex-shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {isAm
                    ? '3. ከገቡ በኋላ በ "My Profile" ገጽ የራስዎን አዲስ የይለፍ ቃል መቀየር ይችላሉ።'
                    : '3. Sign in with it, then open My Profile anytime to set your own private password.'}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <Link
                href="/auth/login"
                className="flex-1 h-11 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <ArrowLeft size={15} /> {isAm ? 'ወደ መግቢያ ተመለስ' : 'Back to Sign In'}
              </Link>
              <Link
                href="/pharmacy/login"
                className="flex-1 h-11 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold inline-flex items-center justify-center"
              >
                {isAm ? 'የፋርማሲ መግቢያ' : 'Pharmacy Login'}
              </Link>
            </div>
          </div>
        </main>
      </div>
    </>
  )
}
