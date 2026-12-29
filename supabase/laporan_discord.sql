-- =====================================================================
-- LAPORAN DATA ANGGOTA & INSTRUKTUR KE DISCORD
-- Jalankan di SQL Editor Supabase setelah pengumuman_anggota.sql.
-- =====================================================================

-- 1. Penanda peran: setiap data di members adalah ANGGOTA atau INSTRUKTUR
alter table public.members add column if not exists peran text not null default 'ANGGOTA';
alter table public.members drop constraint if exists members_peran_check;
alter table public.members add constraint members_peran_check check (peran in ('ANGGOTA', 'INSTRUKTUR'));

-- Contoh menandai instruktur (ganti nomor registrasinya):
--   update public.members set peran = 'INSTRUKTUR' where registration_number = 'LEMDIKLAT-2026-0002';

-- 2. Kirim laporan ke Discord
create or replace function public.kirim_laporan_data(
  p_peran    text,
  p_judul    text,
  p_batch_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total    integer;
  v_aktif    integer;
  v_cuti     integer;
  v_nonaktif integer;
  v_baru     integer;
  v_pct      integer;
  v_bar      text;
  v_divisi   text;
  v_pangkat  text;
  v_hdr      text;
  v_lines    text := '';
  v_buf      text := '';
  v_line     text;
  v_chunks   text[] := array[]::text[];
  v_n        integer;
  v_fields   jsonb;
  v_embed    jsonb;
  v_body     jsonb;
  v_url      text;
  v_site     text;
  v_logo     text;
  v_org      text;
  v_batch    text;
  v_label    text;
  v_author   text;
  v_color    integer;
  rec        record;
  i          integer;
begin
  if not public.is_panitia() then
    raise exception 'Akses ditolak.';
  end if;
  if p_peran not in ('ANGGOTA', 'INSTRUKTUR') then
    raise exception 'Jenis laporan tidak valid.';
  end if;
  if char_length(btrim(coalesce(p_judul, ''))) < 3 then
    raise exception 'Judul laporan minimal 3 karakter.';
  end if;

  v_label  := case p_peran when 'ANGGOTA' then 'Data Anggota' else 'Data Instruktur' end;
  v_author := case p_peran
                when 'ANGGOTA' then '📊 LAPORAN RESMI  •  DATA ANGGOTA'
                else '🎓 LAPORAN RESMI  •  DATA INSTRUKTUR'
              end;
  v_color  := case p_peran when 'ANGGOTA' then 3066993 else 13214538 end;

  -- Ringkasan status
  select count(*),
         count(*) filter (where m.status_anggota = 'AKTIF'),
         count(*) filter (where m.status_anggota = 'CUTI'),
         count(*) filter (where m.status_anggota = 'NONAKTIF'),
         count(*) filter (where m.tanggal_diterima >= now() - interval '7 days')
    into v_total, v_aktif, v_cuti, v_nonaktif, v_baru
    from public.members m
   where m.peran = p_peran
     and (p_batch_id is null or m.batch_id = p_batch_id);

  -- Rincian per divisi (maks. 10 divisi terbanyak)
  select coalesce(string_agg(format('%s %s  —  **%s**', case x.rn when 1 then '🥇' when 2 then '🥈' when 3 then '🥉' else '▫️' end, x.divisi, x.n), E'\n' order by x.rn), '—')
    into v_divisi
    from (
      select m.divisi, count(*) as n, row_number() over (order by count(*) desc, m.divisi) as rn
        from public.members m
       where m.peran = p_peran
         and (p_batch_id is null or m.batch_id = p_batch_id)
       group by m.divisi
       order by count(*) desc, m.divisi
       limit 10
    ) x;

  -- Distribusi pangkat (maks. 10 pangkat terbanyak)
  select coalesce(string_agg(
           format('%s %s  —  **%s**',
                  case x.rn when 1 then '🥇' when 2 then '🥈' when 3 then '🥉' else '▫️' end,
                  x.pangkat, x.n),
           E'\n' order by x.rn), '—')
    into v_pangkat
    from (
      select m.pangkat, count(*) as n,
             row_number() over (order by count(*) desc, m.pangkat) as rn
        from public.members m
       where m.peran = p_peran
         and (p_batch_id is null or m.batch_id = p_batch_id)
       group by m.pangkat
       order by count(*) desc, m.pangkat
       limit 10
    ) x;

  -- Daftar lengkap dalam bentuk tabel (blok kode, kolom sejajar), dipecah per kotak
  v_hdr := rpad('NO. REGISTRASI', 21) || rpad('NAMA ROBLOX', 16) || rpad('DIVISI', 13) || 'STATUS' || E'\n'
        || repeat('-', 56) || E'\n';
  v_buf := v_hdr;
  for rec in
    select m.registration_number, m.nama_roblox, m.divisi, m.status_anggota
      from public.members m
     where m.peran = p_peran
       and (p_batch_id is null or m.batch_id = p_batch_id)
     order by m.member_code
  loop
    v_line := rpad(rec.registration_number, 21)
           || rpad(left(rec.nama_roblox, 15), 16)
           || rpad(left(rec.divisi, 12), 13)
           || left(rec.status_anggota, 8) || E'\n';
    if length(v_buf) + length(v_line) > 850 then
      v_chunks := v_chunks || ('```' || E'\n' || rtrim(v_buf, E'\n') || E'\n```');
      v_buf := v_hdr;
    end if;
    v_buf := v_buf || v_line;
  end loop;
  if length(v_buf) > length(v_hdr) then
    v_chunks := v_chunks || ('```' || E'\n' || rtrim(v_buf, E'\n') || E'\n```');
  end if;
  v_n := coalesce(array_length(v_chunks, 1), 0);

  -- Pengaturan website
  select decrypted_secret into v_url  from vault.decrypted_secrets where name = 'discord_webhook_url' limit 1;
  select decrypted_secret into v_site from vault.decrypted_secrets where name = 'site_url' limit 1;
  select logo_url, organization_name into v_logo, v_org from public.organization_settings where id = 1;
  select name into v_batch from public.recruitment_batches where id = p_batch_id;

  -- Kolom ringkasan
  v_fields := jsonb_build_array(
    jsonb_build_object('name', '📂 Jenis', 'value', '**' || v_label || '**', 'inline', true),
    jsonb_build_object('name', '🗓️ Tanggal Laporan',
      'value', to_char(now() at time zone 'Asia/Jakarta', 'DD/MM/YYYY HH24:MI') || ' WIB', 'inline', true),
    jsonb_build_object('name', '👥 Total', 'value', '**' || v_total::text || '**', 'inline', true),
    jsonb_build_object('name', '🟢 Aktif', 'value', v_aktif::text, 'inline', true),
    jsonb_build_object('name', '🟡 Cuti', 'value', v_cuti::text, 'inline', true),
    jsonb_build_object('name', '🔴 Nonaktif', 'value', v_nonaktif::text, 'inline', true),
    jsonb_build_object('name', '🆕 Baru (7 hari)', 'value', v_baru::text, 'inline', true)
  );
  v_pct := case when v_total > 0 then round(v_aktif * 100.0 / v_total)::int else 0 end;
  v_bar := repeat('▰', round(v_pct / 10.0)::int) || repeat('▱', 10 - round(v_pct / 10.0)::int);
  v_fields := v_fields || jsonb_build_array(
    jsonb_build_object('name', '📈 Tingkat Keaktifan', 'value', '`' || v_bar || '`  **' || v_pct || '%**', 'inline', false));
  if v_batch is not null then
    v_fields := v_fields || jsonb_build_array(
      jsonb_build_object('name', '🏷️ Gelombang', 'value', '**' || v_batch || '**', 'inline', false));
  end if;
  v_fields := v_fields || jsonb_build_array(
    jsonb_build_object('name', '🏢 Rincian per Divisi', 'value', v_divisi, 'inline', false),
    jsonb_build_object('name', '🎖️ Distribusi Pangkat', 'value', v_pangkat, 'inline', false));
  for i in 1..least(v_n, 3) loop
    v_fields := v_fields || jsonb_build_array(
      jsonb_build_object('name', format('📋 Daftar (%s/%s)', i, v_n), 'value', v_chunks[i], 'inline', false));
  end loop;
  if v_n > 3 then
    v_fields := v_fields || jsonb_build_array(
      jsonb_build_object('name', '➕ Selebihnya', 'value', 'Daftar lengkap tersedia di website.', 'inline', false));
  end if;

  v_embed := jsonb_build_object(
    'author', jsonb_build_object('name', coalesce(v_org, 'LEMDIKLAT POLRI') || '  •  ' || v_author),
    'title', '📑 ' || left(btrim(p_judul), 250),
    'description', format(
      E'> 🧾 **Laporan %s terkini dari database LEMDIKLAT POLRI.**\n\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n✅ **Total: %s data**',
      lower(v_label), v_total),
    'color', v_color,
    'fields', v_fields,
    'footer', jsonb_build_object('text', '🔒 Laporan internal  •  Data resmi panitia'),
    'timestamp', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS') || 'Z'
  );

  if coalesce(v_site, '') <> '' then
    v_embed := v_embed || jsonb_build_object('url', rtrim(v_site, '/') || '/anggota');
  end if;
  if coalesce(v_logo, '') <> '' then
    v_embed := jsonb_set(v_embed, '{author,icon_url}', to_jsonb(v_logo))
      || jsonb_build_object('thumbnail', jsonb_build_object('url', v_logo));
  end if;

  if coalesce(v_url, '') <> '' then
    v_body := jsonb_build_object('username', 'LEMDIKLAT POLRI', 'embeds', jsonb_build_array(v_embed));
    if coalesce(v_logo, '') <> '' then
      v_body := v_body || jsonb_build_object('avatar_url', v_logo);
    end if;
    begin
      perform net.http_post(
        url := v_url,
        body := v_body,
        headers := '{"Content-Type": "application/json"}'::jsonb,
        timeout_milliseconds := 5000
      );
    exception when others then
      raise warning 'Discord laporan gagal: %', sqlerrm;
    end;
  end if;

  -- Notifikasi di dalam sistem (jenis PENGUMUMAN agar tidak dikirim dua kali)
  insert into public.notifications (jenis, judul, pesan, tautan)
  values ('PENGUMUMAN', 'Laporan dikirim ke Discord',
          btrim(p_judul) || ' (' || v_label || ', ' || v_total || ' data).', '/anggota');

  return jsonb_build_object('total', v_total);
end;
$$;

grant execute on function public.kirim_laporan_data(text, text, uuid) to authenticated;
