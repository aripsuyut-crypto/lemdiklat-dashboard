import ExcelJS from 'exceljs'
import { supabase } from '@/lib/supabase'
import { fetchApplicants, fetchBatches, type ApplicantRow } from '@/services/applicants'
import { fetchPhase1Questions, fetchPhase1Results } from '@/services/phase1'
import { fetchPhase2Questions, fetchPhase2Results, PHASE2_STATUSES } from '@/services/phase2'

const WARNA = {
  merah: 'FFA61924',
  hitam: 'FF151515',
  emas: 'FFC9A34A',
  putih: 'FFFFFFFF',
  abuTeks: 'FF6B6B6B',
  zebra: 'FFF8F6F0',
  garis: 'FFD9D2BF',
  hijauTeks: 'FF1B7F3B',
  hijauMuda: 'FFE8F5E9',
  merahTeks: 'FFA61924',
  merahMuda: 'FFFBE9EA',
  kuning: 'FFFFF4D6',
  kuningTeks: 'FF8A6100',
}

const solid = (argb: string): ExcelJS.Fill => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } })
const kotak = (): Partial<ExcelJS.Borders> => {
  const sisi = { style: 'thin' as const, color: { argb: WARNA.garis } }
  return { top: sisi, left: sisi, bottom: sisi, right: sisi }
}
const waktu = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }) : '-'
const tanggalCetak = () =>
  new Date().toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Jakarta' }) + ' WIB'

/** Judul di atas setiap lembar: kop organisasi, nama laporan, dan keterangan. */
function kop(ws: ExcelJS.Worksheet, kolomAkhir: number, judul: string, keterangan: string) {
  ws.mergeCells(1, 1, 1, kolomAkhir)
  const a = ws.getCell(1, 1)
  a.value = 'LEMDIKLAT POLRI'
  a.font = { name: 'Calibri', size: 16, bold: true, color: { argb: WARNA.emas } }
  a.fill = solid(WARNA.hitam)
  a.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 }
  ws.getRow(1).height = 32

  ws.mergeCells(2, 1, 2, kolomAkhir)
  const b = ws.getCell(2, 1)
  b.value = judul
  b.font = { name: 'Calibri', size: 13, bold: true, color: { argb: WARNA.hitam } }
  b.fill = solid(WARNA.emas)
  b.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 }
  ws.getRow(2).height = 24

  ws.mergeCells(3, 1, 3, kolomAkhir)
  const c = ws.getCell(3, 1)
  c.value = keterangan
  c.font = { name: 'Calibri', size: 10, italic: true, color: { argb: WARNA.abuTeks } }
  c.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 }
  ws.getRow(3).height = 20
}

/** Baris judul kolom pada baris 5. */
function header(ws: ExcelJS.Worksheet, judulKolom: string[], baris = 5) {
  const row = ws.getRow(baris)
  judulKolom.forEach((t, i) => {
    const sel = row.getCell(i + 1)
    sel.value = t
    sel.font = { name: 'Calibri', size: 10, bold: true, color: { argb: WARNA.putih } }
    sel.fill = solid(WARNA.merah)
    sel.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
    sel.border = kotak()
  })
  row.height = 32
}

/** Gaya baris data: selang-seling warna, garis tipis, dan rata tengah untuk kolom angka. */
function barisData(ws: ExcelJS.Worksheet, baris: number, kolomAkhir: number, index: number) {
  const row = ws.getRow(baris)
  row.height = 20
  for (let k = 1; k <= kolomAkhir; k++) {
    const c = row.getCell(k)
    c.font = { name: 'Calibri', size: 10, color: { argb: WARNA.hitam } }
    c.border = kotak()
    c.alignment = { vertical: 'middle', horizontal: k <= 2 ? 'center' : 'left', wrapText: true }
    if (index % 2 === 1) c.fill = solid(WARNA.zebra)
  }
}

function lebarKolom(ws: ExcelJS.Worksheet, lebar: number[]) {
  lebar.forEach((w, i) => (ws.getColumn(i + 1).width = w))
}

function halamanCetak(ws: ExcelJS.Worksheet) {
  ws.pageSetup = { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
  ws.headerFooter = { oddFooter: '&L&8LEMDIKLAT POLRI · Dokumen internal&R&8Halaman &P dari &N' }
}

/** Lembar ringkasan dengan pasangan label dan nilai. */
function ringkasan(ws: ExcelJS.Worksheet, pasangan: [string, string | number][]) {
  lebarKolom(ws, [34, 30])
  const judulRow = ws.getRow(5)
  ;['Keterangan', 'Nilai'].forEach((t, i) => {
    const c = judulRow.getCell(i + 1)
    c.value = t
    c.font = { bold: true, color: { argb: WARNA.putih }, size: 10 }
    c.fill = solid(WARNA.merah)
    c.border = kotak()
  })
  pasangan.forEach(([label, nilai], i) => {
    const row = ws.getRow(6 + i)
    row.height = 22
    const a = row.getCell(1)
    const b = row.getCell(2)
    a.value = label
    b.value = nilai
    a.font = { size: 10, color: { argb: WARNA.hitam } }
    b.font = { size: 11, bold: true, color: { argb: WARNA.hitam } }
    b.alignment = { horizontal: 'right' }
    ;[a, b].forEach((c) => {
      c.border = kotak()
      if (i % 2 === 1) c.fill = solid(WARNA.zebra)
    })
  })
}

async function unduh(wb: ExcelJS.Workbook, namaFile: string) {
  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = namaFile
  a.click()
  URL.revokeObjectURL(url)
}

const tanggalFile = () => new Date().toISOString().slice(0, 10)

async function passingDefault(kolom: 'default_passing_phase1' | 'default_passing_phase2', fallback: number): Promise<number> {
  const { data } = await supabase.from('organization_settings').select(kolom).eq('id', 1).maybeSingle()
  return Number((data as Record<string, number> | null)?.[kolom] ?? fallback)
}

/* ============================ EXCEL PHASE 1 ============================ */

export async function exportPhase1Excel(batchId: string | null) {
  const [semua, hasil, soal, gelombang, batasDefault] = await Promise.all([
    fetchApplicants(),
    fetchPhase1Results(),
    fetchPhase1Questions(),
    fetchBatches(),
    passingDefault('default_passing_phase1', 70),
  ])
  const { data: skorRows, error } = await supabase.from('phase1_scores').select('applicant_id, question_id, skor')
  if (error) throw new Error(error.message)

  const namaGelombang = (id: string) => gelombang.find((g) => g.id === id)?.name ?? '-'
  const batas = (id: string) => gelombang.find((g) => g.id === id)?.passing_phase1 ?? batasDefault
  const hasilMap = new Map(hasil.map((h) => [h.applicant_id, h]))
  const skorMap = new Map<string, Map<string, number>>()
  for (const r of (skorRows ?? []) as { applicant_id: string; question_id: string; skor: number }[]) {
    if (!skorMap.has(r.applicant_id)) skorMap.set(r.applicant_id, new Map())
    skorMap.get(r.applicant_id)!.set(r.question_id, r.skor)
  }

  let peserta: ApplicantRow[] = semua.filter((a) => a.phase1_submitted_at)
  if (batchId) peserta = peserta.filter((a) => a.batch_id === batchId)
  const baris = peserta
    .map((a) => ({ a, nilai: Number(hasilMap.get(a.id)?.nilai ?? 0), dinilai: hasilMap.get(a.id)?.jumlah_dinilai ?? 0 }))
    .sort((x, y) => y.nilai - x.nilai || x.a.nama_roblox.localeCompare(y.a.nama_roblox))

  const dinilai = baris.filter((b) => b.dinilai > 0)
  const nilaiList = dinilai.map((b) => b.nilai)
  const rata = nilaiList.length ? nilaiList.reduce((s, n) => s + n, 0) / nilaiList.length : 0
  const lolos = baris.filter((b) => b.dinilai > 0 && b.nilai >= batas(b.a.batch_id)).length
  const judulGelombang = batchId ? namaGelombang(batchId) : 'Semua gelombang'
  const keterangan = `${judulGelombang}  ·  Dicetak ${tanggalCetak()}`

  const wb = new ExcelJS.Workbook()
  wb.creator = 'LEMDIKLAT POLRI'
  wb.created = new Date()

  // Tab pertama: identitas peserta dan nilai
  const ws = wb.addWorksheet('Nilai PHASE 1', { views: [{ state: 'frozen', ySplit: 5, showGridLines: false }] })
  // Tab kedua: ringkasan
  const wsRingkas = wb.addWorksheet('Ringkasan', { views: [{ showGridLines: false }] })
  kop(wsRingkas, 2, 'REKAP HASIL TES TERTULIS PHASE 1', keterangan)
  ringkasan(wsRingkas, [
    ['Gelombang', judulGelombang],
    ['Total peserta mengirim jawaban', baris.length],
    ['Sudah dinilai lengkap', dinilai.length],
    ['Lolos (nilai di atas batas)', lolos],
    ['Tidak lolos', dinilai.length - lolos],
    ['Rata-rata nilai', Number(rata.toFixed(2))],
    ['Nilai tertinggi', nilaiList.length ? Math.max(...nilaiList) : '-'],
    ['Nilai terendah', nilaiList.length ? Math.min(...nilaiList) : '-'],
    ['Batas kelulusan (default)', batasDefault],
  ])
  halamanCetak(wsRingkas)

  // Lembar 2: nilai per peserta
  const kolom = ['No', 'No. Registrasi', 'Nama Roblox', 'Pangkat', 'Divisi / Satuan', 'Gelombang', 'Nilai (0–100)', 'Peringkat', 'Soal Dinilai', 'Status Kelulusan', 'KKM (0–100)']
  kop(ws, kolom.length, 'NILAI TES TERTULIS PHASE 1', keterangan)
  header(ws, kolom)
  lebarKolom(ws, [6, 22, 22, 14, 24, 22, 14, 12, 14, 28, 12])
  baris.forEach((b, i) => {
    const r = 6 + i
    const batasPeserta = batas(b.a.batch_id)
    const sudahNilai = b.dinilai > 0
    const lulus = sudahNilai && b.nilai >= batasPeserta
    ws.getRow(r).values = [
      i + 1,
      b.a.registration_number,
      b.a.nama_roblox,
      b.a.pangkat,
      b.a.divisi,
      namaGelombang(b.a.batch_id),
      sudahNilai ? b.nilai : null,
      sudahNilai ? i + 1 : null,
      `${b.dinilai} / ${soal.length}`,
      !sudahNilai ? 'Belum dinilai' : lulus ? 'LOLOS' : 'TIDAK LOLOS',
      batasPeserta,
    ]
    barisData(ws, r, kolom.length, i)
    ws.getCell(r, 7).numFmt = '0.00'
    ws.getCell(r, 7).font = { bold: true, size: 11, color: { argb: lulus ? WARNA.hijauTeks : sudahNilai ? WARNA.merahTeks : WARNA.hitam } }
    const sel = ws.getCell(r, 10)
    if (!sudahNilai) {
      sel.font = { size: 10, color: { argb: WARNA.abuTeks } }
    } else if (lulus) {
      sel.fill = solid(WARNA.hijauMuda)
      sel.font = { bold: true, size: 10, color: { argb: WARNA.hijauTeks } }
    } else {
      sel.fill = solid(WARNA.merahMuda)
      sel.font = { bold: true, size: 10, color: { argb: WARNA.merahTeks } }
    }
  })
  if (baris.length) ws.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5 + baris.length, column: kolom.length } }
  halamanCetak(ws)

  // Lembar 3: skor per soal, dengan total rumus
  const wsSkor = wb.addWorksheet('Skor per Soal', { views: [{ state: 'frozen', xSplit: 3, ySplit: 5, showGridLines: false }] })
  const kolomSkor = ['No', 'No. Registrasi', 'Nama Roblox', ...soal.map((q) => `Soal ${q.nomor}`), 'Total (0–100)']
  kop(wsSkor, kolomSkor.length, 'SKOR PER SOAL TES TERTULIS PHASE 1', `${keterangan}  ·  Skala 0–4 per soal`)
  header(wsSkor, kolomSkor)
  lebarKolom(wsSkor, [6, 22, 22, ...soal.map(() => 8), 14])
  const kolomTotal = kolomSkor.length
  const hurufKolom = (n: number) => {
    let s = ''
    let k = n
    while (k > 0) {
      const m = (k - 1) % 26
      s = String.fromCharCode(65 + m) + s
      k = Math.floor((k - 1) / 26)
    }
    return s
  }
  baris.forEach((b, i) => {
    const r = 6 + i
    const nilaiSoal = soal.map((q) => skorMap.get(b.a.id)?.get(q.id) ?? null)
    const awal = hurufKolom(4)
    const akhir = hurufKolom(3 + soal.length)
    wsSkor.getRow(r).values = [i + 1, b.a.registration_number, b.a.nama_roblox, ...nilaiSoal]
    wsSkor.getCell(r, kolomTotal).value = { formula: `SUM(${awal}${r}:${akhir}${r})` }
    barisData(wsSkor, r, kolomTotal, i)
    for (let k = 4; k <= kolomTotal; k++) wsSkor.getCell(r, k).alignment = { horizontal: 'center', vertical: 'middle' }
    wsSkor.getCell(r, kolomTotal).font = { bold: true, size: 10, color: { argb: WARNA.hitam } }
  })
  if (baris.length) wsSkor.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5 + baris.length, column: kolomTotal } }
  halamanCetak(wsSkor)

  // Lembar 4: daftar soal
  const wsSoal = wb.addWorksheet('Daftar Soal', { views: [{ showGridLines: false }] })
  kop(wsSoal, 3, 'DAFTAR SOAL TES TERTULIS PHASE 1', keterangan)
  header(wsSoal, ['No', 'Bagian', 'Pertanyaan'])
  lebarKolom(wsSoal, [6, 36, 90])
  soal.forEach((q, i) => {
    const r = 6 + i
    wsSoal.getRow(r).values = [q.nomor, q.bagian, q.pertanyaan]
    barisData(wsSoal, r, 3, i)
    wsSoal.getRow(r).height = 30
  })
  halamanCetak(wsSoal)

  await unduh(wb, `Hasil_PHASE_1_${tanggalFile()}.xlsx`)
}

/* ============================ EXCEL PHASE 2 ============================ */

const KATEGORI_STYLE: Record<string, { fill: string; font: string }> = {
  'SANGAT DIREKOMENDASIKAN': { fill: WARNA.hijauMuda, font: WARNA.hijauTeks },
  DIREKOMENDASIKAN: { fill: WARNA.hijauMuda, font: WARNA.hijauTeks },
  DIPERTIMBANGKAN: { fill: WARNA.kuning, font: WARNA.kuningTeks },
  'TIDAK DIREKOMENDASIKAN': { fill: WARNA.merahMuda, font: WARNA.merahTeks },
}

export async function exportPhase2Excel(batchId: string | null) {
  const [semua, hasil, soal, gelombang, batasDefault] = await Promise.all([
    fetchApplicants(),
    fetchPhase2Results(),
    fetchPhase2Questions(),
    supabase
      .from('recruitment_batches')
      .select('id, name, passing_phase1, passing_phase2')
      .then((r) => (r.data ?? []) as { id: string; name: string; passing_phase1: number | null; passing_phase2: number | null }[]),
    passingDefault('default_passing_phase2', 70),
  ])
  const [{ data: ivRows, error: e1 }, { data: skorRows, error: e2 }] = await Promise.all([
    supabase
      .from('interview_schedules')
      .select('applicant_id, dijadwalkan_pada, media, status, rekomendasi')
      .order('dijadwalkan_pada', { ascending: false }),
    supabase.from('phase2_scores').select('applicant_id, question_id, skor'),
  ])
  if (e1) throw new Error(e1.message)
  if (e2) throw new Error(e2.message)

  const namaGelombang = (id: string) => gelombang.find((g) => g.id === id)?.name ?? '-'
  const hasilMap = new Map(hasil.map((h) => [h.applicant_id, h]))
  const batasP2 = (id: string) => gelombang.find((g) => g.id === id)?.passing_phase2 ?? batasDefault
  const ivMap = new Map<string, { dijadwalkan_pada: string; media: string; status: string; rekomendasi: string | null }>()
  for (const iv of (ivRows ?? []) as { applicant_id: string; dijadwalkan_pada: string; media: string; status: string; rekomendasi: string | null }[]) {
    const ada = ivMap.get(iv.applicant_id)
    if (!ada || (iv.status === 'SELESAI' && ada.status !== 'SELESAI')) ivMap.set(iv.applicant_id, iv)
  }
  const skorMap = new Map<string, Map<string, number>>()
  for (const r of (skorRows ?? []) as { applicant_id: string; question_id: string; skor: number }[]) {
    if (!skorMap.has(r.applicant_id)) skorMap.set(r.applicant_id, new Map())
    skorMap.get(r.applicant_id)!.set(r.question_id, r.skor)
  }

  let peserta: ApplicantRow[] = semua.filter((a) => (PHASE2_STATUSES as string[]).includes(a.status) || ivMap.has(a.id))
  if (batchId) peserta = peserta.filter((a) => a.batch_id === batchId)
  const baris = peserta
    .map((a) => {
      const h = hasilMap.get(a.id)
      return { a, nilai: Number(h?.nilai ?? 0), total: Number(h?.total_skor ?? 0), dinilai: h?.jumlah_dinilai ?? 0, kategori: h?.kategori ?? '-', iv: ivMap.get(a.id) }
    })
    .sort((x, y) => y.nilai - x.nilai || x.a.nama_roblox.localeCompare(y.a.nama_roblox))

  const bernilai = baris.filter((b) => b.dinilai > 0)
  const nilaiList = bernilai.map((b) => b.nilai)
  const rata = nilaiList.length ? nilaiList.reduce((s, n) => s + n, 0) / nilaiList.length : 0
  const jumlahKategori = (k: string) => baris.filter((b) => b.kategori === k).length
  const judulGelombang = batchId ? namaGelombang(batchId) : 'Semua gelombang'
  const keterangan = `${judulGelombang}  ·  Dicetak ${tanggalCetak()}`

  const wb = new ExcelJS.Workbook()
  wb.creator = 'LEMDIKLAT POLRI'
  wb.created = new Date()

  // Tab pertama: identitas peserta dan nilai
  const ws = wb.addWorksheet('Nilai PHASE 2', { views: [{ state: 'frozen', ySplit: 5, showGridLines: false }] })
  // Tab kedua: ringkasan
  const wsRingkas = wb.addWorksheet('Ringkasan', { views: [{ showGridLines: false }] })
  kop(wsRingkas, 2, 'REKAP HASIL WAWANCARA PHASE 2', keterangan)
  ringkasan(wsRingkas, [
    ['Gelombang', judulGelombang],
    ['Total peserta wawancara', baris.length],
    ['Sudah dinilai lengkap', bernilai.length],
    ['Rata-rata nilai (0–100)', Number(rata.toFixed(2))],
    ['Nilai tertinggi', nilaiList.length ? Math.max(...nilaiList) : '-'],
    ['Nilai terendah', nilaiList.length ? Math.min(...nilaiList) : '-'],
    ['Sangat direkomendasikan', jumlahKategori('SANGAT DIREKOMENDASIKAN')],
    ['Direkomendasikan', jumlahKategori('DIREKOMENDASIKAN')],
    ['Dipertimbangkan', jumlahKategori('DIPERTIMBANGKAN')],
    ['Tidak direkomendasikan', jumlahKategori('TIDAK DIREKOMENDASIKAN')],
    ['Batas kelulusan (default)', batasDefault],
  ])
  halamanCetak(wsRingkas)

  // Lembar 2: nilai per peserta
  const kolom = ['No', 'No. Registrasi', 'Nama Roblox', 'Pangkat', 'Divisi / Satuan', 'Gelombang', 'Jadwal Wawancara', 'Total Skor (0–75)', 'Nilai (0–100)', 'Peringkat', 'Kategori', 'Rekomendasi Panitia', 'Status', 'KKM (0–100)']
  kop(ws, kolom.length, 'NILAI WAWANCARA PHASE 2', keterangan)
  header(ws, kolom)
  lebarKolom(ws, [6, 22, 22, 14, 24, 22, 22, 13, 13, 11, 26, 26, 22, 12])
  baris.forEach((b, i) => {
    const r = 6 + i
    ws.getRow(r).values = [
      i + 1,
      b.a.registration_number,
      b.a.nama_roblox,
      b.a.pangkat,
      b.a.divisi,
      namaGelombang(b.a.batch_id),
      b.iv ? waktu(b.iv.dijadwalkan_pada) : '-',
      b.dinilai > 0 ? b.total : null,
      b.dinilai > 0 ? b.nilai : null,
      b.dinilai > 0 ? i + 1 : null,
      b.kategori,
      b.iv?.rekomendasi ?? '-',
      b.a.status,
      batasP2(b.a.batch_id),
    ]
    barisData(ws, r, kolom.length, i)
    ws.getCell(r, 9).numFmt = '0.00'
    ws.getCell(r, 9).font = { bold: true, size: 11, color: { argb: WARNA.hitam } }
    const gaya = KATEGORI_STYLE[b.kategori]
    if (gaya) {
      const sel = ws.getCell(r, 11)
      sel.fill = solid(gaya.fill)
      sel.font = { bold: true, size: 10, color: { argb: gaya.font } }
    }
  })
  if (baris.length) ws.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5 + baris.length, column: kolom.length } }
  halamanCetak(ws)

  // Lembar 3: skor per pertanyaan dengan total rumus
  const wsSkor = wb.addWorksheet('Skor per Pertanyaan', { views: [{ state: 'frozen', xSplit: 3, ySplit: 5, showGridLines: false }] })
  const kolomSkor = ['No', 'No. Registrasi', 'Nama Roblox', ...soal.map((q) => `T${q.nomor}`), 'Total (0–75)']
  kop(wsSkor, kolomSkor.length, 'SKOR PER PERTANYAAN WAWANCARA PHASE 2', `${keterangan}  ·  Skala 0–5 per pertanyaan`)
  header(wsSkor, kolomSkor)
  lebarKolom(wsSkor, [6, 22, 22, ...soal.map(() => 8), 13])
  const kolomTotal = kolomSkor.length
  const huruf = (n: number) => {
    let s = ''
    let k = n
    while (k > 0) {
      const m = (k - 1) % 26
      s = String.fromCharCode(65 + m) + s
      k = Math.floor((k - 1) / 26)
    }
    return s
  }
  baris.forEach((b, i) => {
    const r = 6 + i
    const nilaiSoal = soal.map((q) => skorMap.get(b.a.id)?.get(q.id) ?? null)
    wsSkor.getRow(r).values = [i + 1, b.a.registration_number, b.a.nama_roblox, ...nilaiSoal]
    wsSkor.getCell(r, kolomTotal).value = { formula: `SUM(${huruf(4)}${r}:${huruf(3 + soal.length)}${r})` }
    barisData(wsSkor, r, kolomTotal, i)
    for (let k = 4; k <= kolomTotal; k++) wsSkor.getCell(r, k).alignment = { horizontal: 'center', vertical: 'middle' }
    wsSkor.getCell(r, kolomTotal).font = { bold: true, size: 10, color: { argb: WARNA.hitam } }
  })
  if (baris.length) wsSkor.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5 + baris.length, column: kolomTotal } }
  halamanCetak(wsSkor)

  // Lembar 4: daftar pertanyaan
  const wsSoal = wb.addWorksheet('Daftar Pertanyaan', { views: [{ showGridLines: false }] })
  kop(wsSoal, 2, 'DAFTAR PERTANYAAN WAWANCARA PHASE 2', keterangan)
  header(wsSoal, ['No', 'Pertanyaan'])
  lebarKolom(wsSoal, [6, 110])
  soal.forEach((q, i) => {
    const r = 6 + i
    wsSoal.getRow(r).values = [q.nomor, q.pertanyaan]
    barisData(wsSoal, r, 2, i)
    wsSoal.getRow(r).height = 28
  })
  halamanCetak(wsSoal)

  await unduh(wb, `Hasil_PHASE_2_${tanggalFile()}.xlsx`)
}

/* ============================ EXCEL HASIL SELEKSI AKHIR ============================ */

interface HasilRow extends ApplicantRow {
  nilai1: number | null
  nilai2: number | null
  kategori: string | null
  rekomendasi: string | null
  keputusan: string | null
  catatan_keputusan: string
  diputuskan_pada: string | null
}

/** Gabungan data peserta, nilai PHASE 1 dan 2, rekomendasi, dan keputusan akhir. */
async function ambilHasilSeleksi(): Promise<HasilRow[]> {
  const [apps, p1, p2, ivs, decs] = await Promise.all([
    fetchApplicants(),
    supabase.from('phase1_results').select('applicant_id, nilai'),
    supabase.from('phase2_results').select('applicant_id, nilai, kategori'),
    supabase.from('interview_schedules').select('applicant_id, rekomendasi, status, dijadwalkan_pada').order('dijadwalkan_pada', { ascending: false }),
    supabase.from('final_decisions').select('applicant_id, keputusan, catatan, diputuskan_pada').eq('is_current', true),
  ])
  for (const r of [p1, p2, ivs, decs]) {
    if (r.error) throw new Error(r.error.message)
  }

  const p1Map = new Map<string, number>()
  for (const r of (p1.data ?? []) as { applicant_id: string; nilai: number }[]) p1Map.set(r.applicant_id, Number(r.nilai))

  const p2Map = new Map<string, { nilai: number; kategori: string }>()
  for (const r of (p2.data ?? []) as { applicant_id: string; nilai: number; kategori: string }[]) {
    p2Map.set(r.applicant_id, { nilai: Number(r.nilai), kategori: r.kategori })
  }

  const rekMap = new Map<string, string>()
  for (const r of (ivs.data ?? []) as { applicant_id: string; rekomendasi: string | null; status: string }[]) {
    if (r.status === 'SELESAI' && r.rekomendasi && !rekMap.has(r.applicant_id)) rekMap.set(r.applicant_id, r.rekomendasi)
  }

  const decMap = new Map<string, { keputusan: string; catatan: string; diputuskan_pada: string }>()
  for (const r of (decs.data ?? []) as { applicant_id: string; keputusan: string; catatan: string; diputuskan_pada: string }[]) {
    decMap.set(r.applicant_id, r)
  }

  return apps.map((a) => {
    const d = decMap.get(a.id)
    const q = p2Map.get(a.id)
    return {
      ...a,
      nilai1: p1Map.get(a.id) ?? null,
      nilai2: q?.nilai ?? null,
      kategori: q?.kategori ?? null,
      rekomendasi: rekMap.get(a.id) ?? null,
      keputusan: d?.keputusan ?? null,
      catatan_keputusan: d?.catatan ?? '',
      diputuskan_pada: d?.diputuskan_pada ?? null,
    }
  })
}

export async function exportHasilSeleksiExcel(batchId: string | null) {
  const [semua, gelombang, batasDefault] = await Promise.all([
    ambilHasilSeleksi(),
    supabase
      .from('recruitment_batches')
      .select('id, name, passing_phase1')
      .then((r) => (r.data ?? []) as { id: string; name: string; passing_phase1: number | null }[]),
    passingDefault('default_passing_phase1', 70),
  ])

  const namaGelombang = (id: string) => gelombang.find((g) => g.id === id)?.name ?? '-'
  const batas = (id: string) => gelombang.find((g) => g.id === id)?.passing_phase1 ?? batasDefault

  let rows = batchId ? semua.filter((r) => r.batch_id === batchId) : semua.slice()
  rows.sort((a, b) => (b.nilai2 ?? -1) - (a.nilai2 ?? -1) || a.nama_roblox.localeCompare(b.nama_roblox))

  const jumlah = (status: string) => rows.filter((r) => r.status === status).length
  const diterima = jumlah('DITERIMA')
  const tidakDiterima = jumlah('TIDAK DITERIMA')
  const tidakLolosP1 = jumlah('TIDAK LOLOS PHASE 1')
  const menunggu = rows.filter((r) => ['MENUNGGU WAWANCARA', 'SUDAH DIWAWANCARAI', 'MENUNGGU KEPUTUSAN'].includes(r.status)).length
  const judulGelombang = batchId ? namaGelombang(batchId) : 'Semua gelombang'
  const keterangan = `${judulGelombang}  ·  Dicetak ${tanggalCetak()}`

  const wb = new ExcelJS.Workbook()
  wb.creator = 'LEMDIKLAT POLRI'
  wb.created = new Date()

  // Tab pertama: daftar hasil seleksi
  const ws = wb.addWorksheet('Hasil Seleksi', { views: [{ state: 'frozen', ySplit: 5, showGridLines: false }] })
  const kolom = [
    'No', 'No. Registrasi', 'Nama Roblox', 'Pangkat', 'Divisi / Satuan', 'Gelombang',
    'Nilai PHASE 1', 'KKM PHASE 1', 'Nilai PHASE 2', 'Kategori PHASE 2', 'Rekomendasi Wawancara',
    'Keputusan Akhir', 'Tanggal Keputusan', 'Catatan Keputusan',
  ]
  kop(ws, kolom.length, 'HASIL SELEKSI AKHIR', keterangan)
  header(ws, kolom)
  lebarKolom(ws, [6, 22, 22, 14, 24, 22, 13, 12, 13, 26, 26, 18, 20, 40])

  rows.forEach((r, i) => {
    const row = 6 + i
    const keputusan = r.keputusan ?? (r.status === 'DITERIMA' || r.status === 'TIDAK DITERIMA' ? r.status : 'Belum diputuskan')
    ws.getRow(row).values = [
      i + 1,
      r.registration_number,
      r.nama_roblox,
      r.pangkat,
      r.divisi,
      namaGelombang(r.batch_id),
      r.nilai1 ?? null,
      batas(r.batch_id),
      r.nilai2 ?? null,
      r.kategori ?? '-',
      r.rekomendasi ?? '-',
      keputusan,
      r.diputuskan_pada ? waktu(r.diputuskan_pada) : '-',
      r.catatan_keputusan || '-',
    ]
    barisData(ws, row, kolom.length, i)
    ws.getCell(row, 7).numFmt = '0.00'
    ws.getCell(row, 9).numFmt = '0.00'
    const sel = ws.getCell(row, 12)
    if (keputusan === 'DITERIMA') {
      sel.fill = solid(WARNA.hijauMuda)
      sel.font = { bold: true, size: 10, color: { argb: WARNA.hijauTeks } }
    } else if (keputusan === 'TIDAK DITERIMA') {
      sel.fill = solid(WARNA.merahMuda)
      sel.font = { bold: true, size: 10, color: { argb: WARNA.merahTeks } }
    } else {
      sel.font = { size: 10, color: { argb: WARNA.abuTeks } }
    }
  })
  if (rows.length) ws.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5 + rows.length, column: kolom.length } }
  halamanCetak(ws)

  // Tab kedua: ringkasan
  const wsRingkas = wb.addWorksheet('Ringkasan', { views: [{ showGridLines: false }] })
  kop(wsRingkas, 2, 'REKAP HASIL SELEKSI AKHIR', keterangan)
  ringkasan(wsRingkas, [
    ['Gelombang', judulGelombang],
    ['Total peserta', rows.length],
    ['Diterima', diterima],
    ['Tidak diterima', tidakDiterima],
    ['Menunggu keputusan / wawancara', menunggu],
    ['Tidak lolos PHASE 1', tidakLolosP1],
    ['Tingkat penerimaan', rows.length ? `${Math.round((diterima / rows.length) * 100)}%` : '-'],
  ])
  halamanCetak(wsRingkas)

  await unduh(wb, `Hasil_Seleksi_${tanggalFile()}.xlsx`)
}
