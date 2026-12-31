-- =====================================================================
-- DISCORD VIA BOT (menggantikan webhook). Jalankan PERTAMA dari file Discord.
-- Syarat: token bot dan ID channel utama sudah disimpan di Vault (lihat panduan).
-- =====================================================================

-- Fungsi inti: kirim pesan ke channel lewat bot.
-- Tidak mengirim ke channel lain bila channel yang dipilih kosong. Error langsung dilaporkan.
create or replace function public.discord_post(p_channel text, p_payload jsonb)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token   text;
  v_channel text;
  v_id      bigint;
begin
  select decrypted_secret into v_token
    from vault.decrypted_secrets where name = 'discord_bot_token' limit 1;
  if coalesce(v_token, '') = '' then
    raise exception 'Token bot Discord belum disimpan di Vault.';
  end if;

  v_channel := coalesce(
    nullif(btrim(coalesce(p_channel, '')), ''),
    (select decrypted_secret from vault.decrypted_secrets where name = 'discord_default_channel_id' limit 1)
  );
  if coalesce(v_channel, '') = '' then
    raise exception 'Channel Discord belum dipilih dan channel default belum diatur.';
  end if;
  if v_channel !~ '^[0-9]+$' then
    raise exception 'ID channel Discord tidak valid.';
  end if;

  select net.http_post(
    url := 'https://discord.com/api/v10/channels/' || v_channel || '/messages',
    body := p_payload,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bot ' || v_token),
    timeout_milliseconds := 5000
  ) into v_id;

  return v_id;
end;
$$;

-- Pengirim umum: notifikasi biasa ke channel default. Notifikasi PENGUMUMAN dilewati.
create or replace function public.send_discord_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_site  text;
  v_color integer;
  v_embed jsonb;
begin
  if new.jenis = 'PENGUMUMAN' then
    return new;
  end if;

  select decrypted_secret into v_site from vault.decrypted_secrets where name = 'site_url' limit 1;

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

  perform public.discord_post(null, jsonb_build_object('embeds', jsonb_build_array(v_embed)));
  return new;
exception when others then
  raise warning 'Discord notifikasi gagal: %', sqlerrm;
  return new;
end;
$$;

drop trigger if exists trg_notifications_discord on public.notifications;
create trigger trg_notifications_discord
  after insert on public.notifications
  for each row execute function public.send_discord_notification();
