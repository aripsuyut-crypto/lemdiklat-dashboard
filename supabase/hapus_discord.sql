-- =====================================================================
-- HAPUS SEMUA INTEGRASI DISCORD dari database.
-- Jalankan di SQL Editor Supabase. Aman dijalankan ulang.
-- Pengumuman, anggota, dan notifikasi di dalam sistem tetap berjalan.
-- =====================================================================

-- 1. Trigger dan fungsi pengirim ke Discord
drop trigger if exists trg_notifications_discord on public.notifications;
drop function if exists public.send_discord_notification();

-- 2. Fungsi laporan ke Discord
drop function if exists public.kirim_laporan_data(text, text, uuid);
drop function if exists public.kirim_laporan_data(text, text, uuid, text);

-- 3. Fungsi daftar dan pilih channel
drop function if exists public.daftar_channel;
drop function if exists public.discord_channel_aktif;
drop function if exists public.pilih_channel;
drop function if exists public.list_discord_channels;
drop function if exists public.discord_post;

-- 4. Secret Discord di Vault (webhook, channel, dan bot)
delete from vault.secrets where name like 'discord%';

-- 5. Cek hasilnya: harus kosong
select name from vault.secrets where name like 'discord%';
select tgname from pg_trigger where tgname = 'trg_notifications_discord';
