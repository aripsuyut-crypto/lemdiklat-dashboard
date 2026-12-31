-- =====================================================================
-- AKSES TES PER PESERTA: ikuti jadwal / paksa buka / paksa tutup
-- Jadwal gelombang tetap berlaku untuk peserta lain. Aman dijalankan ulang.
-- Jalankan setelah jadwal_tes_phase1.sql.
-- =====================================================================

alter table public.applicants add column if not exists tes_mode text not null default 'IKUTI_JADWAL';
alter table public.applicants drop constraint if exists applicants_tes_mode_check;
alter table public.applicants add constraint applicants_tes_mode_check
  check (tes_mode in ('IKUTI_JADWAL', 'PAKSA_BUKA', 'PAKSA_TUTUP'));

-- Status tes per peserta: mode per peserta didahulukan di atas jadwal gelombang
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
  v_mode     text;
  v_akhir    timestamptz;
  v_status   text;
begin
  select b.tes_mulai, b.tes_selesai, a.tes_batas_tambahan, a.tes_mode
    into v_mulai, v_selesai, v_tambahan, v_mode
    from public.applicants a
    join public.recruitment_batches b on b.id = a.batch_id
   where a.id = p_applicant;

  if v_tambahan is not null and v_selesai is not null then
    v_akhir := greatest(v_tambahan, v_selesai);
  else
    v_akhir := coalesce(v_tambahan, v_selesai);
  end if;

  if v_mode = 'PAKSA_BUKA' then
    v_status := 'DIBUKA';
  elsif v_mode = 'PAKSA_TUTUP' then
    v_status := 'DITUTUP';
  elsif v_mulai is not null and now() < v_mulai then
    v_status := 'BELUM_DIBUKA';
  elsif v_akhir is not null and now() > v_akhir then
    v_status := 'DITUTUP';
  else
    v_status := 'DIBUKA';
  end if;

  return jsonb_build_object(
    'status', v_status,
    'mode', coalesce(v_mode, 'IKUTI_JADWAL'),
    'mulai', v_mulai,
    'selesai', v_akhir
  );
end;
$$;

-- Mengatur akses tes untuk satu peserta. Alasan wajib.
create or replace function public.set_applicant_test_access(
  p_applicant_id uuid,
  p_mode         text,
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
  if p_mode not in ('IKUTI_JADWAL', 'PAKSA_BUKA', 'PAKSA_TUTUP') then
    raise exception 'Mode akses tidak valid.';
  end if;
  if char_length(btrim(coalesce(p_alasan, ''))) < 5 then
    raise exception 'Alasan wajib diisi (minimal 5 karakter).';
  end if;

  update public.applicants
     set tes_mode = p_mode,
         status_reason = 'Akses tes PHASE 1 (' || p_mode || '): ' || btrim(p_alasan)
   where id = p_applicant_id;
end;
$$;

grant execute on function public.set_applicant_test_access(uuid, text, text) to authenticated;
