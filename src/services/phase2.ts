import { supabase } from '@/lib/supabase'
import { getCurrentUserId } from '@/services/applicants'

export const PHASE2_STATUSES = [
  'LOLOS PHASE 1',
  'MENUNGGU WAWANCARA',
  'SUDAH DIWAWANCARAI',
  'MENUNGGU KEPUTUSAN',
  'DITERIMA',
  'TIDAK DITERIMA',
]

export const REKOMENDASI_OPTIONS = [
  'SANGAT DIREKOMENDASIKAN',
  'DIREKOMENDASIKAN',
  'DIPERTIMBANGKAN',
  'TIDAK DIREKOMENDASIKAN',
] as const

export interface Phase2Question {
  id: string
  nomor: number
  pertanyaan: string
}

export interface Phase2Score {
  skor: number
  catatan: string
}

export interface Phase2Result {
  applicant_id: string
  registration_number: string
  total_skor: number
  jumlah_dinilai: number
  nilai: number
  kategori: string
}

export interface Interview {
  id: string
  applicant_id: string
  dijadwalkan_pada: string
  media: string
  status: 'DIJADWALKAN' | 'BERLANGSUNG' | 'SELESAI' | 'DIBATALKAN'
  rekomendasi: string | null
  catatan: string
  pewawancara_id: string | null
}

/** Nilai PHASE 2 = (total skor / 75) x 100. Kategori mengikuti ketentuan spesifikasi. */
export function categoryFor(nilai: number): string {
  if (nilai >= 90) return 'SANGAT DIREKOMENDASIKAN'
  if (nilai >= 80) return 'DIREKOMENDASIKAN'
  if (nilai >= 70) return 'DIPERTIMBANGKAN'
  return 'TIDAK DIREKOMENDASIKAN'
}

export async function fetchPhase2Questions(): Promise<Phase2Question[]> {
  const { data, error } = await supabase
    .from('phase2_questions')
    .select('id, nomor, pertanyaan')
    .eq('is_active', true)
    .order('nomor')
  if (error) throw new Error(error.message)
  return (data ?? []) as Phase2Question[]
}

export async function fetchPhase2Results(): Promise<Phase2Result[]> {
  const { data, error } = await supabase.from('phase2_results').select('*')
  if (error) throw new Error(error.message)
  return (data ?? []) as Phase2Result[]
}

export async function fetchInterviews(): Promise<Interview[]> {
  const { data, error } = await supabase
    .from('interview_schedules')
    .select('id, applicant_id, dijadwalkan_pada, media, status, rekomendasi, catatan, pewawancara_id')
    .order('dijadwalkan_pada', { ascending: false })
    .limit(2000)
  if (error) throw new Error(error.message)
  return (data ?? []) as Interview[]
}

export async function createInterview(applicantId: string, dijadwalkanPada: string, media: string): Promise<void> {
  const pewawancaraId = await getCurrentUserId()
  const { error } = await supabase.from('interview_schedules').insert({
    applicant_id: applicantId,
    dijadwalkan_pada: dijadwalkanPada,
    media,
    pewawancara_id: pewawancaraId,
    status: 'DIJADWALKAN',
  })
  if (error) throw new Error(error.message)
}

export async function updateInterviewStatus(
  interviewId: string,
  status: 'BERLANGSUNG' | 'DIBATALKAN',
): Promise<void> {
  const { error } = await supabase.from('interview_schedules').update({ status }).eq('id', interviewId)
  if (error) throw new Error(error.message)
}

export async function finishInterview(interviewId: string, rekomendasi: string, catatan: string): Promise<void> {
  const { error } = await supabase
    .from('interview_schedules')
    .update({ status: 'SELESAI', rekomendasi, catatan })
    .eq('id', interviewId)
  if (error) throw new Error(error.message)
}

export async function fetchApplicantPhase2Scores(applicantId: string): Promise<Record<string, Phase2Score>> {
  const { data, error } = await supabase
    .from('phase2_scores')
    .select('question_id, skor, catatan')
    .eq('applicant_id', applicantId)
  if (error) throw new Error(error.message)
  const map: Record<string, Phase2Score> = {}
  for (const row of data ?? []) map[row.question_id] = { skor: row.skor, catatan: row.catatan ?? '' }
  return map
}

export async function savePhase2Score(
  applicantId: string,
  questionId: string,
  skor: number,
  catatan: string,
  interviewId: string,
): Promise<void> {
  const dinilaiOleh = await getCurrentUserId()
  const { error } = await supabase.from('phase2_scores').upsert(
    {
      applicant_id: applicantId,
      question_id: questionId,
      interview_id: interviewId,
      skor,
      catatan,
      dinilai_oleh: dinilaiOleh,
    },
    { onConflict: 'applicant_id,question_id' },
  )
  if (error) throw new Error(error.message)
}
