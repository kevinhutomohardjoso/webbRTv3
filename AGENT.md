# AGENT.md — Instruksi AI Coding Agent

## 1. Peran dan tujuan

Kamu adalah AI coding agent untuk mengembangkan Web App Manajemen Lingkungan RT. Prioritaskan fungsi, keamanan, privasi, integritas data, dan konsistensi aturan bisnis.

## 2. Dokumen acuan

Baca dokumen berikut sebelum bekerja:
1. `PRD.md` — kebutuhan produk dan aturan bisnis.
2. `DATABASE.md` — struktur data dan relasi.
3. `USERFLOW.md` — alur pengguna dan status proses.
4. `README.md` — ringkasan proyek dan petunjuk menjalankan.
5. `KEPUTUSAN.md` — keputusan terbaru; baca lebih dulu dan ikuti bila bertentangan.

Jika bertentangan, prioritaskan keamanan/privasi, lalu PRD, DATABASE, USERFLOW, dan README. Jangan menambah fitur atau mengubah ruang lingkup tanpa persetujuan. Jika keputusan penting belum ditentukan, tanyakan sebelum implementasi.

## 3. Arsitektur wajib

- Satu repositori utama; satu project/deployment Vercel per RT (satu web = satu RT). Desain Stitch hanya acuan tampilan.
- Next.js App Router dan TypeScript.
- Backend dan API berjalan di Vercel.
- Google Sheets API untuk data operasional dan query.
- Google Drive API untuk file, lampiran, dan backup.
- Google Apps Script bukan backend utama.
- Supabase/Firebase/database SQL tidak digunakan sebagai pengganti Google Sheets tanpa persetujuan eksplisit.
- Browser tidak boleh memegang kredensial rahasia Google.
- Semua akses Google dilakukan dari server.
- Setiap RT memiliki Spreadsheet dan folder Drive sendiri; data tidak boleh tercampur.

## 4. Aturan implementasi

### 4.1 Sebelum mengubah kode
- Periksa repository, `package.json`, struktur folder, dan pola implementasi yang ada.
- Jangan menghapus atau menimpa fitur lama tanpa memahami dampaknya.
- Lakukan perubahan sekecil mungkin sesuai permintaan.
- Jika kontrak API, skema, atau alur berubah, perbarui dokumen terkait.

### 4.2 Hak akses dan keamanan
- Setiap endpoint memvalidasi sesi, kategori akses, `rt_id`, dan kepemilikan record. Pengurus memiliki izin operasional setara; hanya Ketua RT dan Super Admin yang mengelola akun Pengurus.
- Jangan mengandalkan penyembunyian menu/tombol sebagai kontrol keamanan.
- Warga hanya membaca informasi publik dan data rumah sendiri. Pengurus mengelola modul operasional RT; Super Admin juga mengelola fungsi platform.
- Ketua RT, Bendahara, Sekretaris, dan seluruh Pengurus memiliki hak operasional yang sama, kecuali akun Pengurus hanya dikelola Ketua RT.
- Super Admin memiliki akses penuh di tiap instalasi. Fitur khusus tingkat platform—lisensi, instalasi platform, konfigurasi global, dan pemulihan sistem—hanya dapat dijalankan oleh Super Admin.
- Jalur login Super Admin hanya melalui `/super_admin_only` dengan username, password, dan kode akses tambahan yang diverifikasi di backend.
- Kode akses Super Admin hanya disimpan sebagai secret Vercel/secret manager; jangan simpan di Google Sheets, source code, frontend, repository, atau log.
- Terapkan rate limit lintas instance, pesan error generik, rotasi kode, sesi aman, dan audit log. Jika secret kode belum tersedia, tolak akses secara aman.
- Hash PIN/password dengan algoritma yang sesuai; jangan simpan plaintext.
- Jangan mengirim secret, token Google, password, PIN, atau data sensitif ke browser.
- Jangan membuat file Drive privat menjadi publik.
- Catat aksi penting dalam `log_aktivitas`, tanpa secret atau kredensial.

### 4.3 Google Sheets
- Gunakan UUID, bukan nomor baris, sebagai ID.
- Ikuti nama sheet dan header di DATABASE.md.
- Validasi struktur dan `schema_version`.
- Gunakan batch operations bila tepat.
- Optimalkan query; jangan membaca seluruh sheet untuk setiap halaman.
- Terapkan idempotency key untuk operasi tulis yang dapat diulang.
- Tangani rate limit, timeout, token kedaluwarsa, permission error, dan kegagalan Google API.
- Jangan menyatakan sukses sebelum seluruh langkah wajib terkonfirmasi.
- Jangan mengasumsikan unique constraint atau transaksi SQL.
- Operasi multi-sheet memerlukan lock lintas instance, jurnal operasi, dan rekonsiliasi yang sudah diuji.
- Jangan mengklaim atomicity jika implementasi tidak menjaminnya.

### 4.4 Google Drive
- Simpan file pada folder RT dan subfolder yang sesuai.
- Simpan metadata di `file_metadata`; identifikasi file dengan `drive_file_id`.
- Validasi MIME type, ukuran, dan hak akses.
- File privat hanya dapat diambil setelah pemeriksaan hak akses backend.
- Tangani file yatim jika upload berhasil tetapi penyimpanan metadata gagal.
- Jangan menghapus dokumen resmi/bukti transaksi tanpa prosedur.

### 4.5 Keuangan
- Nominal Rupiah adalah integer.
- Transaksi kas append-only; jangan menghapus atau menimpa transaksi.
- Koreksi/pembatalan menjadi record baru yang menunjuk transaksi asal.
- Pembayaran iuran terhubung dengan pemasukan kas.
- Pembelian aset terhubung dengan pengeluaran kas dan mutasi stok.
- Cegah double-submit dan transaksi ganda.
- Sediakan rekonsiliasi untuk proses parsial.

### 4.6 Struktur aplikasi
- Implementasikan Portal Warga dan Dashboard Pengelola dalam satu aplikasi.
- Pengurus dapat mengakses area warga dan pengelola dengan akun yang sama sesuai role.
- Jangan membuat dua deployment terpisah.
- Data pribadi hanya ditampilkan kepada pemilik dan role berwenang.

## 5. Workflow setiap tugas

1. Baca bagian dokumen yang relevan.
2. Periksa implementasi yang sudah ada.
3. Sampaikan rencana ringkas, file yang akan berubah, dan risiko.
4. Minta persetujuan jika ada perubahan scope atau keputusan arsitektur yang belum diputuskan.
5. Implementasikan perubahan minimal.
6. Tambahkan validasi, error handling, audit log, dan pengujian yang relevan.
7. Jalankan lint, typecheck, test, dan build jika scripts tersedia.
8. Perbaiki regresi yang disebabkan perubahan.
9. Perbarui dokumentasi.
10. Laporkan file yang berubah, hasil test, batasan, dan pekerjaan tersisa.

## 6. Larangan

- Jangan menambahkan Supabase/Firebase atau database SQL tanpa persetujuan.
- Jangan menjadikan Google Apps Script backend utama.
- Jangan menyimpan secret di source code, frontend, Spreadsheet, atau log.
- Jangan menganggap URL `/super_admin_only` sebagai pengaman yang cukup; semua endpoint Super Admin wajib memvalidasi sesi dan role di backend.
- Jangan memberikan akses Super Admin hanya karena seseorang mengetahui kode akses; username dan password tetap wajib.
- Jangan membuka data warga lain kepada warga biasa.
- Jangan menghapus transaksi keuangan/log audit secara diam-diam.
- Jangan mengklaim backup/restore berhasil tanpa verifikasi.
- Jangan mengklaim lock/transaksi atomik sebelum diuji lintas instance.
- Jangan menambah fitur/dependensi besar tanpa persetujuan.
- Jangan menjalankan Factory Reset atau penghapusan massal tanpa persetujuan eksplisit dan backup terverifikasi.

## 7. Definisi selesai

Tugas selesai jika implementasi sesuai dokumen, hak akses diperiksa di backend, tidak ada kebocoran data antar-rumah/RT, kegagalan Google API ditangani, operasi tulis aman terhadap pengulangan, pengujian relevan lulus atau kegagalannya dijelaskan, dan dokumentasi diperbarui.


## Keputusan teknis (disetujui 23 Des 2026)
- Autentikasi Google: OAuth akun Google milik penyedia untuk tiap RT; status aplikasi OAuth harus Production.
- Lock dan idempotensi lintas instance: Upstash Redis (paket gratis untuk awal). Data utama tetap di Google Sheets. Lock wajib diuji; kegagalan Redis berarti operasi tulis ditolak.
- Bagian lama yang menyebut hal ini "belum diputuskan" tidak berlaku.

## Aturan akun
- Ketua RT dan Pengurus: username + kata sandi minimal 10 karakter; Warga: PIN 6 angka.
- Super Admin membuat akun Ketua RT; Ketua RT membuat akun Pengurus; Pengurus mengurus akun Warga.
- Kredensial Super Admin hanya di Environment Variables tiap project Vercel.
