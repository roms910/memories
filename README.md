# The Memory's — Private Couple Journal

Starter project mobile-first untuk dua orang: private room, journal, kartu kreatif, foto, dan surat dengan jadwal buka.

## Isi proyek
- `index.html` — struktur halaman
- `styles.css` — desain Soft Romantic responsif
- `app.js` — autentikasi, room, journal, editor kartu, surat
- `config.js` — konfigurasi Supabase
- `supabase/schema.sql` — tabel, RPC, RLS, dan bucket Storage

## Menjalankan
1. Buat project di https://supabase.com.
2. Buka **SQL Editor** pada project Supabase.
3. Salin seluruh isi `supabase/schema.sql`, lalu jalankan.
4. Buka **Project Settings → API**. Salin Project URL dan anon/public key.
5. Isi `SUPABASE_URL` dan `SUPABASE_ANON_KEY` di `config.js`.
6. Jalankan folder ini melalui web server statis atau deploy ke Vercel/Netlify.
   Jangan membuka `index.html` langsung dengan `file://` untuk penggunaan normal.
7. Buat akun dengan email dan password. Jika konfirmasi email aktif, verifikasi email terlebih dahulu.
8. Pengguna pertama membuat room dan membagikan kode. Pengguna kedua daftar/login, lalu gabung memakai kode itu.

## Deploy cepat ke Vercel
- Buat repository GitHub, unggah isi folder ini.
- Import repository di Vercel sebagai project.
- Framework preset: **Other**; Build command dan Output Directory dikosongkan (root project).
- Deploy.

## Catatan penting
- Gunakan hanya Supabase **anon/public key** di frontend. Jangan pernah menaruh `service_role` key.
- Room dibatasi dua akun melalui RPC database.
- RLS membatasi data room kepada anggota room.
- Upload foto memakai bucket `memory-assets`. Starter ini menggunakan URL publik agar foto dapat ditampilkan pada kartu.
- Pengaturan waktu surat pada versi starter adalah penguncian tampilan di UI, bukan enkripsi kriptografis. Isi surat masih dapat dibaca anggota room yang memeriksa database/API. Jangan gunakan untuk rahasia yang membutuhkan kerahasiaan kuat sebelum waktu pembukaan.
- Editor mendukung teks, foto, stiker, bentuk, warna latar, font pilihan, ukuran, rotasi, efek sederhana, layer, preview, dan ekspor PNG.
- Layout lipat dua saat ini berupa panduan garis lipatan pada kanvas. Animasi lipat 3D dan editor dua panel penuh dapat dikembangkan pada iterasi berikutnya.
- Font yang disediakan adalah pilihan awal dari Google Fonts, bukan ratusan font. Stiker juga berupa koleksi awal emoji.
- Realtime menyegarkan daftar journal, kartu, dan surat saat ada perubahan. Kolaborasi mengedit satu kartu secara bersamaan belum memakai presence/locking.

## Troubleshooting
- Jika muncul `Database belum siap`, pastikan schema sudah dijalankan di project Supabase yang sama dengan URL/key di config.
- Jika daftar akun tidak langsung masuk, periksa email konfirmasi dan pengaturan Authentication → Providers → Email.
- Untuk uji lokal, gunakan extension Live Server atau server statis sederhana.
