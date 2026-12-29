import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Logo } from '@/components/brand/Logo'
import { supabase } from '@/lib/supabase'

interface Data { nama: string; status: string; jadwal: { waktu: string; media: string } | null; disetujui: boolean; mulai: string | null; selesai: string | null }

const PESAN: Record<string, string> = {
  'MENUNGGU ADMINISTRASI': 'Pendaftaran diterima. Silakan kerjakan tes PHASE 1.',
  'MENUNGGU PENILAIAN PHASE 1': 'Jawaban PHASE 1 sedang dinilai panitia.',
  'LOLOS PHASE 1': 'Selamat, Anda LOLOS PHASE 1. Tunggu jadwal wawancara.',
  'TIDAK LOLOS PHASE 1': 'Mohon maaf, Anda belum lolos PHASE 1.',
  'MENUNGGU WAWANCARA': 'Anda LOLOS PHASE 1 dan menunggu wawancara PHASE 2.',
  'SUDAH DIWAWANCARAI': 'Wawancara selesai. Tunggu keputusan akhir.',
  'MENUNGGU KEPUTUSAN': 'Hasil Anda sedang dipertimbangkan.',
  DITERIMA: 'Selamat, Anda LULUS PHASE 2 dan DITERIMA.',
  'TIDAK DITERIMA': 'Mohon maaf, Anda belum diterima.',
}

const wib = (v: string) => `${new Date(v).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' })} WIB`

export function CekStatusPage() {
  const [reg, setReg] = useState(() => sessionStorage.getItem('peserta_reg') ?? '')
  const [code, setCode] = useState(() => sessionStorage.getItem('peserta_code') ?? '')
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const load = async () => {
    setLoading(true)
    setError('')
    setData(null)
    const r = await supabase.rpc('get_applicant_status', { p_reg: reg.trim(), p_code: code.trim() })
    if (r.error) setError(r.error.message)
    else {
      sessionStorage.setItem('peserta_reg', reg.trim())
      sessionStorage.setItem('peserta_code', code.trim())
      setData(r.data as Data)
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
  // langsung masuk jika data sudah tersimpan di tab ini
  useEffect(() => {
    if (reg && code) load()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const field = 'w-full rounded-lg border border-neutral-300 px-3 py-2.5'

  return (
    <main className="mx-auto max-w-md space-y-5 px-5 py-10">
      <Logo className="mx-auto h-24" />
      <h1 className="text-center font-display text-2xl font-bold">Dashboard Peserta</h1>
      {!data && <form onSubmit={submit} className="space-y-3">
        <input required className={field} placeholder="Nomor registrasi" value={reg} onChange={(e) => setReg(e.target.value)} />
        <input required className={field} placeholder="Kode akses" value={code} onChange={(e) => setCode(e.target.value)} />
        <button type="submit" disabled={loading} className="btn-primary w-full">{loading ? 'Memeriksa...' : 'Masuk'}</button>
      </form>}
      {error && <p className="text-center text-merah">{error}</p>}
      {data && (
        <div className="rounded-xl border-t-4 border-emas bg-neutral-50 p-5 text-center">
          <p className="text-sm text-neutral-500">{data.nama}</p>
          <p className="mt-1 font-display text-xl font-bold">{data.status}</p>
          <p className="mt-2">{PESAN[data.status]}</p>
        </div>
      )}
      {data && (
        <>
          <section className="rounded-xl border border-neutral-200 p-5">
            <h2 className="font-display font-bold">PHASE 1 · Tes Tertulis</h2>
            {data.status !== 'MENUNGGU ADMINISTRASI' ? (
              <p className="mt-2 text-sm text-neutral-600">Tes sudah dikirim atau sudah ditutup.</p>
            ) : !data.disetujui ? (
              <p className="mt-2 text-sm text-neutral-600">⏳ Menunggu persetujuan administrasi.</p>
            ) : !data.mulai ? (
              <p className="mt-2 text-sm text-neutral-600">✅ Disetujui. Menunggu jadwal PHASE 1 dari panitia.</p>
            ) : Date.now() < Date.parse(data.mulai) ? (
              <p className="mt-2 text-sm text-neutral-600">✅ Disetujui. Tes dibuka {wib(data.mulai)}.</p>
            ) : data.selesai && Date.now() > Date.parse(data.selesai) ? (
              <p className="mt-2 text-sm text-neutral-600">Tes PHASE 1 sudah ditutup.</p>
            ) : (
              <>
                {data.selesai && <p className="mt-2 text-sm">Ditutup {wib(data.selesai)}</p>}
                <Link to="/tes/phase-1" className="btn-primary mt-3 w-full">Kerjakan Tes PHASE 1</Link>
              </>
            )}
          </section>
          <section className="rounded-xl border border-neutral-200 p-5">
            <h2 className="font-display font-bold">PHASE 2 · Wawancara</h2>
            <p className="mt-2 text-sm text-neutral-600">
              {data.jadwal && data.status === 'MENUNGGU WAWANCARA'
                ? `Jadwal: ${new Date(data.jadwal.waktu).toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Jakarta' })} WIB · ${data.jadwal.media}`
                : ['SUDAH DIWAWANCARAI', 'MENUNGGU KEPUTUSAN', 'DITERIMA', 'TIDAK DITERIMA'].includes(data.status)
                  ? 'Tahap wawancara sudah selesai atau ditutup.'
                  : 'Jadwal akan tampil di sini setelah Anda lolos PHASE 1. Wawancara dilakukan langsung bersama panitia.'}
            </p>
          </section>
          <div className="flex gap-2">
            <button type="button" className="btn-primary flex-1" disabled={loading} onClick={load}>Perbarui Status</button>
            <button type="button" className="btn-outline flex-1" onClick={logout}>Keluar</button>
          </div>
        </>
      )}
      <Link to="/register" className="block text-center text-sm underline">Kembali ke pendaftaran</Link>
    </main>
  )
}
