import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '@/lib/supabase'
import { fetchApplicants, getCurrentUserId, type ApplicantRow } from '@/services/applicants'
import { Logo } from '@/components/brand/Logo'
import { errorMessage } from '@/lib/errors'

const TYPES = {
  SK: { label: 'Surat Keputusan (SK)', kode: 'SK', status: ['DITERIMA'] as string[] | null, judul: 'SURAT KEPUTUSAN', ttd: [['KEPALA LEMDIKLAT POLRI', 'NAMA KALEMDIKLAT']], isi: `TENTANG
PENETAPAN [PERIHAL KEPUTUSAN]

KEPALA LEMBAGA PENDIDIKAN DAN PELATIHAN POLRI,

MENIMBANG:
Bahwa dalam rangka menjaga ketertiban organisasi, meningkatkan kualitas sumber daya manusia, serta mendukung pelaksanaan tugas dan fungsi LEMDIKLAT POLRI, diperlukan suatu keputusan resmi.

MENGINGAT:
1. Ketentuan dan peraturan internal LEMDIKLAT POLRI.
2. Hasil pertimbangan dan evaluasi organisasi.
3. Kebutuhan organisasi dalam pelaksanaan tugas dan tanggung jawab.

MEMUTUSKAN:
MENETAPKAN:

KESATU: Menetapkan [NAMA] sebagai [JABATAN].
KEDUA: Yang bersangkutan wajib melaksanakan tugas dan tanggung jawab sesuai jabatan yang diberikan.
KETIGA: Keputusan ini berlaku sejak tanggal ditetapkan.
KEEMPAT: Apabila terdapat kekeliruan dalam keputusan ini, akan dilakukan perbaikan sebagaimana mestinya.

Ditetapkan di: [TEMPAT]
Tanggal: [TANGGAL]` },
  SURAT_PENERIMAAN: { label: 'Surat Pemberitahuan Penerimaan', kode: 'SPA', status: ['DITERIMA'] as string[] | null, judul: 'SURAT PEMBERITAHUAN PENERIMAAN ANGGOTA', ttd: [['KALEMDIKLAT POLRI', 'NAMA KALEMDIKLAT']], isi: `PERIHAL: PEMBERITAHUAN KELULUSAN DAN PENERIMAAN ANGGOTA

Kepada Yth.
[NAMA]
Di tempat.

Dengan hormat,

Berdasarkan hasil pelaksanaan seleksi dan evaluasi yang telah dilakukan oleh panitia LEMDIKLAT POLRI, bersama ini kami menyampaikan bahwa:

Nama: [NAMA]
Username Roblox: [USERNAME]
Jabatan: [JABATAN]
Status: DITERIMA

Dengan ini, yang bersangkutan dinyatakan resmi diterima sebagai anggota LEMDIKLAT POLRI.

Selanjutnya, anggota diwajibkan untuk:
1. Mematuhi seluruh peraturan organisasi.
2. Menjaga nama baik LEMDIKLAT POLRI.
3. Melaksanakan tugas sesuai jabatan.
4. Menjunjung tinggi kedisiplinan dan tanggung jawab.

Demikian surat pemberitahuan ini disampaikan. Selamat bergabung dan laksanakan amanah dengan penuh tanggung jawab.

[TEMPAT], [TANGGAL]` },
  PENGUMUMAN_HASIL: { label: 'Pengumuman Hasil Seleksi', kode: 'PENG', status: null as string[] | null, judul: 'PENGUMUMAN HASIL SELEKSI ANGGOTA', ttd: [['PANITIA SELEKSI LEMDIKLAT POLRI', '']], isi: `Berdasarkan hasil pelaksanaan seleksi anggota LEMDIKLAT POLRI, meliputi tahapan administrasi, tes pengetahuan, dan wawancara, dengan ini disampaikan hasil seleksi sebagai berikut:

DAFTAR PESERTA LOLOS
[DAFTAR LOLOS]

DAFTAR PESERTA TIDAK LOLOS
[DAFTAR TIDAK LOLOS]

KETENTUAN:
1. Peserta yang dinyatakan lolos wajib mengikuti arahan panitia.
2. Peserta wajib menjaga kedisiplinan dan menaati ketentuan organisasi.
3. Keputusan panitia bersifat final dan menjadi hasil akhir seleksi.

Demikian pengumuman ini disampaikan untuk diketahui dan dilaksanakan sebagaimana mestinya.

Dikeluarkan pada: [TANGGAL]` },
  SURAT_UNDANGAN_WAWANCARA: { label: 'Undangan Wawancara', kode: 'UND', status: ['LOLOS PHASE 1', 'MENUNGGU WAWANCARA'] as string[] | null, judul: 'SURAT UNDANGAN WAWANCARA', ttd: [['PANITIA SELEKSI LEMDIKLAT POLRI', 'NAMA PENANGGUNG JAWAB']], isi: `Kepada Yth.
[NAMA]
Di tempat.

Dengan hormat,

Sehubungan dengan pelaksanaan rekrutmen anggota LEMDIKLAT POLRI, kami mengundang Saudara/i untuk mengikuti tahapan wawancara sebagai bagian dari proses seleksi.

Adapun pelaksanaan wawancara akan dilaksanakan pada:

Hari/Tanggal: [HARI, TANGGAL]
Waktu: [JAM]
Tempat: [TEMPAT / SERVER]
Pewawancara: [NAMA PEWAWANCARA]

KETENTUAN WAWANCARA:
1. Peserta diwajibkan hadir tepat waktu.
2. Peserta wajib menggunakan identitas yang sesuai.
3. Peserta diharapkan mempersiapkan diri dengan baik.
4. Peserta wajib mengikuti arahan pewawancara.
5. Apabila berhalangan hadir, wajib memberikan konfirmasi kepada panitia.

Demikian undangan ini disampaikan. Atas perhatian dan kesediaannya, kami ucapkan terima kasih.` },
  SURAT_PENUGASAN_INSTRUKTUR: { label: 'Surat Perintah Penugasan Instruktur', kode: 'ST', status: ['DITERIMA'] as string[] | null, judul: 'SURAT PERINTAH PENUGASAN INSTRUKTUR', ttd: [['KALEMDIKLAT POLRI', 'NAMA KALEMDIKLAT']], isi: `DASAR:
Dalam rangka pelaksanaan kegiatan pendidikan dan pelatihan LEMDIKLAT POLRI, diperlukan penugasan instruktur untuk mendukung kelancaran kegiatan pendidikan.

DENGAN INI MEMBERIKAN TUGAS KEPADA:

Nama: [NAMA]
Pangkat/Jabatan: [JABATAN]
Materi: [MATERI PENDIDIKAN]
Hari/Tanggal: [TANGGAL PENUGASAN]

UNTUK:
1. Melaksanakan kegiatan pendidikan sesuai materi yang telah ditentukan.
2. Memberikan arahan dan pembinaan kepada peserta didik.
3. Menjaga ketertiban selama kegiatan pendidikan.
4. Melakukan penilaian terhadap peserta didik.
5. Menyampaikan laporan pelaksanaan pendidikan kepada pimpinan.

Demikian surat penugasan ini dibuat untuk dilaksanakan dengan penuh tanggung jawab.

Ditetapkan di: [TEMPAT]
Tanggal: [TANGGAL]` },
  LAPORAN_HASIL_SELEKSI: { label: 'Laporan Hasil Seleksi', kode: 'LAP', status: null as string[] | null, judul: 'LAPORAN HASIL PELAKSANAAN SELEKSI ANGGOTA', ttd: [['KETUA PANITIA SELEKSI', 'NAMA KETUA PANITIA'], ['MENGETAHUI, KALEMDIKLAT POLRI', 'NAMA KALEMDIKLAT']], isi: `I. PENDAHULUAN
Laporan ini disusun sebagai bentuk pertanggungjawaban atas pelaksanaan kegiatan seleksi penerimaan anggota LEMDIKLAT POLRI.

II. PELAKSANAAN SELEKSI
Periode Seleksi: [PERIODE]
Ketua Panitia: [NAMA KETUA PANITIA]
Jumlah Pendaftar: [JUMLAH PENDAFTAR]
Jumlah Peserta Mengikuti Seleksi: [JUMLAH PESERTA]

III. HASIL SELEKSI
Jumlah Peserta Lolos: [JUMLAH LOLOS]
Jumlah Peserta Tidak Lolos: [JUMLAH TIDAK LOLOS]
Jumlah Peserta Mengundurkan Diri: [JUMLAH MENGUNDURKAN DIRI]

IV. EVALUASI
Berdasarkan pelaksanaan seleksi, panitia melakukan evaluasi terhadap kemampuan, kedisiplinan, pengetahuan, serta kesiapan seluruh peserta.

Catatan Evaluasi:
[ISI EVALUASI PANITIA]

V. KESIMPULAN
Berdasarkan seluruh tahapan seleksi yang telah dilaksanakan, diperoleh hasil akhir sebagaimana tercantum dalam laporan ini. Hasil tersebut menjadi bahan pertimbangan dalam proses penerimaan anggota LEMDIKLAT POLRI.

VI. PENUTUP
Demikian laporan hasil seleksi ini dibuat sebagai dokumentasi dan bentuk pertanggungjawaban panitia.

[TEMPAT], [TANGGAL]` },
}

const AUTO = ['NAMA', 'USERNAME', 'JABATAN', 'TANGGAL', 'DAFTAR LOLOS', 'DAFTAR TIDAK LOLOS', 'JUMLAH PENDAFTAR', 'JUMLAH PESERTA', 'JUMLAH LOLOS', 'JUMLAH TIDAK LOLOS']
// bagian [..] yang harus diisi manual
const manualFields = (t: { isi: string; ttd: string[][] }) =>
  [...new Set([...[...t.isi.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]), ...t.ttd.map((x) => x[1])])].filter((k) => k && !AUTO.includes(k))

type Jenis = keyof typeof TYPES

interface Doc {
  id: string; nomor_dokumen: string; jenis: Jenis; judul: string; tanggal_dokumen: string
  nama_penandatangan: string; jabatan_penandatangan: string
  data: { isi: string; peserta: string[][]; ttd?: string[][] }
}

const ttd = { fontFamily: "'Great Vibes', 'Segoe Script', cursive" }
const field = 'w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm'

// File .doc berbasis HTML: bisa dibuka Word dan Google Docs
function downloadDoc(filename: string) {
  const source = document.querySelector('.surat article')
  if (!source) return
  const copy = source.cloneNode(true) as HTMLElement
  const logo = copy.querySelector('header img')?.getAttribute('src')
  const header = copy.querySelector('header')
  if (header) {
    const img = logo ? `<img src="${new URL(logo, window.location.origin).href}" width="90"><br>` : ''
    header.outerHTML = `<div style="text-align:center;border-bottom:3px double black">${img}${header.querySelector('div + div')?.innerHTML ?? ''}</div>`
  }
  const style = 'body{font-family:"Times New Roman";font-size:12pt} h2,h3,h3+p{text-align:center} table{border-collapse:collapse;width:100%} table.data td{border:1px solid black;padding:4px} p{white-space:pre-wrap}'
  copy.querySelectorAll('.ttd').forEach((el) => el.setAttribute('style', "font-family:'Segoe Script';font-size:24pt"))
  const html = `<html><head><meta charset="utf-8"><style>${style}</style></head><body>${copy.innerHTML}</body></html>`
  const url = URL.createObjectURL(new Blob(['\uFEFF', html], { type: 'application/msword' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${filename.replace(/[\\/]/g, '-')}.doc`
  link.click()
  URL.revokeObjectURL(url)
}

export function DocumentsPage() {
  const [docs, setDocs] = useState<Doc[]>([])
  const [people, setPeople] = useState<ApplicantRow[]>([])
  const [jenis, setJenis] = useState<Jenis>('SK')
  const [picked, setPicked] = useState<string[]>([])
  const [isi, setIsi] = useState(TYPES.SK.isi)
  const [values, setValues] = useState<Record<string, string>>({})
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
      setValues((v) => ({ 'NAMA KALEMDIKLAT': data?.signer_name ?? '', ...v }))
    }
    init().catch((e) => setError(errorMessage(e)))
  }, [])

  const type = TYPES[jenis]
  const options = type.status ? people.filter((p) => type.status!.includes(p.status)) : []

  const create = async () => {
    const chosen = type.status
      ? options.filter((p) => picked.includes(p.id))
      : people.filter((p) => p.status === 'DITERIMA' || p.status === 'TIDAK DITERIMA')
    if (!chosen.length) return setError(type.status ? 'Pilih peserta.' : 'Belum ada keputusan akhir.')
    setBusy(true)
    setError('')
    const names = (st: string) => chosen.filter((p) => p.status === st).map((p, i) => `${i + 1}. ${p.nama_roblox}`).join('\n') || '-'
    const count = (...st: string[]) => String(people.filter((p) => st.includes(p.status)).length)
    const many = chosen.length > 1
    const auto: Record<string, string> = {
      NAMA: many ? 'nama-nama terlampir' : chosen[0].nama_roblox,
      USERNAME: many ? '(terlampir)' : chosen[0].nama_roblox,
      JABATAN: many ? '(terlampir)' : chosen[0].pangkat,
      TANGGAL: new Date().toLocaleDateString('id-ID', { dateStyle: 'long' }),
      'DAFTAR LOLOS': names('DITERIMA'),
      'DAFTAR TIDAK LOLOS': names('TIDAK DITERIMA'),
      'JUMLAH PENDAFTAR': String(people.length),
      'JUMLAH PESERTA': String(people.filter((p) => p.status !== 'MENUNGGU ADMINISTRASI').length),
      'JUMLAH LOLOS': count('DITERIMA'),
      'JUMLAH TIDAK LOLOS': count('TIDAK DITERIMA', 'TIDAK LOLOS PHASE 1'),
    }
    const value = (k: string) => auto[k] ?? (values[k]?.trim() || '..............')
    const filled = isi.replace(/\[([^\]]+)\]/g, (_, k) => value(k))
    const ttdList = type.ttd.map(([role, k]) => [role, k ? value(k) : ''])
    const table = jenis === 'LAPORAN_HASIL_SELEKSI' || (many && jenis !== 'PENGUMUMAN_HASIL')
    try {
      const nomor = await supabase.rpc('next_document_number', { p_kode: type.kode })
      if (nomor.error) throw new Error(nomor.error.message)
      const { data, error } = await supabase
        .from('documents')
        .insert({
          nomor_dokumen: nomor.data,
          jenis,
          judul: type.judul,
          applicant_id: type.status && chosen.length === 1 ? chosen[0].id : null,
          nama_penandatangan: ttdList[ttdList.length - 1][1],
          jabatan_penandatangan: 'KALEMDIKLAT',
          data: { isi: filled, ttd: ttdList, peserta: table ? chosen.map((p) => [p.registration_number, p.nama_roblox, p.pangkat, p.divisi, p.status]) : [] },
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
        <select className={field} value={jenis} onChange={(e) => { const j = e.target.value as Jenis; setJenis(j); setIsi(TYPES[j].isi); setPicked([]) }}>
          {Object.entries(TYPES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}
        </select>
        {type.status && (
          <div className="max-h-56 space-y-1 overflow-auto rounded-lg border border-neutral-300 p-3 text-sm">
            {!!options.length && (
              <label className="flex gap-2 font-bold">
                <input type="checkbox" checked={picked.length === options.length} onChange={(e) => setPicked(e.target.checked ? options.map((p) => p.id) : [])} />
                Pilih semua ({picked.length}/{options.length})
              </label>
            )}
            {options.map((p) => (
              <label key={p.id} className="flex gap-2">
                <input type="checkbox" checked={picked.includes(p.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, p.id] : picked.filter((id) => id !== p.id))} />
                {p.nama_roblox} · {p.registration_number}
              </label>
            ))}
            {!options.length && <p className="text-neutral-500">Belum ada peserta yang sesuai.</p>}
          </div>
        )}
        <textarea className={field} rows={4} value={isi} onChange={(e) => setIsi(e.target.value)} />
        {manualFields(type).map((k) => (
          <label key={k} className="block text-xs text-neutral-500">{k}
            <input className={field} value={values[k] ?? ''} onChange={(e) => setValues({ ...values, [k]: e.target.value })} />
          </label>
        ))}
        <button type="button" className="btn-primary" disabled={busy} onClick={create}>Buat Dokumen</button>
      </div>
      <h2 className="font-display font-bold">Arsip</h2>
      {docs.map((d) => (
        <button key={d.id} type="button" onClick={() => setPreview(d)} className="block w-full rounded-lg border border-neutral-200 p-3 text-left text-sm hover:border-emas">
          <b>{d.nomor_dokumen}</b> · {d.judul} · {d.data.peserta?.[0]?.[1]}{d.data.peserta?.length > 1 && ` dan ${d.data.peserta.length - 1} lainnya`}
        </button>
      ))}
      {preview && createPortal(
        <div className="surat fixed inset-0 z-50 overflow-auto bg-hitam/70 p-4">
          <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Great+Vibes&display=swap" />
          <style>{'@page { size: A4; margin: 18mm } @media print { body > *:not(.surat) { display: none !important } .surat { position: static !important; background: none !important; padding: 0 !important; overflow: visible !important } .no-print { display: none !important } }'}</style>
          <div className="no-print mx-auto mb-3 flex max-w-3xl justify-end gap-2">
            <button type="button" className="btn-primary" onClick={() => window.print()}>Simpan PDF / Cetak</button>
            <button type="button" className="btn-primary" onClick={() => downloadDoc(preview.nomor_dokumen)}>Unduh Word</button>
            <button type="button" className="btn-outline bg-white" onClick={() => setPreview(null)}>Tutup</button>
          </div>
          <article className="mx-auto max-w-3xl bg-white p-12 text-[15px] leading-relaxed text-black print:p-0" style={{ fontFamily: "'Times New Roman', serif" }}>
            <header className="flex items-center gap-4 border-b-4 border-double border-black pb-3">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center"><Logo /></div>
              <div className="flex-1 pr-24 text-center">
                <h2 className="text-xl font-bold">LEMBAGA PENDIDIKAN DAN PELATIHAN POLRI</h2>
                <p className="text-sm">Roblox Roleplay</p>
              </div>
            </header>
            <h3 className="mt-6 text-center text-lg font-bold uppercase underline">{preview.judul}</h3>
            <p className="text-center">Nomor: {preview.nomor_dokumen}</p>
            <p className="mt-6 whitespace-pre-wrap">{preview.data.isi}</p>
            {!!preview.data.peserta?.length && (
              <table className="data mt-4 w-full border-collapse text-xs">
                <tbody>
                  {[['No. Registrasi', 'Nama Roblox', 'Pangkat', 'Divisi', 'Status'], ...preview.data.peserta].map((row, i) => (
                    <tr key={i} className={i ? '' : 'font-bold'}>{row.map((c, j) => <td key={j} className="border border-black p-1">{c}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            )}
            <table className="mt-10 w-full break-inside-avoid text-center">
              <tbody>
                <tr>
                  {(preview.data.ttd ?? [[preview.jabatan_penandatangan, preview.nama_penandatangan]]).map(([role, name], i, all) => (
                    <td key={role} className={`align-top ${all.length === 1 && i === 0 ? 'pl-[55%]' : 'w-1/2'}`} align={all.length === 1 ? 'right' : 'center'}>
                      <p>{role}</p>
                      <p className="ttd flex h-20 items-center justify-center text-4xl" style={ttd}>{name.startsWith('..') ? '' : name}</p>
                      {name && <p className="font-bold underline">{name}</p>}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
            <p className="mt-10 border-t border-neutral-300 pt-2 text-center text-[10px] text-neutral-500">Dokumen untuk keperluan Roblox Roleplay, bukan dokumen resmi Kepolisian Negara Republik Indonesia.</p>
          </article>
        </div>,
        document.body,
      )}
    </div>
  )
}
