-- =====================================================================
-- PENGUMUMAN HASIL SELEKSI (PHASE 1, PHASE 2, HASIL AKHIR)
-- Jalankan di Supabase SQL Editor setelah schema.sql.
-- =====================================================================

create table if not exists public.announcements (
  id            uuid primary key default gen_random_uuid(),
  jenis         text not null check (jenis in ('PHASE_1', 'PHASE_2', 'HASIL_AKHIR')),
  judul         text not null check (char_length(btrim(judul)) between 3 and 200),
  batch_id      uuid references public.recruitment_batches(id) on delete set null,
  items         jsonb not null default '[]'::jsonb,
  jumlah        integer not null default 0 check (jumlah >= 0),
  is_published  boolean not null default true,
  published_by  uuid references public.profiles(id) on delete set null,
  published_at  timestamptz not null default now(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists idx_announcements_published
  on public.announcements (is_published, published_at desc);

create trigger trg_announcements_updated
  before update on public.announcements
  for each row execute function public.set_updated_at();

create trigger trg_announcements_audit
  after insert or update or delete on public.announcements
  for each row execute function public.log_activity();

alter table public.announcements enable row level security;

-- Publik (termasuk pendaftar): hanya pengumuman yang diterbitkan
create policy "public_read_published_announcements"
  on public.announcements for select to anon, authenticated
  using (is_published);

-- Panitia: kelola penuh (termasuk melihat yang belum diterbitkan)
create policy "panitia_manage_announcements"
  on public.announcements for all to authenticated
  using (public.is_panitia())
  with check (public.is_panitia());

-- Menerbitkan pengumuman: peserta dihitung dari database, bukan dari browser.
create or replace function public.publish_announcement(
  p_jenis    text,
  p_batch_id uuid,
  p_judul    text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_threshold numeric;
  v_items     jsonb;
  v_count     integer;
  v_id        uuid;
begin
  if not public.is_panitia() then
    raise exception 'Akses ditolak.';
  end if;
  if p_jenis not in ('PHASE_1', 'PHASE_2', 'HASIL_AKHIR') then
    raise exception 'Jenis pengumuman tidak valid.';
  end if;
  if char_length(btrim(coalesce(p_judul, ''))) < 3 then
    raise exception 'Judul pengumuman minimal 3 karakter.';
  end if;

  -- Ambang PHASE 2: dari gelombang, jika kosong pakai pengaturan default
  select coalesce(
    (select passing_phase2 from public.recruitment_batches where id = p_batch_id),
    (select default_passing_phase2 from public.organization_settings where id = 1),
    70
  ) into v_threshold;

  select coalesce(jsonb_agg(
           jsonb_build_object(
             'no_registrasi', x.registration_number,
             'nama_roblox', x.nama_roblox,
             'divisi', x.divisi
           ) order by x.registration_number), '[]'::jsonb),
         count(*)
    into v_items, v_count
    from (
      select a.registration_number, a.nama_roblox, a.divisi
        from public.applicants a
        left join public.phase2_results r on r.applicant_id = a.id
       where (p_batch_id is null or a.batch_id = p_batch_id)
         and (
              (p_jenis = 'PHASE_1' and a.status in (
                 'LOLOS PHASE 1', 'MENUNGGU WAWANCARA', 'SUDAH DIWAWANCARAI',
                 'MENUNGGU KEPUTUSAN', 'DITERIMA', 'TIDAK DITERIMA'))
           or (p_jenis = 'PHASE_2' and a.status in (
                 'SUDAH DIWAWANCARAI', 'MENUNGGU KEPUTUSAN', 'DITERIMA', 'TIDAK DITERIMA')
               and r.nilai >= v_threshold)
           or (p_jenis = 'HASIL_AKHIR' and a.status = 'DITERIMA')
         )
    ) x;

  insert into public.announcements (jenis, judul, batch_id, items, jumlah, published_by)
  values (p_jenis, btrim(p_judul), p_batch_id, v_items, v_count, auth.uid())
  returning id into v_id;

  -- Memicu notifikasi internal (dan webhook Discord jika sudah dipasang)
  insert into public.notifications (jenis, judul, pesan, tautan)
  values ('SELEKSI', 'Pengumuman diterbitkan',
          btrim(p_judul) || ' diterbitkan dengan ' || v_count || ' peserta.',
          '/pengumuman');

  return jsonb_build_object('id', v_id, 'jumlah', v_count);
end;
$$;

grant execute on function public.publish_announcement(text, uuid, text) to authenticated;
