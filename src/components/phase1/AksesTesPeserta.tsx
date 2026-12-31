import { useEffect, useState } from 'react'
import { KeyRound, Lock, Unlock, Clock } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { errorMessage } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { fetchApplicants, formatDateTime, type ApplicantRow } from '@/services/applicants'

type Mode = 'IKUTI_JADWAL' | 'PAKSA_BUKA' | 'PAKSA_TUTUP'

const MODES: { value: Mode; label: string; desc: string; icon: typeof Clock }[] = [
  { value: 'IKUTI_JADWAL', label: 'Ikuti jadwal gelombang', desc: 'Dibuka dan ditutup sesuai jadwal gelombang (bawaan).', icon: Clock },
  { value: 'PAKSA_BUKA', label: 'Paksa buka', desc: 'Peserta ini bisa mengerjakan walaupun jadwal gelombang sudah tutup atau belum dibuka.', icon: Unlock },
  { value: 'PAKSA_TUTUP', label: 'Paksa tutup', desc: 'Peserta ini tidak bisa mengerjakan walaupun jadwal gelombang masih berjalan.', icon: Lock },
]

/** Panitia mengatur akses tes PHASE 1 untuk satu peserta. Peserta lain tidak terpengaruh. */
export function AksesTesPeserta() {
  const [list, setList] = useState<ApplicantRow[]>([])
  const [applicantId, setApplicantId] = useState('')
  const [mode, setMode] = useState<Mode>('IKUTI_JADWAL')
  const [batas, setBatas] = useState('')
  const [alasan, setAlasan] = useState('')
  const [current, setCurrent] = useState<{ mode: Mode; batas: string | null } | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    fetchApplicants().then(setList).catch((err) => setMsg({ ok: false, text: errorMessage(err) }))
  }, [])

  // Tampilkan pengaturan saat ini untuk peserta yang dipilih
  useEffect(() => {
    if (!applicantId) {
      setCurrent(null)
      return
    }
    supabase
      .from('applicants')
      .select('tes_mode, tes_batas_tambahan')
      .eq('id', applicantId)
      .single()
      .then(({ data }) => {
        if (!data) return
        setCurrent({ mode: data.tes_mode as Mode, batas: data.tes_batas_tambahan })
        setMode(data.tes_mode as Mode)
      })
  }, [applicantId])

  const pilih = list.find((a) => a.id === applicantId)

  async function simpan() {
    if (!applicantId) return setMsg({ ok: false, text: 'Pilih peserta terlebih dahulu.' })
    if (alasan.trim().length < 5) return setMsg({ ok: false, text: 'Alasan wajib diisi, minimal 5 karakter.' })
    setBusy(true)
    setMsg(null)
    const { error } = await supabase.rpc('set_applicant_test_access', {
      p_applicant_id: applicantId,
      p_mode: mode,
      p_batas: batas ? new Date(batas).toISOString() : null,
      p_alasan: alasan.trim(),
    })
    setBusy(false)
    if (error) return setMsg({ ok: false, text: error.message })
    setMsg({ ok: true, text: `Akses tes untuk ${pilih?.nama_roblox ?? 'peserta'} sudah disimpan. Peserta lain tidak berubah.` })
    setAlasan('')
    setBatas('')
    setCurrent({ mode, batas: batas ? new Date(batas).toISOString() : null })
  }

  return (
    <div className="card space-y-5 p-5">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-hitam text-emas">
          <KeyRound size={18} />
        </span>
        <div>
          <p className="font-display font-bold">Akses Tes PHASE 1 per Peserta</p>
          <p className="text-xs text-neutral-500">Atur akses satu peserta tanpa mengubah jadwal gelombang.</p>
        </div>
      </div>

      <select className="input-base" value={applicantId} onChange={(e) => setApplicantId(e.target.value)}>
        <option value="">Pilih peserta</option>
        {list.map((a) => (
          <option key={a.id} value={a.id}>
            {a.nama_roblox} ({a.registration_number}){a.phase1_submitted_at ? ' · sudah kirim' : ''}
          </option>
        ))}
      </select>

      {pilih && current && (
        <p className="text-xs text-neutral-500">
          Pengaturan saat ini: <span className="font-semibold text-hitam">{MODES.find((m) => m.value === current.mode)?.label}</span>
          {current.batas ? ` · batas akhir ${formatDateTime(current.batas)}` : ''}
        </p>
      )}

      <div className="grid gap-3 md:grid-cols-3">
        {MODES.map((m) => {
          const Icon = m.icon
          const aktif = mode === m.value
          return (
            <button
              key={m.value}
              type="button"
              onClick={() => setMode(m.value)}
              className={cn(
                'rounded-xl border p-4 text-left transition duration-200',
                aktif ? 'border-hitam bg-hitam text-white shadow-lg' : 'border-neutral-200 bg-white hover:-translate-y-0.5 hover:border-emas',
              )}
            >
              <Icon size={18} className={aktif ? 'text-emas' : 'text-neutral-500'} />
              <p className="mt-2 font-display text-sm font-bold">{m.label}</p>
              <p className={cn('mt-1 text-xs', aktif ? 'text-neutral-300' : 'text-neutral-500')}>{m.desc}</p>
            </button>
          )
        })}
      </div>

      {mode !== 'PAKSA_TUTUP' && (
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-neutral-600">
            Batas akhir khusus peserta ini (opsional, kosong = tanpa batas)
          </label>
          <input type="datetime-local" className="input-base" value={batas} onChange={(e) => setBatas(e.target.value)} />
        </div>
      )}

      <textarea
        className="input-base min-h-[70px]"
        placeholder="Alasan (wajib), contoh: kendala koneksi saat jadwal tes"
        value={alasan}
        onChange={(e) => setAlasan(e.target.value)}
      />

      {msg && (
        <p className={msg.ok ? 'rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700' : 'rounded-lg bg-merah/5 p-3 text-sm text-merah'}>
          {msg.text}
        </p>
      )}

      <div className="flex justify-end">
        <button className="btn-primary py-2.5" disabled={busy || !applicantId} onClick={simpan}>
          {busy ? 'Menyimpan...' : 'Simpan Akses'}
        </button>
      </div>
    </div>
  )
}
