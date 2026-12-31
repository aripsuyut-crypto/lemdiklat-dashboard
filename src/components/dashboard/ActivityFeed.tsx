import { useEffect, useState } from 'react'
import { Activity } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Skeleton } from '@/components/ui/Loader'
import { cn } from '@/lib/utils'
import { formatDateTime } from '@/services/applicants'

interface LogRow {
  id: number
  actor_email: string
  aksi: string
  entitas: string
  ringkasan: string
  created_at: string
}

const AKSI_STYLE: Record<string, string> = {
  LOGIN: 'bg-emerald-50 text-emerald-700',
  LOGOUT: 'bg-neutral-100 text-neutral-600',
  BUAT: 'bg-sky-50 text-sky-700',
  UBAH: 'bg-amber-50 text-amber-800',
  HAPUS: 'bg-merah/10 text-merah',
}

/** Aktivitas terbaru panitia dari activity log. */
export function ActivityFeed() {
  const [rows, setRows] = useState<LogRow[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    supabase
      .from('activity_logs')
      .select('id, actor_email, aksi, entitas, ringkasan, created_at')
      .order('created_at', { ascending: false })
      .limit(8)
      .then(({ data, error: err }) => {
        if (err) return setError(err.message)
        setRows((data ?? []) as LogRow[])
      })
  }, [])

  return (
    <section className="card p-5">
      <div className="mb-4 flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-hitam text-emas">
          <Activity size={16} />
        </span>
        <h3 className="font-display font-bold">Aktivitas Terbaru</h3>
      </div>
      {error && <p className="text-sm text-merah">{error}</p>}
      {!rows && !error && <Skeleton className="h-40 w-full" />}
      {rows && rows.length === 0 && <p className="text-sm text-neutral-500">Belum ada aktivitas.</p>}
      <ul className="space-y-3">
        {rows?.map((r) => (
          <li key={r.id} className="flex items-start gap-3 border-t border-neutral-100 pt-3 first:border-0 first:pt-0">
            <span className={cn('mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold tracking-wider', AKSI_STYLE[r.aksi] ?? 'bg-neutral-100 text-neutral-600')}>
              {r.aksi}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-hitam">{r.ringkasan || r.entitas}</p>
              <p className="text-xs text-neutral-500">{r.actor_email || 'Sistem'} · {formatDateTime(r.created_at)}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
