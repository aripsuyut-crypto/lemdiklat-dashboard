-- =====================================================================
-- LEMDIKLAT POLRI MANAGEMENT SYSTEM
-- SKEMA DATABASE LENGKAP (Supabase PostgreSQL)
--
-- Cara menjalankan:
--   1. Buka Supabase Dashboard > SQL Editor > New query
--   2. Tempel seluruh isi file ini, lalu klik Run
--   3. Jalankan sekali saja pada project yang masih kosong
-- =====================================================================

create extension if not exists pgcrypto;

-- =====================================================================
-- 1. SEQUENCE
-- =====================================================================
create sequence if not exists public.applicant_number_seq start 1;
create sequence if not exists public.member_code_seq start 1;

-- =====================================================================
-- 2. FUNGSI UMUM
-- =====================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- =====================================================================
-- 3. TABEL
-- =====================================================================

-- 3.1 profiles : akun panitia (terhubung ke auth.users)
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null unique,
  full_name   text not null default '',
  jabatan     text not null default 'Panitia',
  avatar_url  text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Fungsi cek akses: hanya akun panitia yang aktif
create or replace function public.is_panitia()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_active
  );
$$;

-- Otomatis membuat profil saat akun Auth dibuat oleh pengelola
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, ''), '@', 1))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3.2 organization_settings : satu baris pengaturan (singleton)
create table public.organization_settings (
  id                   smallint primary key default 1 check (id = 1),
  organization_name    text not null default 'LEMDIKLAT POLRI',
  tagline              text not null default 'MENDIDIK, MELATIH, MEMBENTUK PERSONEL YANG PROFESIONAL.',
  logo_url             text,
  color_primary        text not null default '#A61924' check (color_primary ~ '^#[0-9A-Fa-f]{6}$'),
  color_dark           text not null default '#151515' check (color_dark ~ '^#[0-9A-Fa-f]{6}$'),
  color_gold           text not null default '#C9A34A' check (color_gold ~ '^#[0-9A-Fa-f]{6}$'),
  signer_name          text not null default '',
  signer_title         text not null default 'KALEMDIKLAT',
  document_prefix      text not null default 'LEMDIKLAT',
  document_counter     integer not null default 0 check (document_counter >= 0),
  registration_info    text not null default '',
  discord_contact      text not null default '',
  default_passing_phase1 numeric(5,2) not null default 60 check (default_passing_phase1 between 0 and 100),
  default_passing_phase2 numeric(5,2) not null default 70 check (default_passing_phase2 between 0 and 100),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

insert into public.organization_settings (id) values (1) on conflict (id) do nothing;

-- 3.3 recruitment_batches : gelombang rekrutmen
create table public.recruitment_batches (
  id                  uuid primary key default gen_random_uuid(),
  name                text not null unique check (char_length(btrim(name)) between 3 and 120),
  description         text not null default '',
  opens_at            timestamptz,
  closes_at           timestamptz,
  max_participants    integer check (max_participants is null or max_participants > 0),
  passing_phase1      numeric(5,2) check (passing_phase1 is null or passing_phase1 between 0 and 100),
  passing_phase2      numeric(5,2) check (passing_phase2 is null or passing_phase2 between 0 and 100),
  is_active           boolean not null default false,
  archived_at         timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint batch_dates_valid check (opens_at is null or closes_at is null or closes_at > opens_at)
);

-- 3.4 applicants : data pendaftar (identitas diminta sekali, dipakai di PHASE 2)
create table public.applicants (
  id                   uuid primary key default gen_random_uuid(),
  registration_number  text not null unique,
  access_code          text not null,
  batch_id             uuid not null references public.recruitment_batches(id) on delete restrict,
  nama_roblox          text not null check (char_length(btrim(nama_roblox)) between 3 and 40),
  pangkat              text not null check (char_length(btrim(pangkat)) between 2 and 60),
  umur                 integer not null check (umur between 10 and 99),
  divisi               text not null check (char_length(btrim(divisi)) between 2 and 80),
  status               text not null default 'MENUNGGU ADMINISTRASI' check (status in (
                         'MENUNGGU ADMINISTRASI',
                         'MENUNGGU PENILAIAN PHASE 1',
                         'LOLOS PHASE 1',
                         'TIDAK LOLOS PHASE 1',
                         'MENUNGGU WAWANCARA',
                         'SUDAH DIWAWANCARAI',
                         'MENUNGGU KEPUTUSAN',
                         'DITERIMA',
                         'TIDAK DITERIMA')),
  status_reason        text,
  phase1_submitted_at  timestamptz,
  phase1_locked        boolean not null default false,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

-- Cegah pendaftaran ganda: nama Roblox yang sama tidak boleh dua kali dalam satu gelombang
create unique index applicants_unique_name_per_batch
  on public.applicants (batch_id, lower(btrim(nama_roblox)));

-- 3.5 phase1_questions : bank soal PHASE 1 (25 soal)
create table public.phase1_questions (
  id           uuid primary key default gen_random_uuid(),
  nomor        integer not null unique check (nomor between 1 and 25),
  bagian       text not null,
  pertanyaan   text not null,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- 3.6 phase1_answers : jawaban peserta PHASE 1
create table public.phase1_answers (
  id            uuid primary key default gen_random_uuid(),
  applicant_id  uuid not null references public.applicants(id) on delete cascade,
  question_id   uuid not null references public.phase1_questions(id) on delete restrict,
  jawaban       text not null default '' check (char_length(jawaban) <= 4000),
  saved_at      timestamptz not null default now(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint phase1_answer_unique unique (applicant_id, question_id)
);

-- 3.7 phase1_scores : nilai PHASE 1 per soal (0 - 4)
create table public.phase1_scores (
  id            uuid primary key default gen_random_uuid(),
  applicant_id  uuid not null references public.applicants(id) on delete cascade,
  question_id   uuid not null references public.phase1_questions(id) on delete restrict,
  skor          smallint not null check (skor between 0 and 4),
  catatan       text not null default '' check (char_length(catatan) <= 1000),
  dinilai_oleh  uuid references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint phase1_score_unique unique (applicant_id, question_id)
);

-- 3.8 phase2_questions : bank pertanyaan wawancara (15 pertanyaan)
create table public.phase2_questions (
  id           uuid primary key default gen_random_uuid(),
  nomor        integer not null unique check (nomor between 1 and 15),
  pertanyaan   text not null,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- 3.9 interview_schedules : jadwal dan status wawancara
create table public.interview_schedules (
  id                  uuid primary key default gen_random_uuid(),
  applicant_id        uuid not null references public.applicants(id) on delete cascade,
  dijadwalkan_pada    timestamptz not null,
  media               text not null default '' check (char_length(media) <= 120),
  pewawancara_id      uuid references public.profiles(id) on delete set null,
  status              text not null default 'DIJADWALKAN' check (status in (
                        'DIJADWALKAN', 'BERLANGSUNG', 'SELESAI', 'DIBATALKAN')),
  rekomendasi         text check (rekomendasi is null or rekomendasi in (
                        'SANGAT DIREKOMENDASIKAN',
                        'DIREKOMENDASIKAN',
                        'DIPERTIMBANGKAN',
                        'TIDAK DIREKOMENDASIKAN')),
  catatan             text not null default '' check (char_length(catatan) <= 2000),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

-- 3.10 phase2_scores : nilai wawancara per pertanyaan (0 - 5)
create table public.phase2_scores (
  id            uuid primary key default gen_random_uuid(),
  applicant_id  uuid not null references public.applicants(id) on delete cascade,
  question_id   uuid not null references public.phase2_questions(id) on delete restrict,
  interview_id  uuid references public.interview_schedules(id) on delete set null,
  skor          smallint not null check (skor between 0 and 5),
  catatan       text not null default '' check (char_length(catatan) <= 1000),
  dinilai_oleh  uuid references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint phase2_score_unique unique (applicant_id, question_id)
);

-- 3.11 final_decisions : keputusan akhir (riwayat disimpan, hanya satu yang aktif)
create table public.final_decisions (
  id                          uuid primary key default gen_random_uuid(),
  applicant_id                uuid not null references public.applicants(id) on delete cascade,
  keputusan                   text not null check (keputusan in ('DITERIMA', 'TIDAK DITERIMA')),
  catatan                     text not null default '' check (char_length(catatan) <= 2000),
  diputuskan_oleh             uuid references public.profiles(id) on delete set null,
  nama_pengambil_keputusan    text not null default '',
  diputuskan_pada             timestamptz not null default now(),
  is_current                  boolean not null default true,
  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now()
);

create unique index final_decisions_one_current
  on public.final_decisions (applicant_id) where is_current;

-- 3.12 members : database anggota yang diterima
create table public.members (
  id                   uuid primary key default gen_random_uuid(),
  member_code          text not null unique,
  applicant_id         uuid not null unique references public.applicants(id) on delete restrict,
  registration_number  text not null unique,
  nama_roblox          text not null,
  pangkat              text not null,
  umur                 integer not null check (umur between 10 and 99),
  divisi               text not null,
  batch_id             uuid not null references public.recruitment_batches(id) on delete restrict,
  tanggal_diterima     timestamptz not null default now(),
  status_anggota       text not null default 'AKTIF' check (status_anggota in ('AKTIF', 'NONAKTIF', 'CUTI')),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

-- 3.13 documents : arsip dokumen resmi
create table public.documents (
  id                       uuid primary key default gen_random_uuid(),
  nomor_dokumen            text not null unique,
  jenis                    text not null check (jenis in (
                             'SK',
                             'SURAT_PENERIMAAN',
                             'PENGUMUMAN_HASIL',
                             'SURAT_UNDANGAN_WAWANCARA',
                             'SURAT_PENUGASAN_INSTRUKTUR',
                             'LAPORAN_HASIL_SELEKSI')),
  judul                    text not null check (char_length(btrim(judul)) between 3 and 200),
  applicant_id             uuid references public.applicants(id) on delete set null,
  batch_id                 uuid references public.recruitment_batches(id) on delete set null,
  tanggal_dokumen          date not null default current_date,
  nama_penandatangan       text not null default '',
  jabatan_penandatangan    text not null default '',
  data                     jsonb not null default '{}'::jsonb,
  file_path                text,
  dibuat_oleh              uuid references public.profiles(id) on delete set null,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

-- 3.14 notifications : notifikasi internal untuk seluruh panitia
create table public.notifications (
  id            uuid primary key default gen_random_uuid(),
  jenis         text not null default 'INFO' check (jenis in (
                  'INFO', 'PENDAFTARAN', 'SELEKSI', 'WAWANCARA', 'KEPUTUSAN', 'DOKUMEN')),
  judul         text not null,
  pesan         text not null default '',
  tautan        text,
  applicant_id  uuid references public.applicants(id) on delete cascade,
  dibaca_oleh   uuid[] not null default '{}',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- 3.15 activity_logs : catatan aktivitas (tidak dapat diubah atau dihapus)
create table public.activity_logs (
  id           bigint generated always as identity primary key,
  actor_id     uuid references public.profiles(id) on delete set null,
  actor_email  text not null default '',
  aksi         text not null,
  entitas      text not null,
  entitas_id   text,
  ringkasan    text not null default '',
  perubahan    jsonb,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- =====================================================================
-- 4. INDEX UNTUK PENCARIAN DAN FILTER
-- =====================================================================
create index idx_applicants_batch_status on public.applicants (batch_id, status);
create index idx_applicants_created_at   on public.applicants (created_at desc);
create index idx_applicants_nama         on public.applicants (lower(nama_roblox));
create index idx_applicants_divisi       on public.applicants (divisi);
create index idx_interview_applicant     on public.interview_schedules (applicant_id, dijadwalkan_pada desc);
create index idx_final_decisions_app     on public.final_decisions (applicant_id, diputuskan_pada desc);
create index idx_members_batch           on public.members (batch_id);
create index idx_members_divisi          on public.members (divisi);
create index idx_documents_jenis         on public.documents (jenis, created_at desc);
create index idx_documents_applicant     on public.documents (applicant_id);
create index idx_notifications_created   on public.notifications (created_at desc);
create index idx_activity_created        on public.activity_logs (created_at desc);
create index idx_activity_actor          on public.activity_logs (actor_id);
create index idx_activity_entitas        on public.activity_logs (entitas, entitas_id);

-- =====================================================================
-- 5. TRIGGER updated_at
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'organization_settings', 'recruitment_batches', 'applicants',
    'phase1_questions', 'phase1_answers', 'phase1_scores', 'phase2_questions',
    'interview_schedules', 'phase2_scores', 'final_decisions', 'members',
    'documents', 'notifications'
  ] loop
    execute format(
      'create trigger trg_%I_updated before update on public.%I for each row execute function public.set_updated_at()',
      t, t);
  end loop;
end $$;

-- =====================================================================
-- 6. KODE OTOMATIS: nomor registrasi dan kode akses pendaftar
-- =====================================================================
create or replace function public.assign_applicant_codes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.registration_number is null or new.registration_number = '' then
    new.registration_number := 'LEMDIKLAT-' || to_char(now(), 'YYYY') || '-' ||
      lpad(nextval('public.applicant_number_seq')::text, 4, '0');
  end if;
  if new.access_code is null or new.access_code = '' then
    new.access_code := upper(left(replace(gen_random_uuid()::text, '-', ''), 8));
  end if;
  return new;
end;
$$;

create trigger trg_applicants_codes
  before insert on public.applicants
  for each row execute function public.assign_applicant_codes();

create or replace function public.assign_member_code()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.member_code is null or new.member_code = '' then
    new.member_code := 'ANG-' || lpad(nextval('public.member_code_seq')::text, 5, '0');
  end if;
  return new;
end;
$$;

create trigger trg_members_code
  before insert on public.members
  for each row execute function public.assign_member_code();

-- =====================================================================
-- 7. VALIDASI BACKEND: tahapan seleksi
-- =====================================================================

-- Jadwal wawancara hanya untuk peserta yang sudah lolos PHASE 1
create or replace function public.check_interview_eligibility()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare v_status text;
begin
  select status into v_status from public.applicants where id = new.applicant_id;
  if v_status not in ('LOLOS PHASE 1', 'MENUNGGU WAWANCARA', 'SUDAH DIWAWANCARAI', 'MENUNGGU KEPUTUSAN') then
    raise exception 'Jadwal wawancara hanya untuk peserta yang lolos PHASE 1 (status saat ini: %)', v_status;
  end if;
  return new;
end;
$$;

create trigger trg_interview_eligibility
  before insert on public.interview_schedules
  for each row execute function public.check_interview_eligibility();

-- Nilai wawancara hanya untuk peserta yang sudah dijadwalkan wawancara
create or replace function public.check_phase2_score_eligibility()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare v_status text;
begin
  select status into v_status from public.applicants where id = new.applicant_id;
  if v_status not in ('MENUNGGU WAWANCARA', 'SUDAH DIWAWANCARAI', 'MENUNGGU KEPUTUSAN') then
    raise exception 'Nilai PHASE 2 hanya untuk peserta pada tahap wawancara (status saat ini: %)', v_status;
  end if;
  return new;
end;
$$;

create trigger trg_phase2_score_eligibility
  before insert or update on public.phase2_scores
  for each row execute function public.check_phase2_score_eligibility();

-- Keputusan akhir hanya setelah peserta diwawancarai
create or replace function public.prepare_final_decision()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare v_status text;
begin
  select status into v_status from public.applicants where id = new.applicant_id;
  if v_status not in ('SUDAH DIWAWANCARAI', 'MENUNGGU KEPUTUSAN') then
    raise exception 'Keputusan akhir hanya dapat dibuat setelah peserta diwawancarai (status saat ini: %)', v_status;
  end if;

  if new.diputuskan_oleh is null then
    new.diputuskan_oleh := auth.uid();
  end if;

  new.nama_pengambil_keputusan := coalesce(
    (select nullif(full_name, '') from public.profiles where id = new.diputuskan_oleh),
    (select email from public.profiles where id = new.diputuskan_oleh),
    ''
  );

  -- Keputusan sebelumnya menjadi riwayat
  update public.final_decisions
     set is_current = false
   where applicant_id = new.applicant_id and is_current;

  return new;
end;
$$;

create trigger trg_final_decision_prepare
  before insert on public.final_decisions
  for each row execute function public.prepare_final_decision();

-- Keputusan akhir langsung memperbarui status peserta
create or replace function public.apply_final_decision()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.applicants
     set status = new.keputusan,
         status_reason = 'Keputusan akhir oleh ' || new.nama_pengambil_keputusan
   where id = new.applicant_id;
  return new;
end;
$$;

create trigger trg_final_decision_apply
  after insert on public.final_decisions
  for each row execute function public.apply_final_decision();

-- Wawancara dijadwalkan: status peserta berubah menjadi MENUNGGU WAWANCARA
create or replace function public.after_interview_scheduled()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.applicants
     set status = 'MENUNGGU WAWANCARA'
   where id = new.applicant_id and status = 'LOLOS PHASE 1';
  return new;
end;
$$;

create trigger trg_interview_after_insert
  after insert on public.interview_schedules
  for each row execute function public.after_interview_scheduled();

-- Wawancara selesai: status peserta berubah menjadi SUDAH DIWAWANCARAI
create or replace function public.after_interview_completed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'SELESAI' and old.status is distinct from 'SELESAI' then
    update public.applicants
       set status = 'SUDAH DIWAWANCARAI'
     where id = new.applicant_id and status = 'MENUNGGU WAWANCARA';
  end if;
  return new;
end;
$$;

create trigger trg_interview_after_update
  after update on public.interview_schedules
  for each row execute function public.after_interview_completed();

-- =====================================================================
-- 8. NOTIFIKASI OTOMATIS
-- =====================================================================
create or replace function public.notify_applicant_events()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notifications (jenis, judul, pesan, tautan, applicant_id)
    values ('PENDAFTARAN', 'Pendaftar baru',
            new.nama_roblox || ' (' || new.registration_number || ') mendaftar.',
            '/pendaftaran', new.id);
  else
    if old.phase1_submitted_at is null and new.phase1_submitted_at is not null then
      insert into public.notifications (jenis, judul, pesan, tautan, applicant_id)
      values ('SELEKSI', 'Jawaban PHASE 1 dikirim',
              new.nama_roblox || ' (' || new.registration_number || ') mengirim jawaban PHASE 1.',
              '/phase-1', new.id);
    end if;

    if new.status is distinct from old.status then
      if new.status = 'LOLOS PHASE 1' then
        insert into public.notifications (jenis, judul, pesan, tautan, applicant_id)
        values ('SELEKSI', 'Peserta lolos PHASE 1',
                new.nama_roblox || ' (' || new.registration_number || ') dinyatakan lolos PHASE 1.',
                '/phase-2', new.id);
      elsif new.status = 'TIDAK LOLOS PHASE 1' then
        insert into public.notifications (jenis, judul, pesan, tautan, applicant_id)
        values ('SELEKSI', 'Peserta tidak lolos',
                new.nama_roblox || ' (' || new.registration_number || ') tidak lolos PHASE 1.',
                '/phase-1', new.id);
      end if;
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_applicants_notify
  after insert or update on public.applicants
  for each row execute function public.notify_applicant_events();

create or replace function public.notify_interview_events()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notifications (jenis, judul, pesan, tautan, applicant_id)
    values ('WAWANCARA', 'Jadwal wawancara dibuat',
            'Wawancara PHASE 2 dijadwalkan pada ' ||
            to_char(new.dijadwalkan_pada at time zone 'Asia/Jakarta', 'DD-MM-YYYY HH24:MI') || ' WIB.',
            '/phase-2', new.applicant_id);
  elsif new.status = 'SELESAI' and old.status is distinct from 'SELESAI' then
    insert into public.notifications (jenis, judul, pesan, tautan, applicant_id)
    values ('WAWANCARA', 'Penilaian wawancara diselesaikan',
            'Penilaian wawancara PHASE 2 telah diselesaikan.',
            '/phase-2', new.applicant_id);
  end if;
  return new;
end;
$$;

create trigger trg_interview_notify
  after insert or update on public.interview_schedules
  for each row execute function public.notify_interview_events();

create or replace function public.notify_decision_events()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notifications (jenis, judul, pesan, tautan, applicant_id)
  values ('KEPUTUSAN', 'Keputusan akhir dibuat',
          'Keputusan: ' || new.keputusan || ' oleh ' || new.nama_pengambil_keputusan || '.',
          '/hasil-seleksi', new.applicant_id);
  return new;
end;
$$;

create trigger trg_decision_notify
  after insert on public.final_decisions
  for each row execute function public.notify_decision_events();

create or replace function public.notify_document_events()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notifications (jenis, judul, pesan, tautan, applicant_id)
  values (
    'DOKUMEN',
    case when new.jenis = 'SK' then 'SK diterbitkan' else 'Dokumen dibuat' end,
    new.judul || ' (' || new.nomor_dokumen || ').',
    '/dokumen',
    new.applicant_id
  );
  return new;
end;
$$;

create trigger trg_document_notify
  after insert on public.documents
  for each row execute function public.notify_document_events();

-- =====================================================================
-- 9. ACTIVITY LOG
-- =====================================================================
create or replace function public.log_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor  uuid := auth.uid();
  v_email  text;
  v_id     text;
  v_aksi   text;
  v_detail jsonb;
begin
  select email into v_email from public.profiles where id = v_actor;

  v_aksi := case tg_op when 'INSERT' then 'BUAT' when 'UPDATE' then 'UBAH' else 'HAPUS' end;

  if tg_op = 'DELETE' then
    v_id := old.id::text;
    v_detail := jsonb_build_object('sebelum', to_jsonb(old));
  elsif tg_op = 'UPDATE' then
    v_id := new.id::text;
    v_detail := jsonb_build_object('sebelum', to_jsonb(old), 'sesudah', to_jsonb(new));
  else
    v_id := new.id::text;
    v_detail := jsonb_build_object('sesudah', to_jsonb(new));
  end if;

  insert into public.activity_logs (actor_id, actor_email, aksi, entitas, entitas_id, ringkasan, perubahan)
  values (
    v_actor,
    coalesce(v_email, ''),
    v_aksi,
    tg_table_name,
    v_id,
    initcap(lower(v_aksi)) || ' data ' || tg_table_name,
    v_detail
  );

  return coalesce(new, old);
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'organization_settings', 'recruitment_batches', 'applicants',
    'phase1_scores', 'phase2_scores', 'interview_schedules', 'final_decisions',
    'members', 'documents'
  ] loop
    execute format(
      'create trigger trg_%I_audit after insert or update or delete on public.%I for each row execute function public.log_activity()',
      t, t);
  end loop;
end $$;

-- Log tidak dapat diubah atau dihapus, termasuk oleh pengguna biasa
create or replace function public.protect_activity_logs()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Activity log tidak dapat diubah atau dihapus.';
end;
$$;

create trigger trg_activity_logs_immutable
  before update or delete on public.activity_logs
  for each row execute function public.protect_activity_logs();

-- =====================================================================
-- 10. FUNGSI RPC UNTUK PENDAFTAR (TANPA LOGIN)
-- =====================================================================

-- Pendaftaran publik. Mengembalikan nomor registrasi dan kode akses (ditampilkan sekali).
create or replace function public.register_applicant(
  p_batch_id    uuid,
  p_nama_roblox text,
  p_pangkat     text,
  p_umur        integer,
  p_divisi      text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_batch  public.recruitment_batches%rowtype;
  v_count  integer;
  v_row    public.applicants%rowtype;
begin
  select * into v_batch from public.recruitment_batches where id = p_batch_id;
  if not found or not v_batch.is_active or v_batch.archived_at is not null then
    raise exception 'Gelombang rekrutmen tidak tersedia.';
  end if;
  if v_batch.opens_at is not null and now() < v_batch.opens_at then
    raise exception 'Pendaftaran belum dibuka.';
  end if;
  if v_batch.closes_at is not null and now() > v_batch.closes_at then
    raise exception 'Pendaftaran sudah ditutup.';
  end if;

  if v_batch.max_participants is not null then
    select count(*) into v_count from public.applicants where batch_id = p_batch_id;
    if v_count >= v_batch.max_participants then
      raise exception 'Kuota peserta gelombang ini sudah penuh.';
    end if;
  end if;

  if p_nama_roblox is null or char_length(btrim(p_nama_roblox)) not between 3 and 40 then
    raise exception 'Nama Roblox harus 3 sampai 40 karakter.';
  end if;
  if p_pangkat is null or char_length(btrim(p_pangkat)) not between 2 and 60 then
    raise exception 'Pangkat tidak valid.';
  end if;
  if p_umur is null or p_umur < 10 or p_umur > 99 then
    raise exception 'Umur harus antara 10 dan 99.';
  end if;
  if p_divisi is null or char_length(btrim(p_divisi)) not between 2 and 80 then
    raise exception 'Divisi / satuan kerja tidak valid.';
  end if;

  begin
    insert into public.applicants (batch_id, nama_roblox, pangkat, umur, divisi)
    values (p_batch_id, btrim(p_nama_roblox), btrim(p_pangkat), p_umur, btrim(p_divisi))
    returning * into v_row;
  exception when unique_violation then
    raise exception 'Nama Roblox ini sudah terdaftar pada gelombang tersebut.';
  end;

  return jsonb_build_object(
    'registration_number', v_row.registration_number,
    'access_code', v_row.access_code
  );
end;
$$;

-- Memastikan nomor registrasi dan kode akses cocok. Dipakai oleh fungsi PHASE 1.
create or replace function public.verify_applicant_access(p_reg text, p_code text)
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_id uuid;
begin
  select id into v_id
    from public.applicants
   where registration_number = upper(btrim(coalesce(p_reg, '')))
     and access_code = upper(btrim(coalesce(p_code, '')));
  if v_id is null then
    raise exception 'Nomor registrasi atau kode akses tidak valid.';
  end if;
  return v_id;
end;
$$;

-- Mengambil formulir PHASE 1 beserta jawaban yang sudah tersimpan.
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

-- Autosave jawaban satu soal.
create or replace function public.save_phase1_answer(
  p_reg         text,
  p_code        text,
  p_question_id uuid,
  p_jawaban     text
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

-- Kirim jawaban PHASE 1. Semua soal wajib terisi, lalu jawaban dikunci.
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

-- =====================================================================
-- 11. FUNGSI KHUSUS PANITIA
-- =====================================================================

-- Mengubah status peserta. Alasan wajib diisi.
create or replace function public.set_applicant_status(
  p_applicant_id uuid,
  p_status       text,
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
    raise exception 'Alasan perubahan status wajib diisi (minimal 5 karakter).';
  end if;

  update public.applicants
     set status = p_status,
         status_reason = btrim(p_alasan)
   where id = p_applicant_id;
end;
$$;

-- Membuka kembali jawaban PHASE 1 agar peserta dapat memperbaikinya.
create or replace function public.unlock_phase1(p_applicant_id uuid, p_alasan text)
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
    raise exception 'Alasan membuka kembali jawaban wajib diisi.';
  end if;

  update public.applicants
     set phase1_locked = false,
         status_reason = 'Jawaban PHASE 1 dibuka kembali: ' || btrim(p_alasan)
   where id = p_applicant_id;
end;
$$;

-- Memasukkan peserta yang diterima ke database anggota.
create or replace function public.add_member_from_applicant(p_applicant_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_app public.applicants%rowtype;
  v_id  uuid;
begin
  if not public.is_panitia() then
    raise exception 'Akses ditolak.';
  end if;

  select * into v_app from public.applicants where id = p_applicant_id for update;
  if not found then
    raise exception 'Peserta tidak ditemukan.';
  end if;
  if v_app.status <> 'DITERIMA' then
    raise exception 'Hanya peserta berstatus DITERIMA yang dapat dimasukkan ke database anggota.';
  end if;
  if exists (select 1 from public.members where applicant_id = p_applicant_id) then
    raise exception 'Peserta ini sudah terdaftar sebagai anggota.';
  end if;

  insert into public.members (applicant_id, registration_number, nama_roblox, pangkat, umur, divisi, batch_id)
  values (v_app.id, v_app.registration_number, v_app.nama_roblox, v_app.pangkat, v_app.umur, v_app.divisi, v_app.batch_id)
  returning id into v_id;

  return v_id;
end;
$$;

-- Nomor dokumen otomatis, contoh: 001/SK/LEMDIKLAT/2026
create or replace function public.next_document_number(p_kode text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_counter integer;
  v_prefix  text;
begin
  if not public.is_panitia() then
    raise exception 'Akses ditolak.';
  end if;

  update public.organization_settings
     set document_counter = document_counter + 1
   where id = 1
  returning document_counter, document_prefix into v_counter, v_prefix;

  return lpad(v_counter::text, 3, '0') || '/' || p_kode || '/' || v_prefix || '/' || to_char(now(), 'YYYY');
end;
$$;

-- Ringkasan untuk dashboard. Waktu mengikuti zona Asia/Jakarta.
create or replace function public.get_dashboard_stats()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select case
    when not public.is_panitia() then '{}'::jsonb
    else jsonb_build_object(
      'total_pendaftar',       (select count(*) from public.applicants),
      'pendaftar_hari_ini',    (select count(*) from public.applicants
                                 where created_at >= (date_trunc('day', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta')),
      'menunggu_administrasi', (select count(*) from public.applicants where status = 'MENUNGGU ADMINISTRASI'),
      'peserta_phase1',        (select count(*) from public.applicants where phase1_submitted_at is not null),
      'lolos_phase1',          (select count(*) from public.applicants where status = 'LOLOS PHASE 1'),
      'peserta_phase2',        (select count(distinct applicant_id) from public.interview_schedules),
      'menunggu_keputusan',    (select count(*) from public.applicants where status = 'MENUNGGU KEPUTUSAN'),
      'total_diterima',        (select count(*) from public.applicants where status = 'DITERIMA'),
      'total_tidak_diterima',  (select count(*) from public.applicants where status = 'TIDAK DITERIMA')
    )
  end;
$$;

-- =====================================================================
-- 12. VIEW HASIL PENILAIAN
-- =====================================================================

-- Nilai PHASE 1 = total skor (maks 100). Rumus: total / (jumlah soal x 4) x 100
create or replace view public.phase1_results
with (security_invoker = true) as
select
  a.id            as applicant_id,
  a.registration_number,
  a.nama_roblox,
  a.batch_id,
  coalesce(sum(s.skor), 0)  as total_skor,
  count(s.id)               as jumlah_dinilai,
  round(
    coalesce(sum(s.skor), 0)::numeric
    / nullif((select count(*) from public.phase1_questions where is_active) * 4, 0) * 100
  , 2) as nilai
from public.applicants a
left join public.phase1_scores s on s.applicant_id = a.id
group by a.id;

-- Nilai PHASE 2 = (total skor / 75) x 100, dengan kategori rekomendasi
create or replace view public.phase2_results
with (security_invoker = true) as
select
  x.applicant_id,
  x.registration_number,
  x.total_skor,
  x.jumlah_dinilai,
  x.nilai,
  case
    when x.nilai >= 90 then 'SANGAT DIREKOMENDASIKAN'
    when x.nilai >= 80 then 'DIREKOMENDASIKAN'
    when x.nilai >= 70 then 'DIPERTIMBANGKAN'
    else 'TIDAK DIREKOMENDASIKAN'
  end as kategori
from (
  select
    a.id as applicant_id,
    a.registration_number,
    coalesce(sum(s.skor), 0) as total_skor,
    count(s.id)              as jumlah_dinilai,
    round(
      coalesce(sum(s.skor), 0)::numeric
      / nullif((select count(*) from public.phase2_questions where is_active) * 5, 0) * 100
    , 2) as nilai
  from public.applicants a
  left join public.phase2_scores s on s.applicant_id = a.id
  group by a.id
) x;

-- =====================================================================
-- 13. DATA AWAL: 25 SOAL PHASE 1
-- =====================================================================
insert into public.phase1_questions (nomor, bagian, pertanyaan) values
  (1,  'PENGETAHUAN DASAR LEMDIKLAT', 'Apa yang kamu ketahui tentang LEMDIKLAT POLRI?'),
  (2,  'PENGETAHUAN DASAR LEMDIKLAT', 'Apa tujuan utama dibentuknya LEMDIKLAT dalam lingkungan POLRI Roleplay?'),
  (3,  'PENGETAHUAN DASAR LEMDIKLAT', 'Jelaskan visi dan misi LEMDIKLAT menurut pemahamanmu.'),
  (4,  'PENGETAHUAN DASAR LEMDIKLAT', 'Mengapa pendidikan dan pelatihan penting dalam membentuk anggota yang berkualitas?'),
  (5,  'PENGETAHUAN DASAR LEMDIKLAT', 'Apa perbedaan LEMDIKLAT dengan satuan kerja lainnya?'),
  (6,  'TUGAS DAN TANGGUNG JAWAB', 'Jelaskan tugas utama seorang anggota LEMDIKLAT.'),
  (7,  'TUGAS DAN TANGGUNG JAWAB', 'Apa tanggung jawab seorang instruktur dalam melaksanakan pendidikan?'),
  (8,  'TUGAS DAN TANGGUNG JAWAB', 'Bagaimana cara memastikan pendidikan berjalan dengan tertib dan teratur?'),
  (9,  'TUGAS DAN TANGGUNG JAWAB', 'Apa yang harus dilakukan apabila peserta tidak memahami materi yang diberikan?'),
  (10, 'TUGAS DAN TANGGUNG JAWAB', 'Bagaimana cara menjaga kualitas pendidikan di lingkungan LEMDIKLAT?'),
  (11, 'KEPEMIMPINAN DAN KEDISIPLINAN', 'Apa arti kedisiplinan menurut pandanganmu?'),
  (12, 'KEPEMIMPINAN DAN KEDISIPLINAN', 'Bagaimana cara kamu memberikan contoh kedisiplinan kepada peserta didik?'),
  (13, 'KEPEMIMPINAN DAN KEDISIPLINAN', 'Apa yang akan kamu lakukan jika seorang peserta tidak mematuhi peraturan pendidikan?'),
  (14, 'KEPEMIMPINAN DAN KEDISIPLINAN', 'Bagaimana sikapmu apabila mendapatkan teguran dari atasan?'),
  (15, 'KEPEMIMPINAN DAN KEDISIPLINAN', 'Menurutmu, sifat apa yang wajib dimiliki seorang anggota LEMDIKLAT?'),
  (16, 'PENYELESAIAN MASALAH DAN PROFESIONALISME', 'Bagaimana cara menghadapi peserta yang sering mengganggu jalannya pendidikan?'),
  (17, 'PENYELESAIAN MASALAH DAN PROFESIONALISME', 'Apa yang akan kamu lakukan apabila terjadi perselisihan antara sesama instruktur?'),
  (18, 'PENYELESAIAN MASALAH DAN PROFESIONALISME', 'Bagaimana cara menyelesaikan masalah tanpa memperkeruh keadaan?'),
  (19, 'PENYELESAIAN MASALAH DAN PROFESIONALISME', 'Apa tindakanmu apabila mengetahui anggota LEMDIKLAT menyalahgunakan wewenangnya?'),
  (20, 'PENYELESAIAN MASALAH DAN PROFESIONALISME', 'Bagaimana cara menjaga nama baik dan profesionalisme LEMDIKLAT?'),
  (21, 'MOTIVASI DAN KOMITMEN', 'Apa alasan utama kamu ingin bergabung dengan LEMDIKLAT?'),
  (22, 'MOTIVASI DAN KOMITMEN', 'Apa kontribusi yang dapat kamu berikan kepada LEMDIKLAT?'),
  (23, 'MOTIVASI DAN KOMITMEN', 'Program apa yang ingin kamu kembangkan apabila diterima?'),
  (24, 'MOTIVASI DAN KOMITMEN', 'Bagaimana cara kamu membagi waktu antara tugas LEMDIKLAT dan kegiatan lainnya?'),
  (25, 'MOTIVASI DAN KOMITMEN', 'Mengapa kami harus memilih kamu sebagai anggota LEMDIKLAT?')
on conflict (nomor) do nothing;

-- =====================================================================
-- 14. DATA AWAL: 15 PERTANYAAN WAWANCARA PHASE 2
-- =====================================================================
insert into public.phase2_questions (nomor, pertanyaan) values
  (1,  'Apa alasan kamu ingin menjadi bagian dari LEMDIKLAT?'),
  (2,  'Apa yang kamu ketahui mengenai tugas dan fungsi LEMDIKLAT?'),
  (3,  'Menurutmu, apa yang membuat seorang anggota LEMDIKLAT layak dipercaya?'),
  (4,  'Bagaimana cara kamu menjaga kedisiplinan dalam organisasi?'),
  (5,  'Apa yang akan kamu lakukan jika peserta tidak mematuhi instruksi?'),
  (6,  'Bagaimana sikapmu ketika menerima kritik dari atasan?'),
  (7,  'Jika terjadi konflik antara dua anggota, bagaimana kamu menyelesaikannya?'),
  (8,  'Bagaimana cara kamu menjalankan tugas ketika sedang memiliki banyak tanggung jawab?'),
  (9,  'Apa tindakanmu apabila rekan kerja tidak menjalankan tugasnya?'),
  (10, 'Bagaimana cara kamu menjaga profesionalisme ketika bertugas?'),
  (11, 'Jika kamu menemukan pelanggaran yang dilakukan anggota senior, apa yang akan kamu lakukan?'),
  (12, 'Bagaimana cara kamu menghadapi tekanan ketika menjalankan tugas?'),
  (13, 'Apa program yang ingin kamu kembangkan untuk LEMDIKLAT?'),
  (14, 'Apa kelebihan yang dapat kamu berikan kepada lembaga?'),
  (15, 'Mengapa LEMDIKLAT harus menerima kamu?')
on conflict (nomor) do nothing;

-- =====================================================================
-- 15. ROW LEVEL SECURITY
-- =====================================================================

-- Seluruh tabel operasional: hanya panitia aktif yang dapat mengakses
do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'recruitment_batches', 'organization_settings', 'applicants',
    'phase1_questions', 'phase1_answers', 'phase1_scores',
    'phase2_questions', 'interview_schedules', 'phase2_scores',
    'final_decisions', 'members', 'documents', 'notifications'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "panitia_full_access" on public.%I for all to authenticated using (public.is_panitia()) with check (public.is_panitia())',
      t);
  end loop;
end $$;

-- Activity log: panitia hanya dapat membaca dan menambah (login/logout), tidak mengubah
alter table public.activity_logs enable row level security;

create policy "panitia_read_activity"
  on public.activity_logs for select to authenticated
  using (public.is_panitia());

create policy "panitia_insert_own_activity"
  on public.activity_logs for insert to authenticated
  with check (public.is_panitia() and actor_id = auth.uid());

-- Pengunjung publik: hanya melihat gelombang yang aktif dan pengaturan dasar
create policy "public_read_active_batches"
  on public.recruitment_batches for select to anon
  using (is_active and archived_at is null);

create policy "public_read_settings"
  on public.organization_settings for select to anon
  using (true);

-- Tabel applicants TIDAK memiliki policy untuk anon.
-- Pendaftar hanya dapat berinteraksi lewat fungsi RPC di bagian 10.

-- =====================================================================
-- 16. VIEW DAN IZIN FUNGSI
-- =====================================================================
grant select on public.phase1_results to authenticated;
grant select on public.phase2_results to authenticated;

grant execute on function public.register_applicant(uuid, text, text, integer, text) to anon, authenticated;
grant execute on function public.get_phase1_form(text, text) to anon, authenticated;
grant execute on function public.save_phase1_answer(text, text, uuid, text) to anon, authenticated;
grant execute on function public.submit_phase1(text, text) to anon, authenticated;

grant execute on function public.set_applicant_status(uuid, text, text) to authenticated;
grant execute on function public.unlock_phase1(uuid, text) to authenticated;
grant execute on function public.add_member_from_applicant(uuid) to authenticated;
grant execute on function public.next_document_number(text) to authenticated;
grant execute on function public.get_dashboard_stats() to authenticated;

-- =====================================================================
-- 17. STORAGE: logo (publik) dan dokumen PDF (privat)
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('branding', 'branding', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

create policy "branding_panitia_manage"
  on storage.objects for all to authenticated
  using (bucket_id = 'branding' and public.is_panitia())
  with check (bucket_id = 'branding' and public.is_panitia());

create policy "documents_panitia_manage"
  on storage.objects for all to authenticated
  using (bucket_id = 'documents' and public.is_panitia())
  with check (bucket_id = 'documents' and public.is_panitia());

-- =====================================================================
-- SELESAI
-- Periksa di Table Editor: 15 tabel, dan view phase1_results serta phase2_results.
-- =====================================================================
