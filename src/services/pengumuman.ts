import { supabase } from '@/lib/supabase'

export type AnnouncementType = 'PHASE_1' | 'PHASE_2' | 'HASIL_AKHIR' | 'ANGGOTA'

export interface AnnouncementItem {
  no_registrasi: string
  nama_roblox: string
  divisi: string
}

export interface Announcement {
  id: string
  jenis: AnnouncementType
  judul: string
  batch_id: string | null
  items: AnnouncementItem[]
  jumlah: number
  is_published: boolean
  published_at: string
}

export const ANNOUNCEMENT_LABEL: Record<AnnouncementType, string> = {
  PHASE_1: 'Hasil PHASE 1',
  PHASE_2: 'Hasil PHASE 2',
  HASIL_AKHIR: 'Hasil Seleksi Akhir',
  ANGGOTA: 'Database Anggota',
}

const COLUMNS = 'id, jenis, judul, batch_id, items, jumlah, is_published, published_at'

/** Pengumuman yang sudah diterbitkan. Dapat dibaca publik. */
export async function fetchPublishedAnnouncements(): Promise<Announcement[]> {
  const { data, error } = await supabase
    .from('announcements')
    .select(COLUMNS)
    .eq('is_published', true)
    .order('published_at', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as Announcement[]
}

/** Semua pengumuman termasuk yang disembunyikan. Hanya panitia. */
export async function fetchAllAnnouncements(): Promise<Announcement[]> {
  const { data, error } = await supabase
    .from('announcements')
    .select(COLUMNS)
    .order('published_at', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as Announcement[]
}

export async function publishAnnouncement(jenis: AnnouncementType, batchId: string | null, judul: string) {
  if (jenis === 'ANGGOTA') {
    const { data, error } = await supabase.rpc('publish_member_announcement', {
      p_judul: judul,
      p_batch_id: batchId,
    })
    if (error) throw new Error(error.message)
    return data as { id: string; jumlah: number }
  }

  const { data, error } = await supabase.rpc('publish_announcement', {
    p_jenis: jenis,
    p_batch_id: batchId,
    p_judul: judul,
  })
  if (error) throw new Error(error.message)
  return data as { id: string; jumlah: number }
}

export async function setAnnouncementVisible(id: string, visible: boolean): Promise<void> {
  const { error } = await supabase.from('announcements').update({ is_published: visible }).eq('id', id)
  if (error) throw new Error(error.message)
}
