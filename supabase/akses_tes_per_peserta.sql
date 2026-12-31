-- =====================================================================
-- AKSES TES PHASE 1 PER PESERTA: ikuti jadwal / paksa buka / paksa tutup
-- Jalankan di SQL Editor Supabase setelah jadwal_tes_phase1.sql. Aman dijalankan ulang.
-- =====================================================================

-- 0. Prasyarat dari jadwal_tes_phase1.sql (aman jika sudah ada)
alter table public.recruitment_batches add column if not exists tes_mulai timestamptz;
alter table public.recruitment_batches add column if not exists tes_selesai timestamptz;
alter table public.recruitment_batches drop constraint if exists batch_tes_valid;
alter table public.recruitment_batches add constraint batch_tes_valid
  check (tes_mulai is null or tes_selesai is null or tes_selesai > tes_mulai);
alter table public.applicants add column if not exists tes_batas_tambahan timestamptz;

-- 1. Mode akses per peserta (default: ikuti jadwal gelombang)
alter table public.applicants add column if not exists tes_mode text not null default 'IKUTI_JADWAL';
alter table public.applicants drop constraint if exists applicants_tes_mode_check;
alter table public.applicants add constraint applicants_tes_mode_check
  check (tes_mode in ('IKUTI_JADWAL', 'PAKSA_BUKA', 'PAKSA_TUTUP'));

-- 2. Status jendela tes untuk satu peserta, memperhitungkan mode per peserta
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

  if v_mode = 'PAKSA_TUTUP' then
    return jsonb_build_object('status', 'DITUTUP', 'mulai', v_mulai, 'selesai', now(), 'mode', v_mode);
  end if;

  if v_mode = 'PAKSA_BUKA' then
    -- Dibuka walaupun jadwal gelombang belum mulai atau sudah tutup.
    -- Batas akhir hanya dari perpanjangan khusus peserta ini (kosong = tanpa batas).
    return jsonb_build_object('status', 'DIBUKA', 'mulai', v_mulai, 'selesai', v_tambahan, 'mode', v_mode);
  end if;

  -- IKUTI_JADWAL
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

  return jsonb_build_object('status', v_status, 'mulai', v_mulai, 'selesai', v_akhir, 'mode', v_mode);
end;
$$;

-- 3. Panitia mengatur akses satu peserta. Peserta lain tidak terpengaruh.
create or replace function public.set_applicant_test_access(
  p_applicant_id uuid,
  p_mode         text,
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
  if p_mode not in ('IKUTI_JADWAL', 'PAKSA_BUKA', 'PAKSA_TUTUP') then
    raise exception 'Mode akses tidak valid.';
  end if;
  if char_length(btrim(coalesce(p_alasan, ''))) < 5 then
    raise exception 'Alasan wajib diisi (minimal 5 karakter).';
  end if;
  if p_batas is not null and p_batas <= now() then
    raise exception 'Batas akhir harus di masa depan.';
  end if;

  update public.applicants
     set tes_mode = p_mode,
         tes_batas_tambahan = p_batas,
         status_reason = 'Akses tes PHASE 1 (' || p_mode || '): ' || btrim(p_alasan)
   where id = p_applicant_id;
end;
$$;

grant execute on function public.set_applicant_test_access(uuid, text, timestamptz, text) to authenticated;
