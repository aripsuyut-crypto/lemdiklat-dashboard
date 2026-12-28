import { cn } from '@/lib/utils'

const STYLES: Record<string, string> = {
  'MENUNGGU ADMINISTRASI': 'bg-neutral-100 text-neutral-700',
  'MENUNGGU PENILAIAN PHASE 1': 'bg-amber-50 text-amber-800',
  'LOLOS PHASE 1': 'bg-emerald-50 text-emerald-700',
  'TIDAK LOLOS PHASE 1': 'bg-merah/10 text-merah',
  'MENUNGGU WAWANCARA': 'bg-emas/20 text-amber-800',
  'SUDAH DIWAWANCARAI': 'bg-sky-50 text-sky-700',
  'MENUNGGU KEPUTUSAN': 'bg-violet-50 text-violet-700',
  DITERIMA: 'bg-emerald-600 text-white',
  'TIDAK DITERIMA': 'bg-merah text-white',
}

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide',
        STYLES[status] ?? 'bg-neutral-100 text-neutral-700',
      )}
    >
      {status}
    </span>
  )
}
