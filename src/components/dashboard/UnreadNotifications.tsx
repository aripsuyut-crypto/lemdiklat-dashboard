import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, Check } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Skeleton } from '@/components/ui/Loader'
import { cn } from '@/lib/utils'
import { formatDateTime } from '@/services/applicants'

interface NotifRow {
  id: string
  jenis: string
  judul: string
  pesan: string
  tautan: string | null
  dibaca_oleh: string[]
  created_at: string
}

/** Notifikasi yang belum dibaca oleh akun panitia yang sedang login. */
export function UnreadNotifications() {
  const navigate = useNavigate()
  const [uid, setUid] = useState<string | null>(null)
  const [rows, setRows] = useState<NotifRow[] | null>(null)
  const [error, setError] = useState('')

  const load = async () => {
    const { data: auth } = await supabase.auth.getUser()
    const id = auth.user?.id ?? null
    setUid(id)
    const { data, error: err } = await supabase
      .from('notifications')
      .select('id, jenis, judul, pesan, tautan, dibaca_oleh, created_at')
      .order('created_at', { ascending: false })
      .limit(40)
    if (err) return setError(err.message)
    setRows((data ?? []) as NotifRow[])
  }

  useEffect(() => {
    load()
  }, [])

  const belumDibaca = (rows ?? []).filter((n) => uid && !n.dibaca_oleh.includes(uid))

  async function tandai(n: NotifRow) {
    if (!uid) return
    await supabase.from('notifications').update({ dibaca_oleh: [...n.dibaca_oleh, uid] }).eq('id', n.id)
    setRows((list) => (list ?? []).map((x) => (x.id === n.id ? { ...x, dibaca_oleh: [...x.dibaca_oleh, uid] } : x)))
    window.dispatchEvent(new Event('notifications-changed'))
  }

  async function bukaNotif(n: NotifRow) {
    await tandai(n)
    if (n.tautan) navigate(n.tautan)
  }

  return (
    <section className="card p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-merah/10 text-merah">
            <Bell size={16} />
          </span>
          <h3 className="font-display font-bold">Belum Dibaca</h3>
        </div>
        {rows && (
          <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-bold', belumDibaca.length ? 'bg-merah text-white' : 'bg-neutral-100 text-neutral-500')}>
            {belumDibaca.length}
          </span>
        )}
      </div>
      {error && <p className="text-sm text-merah">{error}</p>}
      {!rows && !error && <Skeleton className="h-40 w-full" />}
      {rows && belumDibaca.length === 0 && <p className="text-sm text-neutral-500">Semua notifikasi sudah dibaca.</p>}
      <ul className="space-y-3">
        {belumDibaca.slice(0, 6).map((n) => (
          <li key={n.id} className="rounded-lg border border-neutral-200 p-3">
            <button type="button" onClick={() => bukaNotif(n)} className="w-full text-left">
              <p className="text-sm font-semibold text-hitam">{n.judul}</p>
              <p className="mt-0.5 line-clamp-2 text-xs text-neutral-600">{n.pesan}</p>
              <p className="mt-1 text-[11px] text-neutral-400">{n.jenis} · {formatDateTime(n.created_at)}</p>
            </button>
            <button type="button" onClick={() => tandai(n)} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline">
              <Check size={13} /> Tandai dibaca
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
