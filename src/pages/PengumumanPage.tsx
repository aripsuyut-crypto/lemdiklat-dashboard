import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Award, CalendarDays, ClipboardList, Printer, Search, ShieldCheck, Users } from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { BRAND } from '@/config/brand'
import { Skeleton } from '@/components/ui/Loader'
import { errorMessage } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { formatDateTime } from '@/services/applicants'
import {
  ANNOUNCEMENT_LABEL,
  fetchPublishedAnnouncements,
  type Announcement,
  type AnnouncementType,
} from '@/services/pengumuman'

const STYLE: Record<AnnouncementType, { bar: string; pill: string; icon: typeof Award }> = {
  PHASE_1: { bar: 'bg-emas', pill: 'bg-emas/20 text-amber-800', icon: ClipboardList },
  PHASE_2: { bar: 'bg-merah', pill: 'bg-merah/10 text-merah', icon: Users },
  HASIL_AKHIR: { bar: 'bg-hitam', pill: 'bg-hitam text-emas', icon: Award },
  ANGGOTA: { bar: 'bg-emerald-600', pill: 'bg-emerald-50 text-emerald-700', icon: ShieldCheck },
}

type Filter = 'SEMUA' | AnnouncementType

export function PengumumanPage() {
  const [items, setItems] = useState<Announcement[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('SEMUA')

  useEffect(() => {
    fetchPublishedAnnouncements().then(setItems).catch((err) => setError(errorMessage(err)))
  }, [])

  const q = search.trim().toLowerCase()

  const visible = useMemo(() => {
    if (!items) return []
    return items
      .filter((a) => filter === 'SEMUA' || a.jenis === filter)
      .map((a) => ({
        ...a,
        rows: q
          ? a.items.filter((r) => r.nama_roblox.toLowerCase().includes(q) || r.no_registrasi.toLowerCase().includes(q))
          : a.items,
      }))
  }, [items, filter, q])

  const totalPeserta = items?.reduce((sum, a) => sum + a.jumlah, 0) ?? 0
  const terbaru = items?.[0]?.published_at ?? null

  return (
    <div className="min-h-screen bg-neutral-100 print:bg-white">
      {/* Bilah atas (tidak ikut dicetak) */}
      <header className="print:hidden sticky top-0 z-30 border-b border-neutral-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3">
          <Logo className="h-10 max-w-[110px] sm:h-11 sm:max-w-[150px]" />
          <div className="flex items-center gap-2">
            <button onClick={() => window.print()} className="btn-outline py-2 text-xs">
              <Printer size={15} /> <span className="hidden sm:inline">Cetak</span>
            </button>
            <Link to="/cek-status" className="btn-outline py-2 text-xs">
              <span className="sm:hidden">Status</span>
              <span className="hidden sm:inline">Cek Status</span>
            </Link>
            <Link to="/login" className="btn-primary py-2 text-xs">Panitia</Link>
          </div>
        </div>
      </header>

      {/* Kop surat */}
      <section className="relative overflow-hidden bg-hitam text-white print:bg-white print:text-hitam">
        <div className="absolute inset-0 bg-gradient-to-br from-merah/40 via-transparent to-transparent print:hidden" />
        <div className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-transparent via-emas to-transparent print:hidden" />
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="relative mx-auto max-w-5xl px-5 py-14 text-center md:py-20"
        >
          <div className="mx-auto flex items-center justify-center gap-3 text-emas">
            <span className="h-px w-12 bg-emas" />
            <ShieldCheck size={18} />
            <span className="h-px w-12 bg-emas" />
          </div>
          <p className="mt-5 text-xs font-semibold tracking-[0.35em] text-emas">{BRAND.name}</p>
          <h1 className="mt-3 font-display text-4xl font-extrabold tracking-tight md:text-5xl">
            PENGUMUMAN HASIL SELEKSI
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm tracking-[0.18em] text-neutral-300 print:text-neutral-600">
            {BRAND.tagline}
          </p>
        </motion.div>
      </section>

      <main className="mx-auto max-w-5xl space-y-8 px-5 py-10">
        {error && <p className="rounded-lg bg-merah/5 p-4 text-sm text-merah">{error}</p>}

        {/* Ringkasan */}
        {items && items.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-3 print:hidden">
            <Stat icon={ClipboardList} label="Pengumuman" value={items.length} />
            <Stat icon={Users} label="Peserta tercantum" value={totalPeserta} />
            <Stat icon={CalendarDays} label="Terbit terakhir" value={terbaru ? formatDateTime(terbaru) : '-'} small />
          </div>
        )}

        {/* Pencarian dan filter */}
        <div className="print:hidden flex flex-col gap-4 rounded-2xl bg-white p-4 shadow-card md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-2">
            {([
              ['SEMUA', 'Semua'],
              ['PHASE_1', 'PHASE 1'],
              ['PHASE_2', 'PHASE 2'],
              ['HASIL_AKHIR', 'Hasil Akhir'],
              ['ANGGOTA', 'Anggota'],
            ] as [Filter, string][]).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={cn(
                  'rounded-full px-4 py-1.5 text-xs font-semibold transition duration-200',
                  filter === key ? 'bg-hitam text-emas shadow' : 'bg-neutral-100 text-neutral-600 hover:bg-emas/20',
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="relative md:w-80">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              className="input-base pl-9"
              placeholder="Cari nama atau nomor registrasi"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {!items && !error && (
          <div className="space-y-6"><Skeleton className="h-56 w-full" /><Skeleton className="h-56 w-full" /></div>
        )}

        {items && items.length === 0 && (
          <div className="rounded-2xl bg-white p-12 text-center shadow-card">
            <Award className="mx-auto text-emas" size={36} />
            <p className="mt-4 font-display text-lg font-bold">Belum ada pengumuman</p>
            <p className="mt-1 text-sm text-neutral-500">Pengumuman akan ditampilkan di halaman ini setelah diterbitkan panitia.</p>
          </div>
        )}

        {visible.map((a, i) => {
          const s = STYLE[a.jenis]
          const Icon = s.icon
          return (
            <motion.article
              key={a.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i, 6) * 0.06 }}
              className="relative overflow-hidden rounded-2xl bg-white shadow-card print:break-inside-avoid print:shadow-none print:border print:border-neutral-300"
            >
              <div className={cn('absolute inset-y-0 left-0 w-1.5', s.bar)} />

              <div className="flex flex-col gap-4 border-b border-neutral-200 p-6 pl-8 md:flex-row md:items-start md:justify-between">
                <div className="min-w-0">
                  <span className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold tracking-wider', s.pill)}>
                    <Icon size={13} /> {ANNOUNCEMENT_LABEL[a.jenis].toUpperCase()}
                  </span>
                  <h2 className="mt-3 font-display text-2xl font-extrabold leading-snug">{a.judul}</h2>
                </div>
                <div className="shrink-0 text-left md:text-right">
                  <p className="font-display text-3xl font-extrabold text-hitam">{a.jumlah}</p>
                  <p className="text-[11px] uppercase tracking-wider text-neutral-500">Peserta</p>
                  <p className="mt-2 text-xs text-neutral-500">Terbit {formatDateTime(a.published_at)}</p>
                </div>
              </div>

              {a.rows.length === 0 ? (
                <p className="p-8 pl-8 text-sm text-neutral-500">
                  {q ? 'Tidak ditemukan pada pengumuman ini.' : 'Tidak ada peserta pada pengumuman ini.'}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-sm">
                    <thead>
                      <tr className="bg-hitam text-[11px] uppercase tracking-[0.15em] text-emas print:bg-neutral-200 print:text-hitam">
                        <th className="w-16 px-5 py-3 pl-8 font-semibold">No.</th>
                        <th className="px-5 py-3 font-semibold">No. Registrasi</th>
                        <th className="px-5 py-3 font-semibold">Nama Roblox</th>
                        <th className="px-5 py-3 font-semibold">Divisi / Satuan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {a.rows.map((r, idx) => (
                        <tr
                          key={r.no_registrasi}
                          className={cn(
                            'border-t border-neutral-100 transition-colors duration-150 hover:bg-emas/10',
                            idx % 2 === 1 && 'bg-neutral-50',
                          )}
                        >
                          <td className="px-5 py-3 pl-8 text-neutral-400">{String(idx + 1).padStart(2, '0')}</td>
                          <td className="px-5 py-3 font-mono text-xs text-neutral-700">{r.no_registrasi}</td>
                          <td className="px-5 py-3 font-semibold text-hitam">{r.nama_roblox}</td>
                          <td className="px-5 py-3 text-neutral-600">{r.divisi}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex items-center gap-2 border-t border-neutral-100 bg-neutral-50 px-6 py-3 pl-8 text-[11px] text-neutral-500">
                <ShieldCheck size={13} className="text-emas" />
                Diterbitkan oleh panitia {BRAND.name}. Nilai peserta tidak ditampilkan.
              </div>
            </motion.article>
          )
        })}

        {items && items.length > 0 && visible.length === 0 && (
          <p className="rounded-xl bg-white p-8 text-center text-sm text-neutral-500 shadow-card">
            Tidak ada pengumuman untuk filter ini.
          </p>
        )}
      </main>

      <footer className="bg-hitam px-6 py-8 text-center text-white print:bg-white print:text-neutral-500">
        <div className="mx-auto h-px w-16 bg-emas" />
        <p className="mt-4 font-display text-sm font-bold tracking-[0.2em]">{BRAND.systemName}</p>
        <p className="mt-2 text-[11px] tracking-[0.15em] text-neutral-400 print:text-neutral-500">
          Informasi ini resmi dan diterbitkan oleh panitia.
        </p>
      </footer>
    </div>
  )
}

function Stat({
  icon: Icon,
  label,
  value,
  small,
}: {
  icon: typeof Award
  label: string
  value: number | string
  small?: boolean
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl bg-white p-5 shadow-card">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-merah/10 text-merah">
        <Icon size={20} />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">{label}</p>
        <p className={cn('font-display font-extrabold text-hitam', small ? 'text-sm' : 'text-2xl')}>{value}</p>
      </div>
    </div>
  )
}
