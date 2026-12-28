import { supabase } from '@/lib/supabase'

export interface OpenBatch {
  id: string
  name: string
  description: string
  opens_at: string | null
  closes_at: string | null
}

export interface PublicSettings {
  organization_name: string
  tagline: string
  registration_info: string
  discord_contact: string
}

export interface RegistrationResult {
  registration_number: string
  access_code: string
}

export interface RegistrationPayload {
  batchId: string
  namaRoblox: string
  pangkat: string
  umur: number
  divisi: string
}

/** Gelombang yang aktif dan belum diarsipkan. Diizinkan untuk pengunjung (RLS: public_read_active_batches). */
export async function fetchOpenBatches(): Promise<OpenBatch[]> {
  const { data, error } = await supabase
    .from('recruitment_batches')
    .select('id, name, description, opens_at, closes_at')
    .eq('is_active', true)
    .is('archived_at', null)
    .order('created_at', { ascending: false })

  if (error) throw new Error(error.message)
  return (data ?? []) as OpenBatch[]
}

/** Pengaturan publik untuk halaman pendaftaran (RLS: public_read_settings). */
export async function fetchPublicSettings(): Promise<PublicSettings | null> {
  const { data, error } = await supabase
    .from('organization_settings')
    .select('organization_name, tagline, registration_info, discord_contact')
    .eq('id', 1)
    .maybeSingle()

  if (error) throw new Error(error.message)
  return (data as PublicSettings | null) ?? null
}

/** Mendaftarkan peserta melalui fungsi RPC. Validasi dan pencegahan duplikat dilakukan di database. */
export async function registerApplicant(payload: RegistrationPayload): Promise<RegistrationResult> {
  const { data, error } = await supabase.rpc('register_applicant', {
    p_batch_id: payload.batchId,
    p_nama_roblox: payload.namaRoblox,
    p_pangkat: payload.pangkat,
    p_umur: payload.umur,
    p_divisi: payload.divisi,
  })

  if (error) throw new Error(error.message)
  return data as RegistrationResult
}
