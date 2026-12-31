import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { getAuthHeaders, isSupabaseConfigured, supabase } from './supabase'
import type { Pharmacy, PharmacyLicense, Profile } from './data'

const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000 // 30 minutes

interface AuthState {
  loading: boolean
  configured: boolean
  user: { id: string; email?: string } | null
  profile: Profile | null
  pharmacy: Pharmacy | null
  latestLicense: PharmacyLicense | null
  sessionError: string | null
  refreshAuth: () => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState>({
  loading: true,
  configured: isSupabaseConfigured,
  user: null,
  profile: null,
  pharmacy: null,
  latestLicense: null,
  sessionError: null,
  refreshAuth: async () => {},
  signOut: async () => {},
})

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [pharmacy, setPharmacy] = useState<Pharmacy | null>(null)
  const [latestLicense, setLatestLicense] = useState<PharmacyLicense | null>(null)
  const [sessionError, setSessionError] = useState<string | null>(null)

  const clearState = useCallback(() => {
    setUser(null)
    setProfile(null)
    setPharmacy(null)
    setLatestLicense(null)
  }, [])

  const refreshAuth = useCallback(async () => {
    if (!supabase || !isSupabaseConfigured) {
      clearState()
      setLoading(false)
      return
    }

    try {
      const { data: sessionData, error } = await supabase.auth.getSession()
      if (error || !sessionData.session) {
        clearState()
        setSessionError(error ? 'Your session expired. Please sign in again.' : null)
        setLoading(false)
        return
      }

      const headers = await getAuthHeaders()
      const res = await fetch('/api/auth/me', { headers })
      if (!res.ok) {
        if (res.status === 401) {
          await supabase.auth.signOut()
          clearState()
          setSessionError('Your session expired. Please sign in again.')
        }
        setLoading(false)
        return
      }

      const payload = await res.json()
      setUser(payload.user)
      setProfile(payload.profile)
      setPharmacy(payload.pharmacy || null)
      setLatestLicense(payload.latestLicense || null)
      setSessionError(null)
    } catch {
      setSessionError('Unable to verify your session right now. Check your connection.')
    } finally {
      setLoading(false)
    }
  }, [clearState])

  useEffect(() => {
    refreshAuth()

    if (!supabase) return
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        clearState()
        setLoading(false)
      } else {
        refreshAuth()
      }
    })

    return () => {
      listener.subscription.unsubscribe()
    }
  }, [clearState, refreshAuth])

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut()
    }
    clearState()
    setSessionError(null)
  }, [clearState])

  // Automatically sign out after 30 minutes of inactivity when logged in
  useEffect(() => {
    if (!user || !supabase) return
    let timer: ReturnType<typeof setTimeout>
    const resetTimer = () => {
      clearTimeout(timer)
      timer = setTimeout(async () => {
        await supabase?.auth.signOut()
        clearState()
        setSessionError('You were signed out due to 30 minutes of inactivity.')
        toast.error('Session timed out due to inactivity. Please sign in again.')
      }, INACTIVITY_TIMEOUT_MS)
    }

    const events = ['mousedown', 'keydown', 'scroll', 'touchstart']
    events.forEach(ev => window.addEventListener(ev, resetTimer, { passive: true }))
    resetTimer()

    return () => {
      clearTimeout(timer)
      events.forEach(ev => window.removeEventListener(ev, resetTimer))
    }
  }, [user, clearState])

  return (
    <AuthContext.Provider
      value={{
        loading,
        configured: isSupabaseConfigured,
        user,
        profile,
        pharmacy,
        latestLicense,
        sessionError,
        refreshAuth,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
