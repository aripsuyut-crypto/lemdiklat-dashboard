import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '@/lib/supabase'
import { fetchApplicants, getCurrentUserId, type ApplicantRow } from '@/services/applicants'
import { Logo } from '@/components/brand/Logo'
import { BRAND } from '@/config/brand'
import { errorMessage } from '@/lib/errors'

const TYPES = {
  SK: { label: 'Surat Keputusan (SK)', kode: 'SK', status: ['DITERIMA'], isi: 'Menetapkan nama tersebut di bawah ini sebagai anggota LEMDIKLAT POLRI.' },
  SURAT_PENERIMAAN: { label: 'Surat Penerimaan Anggota', kode: 'SPA', status: ['DITERIMA'], isi: 'Dengan ini diberitahukan bahwa yang bersangkutan diterima sebagai anggota LEMDIKLAT POLRI.' },
  PENGUMUMAN_HASIL: { label: 'Pengumuman Hasil Seleksi', kode: 'PENG', status: null, isi: 'Berikut hasil akhir seleksi anggota LEMDIKLAT POLRI.' },
  SURAT_UNDANGAN_WAWANCARA: { label: 'Undangan Wawancara', kode: 'UND', status: ['LOLOS PHASE 1', 'MENUNGGU WAWANCARA'], isi: 'Saudara diundang untuk mengikuti wawancara PHASE 2.' },
  SURAT_PENUGASAN_INSTRUKTUR: { label: 'Surat Penugasan Instruktur', kode: 'ST', status: ['DITERIMA'], isi: 'Yang bersangkutan ditugaskan sebagai instruktur LEMDIKLAT POLRI.' },
  LAPORAN_HASIL_SELEKSI: { label: 'Laporan Hasil Seleksi', kode: 'LAP', status: null, isi: 'Berikut laporan hasil seleksi anggota LEMDIKLAT POLRI.' },
}
type Jenis = keyof typeof TYPES

interface Doc {
  id: string; nomor_dokumen: string; jenis: Jenis; judul: string; tanggal_dokumen: string
  nama_penandatangan: string; jabatan_penandatangan: string
  data: { isi: string; peserta: string[][] }
}

const field = 'w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm'

export function DocumentsPage() {
  const [docs, setDocs] = useState<Doc[]>([])
  const [people, setPeople] = useState<ApplicantRow[]>([])
  const [jenis, setJenis] = useState<Jenis>('SK')
  const [person, setPerson] = useState('')
  const [isi, setIsi] = useState(TYPES.SK.isi)
  const [signer, setSigner] = useState('')
  const [preview, setPreview] = useState<Doc | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const loadDocs = async () => {
    const { data, error } = await supabase.from('documents').select('*').order('created_at', { ascending: false })
    if (error) throw new Error(error.message)
    setDocs(data as Doc[])
  }

  useEffect(() => {
    const init = async () => {
      setPeople(await fetchApplicants())
      await loadDocs()
      const { data } = await supabase.from('organization_settings').select('signer_name').eq('id', 1).maybeSingle()
      setSigner(data?.signer_name ?? '')
    }
    init().catch((e) => setError(errorMessage(e)))
  }, [])

  const type = TYPES[jenis]
  const options = type.status ? people.filter((p) => type.status!.includes(p.status)) : []

  const create = async () => {
    const chosen = type.status
      ? options.filter((p) => p.id === person)
      : people.filter((p) => p.status === 'DITERIMA' || p.status === 'TIDAK DITERIMA')
    if (!chosen.length) return setError(type.status ? 'Pilih peserta.' : 'Belum ada keputusan akhir.')
    setBusy(true)
    setError('')
    try {
      const nomor = await supabase.rpc('next_document_number', { p_kode: type.kode })
      if (nomor.error) throw new Error(nomor.error.message)
      const { data, error } = await supabase
        .from('documents')
        .insert({
          nomor_dokumen: nomor.data,
          jenis,
          judul: type.label,
          applicant_id: type.status ? person : null,
          nama_penandatangan: signer.trim(),
          jabatan_penandatangan: 'KALEMDIKLAT',
          data: { isi, peserta: chosen.map((p) => [p.registration_number, p.nama_roblox, p.pangkat, p.divisi, p.status]) },
          dibuat_oleh: await getCurrentUserId(),
        })
        .select()
        .single()
      if (error) throw new Error(error.message)
      setPreview(data as Doc)
      await loadDocs()
    } catch (e) {
      setError(errorMessage(e))
    }
    setBusy(false)
  }

  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold">Dokumen & SK</h1>
      {error && <p className="text-merah">{error}</p>}
      <div className="max-w-xl space-y-3">
        <select className={field} value={jenis} onChange={(e) => { const j = e.target.value as Jenis; setJenis(j); setIsi(TYPES[j].isi); setPerson('') }}>
          {Object.entries(TYPES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}
        </select>
        {type.status && (
          <select className={field} value={person} onChange={(e) => setPerson(e.target.value)}>
            <option value="">Pilih peserta</option>
            {options.map((p) => <option key={p.id} value={p.id}>{p.nama_roblox} · {p.registration_number}</option>)}
          </select>
        )}
        <textarea className={field} rows={4} value={isi} onChange={(e) => setIsi(e.target.value)} />
        <input className={field} placeholder="Nama KALEMDIKLAT" value={signer} onChange={(e) => setSigner(e.target.value)} />
        <button type="button" className="btn-primary" disabled={busy} onClick={create}>Buat Dokumen</button>
      </div>
      <h2 className="font-display font-bold">Arsip</h2>
      {docs.map((d) => (
        <button key={d.id} type="button" onClick={() => setPreview(d)} className="block w-full rounded-lg border border-neutral-200 p-3 text-left text-sm hover:border-emas">
          <b>{d.nomor_dokumen}</b> · {d.judul} · {d.data.peserta?.[0]?.[1]}
        </button>
      ))}
      {preview && createPortal(
        <div className="surat fixed inset-0 z-50 overflow-auto bg-hitam/70 p-4">
          <style>{'@media print { body > *:not(.surat) { display: none !important } .surat { position: static !important; background: none !important; padding: 0 !important; overflow: visible !important } .no-print { display: none !important } }'}</style>
          <div className="no-print mx-auto mb-3 flex max-w-3xl justify-end gap-2">
            <button type="button" className="btn-primary" onClick={() => window.print()}>Simpan PDF / Cetak</button>
            <button type="button" className="btn-outline bg-white" onClick={() => setPreview(null)}>Tutup</button>
          </div>
          <article className="mx-auto max-w-3xl bg-white p-10 font-serif text-sm text-black">
            <header className="flex flex-col items-center border-b-4 border-double border-black pb-4 text-center">
              <div className="h-20"><Logo /></div>
              <h2 className="mt-2 text-lg font-bold">{BRAND.name}</h2>
            </header>
            <h3 className="mt-6 text-center font-bold uppercase underline">{preview.judul}</h3>
            <p className="text-center">Nomor: {preview.nomor_dokumen}</p>
            <p className="mt-6 whitespace-pre-wrap">{preview.data.isi}</p>
            <table className="mt-4 w-full border-collapse text-xs">
              <tbody>
                {[['No. Registrasi', 'Nama Roblox', 'Pangkat', 'Divisi', 'Status'], ...(preview.data.peserta ?? [])].map((row, i) => (
                  <tr key={i} className={i ? '' : 'font-bold'}>{row.map((c, j) => <td key={j} className="border border-black p-1">{c}</td>)}</tr>
                ))}
              </tbody>
            </table>
            <div className="ml-auto mt-10 w-60 break-inside-avoid text-center">
              <p>{new Date(preview.tanggal_dokumen).toLocaleDateString('id-ID', { dateStyle: 'long' })}</p>
              <p>{preview.jabatan_penandatangan}</p>
              <p className="mt-20 font-bold underline">{preview.nama_penandatangan || '(.........................)'}</p>
            </div>
          </article>
        </div>,
        document.body,
      )}
    </div>
  )
}
