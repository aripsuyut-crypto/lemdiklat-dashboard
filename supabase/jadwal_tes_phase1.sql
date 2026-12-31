-- =====================================================================
-- JADWAL TES PHASE 1 per gelombang + perpanjangan per peserta
-- Jalankan di SQL Editor Supabase. Aman dijalankan ulang.
-- Setelah ini, jalankan juga status_peserta_v2.sql (sudah tercakup di sini).
-- =====================================================================

-- 1. Kolom jadwal
alter table public.recruitment_batches add column if not exists tes_mulai timestamptz;
alter table public.recruitment_batches add column if not exists tes_selesai timestamptz;
alter table public.recruitment_batches drop constraint if exists batch_tes_valid;
alter table public.recruitment_batches add constraint batch_tes_valid
  check (tes_mulai is null or tes_selesai is null or tes_selesai > tes_mulai);

alter table public.applicants add column if not exists tes_batas_tambahan timestamptz;

-- 2. Status jendela tes untuk satu peserta
--    Jika jadwal gelombang kosong, tes dianggap dibuka (perilaku lama tetap berlaku).
create or replace function public.phase1_tes_info(p_applicant uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_mulai    timestamptz;
  v_selesai  timestamptz;
  v_tambahan timestamptz;
  v_akhir    timestamptz;
  v_status   text;
begin
  select b.tes_mulai, b.tes_selesai, a.tes_batas_tambahan
    into v_mulai, v_selesai, v_tambahan
    from public.applicants a
    join public.recruitment_batches b on b.id = a.batch_id
   where a.id = p_applicant;

  if v_tambahan is not null and v_selesai is not null then
    v_akhir := greatest(v_tambahan, v_selesai);
  else
    v_akhir := coalesce(v_tambahan, v_selesai);
  end if;

  if v_mulai is not null and now() < v_mulai then
    v_status := 'BELUM_DIBUKA';
  elsif v_akhir is not null and now() > v_akhir then
    v_status := 'DITUTUP';
  else
    v_status := 'DIBUKA';
  end if;

  return jsonb_build_object('status', v_status, 'mulai', v_mulai, 'selesai', v_akhir);
end;
$$;

-- 3. Formulir tes: sekarang juga membawa info jendela tes
create or replace function public.get_phase1_form(p_reg text, p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_id     uuid;
  v_result jsonb;
begin
  v_id := public.verify_applicant_access(p_reg, p_code);

  select jsonb_build_object(
    'registration_number', a.registration_number,
    'nama_roblox', a.nama_roblox,
    'pangkat', a.pangkat,
    'umur', a.umur,
    'divisi', a.divisi,
    'status', a.status,
    'phase1_locked', a.phase1_locked,
    'tes', public.phase1_tes_info(a.id),
    'pertanyaan', coalesce((
      select jsonb_agg(
               jsonb_build_object(
                 'id', q.id,
                 'nomor', q.nomor,
                 'bagian', q.bagian,
                 'pertanyaan', q.pertanyaan,
                 'jawaban', coalesce(ans.jawaban, '')
               ) order by q.nomor)
        from public.phase1_questions q
        left join public.phase1_answers ans
          on ans.question_id = q.id and ans.applicant_id = a.id
       where q.is_active
    ), '[]'::jsonb)
  ) into v_result
  from public.applicants a
  where a.id = v_id;

  return v_result;
end;
$$;

-- 4. Autosave: hanya saat tes dibuka
create or replace function public.save_phase1_answer(
  p_reg text, p_code text, p_question_id uuid, p_jawaban text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id     uuid;
  v_locked boolean;
begin
  v_id := public.verify_applicant_access(p_reg, p_code);

  if (public.phase1_tes_info(v_id)->>'status') <> 'DIBUKA' then
    raise exception 'Tes PHASE 1 belum dibuka atau sudah ditutup.';
  end if;

  select phase1_locked into v_locked from public.applicants where id = v_id;
  if v_locked then
    raise exception 'Jawaban PHASE 1 sudah dikunci.';
  end if;

  if char_length(coalesce(p_jawaban, '')) > 4000 then
    raise exception 'Jawaban maksimal 4000 karakter.';
  end if;

  if not exists (select 1 from public.phase1_questions where id = p_question_id and is_active) then
    raise exception 'Pertanyaan tidak valid.';
  end if;

  insert into public.phase1_answers (applicant_id, question_id, jawaban, saved_at)
  values (v_id, p_question_id, coalesce(p_jawaban, ''), now())
  on conflict (applicant_id, question_id)
  do update set jawaban = excluded.jawaban, saved_at = now();
end;
$$;

-- 5. Kirim jawaban: hanya saat tes dibuka
create or replace function public.submit_phase1(p_reg text, p_code text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id     uuid;
  v_locked boolean;
  v_total  integer;
  v_filled integer;
begin
  v_id := public.verify_applicant_access(p_reg, p_code);

  if (public.phase1_tes_info(v_id)->>'status') <> 'DIBUKA' then
    raise exception 'Tes PHASE 1 belum dibuka atau sudah ditutup.';
  end if;

  select phase1_locked into v_locked from public.applicants where id = v_id for update;
  if v_locked then
    raise exception 'Jawaban sudah dikirim sebelumnya.';
  end if;

  select count(*) into v_total from public.phase1_questions where is_active;

  select count(*) into v_filled
    from public.phase1_answers ans
    join public.phase1_questions q on q.id = ans.question_id
   where ans.applicant_id = v_id
     and q.is_active
     and btrim(ans.jawaban) <> '';

  if v_filled < v_total then
    raise exception 'Semua pertanyaan wajib dijawab (% dari % sudah terisi).', v_filled, v_total;
  end if;

  update public.applicants
     set phase1_locked = true,
         phase1_submitted_at = now(),
         status = 'MENUNGGU PENILAIAN PHASE 1'
   where id = v_id;
end;
$$;

-- 6. Status peserta untuk dashboard
create or replace function public.get_applicant_status(p_reg text, p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_id     uuid;
  v_result jsonb;
begin
  v_id := public.verify_applicant_access(p_reg, p_code);

  select jsonb_build_object(
    'nama', a.nama_roblox,
    'status', a.status,
    'phase1_terkirim', a.phase1_submitted_at is not null,
    'phase1_dikirim_pada', a.phase1_submitted_at,
    'tes', public.phase1_tes_info(a.id),
    'jadwal', (
      select jsonb_build_object('waktu', i.dijadwalkan_pada, 'media', i.media, 'status', i.status)
        from public.interview_schedules i
       where i.applicant_id = a.id
         and i.status in ('DIJADWALKAN', 'BERLANGSUNG')
       order by i.dijadwalkan_pada
       limit 1
    )
  )
  into v_result
  from public.applicants a
  where a.id = v_id;

  return v_result;
end;
$$;

-- 7. Perpanjangan tes untuk peserta tertentu (panitia)
create or replace function public.set_applicant_test_deadline(
  p_applicant_id uuid,
  p_batas        timestamptz,
  p_alasan       text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_panitia() then
    raise exception 'Akses ditolak.';
  end if;
  if char_length(btrim(coalesce(p_alasan, ''))) < 5 then
    raise exception 'Alasan perpanjangan wajib diisi (minimal 5 karakter).';
  end if;
  if p_batas is not null and p_batas <= now() then
    raise exception 'Batas perpanjangan harus di masa depan.';
  end if;

  update public.applicants
     set tes_batas_tambahan = p_batas,
         status_reason = 'Perpanjangan tes PHASE 1: ' || btrim(p_alasan)
   where id = p_applicant_id;
end;
$$;

grant execute on function public.get_phase1_form(text, text) to anon, authenticated;
grant execute on function public.save_phase1_answer(text, text, uuid, text) to anon, authenticated;
grant execute on function public.submit_phase1(text, text) to anon, authenticated;
grant execute on function public.get_applicant_status(text, text) to anon, authenticated;
grant execute on function public.set_applicant_test_deadline(uuid, timestamptz, text) to authenticated;
