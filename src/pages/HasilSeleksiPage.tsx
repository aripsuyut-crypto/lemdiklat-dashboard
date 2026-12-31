import { ExportExcel } from '@/components/ui/ExportExcel'
import { useEffect, useMemo, useState } from 'react'
import { fetchApplicants, fetchBatches, formatDateTime, type ApplicantRow, type BatchOption } from '@/services/applicants'
import { fetchPhase1Results, type Phase1Result } from '@/services/phase1'
import { fetchInterviews, fetchPhase2Results, type Interview, type Phase2Result } from '@/services/phase2'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { Pagination } from '@/components/ui/Pagination'
import { Drawer } from '@/components/ui/Drawer'
import { DecisionPanel } from '@/components/ui/DecisionPanel'
import { errorMessage } from '@/lib/errors'

const SIZE = 15
const field = 'rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm'

export function HasilSeleksiPage() {
  const [data, setData] = useState<{ a: ApplicantRow[]; b: BatchOption[]; p1: Phase1Result[]; p2: Phase2Result[]; iv: Interview[] }>()
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [batch, setBatch] = useState('')
  const [sort, setSort] = useState('baru')
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([fetchApplicants(), fetchBatches(), fetchPhase1Results(), fetchPhase2Results(), fetchInterviews()])
      .then(([a, b, p1, p2, iv]) => setData({ a, b, p1, p2, iv }))
      .catch((e) => setError(errorMessage(e)))
  }, [])

  const rows = useMemo(() => {
    if (!data) return []
    return data.a.map((a) => {
      const p1 = data.p1.find((r) => r.applicant_id === a.id)
      const p2 = data.p2.find((r) => r.applicant_id === a.id)
      // daftar wawancara sudah urut dari yang terbaru
      const iv = data.iv.find((i) => i.applicant_id === a.id && i.status === 'SELESAI')
      return {
        ...a,
        gelombang: data.b.find((b) => b.id === a.batch_id)?.name ?? '-',
        n1: p1 ? Number(p1.nilai) : null,
        n2: p2 ? Number(p2.nilai) : null,
        rekomendasi: iv?.rekomendasi ?? '-',
        catatan: iv?.catatan || '-',
      }
    })
  }, [data])

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()
    const list = rows.filter(
      (r) =>
        (!s || `${r.nama_roblox} ${r.registration_number}`.toLowerCase().includes(s)) &&
        (!status || r.status === status) &&
        (!batch || r.batch_id === batch),
    )
    if (sort === 'n1') list.sort((x, y) => (y.n1 ?? -1) - (x.n1 ?? -1))
    if (sort === 'n2') list.sort((x, y) => (y.n2 ?? -1) - (x.n2 ?? -1))
    return list
  }, [rows, q, status, batch, sort])

  const exportCsv = () => {
    // awalan ' mencegah isian pendaftar dibaca sebagai rumus oleh Excel
    const cell = (v: unknown) => `"${String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`
    const head = ['No. Registrasi', 'Nama Roblox', 'Pangkat', 'Umur', 'Divisi', 'Gelombang', 'Nilai P1', 'Nilai P2', 'Rekomendasi', 'Catatan', 'Status']
    const body = filtered.map((r) => [r.registration_number, r.nama_roblox, r.pangkat, r.umur, r.divisi, r.gelombang, r.n1, r.n2, r.rekomendasi, r.catatan, r.status])
    const csv = '\uFEFF' + [head, ...body].map((line) => line.map(cell).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'hasil-seleksi.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  const change = (set: (v: string) => void) => (e: { target: { value: string } }) => {
    set(e.target.value)
    setPage(0)
  }
  const detail = rows.find((r) => r.id === selected)

  if (error) return <p className="text-merah">{error}</p>
  if (!data) return <p className="text-neutral-500">Memuat hasil seleksi...</p>

  return (
    <div className="space-y-4">
      <ExportExcel />
      <h1 className="font-display text-2xl font-bold">Hasil Seleksi</h1>
      <div className="flex flex-wrap gap-2">
        <input className={field} placeholder="Cari nama / no. registrasi" value={q} onChange={change(setQ)} />
        <select className={field} value={status} onChange={change(setStatus)}>
          <option value="">Semua status</option>
          {[...new Set(rows.map((r) => r.status))].map((s) => <option key={s}>{s}</option>)}
        </select>
        <select className={field} value={batch} onChange={change(setBatch)}>
          <option value="">Semua gelombang</option>
          {data.b.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <select className={field} value={sort} onChange={change(setSort)}>
          <option value="baru">Terbaru</option>
          <option value="n1">Nilai PHASE 1 tertinggi</option>
          <option value="n2">Nilai PHASE 2 tertinggi</option>
        </select>
        <button type="button" className="btn-outline text-sm" onClick={exportCsv} disabled={!filtered.length}>Ekspor CSV</button>
      </div>
      <div className="overflow-x-auto rounded-xl border border-neutral-200">
        <table className="w-full text-left text-sm">
          <thead className="bg-hitam text-emas">
            <tr>{['No. Registrasi', 'Nama', 'P1', 'P2', 'Status'].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr>
          </thead>
          <tbody>
            {filtered.slice(page * SIZE, (page + 1) * SIZE).map((r) => (
              <tr key={r.id} className="border-t border-neutral-100 hover:bg-neutral-50">
                <td className="px-4 py-3">{r.registration_number}</td>
                <td className="px-4 py-3"><button type="button" className="font-semibold underline" onClick={() => setSelected(r.id)}>{r.nama_roblox}</button></td>
                <td className="px-4 py-3">{r.n1 ?? '-'}</td>
                <td className="px-4 py-3">{r.n2 ?? '-'}</td>
                <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!filtered.length && <p className="p-6 text-center text-neutral-500">Tidak ada peserta.</p>}
      </div>
      <Pagination page={page} pageCount={Math.ceil(filtered.length / SIZE)} onChange={setPage} />
      <Drawer open={!!detail} onClose={() => setSelected(null)} title={detail?.nama_roblox ?? ''} subtitle={detail?.registration_number}>
        {detail && (
          <dl className="space-y-3 text-sm">
            {[
              ['Pangkat', detail.pangkat], ['Umur', detail.umur], ['Divisi / Satuan Kerja', detail.divisi],
              ['Gelombang', detail.gelombang], ['Nilai PHASE 1', detail.n1 ?? '-'], ['Nilai PHASE 2', detail.n2 ?? '-'],
              ['Rekomendasi wawancara', detail.rekomendasi], ['Catatan evaluasi', detail.catatan],
              ['Status', detail.status], ['Alasan status', detail.status_reason ?? '-'], ['Tanggal daftar', formatDateTime(detail.created_at)],
            ].map(([k, v]) => (
              <div key={k}><dt className="text-neutral-500">{k}</dt><dd className="font-medium">{v}</dd></div>
            ))}
          </dl>
        )}
        {detail && (
          <DecisionPanel
            key={detail.id}
            applicantId={detail.id}
            status={detail.status}
            onChanged={() => fetchApplicants().then((a) => setData((d) => d && { ...d, a })).catch((e) => setError(errorMessage(e)))}
          />
        )}
      </Drawer>
    </div>
  )
}
