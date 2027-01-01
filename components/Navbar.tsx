import Link from 'next/link'
import { useRouter } from 'next/router'
import { useEffect, useState } from 'react'
import {
  Pill, Menu, X, Building2, ShieldCheck, User, LogOut, Search, HelpCircle,
  Volume2, VolumeX, Sun, Moon, Globe
} from 'lucide-react'
import clsx from 'clsx'
import { useAuth } from '../lib/authContext'
import { usePreferences } from '../lib/preferencesContext'
import { isSoundEnabled, setSoundEnabled } from '../lib/notify'

interface NavbarProps {
  dark?: boolean
  subtitle?: string
}

export default function Navbar({ dark = false, subtitle }: NavbarProps) {
  const router = useRouter()
  const { user, profile, signOut } = useAuth()
  const { lang, theme, setLang, setTheme, t } = usePreferences()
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
    { href: '/', label: t('navFind'), icon: Search, active: router.pathname === '/' },
    { href: '/help', label: t('navHelp'), icon: HelpCircle, active: router.pathname === '/help' },
    ...(profile?.role === 'pharmacy'
      ? [{ href: '/pharmacy/dashboard', label: t('navPharmacyDash'), icon: Building2, active: router.pathname.startsWith('/pharmacy') }]
      : [{ href: '/pharmacy/login', label: t('navPharmacyPortal'), icon: Building2, active: router.pathname.startsWith('/pharmacy') }]),
    ...(profile?.role === 'admin'
      ? [{ href: '/admin/dashboard', label: t('navAdminConsole'), icon: ShieldCheck, active: router.pathname.startsWith('/admin') }]
      : [{ href: '/admin/login', label: t('navAdmin'), icon: ShieldCheck, active: router.pathname.startsWith('/admin') }]),
  ]

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[4000] focus:px-4 focus:py-2 focus:bg-emerald-700 focus:text-white focus:rounded-xl focus:text-sm focus:font-semibold"
      >
        {t('skipToContent')}
      </a>

      <header
        className={clsx(
          'sticky top-0 z-[1500] border-b px-3 lg:px-5 h-16 flex items-center justify-between gap-2 lg:gap-4 flex-shrink-0',
          dark
            ? 'bg-slate-900 border-slate-800 text-white'
            : 'bg-white/95 backdrop-blur-xl border-slate-200 text-slate-900 shadow-sm'
        )}
      >
        <Link href="/" className="flex items-center gap-2.5 flex-shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-xl">
          <div className="w-9 h-9 rounded-xl bg-[linear-gradient(135deg,#0E7A5F,#1FAD86)] flex items-center justify-center shadow-md shadow-emerald-900/15">
            <Pill size={18} className="text-white" aria-hidden="true" />
          </div>
          <div className="hidden sm:block">
            <div className={clsx('font-display font-extrabold text-base tracking-tight', dark ? 'text-white' : 'text-slate-900')}>
              MedMap
            </div>
            <div className={clsx('text-[11px] leading-none', dark ? 'text-slate-400' : 'text-slate-500')}>
              {subtitle || t('brandSubtitle')}
            </div>
          </div>
        </Link>

        <nav aria-label="Primary navigation" className="hidden xl:flex items-center gap-1">
          {navLinks.map(link => {
            const Icon = link.icon
            return (
              <Link
                key={link.href}
                href={link.href}
                className={clsx(
                  'h-9 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap',
                  link.active
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                )}
              >
                <Icon size={14} aria-hidden="true" />
                {link.label}
              </Link>
            )
          })}
        </nav>

        {/* Controls: Language EN/AM + Light/Dark + Sound + Account */}
        <div className="hidden md:flex items-center gap-1.5 lg:gap-2">
          {/* Language Tabs */}
          <div role="group" aria-label="Language selector" className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => setLang('en')}
              aria-pressed={lang === 'en'}
              className={clsx(
                'h-7 px-2.5 rounded-lg text-[11px] font-bold transition-colors',
                lang === 'en' ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              )}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('am')}
              aria-pressed={lang === 'am'}
              className={clsx(
                'h-7 px-2.5 rounded-lg text-[11px] font-bold transition-colors',
                lang === 'am' ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              )}
            >
              አማ
            </button>
          </div>

          {/* Theme Tabs */}
          <div role="group" aria-label="Theme selector" className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => setTheme('light')}
              aria-pressed={theme === 'light'}
              aria-label="Light mode"
              title={t('navLight')}
              className={clsx(
                'h-7 px-2 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors',
                theme === 'light' ? 'bg-white text-amber-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              )}
            >
              <Sun size={13} aria-hidden="true" />
              <span className="hidden lg:inline">{t('navLight')}</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              aria-pressed={theme === 'dark'}
              aria-label="Dark mode"
              title={t('navDark')}
              className={clsx(
                'h-7 px-2 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors',
                theme === 'dark' ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              )}
            >
              <Moon size={13} aria-hidden="true" />
              <span className="hidden lg:inline">{t('navDark')}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundOn ? 'Mute notification sound' : 'Unmute notification sound'}
            title={soundOn ? 'Notification sound: On' : 'Notification sound: Muted'}
            className="w-8 h-8 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 inline-flex items-center justify-center transition-colors"
          >
            {soundOn ? <Volume2 size={14} aria-hidden="true" /> : <VolumeX size={14} aria-hidden="true" />}
          </button>

          {user && profile ? (
            <>
              <Link
                href="/auth/profile"
                className="h-9 px-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 text-xs inline-flex items-center gap-1.5 transition-colors"
              >
                <User size={13} aria-hidden="true" />
                <span className="max-w-[110px] truncate font-medium">{profile.full_name || profile.email}</span>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="h-9 px-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-red-700 inline-flex items-center gap-1 transition-colors"
              >
                <LogOut size={13} aria-hidden="true" />
                <span className="hidden lg:inline">{t('navSignOut')}</span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/auth/login"
                className="h-9 px-3 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 inline-flex items-center whitespace-nowrap"
              >
                {t('navCustomerSignIn')}
              </Link>
              <Link
                href="/auth/register"
                className="h-9 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center whitespace-nowrap shadow-sm"
              >
                {t('navRegister')}
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu + quick toggles */}
        <div className="flex xl:hidden items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'am' : 'en')}
            aria-label="Switch language"
            className="md:hidden h-9 px-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 inline-flex items-center gap-1"
          >
            <Globe size={13} />
            {lang === 'en' ? 'አማ' : 'EN'}
          </button>
          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label="Toggle dark mode"
            className="md:hidden w-9 h-9 rounded-xl border border-slate-200 text-slate-700 inline-flex items-center justify-center"
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(o => !o)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-700 hover:bg-slate-100"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>

      {mobileOpen && (
        <div
          id="mobile-nav-drawer"
          className="xl:hidden relative z-[1490] border-b border-slate-200 bg-white px-4 py-4 space-y-2 shadow-lg"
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
                  link.active ? 'bg-emerald-50 text-emerald-800' : 'text-slate-700 hover:bg-slate-100'
                )}
              >
                <Icon size={16} aria-hidden="true" />
                {link.label}
              </Link>
            )
          })}

          <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2 md:hidden">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5">
              <button type="button" onClick={() => setLang('en')} className={clsx('h-8 px-3 rounded-lg text-xs font-bold', lang === 'en' ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-600')}>
                English
              </button>
              <button type="button" onClick={() => setLang('am')} className={clsx('h-8 px-3 rounded-lg text-xs font-bold', lang === 'am' ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-600')}>
                አማርኛ
              </button>
            </div>
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5">
              <button type="button" onClick={() => setTheme('light')} className={clsx('h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1', theme === 'light' ? 'bg-white text-amber-700 shadow-sm' : 'text-slate-600')}>
                <Sun size={13} /> {t('navLight')}
              </button>
              <button type="button" onClick={() => setTheme('dark')} className={clsx('h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1', theme === 'dark' ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-600')}>
                <Moon size={13} /> {t('navDark')}
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 flex flex-col gap-2 md:hidden">
            {user && profile ? (
              <>
                <Link
                  href="/auth/profile"
                  onClick={() => setMobileOpen(false)}
                  className="px-3 py-2.5 rounded-xl bg-slate-100 text-xs flex items-center justify-between text-slate-800 font-semibold"
                >
                  <span className="truncate">{profile.full_name || profile.email}</span>
                  <span className="uppercase font-bold text-emerald-700">{profile.role}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full h-10 px-3 rounded-xl text-sm font-semibold text-red-700 bg-red-50 hover:bg-red-100 flex items-center gap-2"
                >
                  <LogOut size={16} /> {t('navSignOut')}
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/auth/login"
                  onClick={() => setMobileOpen(false)}
                  className="h-10 rounded-xl border border-slate-200 text-sm font-semibold flex items-center justify-center"
                >
                  {t('navCustomerSignIn')}
                </Link>
                <Link
                  href="/auth/register"
                  onClick={() => setMobileOpen(false)}
                  className="h-10 rounded-xl bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center"
                >
                  {t('navRegister')}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
