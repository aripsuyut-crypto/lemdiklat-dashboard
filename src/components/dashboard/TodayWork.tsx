import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { CalendarClock, ClipboardCheck, FileText, Gavel } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Skeleton } from '@/components/ui/Loader'
import { cn } from '@/lib/utils'

interface WorkCounts {
  administrasi: number
  phase1: number
  wawancara: number
  keputusan: number
}

/** Hari ini menurut zona Asia/Jakarta, dalam bentuk awal dan akhir hari (ISO). */
function todayRangeJakarta() {
  const ymd = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
  const start = new Date(`${ymd}T00:00:00+07:00`)
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000)
  return { start: start.toISOString(), end: end.toISOString() }
}

async function countApplicants(status: string[]): Promise<number> {
  const { count, error } = await supabase
    .from('applicants')
    .select('id', { count: 'exact', head: true })
    .in('status', status)
  if (error) throw new Error(error.message)
  return count ?? 0
}

async function loadCounts(): Promise<WorkCounts> {
  const { start, end } = todayRangeJakarta()

  const [administrasi, phase1, keputusan, wawancaraRes] = await Promise.all([
    countApplicants(['MENUNGGU ADMINISTRASI']),
    countApplicants(['MENUNGGU PENILAIAN PHASE 1']),
    countApplicants(['SUDAH DIWAWANCARAI', 'MENUNGGU KEPUTUSAN']),
    supabase
      .from('interview_schedules')
      .select('id', { count: 'exact', head: true })
      .in('status', ['DIJADWALKAN', 'BERLANGSUNG'])
      .gte('dijadwalkan_pada', start)
      .lt('dijadwalkan_pada', end),
  ])
  if (wawancaraRes.error) throw new Error(wawancaraRes.error.message)

  return {
    administrasi,
    phase1,
    wawancara: wawancaraRes.count ?? 0,
    keputusan,
  }
}

const CARDS: {
  key: keyof WorkCounts
  label: string
  helper: string
  path: string
  icon: typeof ClipboardCheck
  accent: string
  iconBg: string
}[] = [
  {
    key: 'administrasi',
    label: 'Menunggu verifikasi administrasi',
    helper: 'Pendaftar yang perlu diperiksa datanya',
    path: '/seleksi-administrasi',
    icon: ClipboardCheck,
    accent: 'from-emas to-emas/40',
    iconBg: 'bg-emas/15 text-amber-700',
  },
  {
    key: 'phase1',
    label: 'Jawaban PHASE 1 belum dinilai',
    helper: 'Peserta yang sudah mengirim jawaban',
    path: '/phase-1',
    icon: FileText,
    accent: 'from-merah to-merah/40',
    iconBg: 'bg-merah/10 text-merah',
  },
  {
    key: 'wawancara',
    label: 'Wawancara hari ini',
    helper: 'Jadwal PHASE 2 untuk tanggal hari ini',
    path: '/phase-2',
    icon: CalendarClock,
    accent: 'from-sky-500 to-sky-300',
    iconBg: 'bg-sky-50 text-sky-700',
  },
  {
    key: 'keputusan',
    label: 'Menunggu keputusan',
    helper: 'Sudah diwawancarai, siap diputuskan',
    path: '/hasil-seleksi',
    icon: Gavel,
    accent: 'from-hitam to-neutral-500',
    iconBg: 'bg-hitam text-emas',
  },
]

export function TodayWork() {
  const navigate = useNavigate()
  const [counts, setCounts] = useState<WorkCounts | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    const load = () =>
      loadCounts()
        .then((c) => {
          if (!alive) return
          setCounts(c)
          setError(null)
        })
        .catch((err: Error) => alive && setError(err.message))
    load()
    const timer = window.setInterval(load, 60_000)
    return () => {
      alive = false
      window.clearInterval(timer)
    }
  }, [])

  const total = counts ? counts.administrasi + counts.phase1 + counts.wawancara + counts.keputusan : null

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-bold">Pekerjaan Hari Ini</h3>
          <p className="text-xs text-neutral-500">
            {total === null ? 'Memuat...' : total === 0 ? 'Tidak ada pekerjaan yang menunggu.' : `${total} pekerjaan menunggu tindakan panitia.`}
          </p>
        </div>
      </div>

      {error && <p className="mb-3 rounded-lg bg-merah/5 p-3 text-sm text-merah">{error}</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {CARDS.map((c, i) => {
          const Icon = c.icon
          const value = counts?.[c.key]
          const isEmpty = value === 0
          return (
            <motion.button
              key={c.key}
              type="button"
              onClick={() => navigate(c.path)}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              className="card group relative flex flex-col overflow-hidden p-5 text-left transition duration-300 hover:-translate-y-1 hover:shadow-xl"
            >
              <div className={cn('absolute inset-x-0 top-0 h-1 bg-gradient-to-r', c.accent)} />
              <div className="flex items-start justify-between gap-3">
                <span className={cn('flex h-11 w-11 items-center justify-center rounded-xl', c.iconBg)}>
                  <Icon size={20} />
                </span>
                <span className="text-[11px] font-semibold text-neutral-400 transition group-hover:text-merah">
                  Buka →
                </span>
              </div>

              <div className="mt-4">
                {value === undefined && !error ? (
                  <Skeleton className="h-9 w-16" />
                ) : (
                  <p className={cn('font-display text-3xl font-extrabold', isEmpty ? 'text-neutral-300' : 'text-hitam')}>
                    {value ?? '—'}
                  </p>
                )}
                <p className="mt-1 text-sm font-semibold text-hitam">{c.label}</p>
                <p className="mt-0.5 text-xs text-neutral-500">{c.helper}</p>
              </div>
            </motion.button>
          )
        })}
      </div>
    </section>
  )
}
