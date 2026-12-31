-- =====================================================================
-- DAFTAR CHANNEL DISCORD untuk dropdown panitia (hanya nama, bukan URL)
-- Jalankan di SQL Editor Supabase. Aman dijalankan ulang.
-- Cara menambah channel: simpan URL webhook di Vault dengan nama discord_channel_<kunci>:
--   select vault.create_secret('URL_WEBHOOK', 'discord_channel_hasil', 'Hasil Seleksi');
-- 'utama' selalu memakai secret discord_webhook_url.
-- =====================================================================

create or replace function public.list_discord_channels()
returns table(kunci text, label text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_panitia() then
    raise exception 'Akses ditolak.';
  end if;

  return query
    select 'utama'::text, 'Channel utama'::text
     where exists (select 1 from vault.secrets s where s.name = 'discord_webhook_url')
    union all
    select substring(s.name from 'discord_channel_(.*)')::text,
           coalesce(nullif(s.description, ''), substring(s.name from 'discord_channel_(.*)'))::text
      from vault.secrets s
     where s.name like 'discord_channel_%'
    order by 1;
end;
$$;

grant execute on function public.list_discord_channels() to authenticated;
