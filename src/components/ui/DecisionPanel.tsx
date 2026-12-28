import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { formatDateTime } from '@/services/applicants'
import { errorMessage } from '@/lib/errors'

interface Decision {
  id: string
  keputusan: string
  catatan: string
  nama_pengambil_keputusan: string
  diputuskan_pada: string
}

const BOLEH = ['SUDAH DIWAWANCARAI', 'MENUNGGU KEPUTUSAN', 'DITERIMA', 'TIDAK DITERIMA']

export function DecisionPanel({ applicantId, status, onChanged }: { applicantId: string; status: string; onChanged: () => void }) {
  const [history, setHistory] = useState<Decision[]>([])
  const [member, setMember] = useState<string | null>(null)
  const [catatan, setCatatan] = useState('')
  const [busy, setBusy] = useState(true)
  const [ask, setAsk] = useState<{ question: string; yes: () => void } | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const [d, m] = await Promise.all([
      supabase.from('final_decisions').select('id, keputusan, catatan, nama_pengambil_keputusan, diputuskan_pada').eq('applicant_id', applicantId).order('diputuskan_pada', { ascending: false }),
      supabase.from('members').select('member_code').eq('applicant_id', applicantId).maybeSingle(),
    ])
    if (d.error || m.error) throw new Error((d.error ?? m.error)!.message)
    setHistory(d.data as Decision[])
    setMember(m.data?.member_code ?? null)
  }, [applicantId])

  useEffect(() => {
    load().then(() => setBusy(false)).catch((e) => setError(errorMessage(e)))
  }, [load])

  const execute = async (action: () => PromiseLike<{ error: { message: string } | null }>) => {
    setAsk(null)
    setBusy(true)
    setError('')
    try {
      const { error } = await action()
      if (error) throw new Error(error.message)
      setCatatan('')
      await load()
      onChanged()
    } catch (e) {
      setError(errorMessage(e))
    }
    setBusy(false)
  }

  const run = (question: string, action: Parameters<typeof execute>[0]) => setAsk({ question, yes: () => execute(action) })

  const decide = (keputusan: string) =>
    run(`Tetapkan peserta ini ${keputusan}?`, () => supabase.from('final_decisions').insert({ applicant_id: applicantId, keputusan, catatan: catatan.trim() }))

  return (
    <section className="mt-6 space-y-3 border-t border-neutral-200 pt-4 text-sm">
      <h3 className="font-display font-bold">Keputusan Akhir</h3>
      {error && <p className="text-merah">{error}</p>}
      {member ? (
        <p>Terdaftar sebagai anggota: <b>{member}</b></p>
      ) : BOLEH.includes(status) ? (
        <>
          <textarea className="w-full rounded-lg border border-neutral-300 p-2" rows={3} maxLength={2000} placeholder="Catatan keputusan" value={catatan} onChange={(e) => setCatatan(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} className="btn-outline" onClick={() => decide('DITERIMA')}>Diterima</button>
            <button type="button" disabled={busy} className="btn-outline" onClick={() => decide('TIDAK DITERIMA')}>Tidak Diterima</button>
            {status === 'DITERIMA' && (
              <button type="button" disabled={busy} className="rounded-lg bg-merah px-4 py-2 font-semibold text-white" onClick={() => run('Masukkan ke database anggota? Setelah itu keputusan tidak bisa diubah dari halaman ini.', () => supabase.rpc('add_member_from_applicant', { p_applicant_id: applicantId }))}>
                Masukkan ke Database Anggota
              </button>
            )}
          </div>
        </>
      ) : (
        <p className="text-neutral-500">Keputusan tersedia setelah wawancara selesai.</p>
      )}
      {history.map((h) => (
        <div key={h.id} className="rounded-lg bg-neutral-50 p-3">
          <b>{h.keputusan}</b> · {h.nama_pengambil_keputusan} · {formatDateTime(h.diputuskan_pada)}
          {h.catatan && <p className="text-neutral-600">{h.catatan}</p>}
        </div>
      ))}
      {ask && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-hitam/60 p-4">
          <div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-2xl border-t-4 border-emas bg-white p-6 shadow-2xl">
            <h4 className="font-display text-lg font-bold">Konfirmasi Keputusan</h4>
            <p className="mt-2 text-neutral-600">{ask.question}</p>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" className="btn-outline" onClick={() => setAsk(null)}>Batal</button>
              <button type="button" className="rounded-lg bg-merah px-4 py-2 font-semibold text-white" onClick={ask.yes}>Ya, Lanjutkan</button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
