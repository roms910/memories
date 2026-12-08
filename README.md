# The Memory's — Firebase Edition

Aplikasi web mobile-first untuk ruang privat dua orang, jurnal bersama, editor kartu, foto, dan surat terjadwal. Frontend tetap HTML/CSS/JavaScript tanpa proses build.

## Fitur yang tersedia pada versi ini
- Firebase Authentication: daftar, masuk, dan keluar menggunakan email/password.
- Private room: buat room dan bagikan kode 8 karakter; maksimal dua anggota.
- Journal bersama dengan sinkronisasi Firestore realtime.
- Card studio: teks, foto, stiker, bentuk, warna, pilihan font, ukuran, rotasi, efek, layer, preview, dan ekspor PNG.
- Foto dikompres menjadi WebP, maksimal sisi 1200 px, lalu disimpan sebagai dokumen aset privat Firestore.
- Secret letters: metadata surat dapat dilihat anggota room, tetapi dokumen isi surat baru dapat dibaca Firestore setelah waktu `unlockAt`.
- Firestore Security Rules membatasi akses berdasarkan anggota room.

## Setup Firebase (tanpa upgrade Blaze)
1. Buka https://console.firebase.google.com/ lalu buat project.
2. Di **Authentication → Sign-in method**, aktifkan **Email/Password**.
3. Di **Firestore Database**, buat database dalam **Production mode**.
4. Buka **Project settings → General → Your apps → Web app**. Daftarkan aplikasi Web dan salin konfigurasi `apiKey`, `authDomain`, `projectId`, dan `appId`.
5. Isi nilai tersebut di `config.js`. Jangan memasukkan service-account JSON atau private key ke frontend.
6. Di **Firestore → Rules**, tempel isi `firestore.rules`, lalu klik Publish.
7. Untuk hosting, pasang Firebase CLI di komputer/lingkungan yang mendukung Node.js, jalankan `firebase login`, `firebase use --add`, lalu `firebase deploy`.

### Menjalankan lokal dari Android
Folder harus dibuka melalui HTTP server, bukan `file://`. Contoh di Termux dari folder proyek:

```sh
python -m http.server 8080
```

Buka `http://127.0.0.1:8080` di browser HP. Untuk deploy Hosting, gunakan Firebase CLI dari lingkungan Node.js yang mendukung instalasi CLI.

## Struktur Firestore

```text
users/{uid}
roomInvites/{sha256-code}
rooms/{roomId}
  members/{uid}
  joinRequests/{uid} (bukti join sementara)
  journal/{entryId}
  cards/{cardId}
  assets/{assetId}
  letters/{letterId}
    sealedContent/body
```

Kode undangan mentah disimpan pada profil pemilik room agar tidak ditampilkan kepada orang yang hanya mengetahui ID room. Koleksi `roomInvites` hanya mengizinkan `get` dokumen berdasarkan hash dan tidak mengizinkan listing.

## Batasan penting paket gratis
- Jangan aktifkan Firebase Storage; pada kebijakan saat ini, Cloud Storage memerlukan paket Blaze.
- Jangan menambahkan Cloud Functions atau layanan berbayar tanpa memeriksa ketentuan paket.
- Firestore memiliki kuota gratis dan batas ukuran dokumen 1 MiB. Foto dikompres dan disimpan terpisah dengan batas data URL 700.000 karakter per aset. Hindari menyimpan banyak foto besar.
- Firebase Spark bukan layanan tanpa batas. Jika kuota produk terlampaui, akses produk dapat dihentikan sampai kuota reset.
- Hosting Firebase memiliki kuota gratis, bukan tanpa batas.
- Email/password dipilih agar tidak bergantung pada SMS berbayar.

## Catatan keamanan dan perilaku
- Room ID acak dan koleksi room tidak dapat di-list. Pengguna yang sudah login perlu membaca dokumen room saat bergabung menggunakan kode.
- Maksimal dua anggota dijaga melalui array `memberUids` pada dokumen room dan aturan update Firestore.
- Isi surat disimpan di subkoleksi terpisah. Rules menolak pembacaan sampai `request.time >= unlockAt`; ini bukan sekadar menyembunyikan teks di antarmuka.
- Jangan menganggap aplikasi ini sebagai brankas untuk informasi yang sangat sensitif. Pemilik proyek Firebase tetap mengendalikan proyek dan aturan backend.
- Editor lipat dua masih berupa panduan lipatan, belum animasi 3D. Belum ada kolaborasi mengedit satu kanvas secara bersamaan, undo/redo, crop interaktif, atau ratusan font/stiker.
- Perubahan kartu tersimpan saat tombol **Simpan** ditekan. Aset foto yang diunggah tetapi tidak dipakai dapat tertinggal di Firestore; penghapusan aset otomatis belum disediakan.

## Deploy Firebase Hosting
File `firebase.json` sudah disediakan. Dari direktori proyek yang sama:

```sh
firebase login
firebase use --add
firebase deploy
```

Pilih project Firebase yang benar saat `firebase use --add`. Pastikan `config.js` sudah diisi sebelum deploy.
