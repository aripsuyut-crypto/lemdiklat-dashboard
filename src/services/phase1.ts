import { supabase } from '@/lib/supabase'
import { getCurrentUserId } from '@/services/applicants'

export interface Phase1Question {
  id: string
  nomor: number
  bagian: string
  pertanyaan: string
}

export interface Phase1FormQuestion extends Phase1Question {
  jawaban: string
}

export interface Phase1Form {
  registration_number: string
  nama_roblox: string
  pangkat: string
  umur: number
  divisi: string
  status: string
  phase1_locked: boolean
  pertanyaan: Phase1FormQuestion[]
}

export interface Phase1Result {
  applicant_id: string
  registration_number: string
  nama_roblox: string
  total_skor: number
  jumlah_dinilai: number
  nilai: number
}

export interface Phase1Score {
  skor: number
  catatan: string
}

// ---------- Sisi pendaftar (tanpa login, memakai nomor registrasi + kode akses) ----------

export async function loadPhase1Form(reg: string, code: string): Promise<Phase1Form> {
  const { data, error } = await supabase.rpc('get_phase1_form', { p_reg: reg, p_code: code })
  if (error) throw new Error(error.message)
  if (!data) throw new Error('Data tidak ditemukan.')
  return data as Phase1Form
}

export async function saveAnswer(reg: string, code: string, questionId: string, jawaban: string): Promise<void> {
  const { error } = await supabase.rpc('save_phase1_answer', {
    p_reg: reg,
    p_code: code,
    p_question_id: questionId,
    p_jawaban: jawaban,
  })
  if (error) throw new Error(error.message)
}

export async function submitPhase1(reg: string, code: string): Promise<void> {
  const { error } = await supabase.rpc('submit_phase1', { p_reg: reg, p_code: code })
  if (error) throw new Error(error.message)
}

// ---------- Sisi panitia ----------

export async function fetchPhase1Questions(): Promise<Phase1Question[]> {
  const { data, error } = await supabase
    .from('phase1_questions')
    .select('id, nomor, bagian, pertanyaan')
    .eq('is_active', true)
    .order('nomor')
  if (error) throw new Error(error.message)
  return (data ?? []) as Phase1Question[]
}

export async function fetchPhase1Results(): Promise<Phase1Result[]> {
  const { data, error } = await supabase.from('phase1_results').select('*')
  if (error) throw new Error(error.message)
  return (data ?? []) as Phase1Result[]
}

export async function fetchApplicantAnswers(applicantId: string): Promise<Record<string, string>> {
  const { data, error } = await supabase
    .from('phase1_answers')
    .select('question_id, jawaban')
    .eq('applicant_id', applicantId)
  if (error) throw new Error(error.message)
  const map: Record<string, string> = {}
  for (const row of data ?? []) map[row.question_id] = row.jawaban
  return map
}

export async function fetchApplicantPhase1Scores(applicantId: string): Promise<Record<string, Phase1Score>> {
  const { data, error } = await supabase
    .from('phase1_scores')
    .select('question_id, skor, catatan')
    .eq('applicant_id', applicantId)
  if (error) throw new Error(error.message)
  const map: Record<string, Phase1Score> = {}
  for (const row of data ?? []) map[row.question_id] = { skor: row.skor, catatan: row.catatan ?? '' }
  return map
}

export async function savePhase1Score(
  applicantId: string,
  questionId: string,
  skor: number,
  catatan: string,
): Promise<void> {
  const dinilaiOleh = await getCurrentUserId()
  const { error } = await supabase.from('phase1_scores').upsert(
    { applicant_id: applicantId, question_id: questionId, skor, catatan, dinilai_oleh: dinilaiOleh },
    { onConflict: 'applicant_id,question_id' },
  )
  if (error) throw new Error(error.message)
}
