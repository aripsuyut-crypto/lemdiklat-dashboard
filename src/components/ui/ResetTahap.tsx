import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { supabase } from '@/lib/supabase'
import { errorMessage } from '@/lib/errors'

interface ResetTahapProps {
  applicantId: string
  tahap: 'PHASE_1' | 'PHASE_2'
  onDone: () => void
}

/** Menghapus data satu tahap peserta (jawaban/nilai) dengan konfirmasi dan alasan wajib. */
export function ResetTahap({ applicantId, tahap, onDone }: ResetTahapProps) {
  const ask = useConfirm()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const label = tahap === 'PHASE_1' ? 'PHASE 1' : 'PHASE 2'

  async function run() {
    const res = await ask({
      title: `Hapus data ${label}?`,
      message: `Data ${label} peserta ini akan dihapus dan peserta kembali ke tahap sebelumnya. Identitas peserta tetap tersimpan, dan data lama dicatat di Activity Log.`,
      confirmText: `Hapus ${label}`,
      tone: 'danger',
      requireReason: { label: 'Alasan penghapusan', placeholder: 'Contoh: salah input nilai, tes perlu diulang', minLength: 5 },
    })
    if (!res.ok) return

    setBusy(true)
    setError(null)
    const { error: err } = await supabase.rpc('reset_tahap_peserta', {
      p_applicant_id: applicantId,
      p_tahap: tahap,
      p_alasan: res.reason ?? '',
    })
    setBusy(false)
    if (err) return setError(errorMessage(err))
    onDone()
  }

  return (
    <div className="card flex flex-wrap items-center justify-between gap-3 border-merah/20 p-5">
      <div>
        <p className="text-sm font-semibold text-merah">Hapus data {label}</p>
        <p className="text-xs text-neutral-500">Untuk koreksi data atau tes yang perlu diulang. Setiap penghapusan dicatat.</p>
      </div>
      <button type="button" className="btn-outline py-2 text-merah" disabled={busy} onClick={run}>
        <RotateCcw size={15} /> {busy ? 'Menghapus...' : `Hapus ${label}`}
      </button>
      {error && <p className="w-full rounded-lg bg-merah/5 p-3 text-sm text-merah">{error}</p>}
    </div>
  )
}
