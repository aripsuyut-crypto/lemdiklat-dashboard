import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Gavel,
  Hourglass,
  Megaphone,
  MessageSquare,
  RefreshCw,
  UserPlus,
  XCircle,
  ArrowRight,
} from 'lucide-react'
import { PesertaLayout } from '@/components/peserta/PesertaLayout'
import { Logo } from '@/components/brand/Logo'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'

interface StatusData {
  disetujui?: boolean
  mulai?: string | null
  selesai?: string | null
  nama: string
  status: string
  phase1_terkirim: boolean
  phase1_dikirim_pada: string | null
  tes?: { status: string; mulai: string | null; selesai: string | null }
  jadwal: { waktu: string; media: string; status: string } | null
}

const PESAN: Record<string, string> = {
  'MENUNGGU ADMINISTRASI': 'Pendaftaran Anda diterima. Silakan kerjakan tes PHASE 1 sebelum batas waktu.',
  'MENUNGGU PENILAIAN PHASE 1': 'Jawaban PHASE 1 Anda sedang dinilai panitia.',
  'LOLOS PHASE 1': 'Selamat, Anda lolos PHASE 1. Tunggu jadwal wawancara.',
  'TIDAK LOLOS PHASE 1': 'Mohon maaf, Anda belum lolos PHASE 1.',
  'MENUNGGU WAWANCARA': 'Anda lolos PHASE 1 dan menunggu wawancara PHASE 2.',
  'SUDAH DIWAWANCARAI': 'Wawancara selesai. Tunggu keputusan akhir.',
  'MENUNGGU KEPUTUSAN': 'Hasil Anda sedang dipertimbangkan panitia.',
  DITERIMA: 'Selamat, Anda DITERIMA sebagai calon anggota LEMDIKLAT POLRI.',
  'TIDAK DITERIMA': 'Mohon maaf, Anda belum diterima.',
}

const STEPS = [
  { label: 'Pendaftaran', icon: UserPlus },
  { label: 'Administrasi', icon: ClipboardCheck },
  { label: 'PHASE 1', icon: FileText },
  { label: 'PHASE 2', icon: MessageSquare },
  { label: 'Keputusan', icon: Gavel },
  { label: 'Pengumuman', icon: Megaphone },
]

/** Posisi tahap berdasarkan status. current = indeks STEPS yang sedang aktif. */
function progressOf(status: string): { current: number; failed: boolean; label: string } {
  switch (status) {
    case 'MENUNGGU ADMINISTRASI': return { current: 1, failed: false, label: 'Verifikasi administrasi' }
    case 'MENUNGGU PENILAIAN PHASE 1': return { current: 2, failed: false, label: 'Penilaian PHASE 1' }
    case 'TIDAK LOLOS PHASE 1': return { current: 2, failed: true, label: 'Tidak lolos PHASE 1' }
    case 'LOLOS PHASE 1': return { current: 3, failed: false, label: 'Menunggu jadwal PHASE 2' }
    case 'MENUNGGU WAWANCARA': return { current: 3, failed: false, label: 'Menunggu wawancara' }
    case 'SUDAH DIWAWANCARAI': return { current: 4, failed: false, label: 'Menunggu keputusan' }
    case 'MENUNGGU KEPUTUSAN': return { current: 4, failed: false, label: 'Menunggu keputusan' }
    case 'DITERIMA': return { current: 5, failed: false, label: 'Diterima' }
    case 'TIDAK DITERIMA': return { current: 4, failed: true, label: 'Tidak diterima' }
    default: return { current: 0, failed: false, label: 'Menunggu' }
  }
}

/** Pesan dan badge untuk tahap wawancara PHASE 2, berdasarkan status dan jadwal. */
function phase2Pesan(d: StatusData): { text: string; badge?: { label: string; className: string } } {
  const jadwalAktif = d.jadwal
  if (d.status === 'TIDAK LOLOS PHASE 1') {
    return { text: 'Anda tidak lolos PHASE 1, sehingga tidak mengikuti wawancara.' }
  }
  if (jadwalAktif && d.status === 'MENUNGGU WAWANCARA') {
    return {
      text: `${wib(jadwalAktif.waktu)} via ${jadwalAktif.media || 'Discord'}. Hadir tepat waktu.`,
      badge: { label: 'DIJADWALKAN', className: 'bg-emas/20 text-amber-800' },
    }
  }
  if (d.status === 'MENUNGGU WAWANCARA') {
    return {
      text: 'Anda sudah lolos PHASE 1. Panitia akan menetapkan jadwal wawancara.',
      badge: { label: 'MENUNGGU JADWAL', className: 'bg-neutral-100 text-neutral-600' },
    }
  }
  if (d.status === 'LOLOS PHASE 1') {
    return {
      text: 'Selamat, Anda lolos PHASE 1. Jadwal wawancara akan diumumkan panitia.',
      badge: { label: 'MENUNGGU JADWAL', className: 'bg-neutral-100 text-neutral-600' },
    }
  }
  if (d.status === 'SUDAH DIWAWANCARAI' || d.status === 'MENUNGGU KEPUTUSAN') {
    return {
      text: 'Wawancara sudah selesai. Hasilnya sedang dipertimbangkan panitia.',
      badge: { label: 'SELESAI', className: 'bg-sky-50 text-sky-700' },
    }
  }
  if (d.status === 'DITERIMA' || d.status === 'TIDAK DITERIMA') {
    return {
      text: 'Tahap wawancara sudah selesai. Lihat hasil akhir di menu Pengumuman.',
      badge: { label: 'SELESAI', className: 'bg-sky-50 text-sky-700' },
    }
  }
  return { text: 'Wawancara PHASE 2 tersedia setelah Anda lolos PHASE 1.' }
}

function deriveTes(d: StatusData): { status: string; mulai: string | null; selesai: string | null } {
  const now = Date.now()
  if (d.mulai && now < Date.parse(d.mulai)) return { status: 'BELUM_DIBUKA', mulai: d.mulai, selesai: d.selesai ?? null }
  if (d.selesai && now > Date.parse(d.selesai)) return { status: 'DITUTUP', mulai: d.mulai ?? null, selesai: d.selesai }
  return { status: 'DIBUKA', mulai: d.mulai ?? null, selesai: d.selesai ?? null }
}

const wib = (v: string) => `${new Date(v).toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Jakarta' })} WIB`

export function CekStatusPage() {
  const [reg, setReg] = useState(() => sessionStorage.getItem('peserta_reg') ?? '')
  const [code, setCode] = useState(() => sessionStorage.getItem('peserta_code') ?? '')
  const [data, setData] = useState<StatusData | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const load = async () => {
    setLoading(true)
    setError('')
    const r = await supabase.rpc('get_applicant_status', { p_reg: reg.trim(), p_code: code.trim() })
    if (r.error) {
      setError(r.error.message)
      setData(null)
    } else {
      sessionStorage.setItem('peserta_reg', reg.trim())
      sessionStorage.setItem('peserta_code', code.trim())
      setData(r.data as StatusData)
    }
    setLoading(false)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    load()
  }

  const logout = () => {
    sessionStorage.removeItem('peserta_reg')
    sessionStorage.removeItem('peserta_code')
    setReg('')
    setCode('')
    setData(null)
  }

  useEffect(() => {
    if (reg && code) load()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Belum masuk: tampilkan formulir login di dalam kerangka peserta
  if (!data) {
    return (
      <PesertaLayout>
        <div className="mx-auto max-w-md space-y-6 pt-6 md:pt-16">
          <div className="text-center">
            <Logo className="mx-auto h-20" />
            <h1 className="mt-5 font-display text-2xl font-extrabold">Dashboard Peserta</h1>
            <p className="mt-1 text-sm text-neutral-500">Masukkan nomor registrasi dan kode akses Anda.</p>
          </div>
          <form onSubmit={submit} className="card space-y-4 p-6">
            <div>
              <label className="mb-1.5 block text-sm font-medium">Nomor Registrasi</label>
              <input className="input-base font-mono uppercase" placeholder="LEMDIKLAT-2026-0001" value={reg} onChange={(e) => setReg(e.target.value)} />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">Kode Akses</label>
              <input className="input-base font-mono uppercase" placeholder="8 karakter" value={code} onChange={(e) => setCode(e.target.value)} />
            </div>
            {error && <p className="rounded-lg bg-merah/5 p-3 text-sm text-merah">{error}</p>}
            <button type="submit" disabled={loading} className="btn-primary w-full py-3">
              {loading ? 'Memeriksa...' : 'Masuk'}
            </button>
          </form>
          <Link to="/register" className="block text-center text-sm font-semibold text-merah hover:underline">
            Belum mendaftar? Daftar sebagai calon anggota
          </Link>
        </div>
      </PesertaLayout>
    )
  }

  const tes = data.tes ?? deriveTes(data)
  const prog0 = progressOf(data.status)
  const belumKerjakan = !!data.disetujui && !data.phase1_terkirim && !['TIDAK LOLOS PHASE 1', 'LOLOS PHASE 1', 'MENUNGGU WAWANCARA', 'SUDAH DIWAWANCARAI', 'MENUNGGU KEPUTUSAN', 'DITERIMA', 'TIDAK DITERIMA'].includes(data.status)
  // Peserta yang belum mengirim jawaban tetap di tahap PHASE 1, meski admin sudah meluluskan administrasi
  const prog = belumKerjakan ? { ...prog0, current: 2, label: 'Belum mengerjakan PHASE 1' } : prog0
  const pct = Math.round((prog.current / (STEPS.length - 1)) * 100)
  const selesai = ['DITERIMA', 'TIDAK DITERIMA'].includes(data.status)
  const pesanPhase2 = phase2Pesan(data)

  return (
    <PesertaLayout nama={data.nama} registrasi={reg.trim().toUpperCase()} onLogout={logout}>
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-2xl bg-hitam p-7 text-white">
          <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-merah/30 blur-3xl" />
          <div className="absolute -bottom-12 left-1/3 h-40 w-40 rounded-full bg-emas/20 blur-3xl" />
          <div className="relative">
            <p className="text-xs font-semibold tracking-[0.25em] text-emas">SELAMAT DATANG</p>
            <h1 className="mt-2 font-display text-3xl font-extrabold">{data.nama}</h1>
            <span
              className={cn(
                'mt-4 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold tracking-wider',
                prog.failed ? 'bg-merah text-white' : selesai || data.status === 'DITERIMA' ? 'bg-emerald-500 text-white' : 'bg-emas text-hitam',
              )}
            >
              {prog.failed ? <XCircle size={14} /> : <CheckCircle2 size={14} />}
              {data.status}
            </span>
            <p className="mt-4 max-w-xl text-sm text-neutral-300">{PESAN[data.status] ?? 'Status Anda sedang diperbarui.'}</p>
          </div>
        </section>

        {belumKerjakan && <TesBanner tes={tes} />}
        {!data.disetujui && data.status === 'MENUNGGU ADMINISTRASI' && <AdminPending />}

        {/* Ringkasan */}
        <section className="grid gap-4 sm:grid-cols-3">
          <Stat label="Tahap saat ini" value={prog.label} icon={Hourglass} />
          <Stat label="Progres seleksi" value={`${pct}%`} icon={CheckCircle2} />
          <Stat label="Jadwal wawancara" value={data.jadwal ? wib(data.jadwal.waktu) : 'Belum dijadwalkan'} icon={CalendarClock} small />
        </section>

        {/* Langkah seleksi */}
        <section className="card p-6">
          <p className="font-display text-lg font-bold">Progres Seleksi</p>
          <div className="mt-6 grid grid-cols-3 gap-y-6 sm:grid-cols-6">
            {STEPS.map((step, i) => {
              const done = i < prog.current || (i === prog.current && selesai && !prog.failed)
              const active = i === prog.current
              const failed = active && prog.failed
              const Icon = step.icon
              return (
                <div key={step.label} className="relative flex flex-col items-center text-center">
                  {i > 0 && (
                    <span className={cn('absolute -left-1/2 top-5 hidden h-0.5 w-full sm:block', i <= prog.current ? 'bg-emas' : 'bg-neutral-200')} />
                  )}
                  <span
                    className={cn(
                      'relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 transition',
                      failed ? 'border-merah bg-merah text-white' : done ? 'border-emas bg-emas text-hitam' : active ? 'border-hitam bg-hitam text-emas' : 'border-neutral-300 bg-white text-neutral-400',
                    )}
                  >
                    {done && !failed ? <CheckCircle2 size={18} /> : <Icon size={18} />}
                  </span>
                  <p className={cn('mt-2 text-[11px] font-semibold', active || done ? 'text-hitam' : 'text-neutral-400')}>{step.label}</p>
                </div>
              )
            })}
          </div>
        </section>

        {/* Aksi */}
        <section className="grid gap-4 md:grid-cols-3">
          <ActionCard
            title="Tes PHASE 1"
            icon={FileText}
            text={
              data.phase1_terkirim
                ? `Jawaban terkirim ${data.phase1_dikirim_pada ? wib(data.phase1_dikirim_pada) : ''} dan dikunci.`
                : 'Kerjakan 25 soal esai. Jawaban tersimpan otomatis.'
            }
            action={!data.phase1_terkirim && !prog0.failed && tes.status === 'DIBUKA' ? { label: 'Buka Tes', to: '/tes/phase-1' } : undefined}
          />
          <ActionCard
            title="Wawancara PHASE 2"
            icon={MessageSquare}
            text={pesanPhase2.text}
            badge={pesanPhase2.badge}
          />
          <ActionCard
            title="Pengumuman"
            icon={Megaphone}
            text="Lihat daftar hasil seleksi yang sudah diterbitkan panitia."
            action={{ label: 'Lihat Pengumuman', to: '/pengumuman' }}
          />
        </section>

        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn-primary" disabled={loading} onClick={load}>
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Perbarui Status
          </button>
          <button type="button" className="btn-outline" onClick={logout}>Keluar</button>
        </div>
      </div>
    </PesertaLayout>
  )
}

function Stat({ label, value, icon: Icon, small }: { label: string; value: string; icon: typeof Hourglass; small?: boolean }) {
  return (
    <div className="card flex items-center gap-4 p-5">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-merah/10 text-merah">
        <Icon size={20} />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">{label}</p>
        <p className={cn('font-display font-extrabold text-hitam', small ? 'text-sm' : 'text-xl')}>{value}</p>
      </div>
    </div>
  )
}

function ActionCard({
  title,
  icon: Icon,
  text,
  action,
  badge,
}: {
  title: string
  icon: typeof FileText
  text: string
  action?: { label: string; to: string }
  badge?: { label: string; className: string }
}) {
  return (
    <div className="card flex flex-col gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-hitam text-emas">
          <Icon size={20} />
        </span>
        {badge && <span className={cn('rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wider', badge.className)}>{badge.label}</span>}
      </div>
      <div>
        <p className="font-display font-bold">{title}</p>
        <p className="mt-1 text-sm text-neutral-600">{text}</p>
      </div>
      {action && (
        <Link to={action.to} className="btn-primary mt-auto py-2.5">
          {action.label} <ArrowRight size={15} />
        </Link>
      )}
    </div>
  )
}

function TesBanner({ tes }: { tes?: { status: string; mulai: string | null; selesai: string | null } }) {
  const st = tes?.status ?? 'DIBUKA'
  if (st === 'DITUTUP') {
    return (
      <section className="rounded-2xl border border-merah/30 bg-merah/5 p-5">
        <p className="font-display font-bold text-merah">Tes PHASE 1 sudah ditutup</p>
        <p className="mt-1 text-sm text-neutral-700">
          {tes?.selesai ? `Waktu pengerjaan berakhir ${wib(tes.selesai)}.` : 'Waktu pengerjaan telah berakhir.'} Jika ada kendala, hubungi panitia.
        </p>
      </section>
    )
  }
  if (st === 'BELUM_DIBUKA') {
    return (
      <section className="rounded-2xl border border-neutral-300 bg-white p-5">
        <p className="font-display font-bold text-hitam">Tes PHASE 1 belum dibuka</p>
        <p className="mt-1 text-sm text-neutral-600">
          {tes?.mulai ? `Dibuka ${wib(tes.mulai)}.` : 'Menunggu jadwal dari panitia.'}
          {tes?.selesai ? ` Ditutup ${wib(tes.selesai)}.` : ''}
        </p>
      </section>
    )
  }
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-amber-300 bg-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-display font-bold text-amber-900">Anda belum mengerjakan tes PHASE 1</p>
        <p className="mt-0.5 text-sm text-amber-800">
          {tes?.selesai ? `Kerjakan sebelum ${wib(tes.selesai)}. ` : ''}Jawaban tersimpan otomatis dan bisa diubah sebelum dikirim.
        </p>
      </div>
      <Link to="/tes/phase-1" className="btn-primary shrink-0 py-2.5">
        Kerjakan Sekarang <ArrowRight size={15} />
      </Link>
    </section>
  )
}

function AdminPending() {
  return (
    <section className="flex items-start gap-3 rounded-2xl border border-neutral-300 bg-white p-5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-600">
        <Hourglass size={18} />
      </span>
      <div>
        <p className="font-display font-bold text-hitam">Menunggu persetujuan administrasi</p>
        <p className="mt-0.5 text-sm text-neutral-600">Panitia sedang memeriksa data pendaftaran Anda. Tes PHASE 1 bisa dikerjakan setelah disetujui.</p>
      </div>
    </section>
  )
}
