-- =====================================================================
-- HAPUS DATA TAHAP PHASE 1 atau PHASE 2 SATU PESERTA (identitas tetap)
-- Jalankan di SQL Editor Supabase. Aman dijalankan ulang.
-- Data lama disalin ke activity_logs sebelum dihapus, jadi bisa ditelusuri.
-- =====================================================================

create or replace function public.reset_tahap_peserta(
  p_applicant_id uuid,
  p_tahap        text,
  p_alasan       text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status   text;
  v_member   boolean;
  v_keputusan boolean;
  v_jawaban  jsonb;
  v_nilai    jsonb;
  v_wawancara jsonb;
  v_email    text;
  v_alasan   text := btrim(coalesce(p_alasan, ''));
begin
  if not public.is_panitia() then
    raise exception 'Akses ditolak.';
  end if;
  if p_tahap not in ('PHASE_1', 'PHASE_2') then
    raise exception 'Tahap tidak valid.';
  end if;
  if char_length(v_alasan) < 5 then
    raise exception 'Alasan wajib diisi (minimal 5 karakter).';
  end if;

  select status into v_status from public.applicants where id = p_applicant_id for update;
  if not found then
    raise exception 'Peserta tidak ditemukan.';
  end if;

  select exists (select 1 from public.members where applicant_id = p_applicant_id) into v_member;
  select exists (select 1 from public.final_decisions where applicant_id = p_applicant_id and is_current) into v_keputusan;
  if v_member then
    raise exception 'Peserta sudah menjadi anggota, data tahapnya tidak dapat dihapus.';
  end if;
  if v_keputusan then
    raise exception 'Peserta sudah memiliki keputusan akhir. Hapus keputusan terlebih dahulu.';
  end if;

  select email into v_email from public.profiles where id = auth.uid();

  if p_tahap = 'PHASE_1' then
    if v_status in ('MENUNGGU WAWANCARA', 'SUDAH DIWAWANCARAI', 'MENUNGGU KEPUTUSAN') then
      raise exception 'Hapus data PHASE 2 terlebih dahulu sebelum menghapus PHASE 1.';
    end if;

    select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) into v_jawaban
      from public.phase1_answers x where x.applicant_id = p_applicant_id;
    select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) into v_nilai
      from public.phase1_scores x where x.applicant_id = p_applicant_id;

    insert into public.activity_logs (actor_id, actor_email, aksi, entitas, entitas_id, ringkasan, perubahan)
    values (auth.uid(), coalesce(v_email, ''), 'HAPUS', 'tahap_phase1', p_applicant_id::text,
            'Hapus data PHASE 1: ' || v_alasan,
            jsonb_build_object('jawaban', v_jawaban, 'nilai', v_nilai, 'alasan', v_alasan));

    delete from public.phase1_scores where applicant_id = p_applicant_id;
    delete from public.phase1_answers where applicant_id = p_applicant_id;

    update public.applicants
       set phase1_submitted_at = null,
           phase1_locked = false,
           status = 'MENUNGGU ADMINISTRASI',
           status_reason = 'Data PHASE 1 dihapus: ' || v_alasan
     where id = p_applicant_id;

  else
    if v_status not in ('MENUNGGU WAWANCARA', 'SUDAH DIWAWANCARAI', 'MENUNGGU KEPUTUSAN') then
      raise exception 'Data PHASE 2 tidak tersedia untuk status peserta ini.';
    end if;

    select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) into v_nilai
      from public.phase2_scores x where x.applicant_id = p_applicant_id;
    select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) into v_wawancara
      from public.interview_schedules x where x.applicant_id = p_applicant_id;

    insert into public.activity_logs (actor_id, actor_email, aksi, entitas, entitas_id, ringkasan, perubahan)
    values (auth.uid(), coalesce(v_email, ''), 'HAPUS', 'tahap_phase2', p_applicant_id::text,
            'Hapus data PHASE 2: ' || v_alasan,
            jsonb_build_object('nilai', v_nilai, 'wawancara', v_wawancara, 'alasan', v_alasan));

    delete from public.phase2_scores where applicant_id = p_applicant_id;
    delete from public.interview_schedules where applicant_id = p_applicant_id;

    update public.applicants
       set status = 'LOLOS PHASE 1',
           status_reason = 'Data PHASE 2 dihapus: ' || v_alasan
     where id = p_applicant_id;
  end if;
end;
$$;

grant execute on function public.reset_tahap_peserta(uuid, text, text) to authenticated;
