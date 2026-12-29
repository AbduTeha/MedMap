import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, Loader2, X } from 'lucide-react'
import clsx from 'clsx'

interface ConfirmDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: 'danger' | 'primary' | 'warning'
  loading?: boolean
  requireReason?: boolean
  reasonLabel?: string
  reasonPlaceholder?: string
  onConfirm: (reason?: string) => void | Promise<void>
  onCancel: () => void
}

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  loading = false,
  requireReason = false,
  reasonLabel = 'Reason',
  reasonPlaceholder = 'Provide a clear explanation...',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (open) {
      setReason('')
      setError('')
      setTimeout(() => cancelRef.current?.focus(), 0)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, loading, onCancel])

  if (!open) return null

  const handleSubmit = () => {
    if (requireReason && !reason.trim()) {
      setError('Please enter a reason before continuing.')
      return
    }
    onConfirm(reason.trim() || undefined)
  }

  return (
    <div
      className="fixed inset-0 z-[3000] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
      onClick={() => !loading && onCancel()}
    >
      <div
        className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-slate-200"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div
            className={clsx(
              'w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0',
              variant === 'danger'
                ? 'bg-red-50 text-red-600'
                : variant === 'warning'
                  ? 'bg-amber-50 text-amber-600'
                  : 'bg-emerald-50 text-emerald-700'
            )}
          >
            <AlertTriangle size={22} aria-hidden="true" />
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            aria-label="Close dialog"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={16} />
          </button>
        </div>

        <h2 id="confirm-dialog-title" className="font-display font-bold text-lg text-slate-900 mt-4">
          {title}
        </h2>
        <p id="confirm-dialog-desc" className="text-sm text-slate-600 mt-1.5 leading-relaxed">
          {description}
        </p>

        {requireReason && (
          <div className="mt-4">
            <label htmlFor="confirm-reason-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
              {reasonLabel} *
            </label>
            <textarea
              id="confirm-reason-input"
              rows={3}
              value={reason}
              onChange={e => {
                setReason(e.target.value)
                if (error) setError('')
              }}
              placeholder={reasonPlaceholder}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
            />
            {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
          </div>
        )}

        <div className="flex gap-3 mt-6">
          <button
            ref={cancelRef}
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="flex-1 h-10 border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={handleSubmit}
            className={clsx(
              'flex-1 h-10 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 transition-colors disabled:opacity-50',
              variant === 'danger'
                ? 'bg-red-600 hover:bg-red-700'
                : variant === 'warning'
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-emerald-700 hover:bg-emerald-800'
            )}
          >
            {loading && <Loader2 size={15} className="animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
