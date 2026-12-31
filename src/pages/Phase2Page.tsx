import { ResetTahap } from '@/components/ui/ResetTahap'
import { useEffect, useMemo, useState } from 'react'
import { CalendarPlus, Check, Play, RotateCcw, Search, X } from 'lucide-react'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { Drawer } from '@/components/ui/Drawer'
import { Pagination } from '@/components/ui/Pagination'
import { Skeleton } from '@/components/ui/Loader'
import { errorMessage } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { fetchApplicants, formatDateTime, setApplicantStatus, type ApplicantRow } from '@/services/applicants'
import {
  categoryFor,
  createInterview,
  fetchApplicantPhase2Scores,
  fetchInterviews,
  fetchPhase2Questions,
  fetchPhase2Results,
  finishInterview,
  PHASE2_STATUSES,
  REKOMENDASI_OPTIONS,
  savePhase2Score,
  updateInterviewStatus,
  type Interview,
  type Phase2Question,
  type Phase2Result,
  type Phase2Score,
} from '@/services/phase2'

const PAGE_SIZE = 10

export function Phase2Page() {
  const [applicants, setApplicants] = useState<ApplicantRow[]>([])
  const [results, setResults] = useState<Record<string, Phase2Result>>({})
  const [interviews, setInterviews] = useState<Interview[]>([])
  const [questions, setQuestions] = useState<Phase2Question[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const [apps, res, ivs, qs] = await Promise.all([
        fetchApplicants(PHASE2_STATUSES),
        fetchPhase2Results(),
        fetchInterviews(),
        fetchPhase2Questions(),
      ])
      setApplicants(apps)
      setResults(Object.fromEntries(res.map((r) => [r.applicant_id, r])))
      setInterviews(ivs)
      setQuestions(qs)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return applicants.filter((a) => {
      if (q && !a.nama_roblox.toLowerCase().includes(q) && !a.registration_number.toLowerCase().includes(q)) return false
      if (statusFilter && a.status !== statusFilter) return false
      return true
    })
  }, [applicants, search, statusFilter])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageItems = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)
  const selected = applicants.find((a) => a.id === selectedId) ?? null

  const stats = {
    peserta: applicants.length,
    dijadwalkan: new Set(interviews.filter((i) => i.status === 'DIJADWALKAN' || i.status === 'BERLANGSUNG').map((i) => i.applicant_id)).size,
    selesai: applicants.filter((a) => ['SUDAH DIWAWANCARAI', 'MENUNGGU KEPUTUSAN', 'DITERIMA', 'TIDAK DITERIMA'].includes(a.status)).length,
    direkomendasikan: Object.values(results).filter((r) => r.nilai >= 80).length,
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold">Wawancara PHASE 2</h2>
        <p className="text-sm text-neutral-500">Jadwalkan wawancara, nilai 15 pertanyaan (0 sampai 5), lalu tetapkan rekomendasi.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Peserta PHASE 2" value={stats.peserta} />
        <StatCard label="Wawancara Dijadwalkan" value={stats.dijadwalkan} />
        <StatCard label="Wawancara Selesai" value={stats.selesai} />
        <StatCard label="Direkomendasikan (≥ 80)" value={stats.direkomendasikan} />
      </div>

      <div className="card p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_260px]">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              className="input-base pl-9"
              placeholder="Cari nama Roblox atau nomor registrasi"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0) }}
            />
          </div>
          <select className="input-base" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(0) }}>
            <option value="">Semua status</option>
            {PHASE2_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="space-y-3 p-6">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : error ? (
          <div className="p-6 text-sm text-merah">
            {error}
            <button className="btn-outline ml-4 py-1 text-xs" onClick={load}><RotateCcw size={14} /> Muat ulang</button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-neutral-500">
            Belum ada peserta yang lolos PHASE 1 sesuai filter.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-hitam text-[11px] uppercase tracking-wider text-emas">
                  <tr>
                    <th className="px-4 py-3">No. Registrasi</th>
                    <th className="px-4 py-3">Nama Roblox</th>
                    <th className="px-4 py-3">Jadwal Terakhir</th>
                    <th className="px-4 py-3 text-center">Nilai</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((a) => {
                    const r = results[a.id]
                    const last = interviews.find((i) => i.applicant_id === a.id && i.status !== 'DIBATALKAN')
                    return (
                      <tr
                        key={a.id}
                        onClick={() => setSelectedId(a.id)}
                        className="cursor-pointer border-t border-neutral-100 transition duration-150 hover:bg-emas/10"
                      >
                        <td className="px-4 py-3 font-mono text-xs">{a.registration_number}</td>
                        <td className="px-4 py-3 font-semibold">{a.nama_roblox}</td>
                        <td className="px-4 py-3 text-neutral-600">{last ? formatDateTime(last.dijadwalkan_pada) : '-'}</td>
                        <td className="px-4 py-3 text-center font-display font-bold">{r ? Number(r.nilai) : 0}</td>
                        <td className="px-4 py-3 text-xs text-neutral-600">{r?.kategori ?? '-'}</td>
                        <td className="px-4 py-3"><StatusBadge status={a.status} /></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-4 pb-4">
              <Pagination page={page} pageCount={pageCount} onChange={setPage} />
            </div>
          </>
        )}
      </div>

      <Drawer
        open={!!selected}
        onClose={() => setSelectedId(null)}
        title={selected?.nama_roblox ?? ''}
        subtitle={selected ? `${selected.registration_number} · ${selected.divisi}` : undefined}
      >
        {selected && (
          <Phase2Detail
            key={selected.id}
            applicant={selected}
            questions={questions}
            interviews={interviews.filter((i) => i.applicant_id === selected.id)}
            onChanged={load}
          />
        )}
      </Drawer>
    </div>
  )
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="card p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">{label}</p>
      <p className="mt-2 font-display text-3xl font-extrabold">{value}</p>
    </div>
  )
}

const SCHEDULABLE = ['LOLOS PHASE 1', 'MENUNGGU WAWANCARA']

function Phase2Detail({
  applicant,
  questions,
  interviews,
  onChanged,
}: {
  applicant: ApplicantRow
  questions: Phase2Question[]
  interviews: Interview[]
  onChanged: () => void
}) {
  const sorted = useMemo(
    () => [...interviews].sort((a, b) => new Date(b.dijadwalkan_pada).getTime() - new Date(a.dijadwalkan_pada).getTime()),
    [interviews],
  )
  const active = sorted.find((i) => i.status === 'DIJADWALKAN' || i.status === 'BERLANGSUNG') ?? null

  const [scores, setScores] = useState<Record<string, Phase2Score>>({})
  const [loadingScores, setLoadingScores] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [dateTime, setDateTime] = useState('')
  const [media, setMedia] = useState('Discord')
  const [rekomendasi, setRekomendasi] = useState('')
  const [catatanWawancara, setCatatanWawancara] = useState('')

  useEffect(() => {
    let alive = true
    fetchApplicantPhase2Scores(applicant.id)
      .then((s) => alive && setScores(s))
      .catch((err) => alive && setError(errorMessage(err)))
      .finally(() => alive && setLoadingScores(false))
    return () => {
      alive = false
    }
  }, [applicant.id])

  const maxScore = questions.length * 5 || 75
  const total = questions.reduce((sum, q) => sum + (scores[q.id]?.skor ?? 0), 0)
  const nilai = Math.round((total / maxScore) * 10000) / 100
  const kategori = categoryFor(nilai)

  async function run(action: () => Promise<void>, message: string) {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await action()
      setNotice(message)
      onChanged()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function setScore(qid: string, skor: number, catatan?: string) {
    if (!active) {
      setError('Penilaian hanya dapat dilakukan saat wawancara aktif.')
      return
    }
    const prev = scores[qid]
    const note = catatan ?? prev?.catatan ?? ''
    setScores((s) => ({ ...s, [qid]: { skor, catatan: note } }))
    setError(null)
    try {
      await savePhase2Score(applicant.id, qid, skor, note, active.id)
    } catch (err) {
      setError(errorMessage(err))
      setScores((s) => {
        const next = { ...s }
        if (prev) next[qid] = prev
        else delete next[qid]
        return next
      })
    }
  }

  const canSchedule = SCHEDULABLE.includes(applicant.status) && !active

  return (
    <div className="space-y-6">
      <div className="card grid gap-4 p-5 sm:grid-cols-2">
        <Info label="Nomor Registrasi" value={applicant.registration_number} mono />
        <Info label="Pangkat" value={applicant.pangkat} />
        <Info label="Umur" value={String(applicant.umur)} />
        <Info label="Divisi / Satuan Kerja" value={applicant.divisi} />
        <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-4 border-t border-neutral-100 pt-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-neutral-500">Nilai PHASE 2</p>
            <p className="font-display text-3xl font-extrabold">
              {nilai} <span className="text-base text-neutral-400">/ 100</span>
            </p>
            <p className="text-xs text-emas font-semibold">{kategori}</p>
          </div>
          <StatusBadge status={applicant.status} />
        </div>
      </div>

      {error && <p className="rounded-lg bg-merah/5 p-3 text-sm text-merah">{error}</p>}
      {notice && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}

      <section className="card space-y-4 p-5">
        <p className="text-sm font-semibold">Jadwal Wawancara</p>

        {sorted.length === 0 && <p className="text-sm text-neutral-500">Belum ada jadwal wawancara.</p>}
        <ul className="space-y-2">
          {sorted.map((iv) => (
            <li key={iv.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-neutral-200 p-3 text-sm">
              <div>
                <p className="font-semibold">{formatDateTime(iv.dijadwalkan_pada)} · {iv.media || 'Tanpa media'}</p>
                <p className="text-xs text-neutral-500">{iv.status}{iv.rekomendasi ? ` · ${iv.rekomendasi}` : ''}</p>
              </div>
              {iv.status === 'DIJADWALKAN' && (
                <div className="flex gap-2">
                  <button className="btn-outline py-1 text-xs" disabled={busy} onClick={() => run(() => updateInterviewStatus(iv.id, 'BERLANGSUNG'), 'Wawancara dimulai.')}>
                    <Play size={14} /> Mulai
                  </button>
                  <button className="btn-outline py-1 text-xs" disabled={busy} onClick={() => run(() => updateInterviewStatus(iv.id, 'DIBATALKAN'), 'Jadwal dibatalkan.')}>
                    <X size={14} /> Batalkan
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>

        {canSchedule && (
          <div className="grid gap-3 border-t border-neutral-100 pt-4 sm:grid-cols-[1fr_1fr_auto]">
            <input type="datetime-local" className="input-base" value={dateTime} onChange={(e) => setDateTime(e.target.value)} />
            <input className="input-base" placeholder="Media, contoh: Discord" value={media} onChange={(e) => setMedia(e.target.value)} />
            <button
              className="btn-primary py-2"
              disabled={busy || !dateTime}
              onClick={() =>
                run(
                  () => createInterview(applicant.id, new Date(dateTime).toISOString(), media.trim() || 'Discord'),
                  'Jadwal wawancara dibuat.',
                )
              }
            >
              <CalendarPlus size={16} /> Jadwalkan
            </button>
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold">Penilaian Wawancara (15 pertanyaan)</p>
          {!active && <span className="text-xs text-neutral-500">Aktif saat ada wawancara berjalan</span>}
        </div>
        {loadingScores ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          questions.map((q) => (
            <div key={q.id} className="card p-5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-merah">Pertanyaan {q.nomor}</p>
              <p className="mt-1 font-semibold">{q.pertanyaan}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {[0, 1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    disabled={!active}
                    onClick={() => setScore(q.id, n)}
                    className={cn(
                      'h-9 w-9 rounded-lg border text-sm font-bold transition duration-200 hover:-translate-y-0.5 disabled:pointer-events-none disabled:opacity-50',
                      scores[q.id]?.skor === n ? 'border-hitam bg-hitam text-emas' : 'border-neutral-300 hover:border-emas',
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <input
                className="input-base mt-3 text-xs"
                placeholder="Catatan (opsional)"
                disabled={!active || !scores[q.id]}
                defaultValue={scores[q.id]?.catatan ?? ''}
                key={`${q.id}-${scores[q.id]?.catatan ?? ''}`}
                onBlur={(e) => {
                  if (scores[q.id] && e.target.value !== scores[q.id].catatan) {
                    setScore(q.id, scores[q.id].skor, e.target.value)
                  }
                }}
              />
            </div>
          ))
        )}
      </section>

      {active && (
        <section className="card space-y-4 p-5">
          <p className="text-sm font-semibold">Selesaikan Wawancara</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <select className="input-base" value={rekomendasi || kategori} onChange={(e) => setRekomendasi(e.target.value)}>
              {REKOMENDASI_OPTIONS.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
            </select>
            <input className="input-base" placeholder="Catatan wawancara (opsional)" value={catatanWawancara} onChange={(e) => setCatatanWawancara(e.target.value)} />
          </div>
          <button
            className="btn-primary py-2"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await finishInterview(active.id, rekomendasi || kategori, catatanWawancara.trim())
              }, 'Wawancara diselesaikan dan rekomendasi disimpan.')
            }
          >
            <Check size={16} /> Selesaikan Wawancara
          </button>
        </section>
      )}

      {applicant.status === 'SUDAH DIWAWANCARAI' && (
        <section className="card flex flex-wrap items-center justify-between gap-4 p-5">
          <p className="text-sm text-neutral-600">Wawancara selesai. Lanjutkan peserta ke tahap keputusan akhir.</p>
          <button
            className="btn-outline py-2"
            disabled={busy}
            onClick={() =>
              run(
                () => setApplicantStatus(applicant.id, 'MENUNGGU KEPUTUSAN', 'Wawancara PHASE 2 selesai, menunggu keputusan akhir.'),
                'Peserta menunggu keputusan akhir.',
              )
            }
          >
            Tetapkan Menunggu Keputusan
          </button>
        </section>
      )}
      <ResetTahap applicantId={applicant.id} tahap="PHASE_2" onDone={onChanged} />
    </div>
  )
}

function Info({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wider text-neutral-500">{label}</p>
      <p className={cn('mt-1 text-sm font-semibold', mono && 'font-mono')}>{value}</p>
    </div>
  )
}
