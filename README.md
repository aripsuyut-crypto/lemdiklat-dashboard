# LEMDIKLAT POLRI MANAGEMENT SYSTEM

## Menjalankan proyek
1. `npm install`
2. Salin `.env.example` menjadi `.env`, lalu isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`.
3. `npm run dev` lalu buka http://localhost:5173

## Menyiapkan akun panitia (tahap 1)
Sistem tidak menyediakan pendaftaran akun bebas.
1. Supabase Dashboard > Authentication > Providers > Email: matikan **Allow new users to sign up**.
2. Supabase Dashboard > Authentication > Users > **Add user** > Create new user, isi email dan password panitia.
3. Login melalui `/login`.

## Status tahap
- [x] Tahap 1: struktur proyek, sistem desain, sidebar, login, route terlindungi, koneksi Supabase Auth
- [x] Tahap 2: skrip SQL 15 tabel, RLS, index, trigger
- [x] Tahap 3: pendaftaran publik `/register`
- [x] Tahap 4: PHASE 1 dan PHASE 2
- [x] Tahap 5: hasil akhir dan database anggota
- [~] Tahap 6: halaman tersedia; lihat catatan yang belum

## Online lewat Vercel
1. Unggah folder proyek ke GitHub (tanpa `.env`).
2. Di Vercel: Add New > Project, pilih repositori.
3. Isi Environment Variables `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`, lalu Deploy.
4. Di Supabase > Authentication > URL Configuration, tambahkan `https://alamat-anda/profile` ke Redirect URLs.
