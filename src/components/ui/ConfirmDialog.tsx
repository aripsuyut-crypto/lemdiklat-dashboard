import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, Info } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface ConfirmOptions {
  title: string
  message?: string
  confirmText?: string
  cancelText?: string
  tone?: 'default' | 'danger'
  requireReason?: { label: string; placeholder?: string; minLength?: number }
}

export interface ConfirmResult {
  ok: boolean
  reason?: string
}

type Ask = (options: ConfirmOptions) => Promise<ConfirmResult>

const ConfirmContext = createContext<Ask | null>(null)

/** Pengganti window.confirm / window.prompt yang tampil sesuai desain aplikasi. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const resolver = useRef<((r: ConfirmResult) => void) | null>(null)

  const ask = useCallback<Ask>(
    (next) =>
      new Promise<ConfirmResult>((resolve) => {
        // Jika ada dialog yang masih terbuka, anggap dibatalkan
        resolver.current?.({ ok: false })
        resolver.current = resolve
        setReason('')
        setError(null)
        setOptions(next)
      }),
    [],
  )

  const close = useCallback((result: ConfirmResult) => {
    resolver.current?.(result)
    resolver.current = null
    setOptions(null)
  }, [])

  const cancel = useCallback(() => close({ ok: false }), [close])

  function submit() {
    if (!options) return
    const req = options.requireReason
    if (req) {
      const min = req.minLength ?? 1
      if (reason.trim().length < min) {
        setError(`${req.label} minimal ${min} karakter.`)
        return
      }
      close({ ok: true, reason: reason.trim() })
      return
    }
    close({ ok: true })
  }

  useEffect(() => {
    if (!options) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [options, cancel])

  const danger = options?.tone === 'danger'

  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      <AnimatePresence>
        {options && (
          <motion.div
            key="confirm-overlay"
            className="fixed inset-0 z-[60] flex items-center justify-center bg-hitam/60 p-4 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={cancel}
          >
            <motion.div
              role="alertdialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ type: 'spring', stiffness: 320, damping: 26 }}
              className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
            >
              <div className={cn('h-1.5 w-full bg-gradient-to-r', danger ? 'from-merah to-merah/40' : 'from-emas to-emas/40')} />
              <div className="p-6">
                <div className="flex items-start gap-4">
                  <span
                    className={cn(
                      'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl',
                      danger ? 'bg-merah/10 text-merah' : 'bg-emas/15 text-amber-700',
                    )}
                  >
                    {danger ? <AlertTriangle size={22} /> : <Info size={22} />}
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-lg font-bold leading-snug">{options.title}</p>
                    {options.message && <p className="mt-1 text-sm text-neutral-500">{options.message}</p>}
                  </div>
                </div>

                {options.requireReason && (
                  <div className="mt-5">
                    <label className="mb-1.5 block text-xs font-semibold text-neutral-600">{options.requireReason.label}</label>
                    <textarea
                      autoFocus
                      className={cn('input-base min-h-[90px]', error && 'border-merah focus:border-merah focus:ring-merah/20')}
                      placeholder={options.requireReason.placeholder ?? 'Tulis alasan di sini'}
                      value={reason}
                      onChange={(e) => {
                        setReason(e.target.value)
                        setError(null)
                      }}
                    />
                    {error && <p className="mt-1.5 text-xs text-merah">{error}</p>}
                  </div>
                )}

                <div className="mt-6 flex justify-end gap-3">
                  <button type="button" className="btn-outline py-2.5" onClick={cancel}>
                    {options.cancelText ?? 'Batal'}
                  </button>
                  <button
                    type="button"
                    onClick={submit}
                    className={cn(
                      danger
                        ? 'btn-primary py-2.5'
                        : 'inline-flex items-center justify-center gap-2 rounded-lg bg-hitam px-5 py-2.5 text-sm font-semibold text-emas shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md',
                    )}
                  >
                    {options.confirmText ?? 'Ya'}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </ConfirmContext.Provider>
  )
}

export function useConfirm(): Ask {
  const ctx = useContext(ConfirmContext)
  if (!ctx) throw new Error('useConfirm harus dipakai di dalam ConfirmProvider')
  return ctx
}
