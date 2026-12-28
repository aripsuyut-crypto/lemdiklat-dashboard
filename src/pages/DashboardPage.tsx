import { useEffect, useState } from 'react'
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { supabase } from '@/lib/supabase'
import { fetchApplicants, formatDateTime, type ApplicantRow } from '@/services/applicants'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { CalendarPlus, FileSignature, Trophy, UserPlus, Workflow } from 'lucide-react'
import { Skeleton } from '@/components/ui/Loader'
import { BRAND } from '@/config/brand'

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

export function DashboardPage() {
  const navigate = useNavigate()
  const [stats, setStats] = useState<Record<string, number>>()
  const [people, setPeople] = useState<ApplicantRow[]>([])
  const [error, setError] = useState('')
  const [news, setNews] = useState<{ id: string; judul: string; nomor_dokumen: string }[]>([])
  const [batch, setBatch] = useState('')
  useEffect(() => {
    supabase.from('documents').select('id, judul, nomor_dokumen').eq('jenis', 'PENGUMUMAN_HASIL').order('created_at', { ascending: false }).limit(3).then(({ data }) => setNews(data ?? []))
    supabase.from('recruitment_batches').select('name').eq('is_active', true).is('archived_at', null).limit(1).then(({ data }) => setBatch(data?.[0]?.name ?? ''))
  }, [])
  useEffect(() => {
    supabase.rpc('get_dashboard_stats').then(({ data, error }) => (error ? setError(error.message) : setStats(data)))
    fetchApplicants().then(setPeople).catch((e) => setError(e.message))
  }, [])
  const day = (v: string | number) => new Date(v).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', timeZone: 'Asia/Jakarta' })
  const trend = Array.from({ length: 14 }, (_, i) => day(Date.now() - (13 - i) * 86400000)).map((tanggal) => ({ tanggal, jumlah: people.filter((p) => day(p.created_at) === tanggal).length }))
  const outcome = [['Diterima', stats?.total_diterima], ['Tidak Diterima', stats?.total_tidak_diterima]].map(([hasil, jumlah]) => ({ hasil, jumlah: jumlah ?? 0 }))

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-2xl bg-hitam p-8 text-white">
        <div className="absolute inset-y-0 right-0 w-1/3 bg-gradient-to-l from-merah/30 to-transparent" />
        <p className="relative text-xs font-semibold tracking-[0.25em] text-emas">SELAMAT DATANG, PANITIA</p>
        <h2 className="relative mt-3 font-display text-3xl font-extrabold">{BRAND.systemName}</h2>
        <p className="relative mt-2 max-w-xl text-sm tracking-[0.15em] text-neutral-300">{BRAND.tagline}</p>
      </section>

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

      {error && <p className="text-merah">{error}</p>}
      <section className="card space-y-1 p-5 text-sm">
        <h3 className="font-display font-bold">Ringkasan Pekerjaan</h3>
        <p>Gelombang aktif: {batch || 'Belum ada'}</p>
        {[['MENUNGGU PENILAIAN PHASE 1', 'menunggu penilaian PHASE 1', '/phase-1'], ['MENUNGGU WAWANCARA', 'menunggu wawancara', '/phase-2'], ['SUDAH DIWAWANCARAI', 'menunggu keputusan', '/hasil-seleksi']].map(([status, label, path]) => (
          <button key={status} type="button" className="block underline" onClick={() => navigate(path)}>
            {people.filter((p) => p.status === status || (status === 'SUDAH DIWAWANCARAI' && p.status === 'MENUNGGU KEPUTUSAN')).length} peserta {label}
          </button>
        ))}
        <h3 className="pt-3 font-display font-bold">Pengumuman Terbaru</h3>
        {news.map((n) => <p key={n.id}>{n.judul} · {n.nomor_dokumen}</p>)}
        {!news.length && <p className="text-neutral-500">Belum ada pengumuman.</p>}
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        {([['Pendaftaran 14 Hari', trend, 'tanggal', '#A61924'], ['Hasil Seleksi', outcome, 'hasil', '#C9A34A']] as const).map(([title, data, x, color]) => (
          <section key={title} className="card p-5">
            <h3 className="mb-3 font-display font-bold">{title}</h3>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={[...data]}>
                <XAxis dataKey={x} fontSize={11} />
                <YAxis allowDecimals={false} width={30} fontSize={11} />
                <Tooltip />
                <Bar dataKey="jumlah" fill={color} />
              </BarChart>
            </ResponsiveContainer>
          </section>
        ))}
      </div>
      <section className="card p-5 text-sm">
        <h3 className="mb-3 font-display font-bold">Peserta Terbaru</h3>
        {people.slice(0, 5).map((p) => <p key={p.id} className="border-t border-neutral-100 py-2">{p.nama_roblox} · {p.status} · {formatDateTime(p.created_at)}</p>)}
        {!people.length && <p className="text-neutral-500">Belum ada pendaftar.</p>}
      </section>
    </div>
  )
}
