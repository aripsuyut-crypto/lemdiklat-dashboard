import { supabase } from '@/lib/supabase'

export interface ApplicantRow {
  id: string
  registration_number: string
  nama_roblox: string
  pangkat: string
  umur: number
  divisi: string
  batch_id: string
  status: string
  status_reason: string | null
  phase1_submitted_at: string | null
  phase1_locked: boolean
  created_at: string
}

export interface BatchOption {
  id: string
  name: string
  passing_phase1: number | null
}

export async function fetchApplicants(statuses?: string[]): Promise<ApplicantRow[]> {
  let query = supabase
    .from('applicants')
    .select(
      'id, registration_number, nama_roblox, pangkat, umur, divisi, batch_id, status, status_reason, phase1_submitted_at, phase1_locked, created_at',
    )
    .order('created_at', { ascending: false })
    .limit(2000)

  if (statuses && statuses.length > 0) query = query.in('status', statuses)

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return (data ?? []) as ApplicantRow[]
}

export async function fetchBatches(): Promise<BatchOption[]> {
  const { data, error } = await supabase
    .from('recruitment_batches')
    .select('id, name, passing_phase1')
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as BatchOption[]
}

export async function setApplicantStatus(applicantId: string, status: string, alasan: string): Promise<void> {
  const { error } = await supabase.rpc('set_applicant_status', {
    p_applicant_id: applicantId,
    p_status: status,
    p_alasan: alasan,
  })
  if (error) throw new Error(error.message)
}

export async function unlockPhase1(applicantId: string, alasan: string): Promise<void> {
  const { error } = await supabase.rpc('unlock_phase1', {
    p_applicant_id: applicantId,
    p_alasan: alasan,
  })
  if (error) throw new Error(error.message)
}

export async function getCurrentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) throw new Error('Sesi berakhir. Silakan login ulang.')
  return data.user.id
}

export function formatDateTime(value: string | null): string {
  if (!value) return '-'
  return new Date(value).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
}
