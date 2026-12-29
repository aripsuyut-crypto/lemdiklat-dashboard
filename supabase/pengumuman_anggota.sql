-- =====================================================================
-- PENGUMUMAN DATABASE ANGGOTA (jenis baru: ANGGOTA)
-- Jalankan di SQL Editor Supabase setelah pengumuman.sql dan discord_pengumuman_v2.sql.
-- =====================================================================

-- 1. Izinkan jenis ANGGOTA di tabel announcements
alter table public.announcements drop constraint if exists announcements_jenis_check;
alter table public.announcements add constraint announcements_jenis_check
  check (jenis in ('PHASE_1', 'PHASE_2', 'HASIL_AKHIR', 'ANGGOTA'));

-- 2. Terbitkan daftar anggota aktif
create or replace function public.publish_member_announcement(p_judul text, p_batch_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_items jsonb;
  v_count integer;
  v_id    uuid;
  v_url   text;
  v_site  text;
  v_logo  text;
  v_org   text;
  v_batch text;
  v_lines text;
  v_fields jsonb;
  v_embed jsonb;
  v_body  jsonb;
begin
  if not public.is_panitia() then
    raise exception 'Akses ditolak.';
  end if;
  if char_length(btrim(coalesce(p_judul, ''))) < 3 then
    raise exception 'Judul pengumuman minimal 3 karakter.';
  end if;

  select coalesce(jsonb_agg(
           jsonb_build_object(
             'no_registrasi', m.registration_number,
             'nama_roblox', m.nama_roblox,
             'divisi', m.divisi
           ) order by m.member_code), '[]'::jsonb),
         count(*)
    into v_items, v_count
    from public.members m
   where m.status_anggota = 'AKTIF'
     and (p_batch_id is null or m.batch_id = p_batch_id);

  insert into public.announcements (jenis, judul, batch_id, items, jumlah, published_by)
  values ('ANGGOTA', btrim(p_judul), p_batch_id, v_items, v_count, auth.uid())
  returning id into v_id;

  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'discord_webhook_url' limit 1;
  select decrypted_secret into v_site from vault.decrypted_secrets where name = 'site_url' limit 1;
  select logo_url, organization_name into v_logo, v_org from public.organization_settings where id = 1;
  select name into v_batch from public.recruitment_batches where id = p_batch_id;

  select coalesce(string_agg(
           format('🔹 `%s`  **%s**  ·  _%s_', t.item->>'no_registrasi', t.item->>'nama_roblox', t.item->>'divisi'),
           E'\n' order by t.n), '')
    into v_lines
    from jsonb_array_elements(v_items) with ordinality as t(item, n);

  if length(v_lines) > 950 then
    v_lines := left(v_lines, 950) || E'\n➕ Daftar lengkap tersedia di website.';
  end if;

  v_fields := jsonb_build_array(
    jsonb_build_object('name', '📂 Jenis', 'value', '**Database Anggota**', 'inline', true),
    jsonb_build_object('name', '👥 Jumlah Anggota', 'value', '**' || v_count::text || '**', 'inline', true),
    jsonb_build_object('name', '🗓️ Waktu Terbit',
      'value', to_char(now() at time zone 'Asia/Jakarta', 'DD/MM/YYYY HH24:MI') || ' WIB',
      'inline', true)
  );
  if v_batch is not null then
    v_fields := v_fields || jsonb_build_array(
      jsonb_build_object('name', '🏷️ Gelombang', 'value', '**' || v_batch || '**', 'inline', false));
  end if;
  if v_count > 0 then
    v_fields := v_fields || jsonb_build_array(
      jsonb_build_object('name', '📋 Daftar Anggota Aktif', 'value', v_lines, 'inline', false));
  end if;

  v_embed := jsonb_build_object(
    'author', jsonb_build_object('name', '📢 ' || coalesce(v_org, 'LEMDIKLAT POLRI') || '  •  DATA ANGGOTA'),
    'title', '👥 ' || left(btrim(p_judul), 250),
    'description', format(
      E'> 🎉 **Daftar resmi anggota LEMDIKLAT POLRI yang berstatus AKTIF.**\n\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n✅ **Total: %s anggota**',
      v_count),
    'color', 3066993,
    'fields', v_fields,
    'footer', jsonb_build_object('text', '🔒 Dokumen resmi  •  Data diambil dari database anggota'),
    'timestamp', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS') || 'Z'
  );

  if coalesce(v_site, '') <> '' then
    v_embed := v_embed || jsonb_build_object('url', rtrim(v_site, '/') || '/pengumuman');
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
      raise warning 'Discord data anggota gagal: %', sqlerrm;
    end;
  end if;

  insert into public.notifications (jenis, judul, pesan, tautan)
  values ('PENGUMUMAN', 'Data anggota diterbitkan',
          btrim(p_judul) || ' diterbitkan dengan ' || v_count || ' anggota aktif.', '/pengumuman');

  return jsonb_build_object('id', v_id, 'jumlah', v_count);
end;
$$;

grant execute on function public.publish_member_announcement(text, uuid) to authenticated;
