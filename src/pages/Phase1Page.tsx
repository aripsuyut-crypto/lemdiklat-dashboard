import { ResetTahap } from '@/components/ui/ResetTahap'
import { useEffect, useMemo, useState } from 'react'
import { Check, RotateCcw, Search, Ban } from 'lucide-react'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { Drawer } from '@/components/ui/Drawer'
import { Pagination } from '@/components/ui/Pagination'
import { Skeleton } from '@/components/ui/Loader'
import { errorMessage } from '@/lib/errors'
import { cn } from '@/lib/utils'
import {
  fetchApplicants,
  fetchBatches,
  formatDateTime,
  setApplicantStatus,
  unlockPhase1,
  type ApplicantRow,
  type BatchOption,
} from '@/services/applicants'
import {
  fetchApplicantAnswers,
  fetchApplicantPhase1Scores,
  fetchPhase1Questions,
  fetchPhase1Results,
  savePhase1Score,
  type Phase1Question,
  type Phase1Result,
  type Phase1Score,
} from '@/services/phase1'

const DEFAULT_PASSING = 70
const PAGE_SIZE = 10
const STATUS_FILTERS = ['MENUNGGU PENILAIAN PHASE 1', 'LOLOS PHASE 1', 'TIDAK LOLOS PHASE 1']

export function Phase1Page() {
  const [applicants, setApplicants] = useState<ApplicantRow[]>([])
  const [results, setResults] = useState<Record<string, Phase1Result>>({})
  const [questions, setQuestions] = useState<Phase1Question[]>([])
  const [batches, setBatches] = useState<BatchOption[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [batchFilter, setBatchFilter] = useState('')
  const [page, setPage] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const [apps, res, qs, bs] = await Promise.all([
        fetchApplicants(),
        fetchPhase1Results(),
        fetchPhase1Questions(),
        fetchBatches(),
      ])
      // Hanya peserta yang sudah mengirim jawaban PHASE 1
      setApplicants(apps.filter((a) => a.phase1_submitted_at))
      setResults(Object.fromEntries(res.map((r) => [r.applicant_id, r])))
      setQuestions(qs)
      setBatches(bs)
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
      if (batchFilter && a.batch_id !== batchFilter) return false
      return true
    })
  }, [applicants, search, statusFilter, batchFilter])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageItems = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)
  const selected = applicants.find((a) => a.id === selectedId) ?? null

  const isScored = (id: string) => (results[id]?.jumlah_dinilai ?? 0) >= questions.length && questions.length > 0
  const stats = {
    mengerjakan: applicants.length,
    dinilai: applicants.filter((a) => isScored(a.id)).length,
    lolos: applicants.filter((a) => a.status === 'LOLOS PHASE 1').length,
    tidakLolos: applicants.filter((a) => a.status === 'TIDAK LOLOS PHASE 1').length,
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold">Penilaian PHASE 1</h2>
        <p className="text-sm text-neutral-500">Baca jawaban peserta, beri nilai 0 sampai 4 per soal, lalu tetapkan kelulusan.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Sudah Mengerjakan" value={stats.mengerjakan} />
        <StatCard label="Sudah Dinilai Lengkap" value={stats.dinilai} />
        <StatCard label="Lolos PHASE 1" value={stats.lolos} />
        <StatCard label="Tidak Lolos" value={stats.tidakLolos} />
      </div>

      <div className="card p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_200px_220px]">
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
            {STATUS_FILTERS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select className="input-base" value={batchFilter} onChange={(e) => { setBatchFilter(e.target.value); setPage(0) }}>
            <option value="">Semua gelombang</option>
            {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="space-y-3 p-6">
            <Skeleton className="h-10 w-full" />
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
            Belum ada peserta yang mengirim jawaban PHASE 1 sesuai filter.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-hitam text-[11px] uppercase tracking-wider text-emas">
                  <tr>
                    <th className="px-4 py-3">No. Registrasi</th>
                    <th className="px-4 py-3">Nama Roblox</th>
                    <th className="px-4 py-3">Divisi</th>
                    <th className="px-4 py-3">Dikirim</th>
                    <th className="px-4 py-3 text-center">Nilai</th>
                    <th className="px-4 py-3 text-center">Dinilai</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((a) => {
                    const r = results[a.id]
                    return (
                      <tr
                        key={a.id}
                        onClick={() => setSelectedId(a.id)}
                        className="cursor-pointer border-t border-neutral-100 transition duration-150 hover:bg-emas/10"
                      >
                        <td className="px-4 py-3 font-mono text-xs">{a.registration_number}</td>
                        <td className="px-4 py-3 font-semibold">{a.nama_roblox}</td>
                        <td className="px-4 py-3 text-neutral-600">{a.divisi}</td>
                        <td className="px-4 py-3 text-neutral-600">{formatDateTime(a.phase1_submitted_at)}</td>
                        <td className="px-4 py-3 text-center font-display font-bold">{r ? Number(r.nilai) : 0}</td>
                        <td className="px-4 py-3 text-center">{r?.jumlah_dinilai ?? 0}/{questions.length}</td>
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
          <Phase1Detail
            key={selected.id}
            applicant={selected}
            questions={questions}
            passing={batches.find((b) => b.id === selected.batch_id)?.passing_phase1 ?? DEFAULT_PASSING}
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

function Phase1Detail({
  applicant,
  questions,
  passing,
  onChanged,
}: {
  applicant: ApplicantRow
  questions: Phase1Question[]
  passing: number
  onChanged: () => void
}) {
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [scores, setScores] = useState<Record<string, Phase1Score>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [action, setAction] = useState<'lolos' | 'tidak' | 'buka' | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    Promise.all([fetchApplicantAnswers(applicant.id), fetchApplicantPhase1Scores(applicant.id)])
      .then(([a, s]) => {
        if (!active) return
        setAnswers(a)
        setScores(s)
      })
      .catch((err) => active && setError(errorMessage(err)))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [applicant.id])

  const total = questions.reduce((sum, q) => sum + (scores[q.id]?.skor ?? 0), 0)
  const maxScore = questions.length * 4 || 100
  const nilai = Math.round((total / maxScore) * 10000) / 100

  async function setScore(qid: string, skor: number, catatan?: string) {
    const prev = scores[qid]
    const note = catatan ?? prev?.catatan ?? ''
    setScores((s) => ({ ...s, [qid]: { skor, catatan: note } }))
    setError(null)
    try {
      await savePhase1Score(applicant.id, qid, skor, note)
      onChanged()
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

  async function runAction() {
    if (!action) return
    if (reason.trim().length < 5) {
      setError('Alasan minimal 5 karakter.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      if (action === 'buka') {
        await unlockPhase1(applicant.id, reason.trim())
      } else {
        await setApplicantStatus(
          applicant.id,
          action === 'lolos' ? 'LOLOS PHASE 1' : 'TIDAK LOLOS PHASE 1',
          reason.trim(),
        )
      }
      setAction(null)
      setReason('')
      onChanged()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <Skeleton className="h-64 w-full" />

  return (
    <div className="space-y-6">
      <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="text-xs uppercase tracking-wider text-neutral-500">Nilai PHASE 1</p>
          <p className="font-display text-3xl font-extrabold">
            {nilai} <span className="text-base text-neutral-400">/ 100</span>
          </p>
          <p className="mt-1 text-xs text-neutral-500">Batas kelulusan: {passing}</p>
        </div>
        <div className="text-right">
          <StatusBadge status={applicant.status} />
          <p className="mt-2 text-xs text-neutral-500">Jawaban {applicant.phase1_locked ? 'terkunci' : 'terbuka'}</p>
        </div>
      </div>

      {error && <p className="rounded-lg bg-merah/5 p-3 text-sm text-merah">{error}</p>}

      <div className="space-y-4">
        {questions.map((q) => (
          <QuestionScoreCard
            key={q.id}
            question={q}
            answer={answers[q.id] ?? ''}
            score={scores[q.id]}
            onScore={(skor) => setScore(q.id, skor)}
            onNote={(text) => scores[q.id] && setScore(q.id, scores[q.id].skor, text)}
          />
        ))}
      </div>

      <div className="card space-y-4 p-5">
        <p className="text-sm font-semibold">Keputusan Kelulusan</p>
        {nilai < passing && (
          <p className="text-xs text-amber-700">Nilai saat ini di bawah batas kelulusan ({passing}).</p>
        )}
        {!action ? (
          <div className="flex flex-wrap gap-3">
            <button className="btn-primary py-2" onClick={() => setAction('lolos')}><Check size={16} /> Tetapkan LOLOS</button>
            <button className="btn-outline py-2" onClick={() => setAction('tidak')}><Ban size={16} /> Tetapkan TIDAK LOLOS</button>
            {applicant.phase1_locked && (
              <button className="btn-outline py-2" onClick={() => setAction('buka')}><RotateCcw size={16} /> Buka kembali jawaban</button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <textarea
              className="input-base min-h-[90px]"
              placeholder="Tulis alasan perubahan (wajib, minimal 5 karakter)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <div className="flex gap-3">
              <button className="btn-primary py-2" disabled={busy} onClick={runAction}>
                {busy ? 'Menyimpan...' : 'Simpan Keputusan'}
              </button>
              <button className="btn-outline py-2" onClick={() => { setAction(null); setReason('') }}>Batal</button>
            </div>
          </div>
        )}
      </div>
      <ResetTahap applicantId={applicant.id} tahap="PHASE_1" onDone={onChanged} />
    </div>
  )
}

function QuestionScoreCard({
  question,
  answer,
  score,
  onScore,
  onNote,
}: {
  question: Phase1Question
  answer: string
  score?: Phase1Score
  onScore: (skor: number) => void
  onNote: (text: string) => void
}) {
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-merah">
            Soal {question.nomor} · {question.bagian}
          </p>
          <p className="mt-1 font-semibold">{question.pertanyaan}</p>
        </div>
      </div>
      <div className="mt-3 whitespace-pre-wrap rounded-lg bg-neutral-50 p-3 text-sm text-neutral-700">
        {answer.trim() || <span className="italic text-neutral-400">Belum dijawab</span>}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {[0, 1, 2, 3, 4].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onScore(n)}
            className={cn(
              'h-9 w-9 rounded-lg border text-sm font-bold transition duration-200 hover:-translate-y-0.5',
              score?.skor === n ? 'border-hitam bg-hitam text-emas' : 'border-neutral-300 hover:border-emas',
            )}
          >
            {n}
          </button>
        ))}
      </div>
      <textarea
        className="input-base mt-3 min-h-[60px] text-xs"
        placeholder="Catatan evaluator (opsional)"
        defaultValue={score?.catatan ?? ''}
        key={`${question.id}-${score?.catatan ?? ''}`}
        onBlur={(e) => {
          if (e.target.value !== (score?.catatan ?? '')) onNote(e.target.value)
        }}
      />
    </div>
  )
}
