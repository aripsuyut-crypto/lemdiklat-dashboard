-- =====================================================================
-- DISCORD: pesan pengumuman yang rapi dan profesional
-- Jalankan di SQL Editor Supabase SETELAH discord_setup_final.sql.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Izinkan jenis notifikasi baru 'PENGUMUMAN'
--    (cek nama constraint dulu jika perlu:
--     select conname from pg_constraint where conrelid = 'public.notifications'::regclass and contype = 'c';)
-- ---------------------------------------------------------------------
alter table public.notifications drop constraint if exists notifications_jenis_check;

alter table public.notifications add constraint notifications_jenis_check
  check (jenis in ('INFO', 'PENDAFTARAN', 'SELEKSI', 'WAWANCARA', 'KEPUTUSAN', 'DOKUMEN', 'PENGUMUMAN'));

-- ---------------------------------------------------------------------
-- 2. Pengirim umum: LEWATI notifikasi PENGUMUMAN karena pesannya dikirim khusus
-- ---------------------------------------------------------------------
create or replace function public.send_discord_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_url   text;
  v_site  text;
  v_color integer;
  v_embed jsonb;
begin
  if new.jenis = 'PENGUMUMAN' then
    return new;
  end if;

  select decrypted_secret into v_url
    from vault.decrypted_secrets where name = 'discord_webhook_url' limit 1;
  if coalesce(v_url, '') = '' then
    return new;
  end if;

  select decrypted_secret into v_site
    from vault.decrypted_secrets where name = 'site_url' limit 1;

  v_color := case new.jenis
    when 'KEPUTUSAN'   then 10885412
    when 'SELEKSI'     then 13214538
    when 'WAWANCARA'   then 13214538
    when 'PENDAFTARAN' then 3066993
    else 1381653
  end;

  v_embed := jsonb_build_object(
    'title', left(new.judul, 256),
    'description', left(coalesce(new.pesan, ''), 4000),
    'color', v_color,
    'timestamp', to_char(new.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS') || 'Z',
    'footer', jsonb_build_object('text', 'LEMDIKLAT POLRI · ' || new.jenis)
  );

  if coalesce(v_site, '') <> '' and new.tautan is not null then
    v_embed := v_embed || jsonb_build_object('url', rtrim(v_site, '/') || new.tautan);
  end if;

  perform net.http_post(
    url := v_url,
    body := jsonb_build_object('embeds', jsonb_build_array(v_embed)),
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 5000
  );
  return new;
exception when others then
  raise warning 'Discord webhook gagal: %', sqlerrm;
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Penerbitan pengumuman dengan embed Discord yang lengkap
-- ---------------------------------------------------------------------
drop function if exists public.publish_announcement(text, uuid, text, text);

create or replace function public.publish_announcement(
  p_jenis    text,
  p_batch_id uuid,
  p_judul    text,
  p_channel  text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_threshold  numeric;
  v_items      jsonb;
  v_count      integer;
  v_id         uuid;
  v_url        text;
  v_site       text;
  v_logo       text;
  v_org        text;
  v_batch      text;
  v_label      text;
  v_color      integer;
  v_buf        text := '';
  v_chunks     text[] := array[]::text[];
  v_line       text;
  v_fields     jsonb := '[]'::jsonb;
  v_embed      jsonb;
  v_body       jsonb;
  v_pesan      text;
  rec          record;
  i            integer;
  v_total      integer;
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

  -- Label, warna, dan ambang per jenis
  v_label := case p_jenis
    when 'PHASE_1' then 'Hasil PHASE 1'
    when 'PHASE_2' then 'Hasil PHASE 2'
    else 'Hasil Seleksi Akhir'
  end;
  v_color := case p_jenis
    when 'PHASE_1' then 13214538   -- emas
    when 'PHASE_2' then 10885412   -- merah
    else 3066993                   -- hijau
  end;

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
        left join public.phase2_results p2r on p2r.applicant_id = a.id
       where (p_batch_id is null or a.batch_id = p_batch_id)
         and (
              (p_jenis = 'PHASE_1' and a.status in (
                 'LOLOS PHASE 1', 'MENUNGGU WAWANCARA', 'SUDAH DIWAWANCARAI',
                 'MENUNGGU KEPUTUSAN', 'DITERIMA', 'TIDAK DITERIMA'))
           or (p_jenis = 'PHASE_2' and a.status in (
                 'SUDAH DIWAWANCARAI', 'MENUNGGU KEPUTUSAN', 'DITERIMA', 'TIDAK DITERIMA')
               and p2r.nilai >= v_threshold)
           or (p_jenis = 'HASIL_AKHIR' and a.status = 'DITERIMA')
         )
    ) x;

  insert into public.announcements (jenis, judul, batch_id, items, jumlah, published_by)
  values (p_jenis, btrim(p_judul), p_batch_id, v_items, v_count, auth.uid())
  returning id into v_id;

  -- Pengaturan website: alamat, logo, nama organisasi
  select decrypted_secret into v_site from vault.decrypted_secrets where name = 'site_url' limit 1;
  select decrypted_secret into v_url  from vault.decrypted_secrets where name = 'discord_webhook_url' limit 1;

  end if;
  select logo_url, organization_name into v_logo, v_org from public.organization_settings where id = 1;
  select name into v_batch from public.recruitment_batches where id = p_batch_id;

  -- Daftar peserta dipecah per 950 karakter agar setiap kolom muat di Discord
  for rec in
    select t.item, t.n
      from jsonb_array_elements(v_items) with ordinality as t(item, n)
     order by t.n
  loop
    v_line := format('🔹 `%s`  **%s**  ·  _%s_', rec.item->>'no_registrasi', rec.item->>'nama_roblox', rec.item->>'divisi') || E'\n';
    if length(v_buf) + length(v_line) > 900 then
      v_chunks := v_chunks || rtrim(v_buf, E'\n');
      v_buf := '';
    end if;
    v_buf := v_buf || v_line;
  end loop;
  if v_buf <> '' then
    v_chunks := v_chunks || rtrim(v_buf, E'\n');
  end if;

  v_total := coalesce(array_length(v_chunks, 1), 0);
  for i in 1..least(v_total, 5) loop
    v_fields := v_fields || jsonb_build_object(
      'name', format('📋 Daftar Peserta (%s/%s)', i, v_total),
      'value', v_chunks[i],
      'inline', false);
  end loop;
  if v_total > 5 then
    v_fields := v_fields || jsonb_build_object(
      'name', '➕ Selebihnya',
      'value', 'Daftar lengkap tersedia di halaman pengumuman website.',
      'inline', false);
  end if;

  -- Ringkasan di atas daftar
  v_fields := jsonb_build_array(
    jsonb_build_object('name', '📂 Jenis', 'value', '**' || v_label || '**', 'inline', true),
    jsonb_build_object('name', '👥 Jumlah Peserta', 'value', '**' || v_count::text || '**', 'inline', true),
    jsonb_build_object('name', '🗓️ Waktu Terbit',
      'value', to_char(now() at time zone 'Asia/Jakarta', 'DD/MM/YYYY HH24:MI') || ' WIB',
      'inline', true)
  ) || v_fields;

  if v_batch is not null then
    v_fields := jsonb_build_array(
      jsonb_build_object('name', '🏷️ Gelombang', 'value', '**' || v_batch || '**', 'inline', false)
    ) || v_fields;
  end if;

  v_embed := jsonb_build_object(
    'author', jsonb_build_object('name', '📢 ' || coalesce(v_org, 'LEMDIKLAT POLRI') || '  •  PENGUMUMAN RESMI'),
    'title', (case p_jenis when 'PHASE_1' then '📝 ' when 'PHASE_2' then '🎤 ' else '🏆 ' end) || left(btrim(p_judul), 250),
    'description', format(
      E'> 🎉 **Selamat kepada seluruh peserta yang tercantum!**\n> Daftar resmi untuk **%s** telah diterbitkan oleh panitia.\n\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n✅ **Total: %s peserta**',
      v_label, v_count),
    'color', v_color,
    'fields', v_fields,
    'footer', jsonb_build_object('text', '🔒 Dokumen resmi  •  Nilai peserta tidak ditampilkan'),
    'timestamp', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS') || 'Z'
  );

  if coalesce(v_site, '') <> '' then
    v_embed := v_embed || jsonb_build_object('url', rtrim(v_site, '/') || '/pengumuman');
  end if;
  if coalesce(v_logo, '') <> '' then
    v_embed := jsonb_set(v_embed, '{author,icon_url}', to_jsonb(v_logo));
    v_embed := v_embed
      || jsonb_build_object('thumbnail', jsonb_build_object('url', v_logo))
      || jsonb_build_object('footer', jsonb_build_object('text', '🔒 Dokumen resmi  •  Nilai peserta tidak ditampilkan', 'icon_url', v_logo));
  end if;

  v_body := jsonb_build_object('username', 'LEMDIKLAT POLRI', 'embeds', jsonb_build_array(v_embed));
  if coalesce(v_logo, '') <> '' then
    v_body := v_body || jsonb_build_object('avatar_url', v_logo);
  end if;

  -- Kirim ke Discord lewat bot (ke channel yang dipilih atau channel default).
  perform public.discord_post(p_channel, jsonb_build_object('embeds', jsonb_build_array(v_embed)));

  -- Notifikasi di dalam sistem (tidak dikirim ulang ke Discord oleh trigger umum)
  v_pesan := v_label || ' diterbitkan dengan ' || v_count || ' peserta.';
  insert into public.notifications (jenis, judul, pesan, tautan)
  values ('PENGUMUMAN', 'Pengumuman diterbitkan', v_pesan, '/pengumuman');

  return jsonb_build_object('id', v_id, 'jumlah', v_count);
end;
$$;

grant execute on function public.publish_announcement(text, uuid, text, text) to authenticated;
