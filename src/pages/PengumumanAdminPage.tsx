import { ChannelSelect } from '@/components/ui/ChannelSelect'
import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, Award, CheckCircle2, ClipboardList, Eye, EyeOff, Megaphone, RotateCcw, Send, ShieldCheck, Users, X } from 'lucide-react'
import { Skeleton } from '@/components/ui/Loader'
import { errorMessage } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { formatDateTime, fetchBatches, type BatchOption } from '@/services/applicants'
import {
  ANNOUNCEMENT_LABEL,
  fetchAllAnnouncements,
  publishAnnouncement,
  setAnnouncementVisible,
  type Announcement,
  type AnnouncementType,
} from '@/services/pengumuman'

const CARDS: {
  value: AnnouncementType
  desc: string
  icon: typeof Award
  accent: string
  iconBg: string
  defaultTitle: string
}[] = [
  {
    value: 'PHASE_1',
    desc: 'Peserta yang lolos tes tertulis PHASE 1, termasuk yang sudah lanjut ke wawancara.',
    icon: ClipboardList,
    accent: 'from-emas to-emas/40',
    iconBg: 'bg-emas/15 text-amber-700',
    defaultTitle: 'Pengumuman Hasil PHASE 1',
  },
  {
    value: 'PHASE_2',
    desc: 'Peserta yang sudah diwawancarai dan mencapai ambang nilai PHASE 2 pada gelombang.',
    icon: Users,
    accent: 'from-merah to-merah/40',
    iconBg: 'bg-merah/10 text-merah',
    defaultTitle: 'Pengumuman Hasil PHASE 2',
  },
  {
    value: 'HASIL_AKHIR',
    desc: 'Peserta dengan status DITERIMA. Daftar ini dipakai sebagai hasil seleksi resmi.',
    icon: Award,
    accent: 'from-hitam to-neutral-500',
    iconBg: 'bg-hitam text-emas',
    defaultTitle: 'Pengumuman Hasil Seleksi Akhir',
  },
  {
    value: 'ANGGOTA',
    desc: 'Seluruh anggota berstatus AKTIF dari database anggota, lengkap dengan nomor registrasi dan divisi.',
    icon: ShieldCheck,
    accent: 'from-emerald-500 to-emerald-300',
    iconBg: 'bg-emerald-50 text-emerald-700',
    defaultTitle: 'Daftar Anggota Aktif LEMDIKLAT POLRI',
  },
]

export function PengumumanAdminPage() {
  const [list, setList] = useState<Announcement[]>([])
  const [batches, setBatches] = useState<BatchOption[]>([])
  const [batchId, setBatchId] = useState('')
  const [titles, setTitles] = useState<Record<AnnouncementType, string>>({
    PHASE_1: CARDS[0].defaultTitle,
    PHASE_2: CARDS[1].defaultTitle,
    HASIL_AKHIR: CARDS[2].defaultTitle,
    ANGGOTA: CARDS[3].defaultTitle,
  })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<AnnouncementType | null>(null)
  const [confirming, setConfirming] = useState<AnnouncementType | null>(null)
  const [toggling, setToggling] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const [a, b] = await Promise.all([fetchAllAnnouncements(), fetchBatches()])
      setList(a)
      setBatches(b)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  useEffect(() => {
    if (!notice) return
    const t = window.setTimeout(() => setNotice(null), 4000)
    return () => window.clearTimeout(t)
  }, [notice])

  async function doPublish(jenis: AnnouncementType) {
    setConfirming(null)
    setBusy(jenis)
    setError(null)
    setNotice(null)
    try {
      const r = await publishAnnouncement(jenis, batchId || null, titles[jenis])
      setNotice(`${ANNOUNCEMENT_LABEL[jenis]} diterbitkan untuk ${r.jumlah} peserta.`)
      await load()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  async function toggle(a: Announcement) {
    setToggling(a.id)
    setError(null)
    try {
      await setAnnouncementVisible(a.id, !a.is_published)
      await load()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setToggling(null)
    }
  }

  const batchName = (id: string | null) => batches.find((b) => b.id === id)?.name ?? 'Semua gelombang'
  const selectedBatchName = batchId ? batches.find((b) => b.id === batchId)?.name ?? '' : 'Semua gelombang'
  const confirmCard = CARDS.find((c) => c.value === confirming) ?? null

  return (
    <div className="space-y-8">
      <ChannelSelect />
      {/* Header */}
      <div className="relative overflow-hidden rounded-2xl bg-hitam p-7 text-white">
        <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-merah/30 blur-3xl" />
        <div className="absolute -bottom-12 left-1/3 h-40 w-40 rounded-full bg-emas/20 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 text-emas ring-1 ring-white/10">
              <Megaphone size={22} />
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold">Pengumuman</h2>
              <p className="text-sm text-neutral-300">Terbitkan hasil seleksi ke halaman publik dan Discord.</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[11px] uppercase tracking-[0.2em] text-neutral-400">Total diterbitkan</p>
            <p className="font-display text-3xl font-extrabold text-emas">{list.length}</p>
          </div>
        </div>
      </div>

      {/* Notifikasi */}
      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            <span className="flex items-center gap-2"><CheckCircle2 size={18} /> {notice}</span>
            <button onClick={() => setNotice(null)} aria-label="Tutup"><X size={16} /></button>
          </motion.div>
        )}
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-center justify-between gap-3 rounded-xl border border-merah/20 bg-merah/5 px-4 py-3 text-sm text-merah"
          >
            <span className="flex items-center gap-2"><AlertTriangle size={18} /> {error}</span>
            <button onClick={load} className="inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-2">
              <RotateCcw size={13} /> Muat ulang
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pilih gelombang */}
      <div className="card flex flex-col gap-3 p-5 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-sm font-semibold">Gelombang sumber data</p>
          <p className="text-xs text-neutral-500">Berlaku untuk semua pengumuman yang akan diterbitkan.</p>
        </div>
        <select className="input-base md:max-w-xs" value={batchId} onChange={(e) => setBatchId(e.target.value)}>
          <option value="">Semua gelombang</option>
          {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </div>

      {/* Kartu jenis pengumuman */}
      <div className="grid gap-5 lg:grid-cols-3">
        {CARDS.map((c, i) => {
          const Icon = c.icon
          const isBusy = busy === c.value
          return (
            <motion.div
              key={c.value}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              className="group relative flex flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-xl"
            >
              <div className={cn('h-1.5 w-full bg-gradient-to-r', c.accent)} />
              <div className="flex flex-1 flex-col gap-5 p-6">
                <div className="flex items-start justify-between gap-3">
                  <span className={cn('flex h-12 w-12 items-center justify-center rounded-xl', c.iconBg)}>
                    <Icon size={22} />
                  </span>
                  <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-[10px] font-bold tracking-wider text-neutral-600">
                    {list.filter((a) => a.jenis === c.value).length} KALI
                  </span>
                </div>
                <div>
                  <p className="font-display text-lg font-bold leading-snug">{ANNOUNCEMENT_LABEL[c.value]}</p>
                  <p className="mt-1 text-sm text-neutral-500">{c.desc}</p>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-neutral-600">Judul pengumuman</label>
                  <input
                    className="input-base"
                    value={titles[c.value]}
                    onChange={(e) => setTitles({ ...titles, [c.value]: e.target.value })}
                  />
                </div>
                <div className="mt-auto flex items-center justify-between gap-3 pt-2">
                  <span className="truncate text-xs text-neutral-500">Sumber: {selectedBatchName}</span>
                  <button
                    className="btn-primary shrink-0 py-2.5"
                    disabled={busy !== null}
                    onClick={() => setConfirming(c.value)}
                  >
                    {isBusy ? (
                      <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> Menerbitkan</>
                    ) : (
                      <><Send size={15} /> Terbitkan</>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          )
        })}
      </div>

      {/* Riwayat */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-neutral-200 px-6 py-4">
          <div>
            <p className="font-display text-lg font-bold">Riwayat Pengumuman</p>
            <p className="text-xs text-neutral-500">Daftar peserta dikunci saat pengumuman diterbitkan.</p>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3 p-6"><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></div>
        ) : list.length === 0 ? (
          <div className="flex flex-col items-center gap-2 p-12 text-center">
            <Megaphone className="text-neutral-300" size={40} />
            <p className="font-semibold">Belum ada pengumuman</p>
            <p className="text-sm text-neutral-500">Terbitkan pengumuman pertama dari kartu di atas.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="bg-neutral-50 text-[11px] uppercase tracking-wider text-neutral-500">
                  <th className="px-6 py-3 font-semibold">Waktu</th>
                  <th className="px-6 py-3 font-semibold">Jenis</th>
                  <th className="px-6 py-3 font-semibold">Judul</th>
                  <th className="px-6 py-3 font-semibold">Gelombang</th>
                  <th className="px-6 py-3 text-center font-semibold">Peserta</th>
                  <th className="px-6 py-3 font-semibold">Status</th>
                  <th className="px-6 py-3 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {list.map((a) => (
                  <tr key={a.id} className="border-t border-neutral-100 transition-colors hover:bg-emas/5">
                    <td className="px-6 py-4 text-xs text-neutral-500">{formatDateTime(a.published_at)}</td>
                    <td className="px-6 py-4">
                      <span className="rounded-md bg-hitam px-2 py-1 text-[10px] font-bold tracking-wider text-emas">
                        {ANNOUNCEMENT_LABEL[a.jenis].toUpperCase()}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-semibold text-hitam">{a.judul}</td>
                    <td className="px-6 py-4 text-xs text-neutral-600">{batchName(a.batch_id)}</td>
                    <td className="px-6 py-4 text-center">
                      <span className="font-display text-base font-extrabold">{a.jumlah}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold',
                          a.is_published ? 'bg-emerald-50 text-emerald-700' : 'bg-neutral-100 text-neutral-500',
                        )}
                      >
                        <span className={cn('h-1.5 w-1.5 rounded-full', a.is_published ? 'bg-emerald-500' : 'bg-neutral-400')} />
                        {a.is_published ? 'Tampil' : 'Disembunyikan'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        className="btn-outline px-3 py-1.5 text-xs"
                        disabled={toggling === a.id}
                        onClick={() => toggle(a)}
                      >
                        {a.is_published ? <><EyeOff size={14} /> Sembunyikan</> : <><Eye size={14} /> Tampilkan</>}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal konfirmasi */}
      <AnimatePresence>
        {confirmCard && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-hitam/60 p-4 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setConfirming(null)}
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ type: 'spring', stiffness: 320, damping: 26 }}
              className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
            >
              <div className={cn('h-1.5 w-full bg-gradient-to-r', confirmCard.accent)} />
              <div className="p-6">
                <div className="flex items-start gap-4">
                  <span className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-xl', confirmCard.iconBg)}>
                    <confirmCard.icon size={22} />
                  </span>
                  <div>
                    <p className="font-display text-lg font-bold">Terbitkan {ANNOUNCEMENT_LABEL[confirmCard.value]}?</p>
                    <p className="mt-1 text-sm text-neutral-500">
                      Daftar peserta dikunci saat ini dan langsung tampil di halaman publik serta Discord.
                    </p>
                  </div>
                </div>

                <div className="mt-5 space-y-2 rounded-xl bg-neutral-50 p-4 text-sm">
                  <div className="flex justify-between gap-4">
                    <span className="text-neutral-500">Judul</span>
                    <span className="truncate text-right font-semibold">{titles[confirmCard.value]}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-neutral-500">Sumber</span>
                    <span className="text-right font-semibold">{selectedBatchName}</span>
                  </div>
                </div>

                <div className="mt-6 flex justify-end gap-3">
                  <button className="btn-outline py-2.5" onClick={() => setConfirming(null)}>Batal</button>
                  <button className="btn-primary py-2.5" onClick={() => doPublish(confirmCard.value)}>
                    <Send size={15} /> Ya, terbitkan
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
