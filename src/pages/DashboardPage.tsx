import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { fetchApplicants, formatDateTime, type ApplicantRow } from '@/services/applicants'
import { motion } from 'framer-motion'
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from 'recharts'
import { CalendarPlus, FileSignature, Trophy, UserPlus, Workflow } from 'lucide-react'
import { Skeleton } from '@/components/ui/Loader'
import { BRAND } from '@/config/brand'
import { TodayWork } from '@/components/dashboard/TodayWork'
import { ActivityFeed } from '@/components/dashboard/ActivityFeed'
import { UnreadNotifications } from '@/components/dashboard/UnreadNotifications'
import { StatusBadge } from '@/components/ui/StatusBadge'

const statCards = [
  'Total Pendaftar',
  'Pendaftar Hari Ini',
  'Menunggu Administrasi',
  'Peserta PHASE 1',
  'Lolos PHASE 1',
  'Peserta PHASE 2',
  'Menunggu Keputusan',
  'Total Diterima',
  'Total Tidak Diterima',
]

const keys = ['total_pendaftar', 'pendaftar_hari_ini', 'menunggu_administrasi', 'peserta_phase1', 'lolos_phase1', 'peserta_phase2', 'menunggu_keputusan', 'total_diterima', 'total_tidak_diterima']

const quickActions = [
  { label: 'Tambah Pendaftar', path: '/pendaftaran', icon: UserPlus },
  { label: 'Buka PHASE 1', path: '/phase-1', icon: Workflow },
  { label: 'Buka PHASE 2', path: '/phase-2', icon: CalendarPlus },
  { label: 'Lihat Hasil Seleksi', path: '/hasil-seleksi', icon: Trophy },
  { label: 'Buat Dokumen', path: '/dokumen', icon: FileSignature },
]

const TAHAP = [
  ['MENUNGGU ADMINISTRASI', 'Administrasi'],
  ['MENUNGGU PENILAIAN PHASE 1', 'PHASE 1 dinilai'],
  ['LOLOS PHASE 1', 'Lolos PHASE 1'],
  ['MENUNGGU WAWANCARA', 'Wawancara'],
  ['SUDAH DIWAWANCARAI', 'Diwawancarai'],
  ['MENUNGGU KEPUTUSAN', 'Keputusan'],
  ['DITERIMA', 'Diterima'],
  ['TIDAK LOLOS PHASE 1', 'Tidak lolos P1'],
  ['TIDAK DITERIMA', 'Tidak diterima'],
] as const

export function DashboardPage() {
  const navigate = useNavigate()
  const [stats, setStats] = useState<Record<string, number>>()
  const [people, setPeople] = useState<ApplicantRow[]>([])
  const [error, setError] = useState('')
  const [news, setNews] = useState<{ id: string; judul: string; nomor_dokumen: string }[]>([])
  const [batch, setBatch] = useState('')

  useEffect(() => {
    supabase
      .from('documents')
      .select('id, judul, nomor_dokumen')
      .eq('jenis', 'PENGUMUMAN_HASIL')
      .order('created_at', { ascending: false })
      .limit(3)
      .then(({ data }) => setNews(data ?? []))
    supabase
      .from('recruitment_batches')
      .select('name')
      .eq('is_active', true)
      .is('archived_at', null)
      .limit(1)
      .then(({ data }) => setBatch(data?.[0]?.name ?? ''))
  }, [])

  useEffect(() => {
    supabase.rpc('get_dashboard_stats').then(({ data, error: err }) => (err ? setError(err.message) : setStats(data)))
    fetchApplicants()
      .then(setPeople)
      .catch((e: Error) => setError(e.message))
  }, [])

  const day = (v: string | number) => new Date(v).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', timeZone: 'Asia/Jakarta' })

  const trend = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => day(Date.now() - (13 - i) * 86400000)).map((tanggal) => ({
        tanggal,
        jumlah: people.filter((p) => day(p.created_at) === tanggal).length,
      })),
    [people],
  )

  const outcome = [
    { hasil: 'Diterima', jumlah: stats?.total_diterima ?? 0 },
    { hasil: 'Tidak Diterima', jumlah: stats?.total_tidak_diterima ?? 0 },
  ]

  const tahap = useMemo(
    () => TAHAP.map(([status, label]) => ({ tahap: label, jumlah: people.filter((p) => p.status === status).length })),
    [people],
  )

  const menungguPenilaian = people.filter((p) => p.status === 'MENUNGGU PENILAIAN PHASE 1').length
  const menungguWawancara = people.filter((p) => p.status === 'MENUNGGU WAWANCARA').length
  const menungguKeputusan = people.filter((p) => p.status === 'SUDAH DIWAWANCARAI' || p.status === 'MENUNGGU KEPUTUSAN').length

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-2xl bg-hitam p-8 text-white">
        <div className="absolute inset-y-0 right-0 w-1/3 bg-gradient-to-l from-merah/30 to-transparent" />
        <p className="relative text-xs font-semibold tracking-[0.25em] text-emas">SELAMAT DATANG, PANITIA</p>
        <h2 className="relative mt-3 font-display text-3xl font-extrabold">{BRAND.systemName}</h2>
        <p className="relative mt-2 max-w-xl text-sm tracking-[0.15em] text-neutral-300">{BRAND.tagline}</p>
        <p className="relative mt-4 text-sm text-emas">Gelombang aktif: {batch || 'Belum ada'}</p>
      </section>

      {error && <p className="rounded-lg bg-merah/5 p-3 text-sm text-merah">{error}</p>}

      <TodayWork />

      <section>
        <h3 className="mb-4 font-display text-lg font-bold">Akses Cepat</h3>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {quickActions.map((action) => (
            <button
              key={action.path}
              onClick={() => navigate(action.path)}
              className="card group flex items-center gap-3 p-4 text-left transition duration-200 hover:-translate-y-0.5 hover:border-emas hover:shadow-lg"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-merah/10 text-merah transition group-hover:bg-merah group-hover:text-white">
                <action.icon size={18} />
              </span>
              <span className="text-sm font-semibold">{action.label}</span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h3 className="mb-4 font-display text-lg font-bold">Statistik Seleksi</h3>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {statCards.map((label, index) => (
            <motion.div
              key={label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.04 }}
              className="card p-5"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">{label}</p>
              {stats ? <p className="mt-3 text-3xl font-extrabold">{stats[keys[index]] ?? 0}</p> : <Skeleton className="mt-4 h-9 w-20" />}
            </motion.div>
          ))}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <h3 className="mb-3 font-display font-bold">Pendaftaran 14 Hari</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={trend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis dataKey="tanggal" fontSize={11} />
              <YAxis allowDecimals={false} width={30} fontSize={11} />
              <Tooltip />
              <Bar dataKey="jumlah" fill="#A61924" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card p-5">
          <h3 className="mb-3 font-display font-bold">Hasil Seleksi Akhir</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={outcome}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis dataKey="hasil" fontSize={11} />
              <YAxis allowDecimals={false} width={30} fontSize={11} />
              <Tooltip />
              <Bar dataKey="jumlah" fill="#C9A34A" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="card p-5">
        <h3 className="mb-3 font-display font-bold">Peserta per Tahap</h3>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={tahap}>
            <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
            <XAxis dataKey="tahap" fontSize={11} interval={0} />
            <YAxis allowDecimals={false} width={30} fontSize={11} />
            <Tooltip />
            <Bar dataKey="jumlah" fill="#151515" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </section>

      <section className="card space-y-2 p-5 text-sm">
        <h3 className="font-display font-bold">Ringkasan Pekerjaan</h3>
        <button type="button" className="block text-left underline" onClick={() => navigate('/phase-1')}>
          {menungguPenilaian} peserta menunggu penilaian PHASE 1
        </button>
        <button type="button" className="block text-left underline" onClick={() => navigate('/phase-2')}>
          {menungguWawancara} peserta menunggu wawancara
        </button>
        <button type="button" className="block text-left underline" onClick={() => navigate('/hasil-seleksi')}>
          {menungguKeputusan} peserta menunggu keputusan
        </button>
        <h3 className="pt-3 font-display font-bold">Pengumuman Terbaru</h3>
        {news.map((n) => (
          <p key={n.id}>{n.judul} · {n.nomor_dokumen}</p>
        ))}
        {!news.length && <p className="text-neutral-500">Belum ada pengumuman.</p>}
      </section>

      <div className="grid gap-4 xl:grid-cols-3">
        <ActivityFeed />
        <UnreadNotifications />
        <section className="card p-5 text-sm">
          <h3 className="mb-3 font-display font-bold">Peserta Terbaru</h3>
          <ul className="space-y-3">
            {people.slice(0, 6).map((p) => (
              <li key={p.id} className="border-t border-neutral-100 pt-3 first:border-0 first:pt-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate font-semibold">{p.nama_roblox}</p>
                  <StatusBadge status={p.status} />
                </div>
                <p className="text-xs text-neutral-500">{formatDateTime(p.created_at)}</p>
              </li>
            ))}
          </ul>
          {!people.length && <p className="text-neutral-500">Belum ada pendaftar.</p>}
        </section>
      </div>
    </div>
  )
}
