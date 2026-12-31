import toast from 'react-hot-toast'

const SOUND_PREF_KEY = 'medmap_sound_enabled'

export function isSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true
  try {
    const val = localStorage.getItem(SOUND_PREF_KEY)
    return val === null ? true : val === 'true'
  } catch {
    return true
  }
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(SOUND_PREF_KEY, String(enabled))
  } catch {
    // Ignore storage errors
  }
}

function playTone(type: 'success' | 'error') {
  if (typeof window === 'undefined' || !isSoundEnabled()) return
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const now = ctx.currentTime

    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain)
    gain.connect(ctx.destination)

    if (type === 'success') {
      // Gentle two-note ascending chime
      osc.type = 'sine'
      osc.frequency.setValueAtTime(523.25, now) // C5
      osc.frequency.setValueAtTime(659.25, now + 0.09) // E5
      gain.gain.setValueAtTime(0.08, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3)
      osc.start(now)
      osc.stop(now + 0.32)
    } else {
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(240, now)
      gain.gain.setValueAtTime(0.06, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22)
      osc.start(now)
      osc.stop(now + 0.24)
    }

    setTimeout(() => ctx.close().catch(() => {}), 500)
  } catch {
    // Ignore Web Audio restrictions
  }
}

function triggerVibrate(pattern: number | number[]) {
  if (typeof window === 'undefined' || !isSoundEnabled()) return
  try {
    if ('vibrate' in navigator) {
      navigator.vibrate(pattern)
    }
  } catch {
    // Ignore unsupported devices
  }
}

export function notifySuccess(message: string, options?: { celebrate?: boolean }) {
  toast.success(message)
  if (options?.celebrate) {
    playTone('success')
    triggerVibrate([35, 30, 50])
  } else {
    playTone('success')
  }
}

export function notifyError(message: string) {
  toast.error(message)
  playTone('error')
  triggerVibrate(80)
}
