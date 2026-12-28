import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Logo } from '@/components/brand/Logo'
import { supabase } from '@/lib/supabase'

interface Data { nama: string; status: string; jadwal: { waktu: string; media: string } | null }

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

export function CekStatusPage() {
  const [reg, setReg] = useState('')
  const [code, setCode] = useState('')
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setData(null)
    const r = await supabase.rpc('get_applicant_status', { p_reg: reg.trim(), p_code: code.trim() })
    if (r.error) setError(r.error.message)
    else setData(r.data as Data)
    setLoading(false)
  }
  const field = 'w-full rounded-lg border border-neutral-300 px-3 py-2.5'

  return (
    <main className="mx-auto max-w-md space-y-5 px-5 py-10">
      <Logo className="mx-auto h-24" />
      <h1 className="text-center font-display text-2xl font-bold">Cek Status Seleksi</h1>
      <form onSubmit={submit} className="space-y-3">
        <input required className={field} placeholder="Nomor registrasi" value={reg} onChange={(e) => setReg(e.target.value)} />
        <input required className={field} placeholder="Kode akses" value={code} onChange={(e) => setCode(e.target.value)} />
        <button type="submit" disabled={loading} className="btn-primary w-full">{loading ? 'Memeriksa...' : 'Cek Status'}</button>
      </form>
      {error && <p className="text-center text-merah">{error}</p>}
      {data && (
        <div className="rounded-xl border-t-4 border-emas bg-neutral-50 p-5 text-center">
          <p className="text-sm text-neutral-500">{data.nama}</p>
          <p className="mt-1 font-display text-xl font-bold">{data.status}</p>
          <p className="mt-2">{PESAN[data.status]}</p>
          {data.jadwal && data.status === 'MENUNGGU WAWANCARA' && (
            <p className="mt-3 text-sm font-semibold">
              Jadwal: {new Date(data.jadwal.waktu).toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Jakarta' })} WIB · {data.jadwal.media}
            </p>
          )}
        </div>
      )}
      <Link to="/register" className="block text-center text-sm underline">Kembali ke pendaftaran</Link>
    </main>
  )
}
