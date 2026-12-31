import { useEffect, useState } from 'react'
import { Download, FileSpreadsheet } from 'lucide-react'
import { errorMessage } from '@/lib/errors'
import { fetchBatches, type BatchOption } from '@/services/applicants'
import { exportHasilSeleksiExcel, exportPhase1Excel, exportPhase2Excel } from '@/services/excelExport'

/** Tombol ekspor Excel untuk hasil PHASE 1 dan PHASE 2, bisa difilter per gelombang. */
export function ExportExcel() {
  const [batches, setBatches] = useState<BatchOption[]>([])
  const [batch, setBatch] = useState('')
  const [busy, setBusy] = useState<'p1' | 'p2' | 'hs' | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    fetchBatches().then(setBatches).catch(() => undefined)
  }, [])

  async function run(kind: 'p1' | 'p2' | 'hs') {
    setBusy(kind)
    setMsg(null)
    try {
      if (kind === 'p1') await exportPhase1Excel(batch || null)
      else if (kind === 'p2') await exportPhase2Excel(batch || null)
      else await exportHasilSeleksiExcel(batch || null)
      setMsg({ ok: true, text: 'File Excel berhasil diunduh.' })
    } catch (err) {
      setMsg({ ok: false, text: errorMessage(err) })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="card space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <FileSpreadsheet size={18} />
          </span>
          <div>
            <p className="font-display font-bold">Ekspor Excel</p>
            <p className="text-xs text-neutral-500">Rekap, nilai per peserta, dan skor per soal dalam satu file.</p>
          </div>
        </div>
        <select className="input-base w-auto min-w-[200px]" value={batch} onChange={(e) => setBatch(e.target.value)}>
          <option value="">Semua gelombang</option>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap gap-3">
        <button className="btn-primary py-2.5" disabled={busy !== null} onClick={() => run('p1')}>
          <Download size={16} /> {busy === 'p1' ? 'Menyiapkan...' : 'Excel Hasil PHASE 1'}
        </button>
        <button className="btn-outline py-2.5" disabled={busy !== null} onClick={() => run('p2')}>
          <Download size={16} /> {busy === 'p2' ? 'Menyiapkan...' : 'Excel Hasil PHASE 2'}
        </button>
        <button className="btn-outline py-2.5" disabled={busy !== null} onClick={() => run('hs')}>
          <Download size={16} /> {busy === 'hs' ? 'Menyiapkan...' : 'Excel Hasil Seleksi Akhir'}
        </button>
      </div>
      {msg && (
        <p className={msg.ok ? 'rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700' : 'rounded-lg bg-merah/5 p-3 text-sm text-merah'}>
          {msg.text}
        </p>
      )}
    </div>
  )
}
