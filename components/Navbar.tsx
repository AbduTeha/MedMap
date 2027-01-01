import Link from 'next/link'
import { useRouter } from 'next/router'
import { useEffect, useState } from 'react'
import { Pill, Menu, X, Building2, ShieldCheck, User, LogOut, Search, HelpCircle, Volume2, VolumeX } from 'lucide-react'
import clsx from 'clsx'
import { useAuth } from '../lib/authContext'
import { isSoundEnabled, setSoundEnabled } from '../lib/notify'

interface NavbarProps {
  dark?: boolean
  subtitle?: string
}

export default function Navbar({ dark = false, subtitle = 'Live medicine availability' }: NavbarProps) {
  const router = useRouter()
  const { user, profile, signOut } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [soundOn, setSoundOn] = useState(true)

  useEffect(() => {
    setSoundOn(isSoundEnabled())
  }, [])

  const toggleSound = () => {
    const next = !soundOn
    setSoundOn(next)
    setSoundEnabled(next)
  }

  const handleSignOut = async () => {
    await signOut()
    setMobileOpen(false)
    router.push('/')
  }

  const navLinks = [
    { href: '/', label: 'Find Medicines', icon: Search, active: router.pathname === '/' },
    { href: '/help', label: 'Help & FAQ', icon: HelpCircle, active: router.pathname === '/help' },
    ...(profile?.role === 'pharmacy'
      ? [{ href: '/pharmacy/dashboard', label: 'Pharmacy Dashboard', icon: Building2, active: router.pathname.startsWith('/pharmacy') }]
      : [{ href: '/pharmacy/login', label: 'Pharmacy Portal', icon: Building2, active: router.pathname.startsWith('/pharmacy') }]),
    ...(profile?.role === 'admin'
      ? [{ href: '/admin/dashboard', label: 'Admin Console', icon: ShieldCheck, active: router.pathname.startsWith('/admin') }]
      : [{ href: '/admin/login', label: 'Admin', icon: ShieldCheck, active: router.pathname.startsWith('/admin') }]),
  ]

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[4000] focus:px-4 focus:py-2 focus:bg-emerald-700 focus:text-white focus:rounded-xl focus:text-sm focus:font-semibold"
      >
        Skip to main content
      </a>

      <header
        className={clsx(
          'sticky top-0 z-[1500] border-b px-4 lg:px-6 h-16 flex items-center justify-between gap-4 flex-shrink-0',
          dark
            ? 'bg-slate-900 border-slate-800 text-white'
            : 'bg-white/95 backdrop-blur-xl border-slate-200 text-slate-900 shadow-sm'
        )}
      >
        <Link href="/" className="flex items-center gap-3 flex-shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-xl">
          <div className="w-9 h-9 rounded-xl bg-[linear-gradient(135deg,#0E7A5F,#1FAD86)] flex items-center justify-center shadow-md shadow-emerald-900/15">
            <Pill size={18} className="text-white" aria-hidden="true" />
          </div>
          <div>
            <div className={clsx('font-display font-extrabold text-base tracking-tight', dark ? 'text-white' : 'text-slate-900')}>
              MedMap
            </div>
            <div className={clsx('text-[11px] leading-none', dark ? 'text-slate-400' : 'text-slate-500')}>
              {subtitle}
            </div>
          </div>
        </Link>

        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1.5">
          {navLinks.map(link => {
            const Icon = link.icon
            return (
              <Link
                key={link.href}
                href={link.href}
                className={clsx(
                  'h-9 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors',
                  link.active
                    ? dark
                      ? 'bg-emerald-600 text-white'
                      : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : dark
                      ? 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                )}
              >
                <Icon size={14} aria-hidden="true" />
                {link.label}
              </Link>
            )
          })}
        </nav>

        <div className="hidden md:flex items-center gap-2">
          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundOn ? 'Mute notification sound' : 'Unmute notification sound'}
            title={soundOn ? 'Notification sound: On' : 'Notification sound: Muted'}
            className={clsx(
              'w-9 h-9 rounded-xl border inline-flex items-center justify-center transition-colors',
              dark
                ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                : 'border-slate-200 text-slate-600 hover:bg-slate-100'
            )}
          >
            {soundOn ? <Volume2 size={15} aria-hidden="true" /> : <VolumeX size={15} aria-hidden="true" />}
          </button>
          {user && profile ? (
            <>
              <Link
                href="/auth/profile"
                className={clsx(
                  'h-9 px-3 rounded-xl border text-xs inline-flex items-center gap-2 transition-colors',
                  dark ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700' : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                )}
              >
                <User size={13} aria-hidden="true" />
                <span className="max-w-[140px] truncate font-medium">{profile.full_name || profile.email}</span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-600/15 text-emerald-600 text-[10px] font-bold uppercase">
                  {profile.role}
                </span>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className={clsx(
                  'h-9 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors',
                  dark ? 'text-slate-300 hover:bg-red-500/20 hover:text-red-300' : 'text-slate-600 hover:bg-red-50 hover:text-red-700'
                )}
              >
                <LogOut size={13} aria-hidden="true" />
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link
                href="/auth/login"
                className={clsx(
                  'h-9 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center transition-colors',
                  dark ? 'text-slate-200 hover:bg-slate-800' : 'text-slate-700 hover:bg-slate-100'
                )}
              >
                Customer Sign In
              </Link>
              <Link
                href="/auth/register"
                className="h-9 px-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center transition-colors shadow-sm"
              >
                Register
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen(o => !o)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav-drawer"
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          className={clsx(
            'md:hidden w-10 h-10 rounded-xl flex items-center justify-center',
            dark ? 'text-slate-200 hover:bg-slate-800' : 'text-slate-700 hover:bg-slate-100'
          )}
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>

      {mobileOpen && (
        <div
          id="mobile-nav-drawer"
          className={clsx(
            'md:hidden relative z-[1490] border-b px-4 py-4 space-y-2',
            dark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          )}
        >
          {navLinks.map(link => {
            const Icon = link.icon
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className={clsx(
                  'w-full h-10 px-3 rounded-xl text-sm font-semibold flex items-center gap-2',
                  link.active
                    ? dark
                      ? 'bg-emerald-600 text-white'
                      : 'bg-emerald-50 text-emerald-800'
                    : dark
                      ? 'text-slate-300 hover:bg-slate-800'
                      : 'text-slate-700 hover:bg-slate-100'
                )}
              >
                <Icon size={16} aria-hidden="true" />
                {link.label}
              </Link>
            )
          })}

          <div className="pt-2 border-t border-slate-200/30 flex flex-col gap-2">
            {user && profile ? (
              <>
                <Link
                  href="/auth/profile"
                  onClick={() => setMobileOpen(false)}
                  className="px-3 py-2.5 rounded-xl bg-slate-100 text-xs flex items-center justify-between text-slate-800 font-semibold"
                >
                  <span className="truncate">My Profile — {profile.full_name || profile.email}</span>
                  <span className="uppercase font-bold text-emerald-700">{profile.role}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full h-10 px-3 rounded-xl text-sm font-semibold text-red-600 bg-red-50 hover:bg-red-100 flex items-center gap-2"
                >
                  <LogOut size={16} /> Sign out
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/auth/login"
                  onClick={() => setMobileOpen(false)}
                  className="h-10 rounded-xl border border-slate-200 text-sm font-semibold flex items-center justify-center"
                >
                  Sign In
                </Link>
                <Link
                  href="/auth/register"
                  onClick={() => setMobileOpen(false)}
                  className="h-10 rounded-xl bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
