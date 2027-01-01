import { useCallback, useEffect, useRef } from 'react'
import { useRouter } from 'next/router'

export function useUnsavedChanges(
  isDirty: boolean,
  message = 'You have unsaved changes. Are you sure you want to leave this page?'
) {
  const router = useRouter()
  const bypassedRef = useRef(false)

  useEffect(() => {
    if (isDirty) {
      bypassedRef.current = false
    }
  }, [isDirty])

  const allowNavigation = useCallback(() => {
    bypassedRef.current = true
  }, [])

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isDirty || bypassedRef.current) return
      e.preventDefault()
      e.returnValue = message
      return message
    }

    const handleRouteChange = () => {
      if (isDirty && !bypassedRef.current && !window.confirm(message)) {
        router.events.emit('routeChangeError')
        throw 'Route change aborted due to unsaved changes.'
      }
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    router.events.on('routeChangeStart', handleRouteChange)

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
      router.events.off('routeChangeStart', handleRouteChange)
    }
  }, [isDirty, message, router])

  return { allowNavigation }
}
