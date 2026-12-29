import { useEffect, useRef, useState, type FormEvent } from 'react'
import { motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, CheckCircle2, ClipboardCheck, Loader2, Lock, LogIn } from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { BRAND } from '@/config/brand'
import { errorMessage } from '@/lib/errors'
import { cn } from '@/lib/utils'
import {
  loadPhase1Form,
  saveAnswer,
  submitPhase1,
  type Phase1Form,
  type Phase1FormQuestion,
} from '@/services/phase1'

const MAX_CHARS = 4000
type SaveState = 'idle' | 'saving' | 'saved' | 'error'
type View = 'test' | 'review' | 'done'

export function PhaseOneTestPage() {
  const [session, setSession] = useState<{ reg: string; code: string; form: Phase1Form } | null>(null)

  if (!session) {
    return <LoginStep onAuthenticated={(reg, code, form) => setSession({ reg, code, form })} />
  }
  return <TestSession key={session.reg} reg={session.reg} code={session.code} form={session.form} />
}

/* ------------------------------ Layout publik ------------------------------ */

function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-neutral-50">
      <header className="flex items-center justify-between border-b border-neutral-200 bg-white px-6 py-3 md:px-12">
        <Logo className="h-11 max-w-[150px]" />
        <p className="hidden text-xs font-semibold tracking-[0.2em] text-merah sm:block">TES PHASE 1</p>
      </header>
      <main className="flex flex-1 justify-center px-4 py-10">
        <div className="w-full max-w-3xl">{children}</div>
      </main>
      <footer className="bg-hitam px-6 py-4 text-center text-[11px] tracking-[0.2em] text-neutral-400">
        {BRAND.systemName}
      </footer>
    </div>
  )
}

/* -------------------------------- Login ------------------------------------ */

function LoginStep({
  onAuthenticated,
}: {
  onAuthenticated: (reg: string, code: string, form: Phase1Form) => void
}) {
  const [reg, setReg] = useState(() => sessionStorage.getItem('peserta_reg') ?? '')
  const [code, setCode] = useState(() => sessionStorage.getItem('peserta_code') ?? '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (loading) return
    const r = reg.trim().toUpperCase()
    const c = code.trim().toUpperCase()
    if (!r || !c) {
      setError('Nomor registrasi dan kode akses wajib diisi.')
      return
    }
    setLoading(true)
    setError(null)
    try {
      const form = await loadPhase1Form(r, c)
      onAuthenticated(r, c, form)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <PageShell>
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="card mx-auto max-w-md p-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-hitam text-emas">
          <ClipboardCheck size={22} />
        </div>
        <h1 className="mt-5 font-display text-2xl font-bold">Masuk Tes PHASE 1</h1>
        <p className="mt-2 text-sm text-neutral-500">
          Masukkan nomor registrasi dan kode akses yang Anda terima saat mendaftar.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="reg" className="mb-1.5 block text-sm font-medium">Nomor Registrasi</label>
            <input id="reg" className="input-base font-mono uppercase" placeholder="LEMDIKLAT-2026-0001" value={reg} onChange={(e) => setReg(e.target.value)} disabled={loading} />
          </div>
          <div>
            <label htmlFor="code" className="mb-1.5 block text-sm font-medium">Kode Akses</label>
            <input id="code" className="input-base font-mono uppercase" placeholder="8 karakter" value={code} onChange={(e) => setCode(e.target.value)} disabled={loading} />
          </div>
          {error && <p className="rounded-lg bg-merah/5 p-3 text-sm text-merah">{error}</p>}
          <button type="submit" disabled={loading} className="btn-primary w-full py-3">
            {loading ? <Loader2 size={18} className="animate-spin" /> : <LogIn size={18} />}
            {loading ? 'Memeriksa...' : 'Masuk'}
          </button>
        </form>
      </motion.div>
    </PageShell>
  )
}

/* ------------------------------ Sesi tes ----------------------------------- */

function TestSession({ reg, code, form }: { reg: string; code: string; form: Phase1Form }) {
  const questions = form.pertanyaan
  const initialAnswers = Object.fromEntries(questions.map((q: Phase1FormQuestion) => [q.id, q.jawaban ?? '']))

  const [answers, setAnswers] = useState<Record<string, string>>(initialAnswers)
  const answersRef = useRef<Record<string, string>>(initialAnswers)
  const savedRef = useRef<Record<string, string>>({ ...initialAnswers })
  const timersRef = useRef<Record<string, number>>({})

  const [index, setIndex] = useState(0)
  const [view, setView] = useState<View>(form.phase1_locked ? 'done' : 'test')
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const current = questions[index]
  const filledCount = questions.filter((q) => (answers[q.id] ?? '').trim() !== '').length
  const progress = questions.length ? Math.round((filledCount / questions.length) * 100) : 0

  // Simpan jawaban satu soal jika berbeda dari versi terakhir yang tersimpan
  async function persist(qid: string): Promise<boolean> {
    const text = answersRef.current[qid] ?? ''
    if (savedRef.current[qid] === text) return true
    setSaveState('saving')
    try {
      await saveAnswer(reg, code, qid, text)
      savedRef.current[qid] = text
      setSaveState('saved')
      return true
    } catch (err) {
      setSaveState('error')
      setErrorMsg(errorMessage(err))
      return false
    }
  }

  function cancelTimer(qid: string) {
    const t = timersRef.current[qid]
    if (t) {
      window.clearTimeout(t)
      delete timersRef.current[qid]
    }
  }

  // Autosave 1,2 detik setelah pengetikan berhenti
  function handleChange(qid: string, text: string) {
    const trimmed = text.slice(0, MAX_CHARS)
    answersRef.current = { ...answersRef.current, [qid]: trimmed }
    setAnswers(answersRef.current)
    setSaveState('idle')
    setErrorMsg(null)
    cancelTimer(qid)
    timersRef.current[qid] = window.setTimeout(() => {
      delete timersRef.current[qid]
      void persist(qid)
    }, 1200)
  }

  function flush(qid: string) {
    cancelTimer(qid)
    void persist(qid)
  }

  // Simpan sisa jawaban yang belum tersimpan saat halaman ditutup
  useEffect(() => {
    return () => {
      Object.keys(timersRef.current).forEach((qid) => {
        window.clearTimeout(timersRef.current[qid])
        void persist(qid)
      })
    }
  }, [])

  function goTo(i: number) {
    if (current) flush(current.id)
    setIndex(i)
    setView('test')
  }

  async function handleSubmit() {
    setSubmitting(true)
    setErrorMsg(null)
    try {
      for (const q of questions) {
        cancelTimer(q.id)
        const ok = await persist(q.id)
        if (!ok) throw new Error('Sebagian jawaban gagal disimpan. Periksa koneksi lalu coba lagi.')
      }
      await submitPhase1(reg, code)
      setView('done')
    } catch (err) {
      setErrorMsg(errorMessage(err))
    } finally {
      setSubmitting(false)
      setConfirming(false)
    }
  }

  if (view === 'done') {
    return (
      <PageShell>
        <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="card mx-auto max-w-md p-10 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emas/15 text-emas">
            <CheckCircle2 size={34} />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold">Jawaban Terkirim</h1>
          <p className="mt-3 text-sm text-neutral-600">
            Terima kasih, {form.nama_roblox}. Jawaban Anda telah dikunci dan akan dinilai oleh panitia. Hasil diumumkan melalui sistem.
          </p>
          <p className="mt-6 inline-flex items-center gap-2 rounded-lg bg-neutral-100 px-4 py-2 text-xs text-neutral-600">
            <Lock size={14} /> {form.registration_number}
          </p>
        </motion.div>
      </PageShell>
    )
  }

  if (view === 'review') {
    const missing = questions.filter((q) => (answers[q.id] ?? '').trim() === '')
    return (
      <PageShell>
        <div className="card p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold">Tinjau Jawaban</h1>
          <p className="mt-2 text-sm text-neutral-500">
            {filledCount} dari {questions.length} soal sudah terisi. Setelah dikirim, jawaban tidak dapat diubah.
          </p>

          {missing.length > 0 && (
            <p className="mt-4 rounded-lg bg-merah/5 p-3 text-sm text-merah">
              Soal {missing.map((q) => q.nomor).join(', ')} belum dijawab.
            </p>
          )}

          <ul className="mt-6 divide-y divide-neutral-100">
            {questions.map((q, i) => {
              const text = answers[q.id] ?? ''
              const done = text.trim() !== ''
              return (
                <li key={q.id} className="flex items-start justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">
                      {q.nomor}. <span className={done ? '' : 'text-merah'}>{done ? 'Terjawab' : 'Belum dijawab'}</span>
                    </p>
                    <p className="truncate text-xs text-neutral-500">{text.trim() || q.pertanyaan}</p>
                  </div>
                  <button className="btn-outline shrink-0 py-1 text-xs" onClick={() => goTo(i)}>Ubah</button>
                </li>
              )
            })}
          </ul>

          {errorMsg && <p className="mt-4 rounded-lg bg-merah/5 p-3 text-sm text-merah">{errorMsg}</p>}

          {!confirming ? (
            <div className="mt-6 flex flex-wrap gap-3">
              <button className="btn-outline" onClick={() => setView('test')}>
                <ArrowLeft size={16} /> Kembali ke soal
              </button>
              <button className="btn-primary" disabled={missing.length > 0 || submitting} onClick={() => setConfirming(true)}>
                Kirim Jawaban
              </button>
            </div>
          ) : (
            <div className="mt-6 rounded-xl border border-merah/30 bg-merah/5 p-5">
              <p className="text-sm font-semibold text-merah">Kirim jawaban sekarang?</p>
              <p className="mt-1 text-xs text-neutral-600">Jawaban akan dikunci dan tidak dapat diubah kecuali panitia membukanya kembali.</p>
              <div className="mt-4 flex gap-3">
                <button className="btn-primary py-2" disabled={submitting} onClick={handleSubmit}>
                  {submitting ? <Loader2 size={16} className="animate-spin" /> : null}
                  Ya, kirim
                </button>
                <button className="btn-outline py-2" disabled={submitting} onClick={() => setConfirming(false)}>Batal</button>
              </div>
            </div>
          )}
        </div>
      </PageShell>
    )
  }

  // view === 'test'
  const text = answers[current.id] ?? ''
  const isLast = index === questions.length - 1

  return (
    <PageShell>
      <div className="mb-5 flex items-center justify-between gap-4 text-sm">
        <div>
          <p className="font-semibold">{form.nama_roblox}</p>
          <p className="font-mono text-xs text-neutral-500">{form.registration_number}</p>
        </div>
        <SaveIndicator state={saveState} />
      </div>

      <div className="mb-6">
        <div className="mb-2 flex justify-between text-xs text-neutral-500">
          <span>Progres pengerjaan</span>
          <span>{filledCount}/{questions.length} terjawab</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-neutral-200">
          <motion.div className="h-full bg-merah" animate={{ width: `${progress}%` }} transition={{ duration: 0.4 }} />
        </div>
      </div>

      <motion.div key={current.id} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }} className="card p-6 sm:p-8">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold tracking-[0.2em] text-merah">SOAL {current.nomor} DARI {questions.length}</span>
          <span className="text-[11px] uppercase tracking-wider text-neutral-500">{current.bagian}</span>
        </div>
        <h2 className="mt-4 font-display text-xl font-bold leading-snug">{current.pertanyaan}</h2>

        <textarea
          className="input-base mt-5 min-h-[220px] resize-y leading-relaxed"
          placeholder="Tulis jawaban Anda di sini..."
          value={text}
          maxLength={MAX_CHARS}
          onChange={(e) => handleChange(current.id, e.target.value)}
          onBlur={() => flush(current.id)}
        />
        <p className="mt-2 text-right text-xs text-neutral-400">{text.length}/{MAX_CHARS}</p>

        {errorMsg && <p className="mt-3 rounded-lg bg-merah/5 p-3 text-sm text-merah">{errorMsg}</p>}

        <div className="mt-6 flex items-center justify-between gap-3">
          <button className="btn-outline py-2" disabled={index === 0} onClick={() => goTo(index - 1)}>
            <ArrowLeft size={16} /> Sebelumnya
          </button>
          {isLast ? (
            <button className="btn-primary py-2" onClick={() => { flush(current.id); setView('review') }}>
              Tinjau Jawaban <ArrowRight size={16} />
            </button>
          ) : (
            <button className="btn-primary py-2" onClick={() => goTo(index + 1)}>
              Selanjutnya <ArrowRight size={16} />
            </button>
          )}
        </div>
      </motion.div>

      <div className="mt-6 grid grid-cols-5 gap-2 sm:grid-cols-10">
        {questions.map((q, i) => {
          const filled = (answers[q.id] ?? '').trim() !== ''
          return (
            <button
              key={q.id}
              onClick={() => goTo(i)}
              className={cn(
                'h-9 rounded-lg border text-xs font-bold transition duration-200 hover:-translate-y-0.5',
                i === index
                  ? 'border-hitam bg-hitam text-emas'
                  : filled
                    ? 'border-emas bg-emas/15 text-hitam'
                    : 'border-neutral-300 bg-white text-neutral-500 hover:border-emas',
              )}
            >
              {q.nomor}
            </button>
          )
        })}
      </div>

      <div className="mt-6 text-center">
        <button className="text-sm font-semibold text-merah hover:underline" onClick={() => { flush(current.id); setView('review') }}>
          Lihat ringkasan dan kirim jawaban
        </button>
      </div>
    </PageShell>
  )
}

function SaveIndicator({ state }: { state: SaveState }) {
  const map: Record<SaveState, { text: string; className: string }> = {
    idle: { text: 'Perubahan belum tersimpan', className: 'text-neutral-400' },
    saving: { text: 'Menyimpan...', className: 'text-neutral-500' },
    saved: { text: 'Tersimpan otomatis', className: 'text-emerald-600' },
    error: { text: 'Gagal menyimpan', className: 'text-merah' },
  }
  return <span className={cn('text-xs font-medium', map[state].className)}>{map[state].text}</span>
}
