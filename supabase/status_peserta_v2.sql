-- =====================================================================
-- STATUS PESERTA v2: tambah penanda PHASE 1 sudah dikirim, dan jadwal wawancara
-- Jalankan di SQL Editor Supabase. Aman dijalankan ulang.
-- =====================================================================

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
    'jadwal', (
      select jsonb_build_object(
               'waktu', i.dijadwalkan_pada,
               'media', i.media,
               'status', i.status)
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

grant execute on function public.get_applicant_status(text, text) to anon, authenticated;
