# Web App Manajemen Lingkungan RT

Satu aplikasi web administrasi RT dengan dua area: **Portal Warga** dan **Dashboard Pengelola/Super Admin**.

## Tujuan

Mengelola data warga, iuran, kas, aset, pengumuman, surat, tamu, jadwal, aduan, laporan, backup, dan lisensi dalam satu aplikasi.

## Arsitektur

- Deployment: Vercel
- Framework: Next.js App Router + TypeScript
- Backend: server-side logic dan API Routes di Vercel
- Data operasional: Google Sheets API
- File dan arsip: Google Drive API
- Repository: satu repo utama untuk seluruh instalasi RT
- Instalasi: satu web = satu RT; tiap RT punya project Vercel, akun Google, data, dan secret sendiri

Google Apps Script bukan backend utama. Supabase tidak digunakan. Browser tidak mengakses Google API dengan secret.

## Dua area aplikasi

### Portal Warga
Warga melihat informasi umum RT dan data rumahnya sendiri: iuran, pembayaran, aduan, pengajuan surat, jadwal, pengumuman, dan kontak penting.

### Dashboard Pengelola
Ketua RT, Bendahara, Sekretaris, dan seluruh Pengurus mengelola seluruh modul operasional RT. Hanya Ketua RT (dan Super Admin) yang mengelola akun Pengurus.

### Akses Super Admin
Super Admin memiliki akses penuh di tiap instalasi, termasuk semua modul operasional RT. Hanya Super Admin yang dapat menjalankan fungsi tingkat platform seperti lisensi, instalasi platform, konfigurasi global, dan pemulihan sistem. Super Admin/IT Support masuk melalui `/super_admin_only`, bukan halaman login warga. Login membutuhkan username, password, dan kode akses khusus yang diverifikasi di backend. Kode akses disimpan sebagai secret Vercel/secret manager, tidak disimpan di Google Sheets atau source code. URL khusus bukan pengganti autentikasi.

## Dokumen proyek

| Dokumen | Fungsi |
|---|---|
| `PRD.md` | Kebutuhan produk dan aturan bisnis |
| `DATABASE.md` | Struktur sheet, kolom, relasi, integritas data |
| `AGENT.md` | Instruksi AI coding agent |
| `USERFLOW.md` | Alur pengguna dan proses utama |
| `README.md` | Ringkasan proyek dan cara menjalankan |

## Prasyarat

- Node.js LTS yang kompatibel dengan versi Next.js proyek.
- Package manager yang digunakan repository.
- Akun Vercel dan project deployment.
- Google Cloud project dengan Google Sheets API dan Google Drive API aktif.
- OAuth client Google dan database Upstash Redis.
- Spreadsheet dan folder Drive khusus untuk setiap RT.

## Environment variables

Nama berikut adalah usulan. Sesuaikan dengan implementasi aktual. Jangan commit nilai rahasia.

```env
APP_BASE_URL=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REFRESH_TOKEN=
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
DEFAULT_RT_ID=
DEFAULT_SPREADSHEET_ID=
DEFAULT_DRIVE_ROOT_FOLDER_ID=
SESSION_SECRET=
SUPER_ADMIN_USERNAME=
SUPER_ADMIN_PASSWORD_HASH=
SUPER_ADMIN_ACCESS_CODE_HASH=
LICENSE_SYNC_SECRET=
```

Catatan:
- `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, dan `UPSTASH_REDIS_REST_TOKEN` disimpan sebagai secret di Vercel.
- Nama isian sama untuk semua RT, nilainya diisi per project di Vercel. Lokal memakai `.env.local` berisi data percobaan; repo hanya menyimpan `.env.example` kosong.
- `SESSION_SECRET` dan `LICENSE_SYNC_SECRET` harus kuat dan unik.
- `SUPER_ADMIN_ACCESS_CODE_HASH` adalah hash kode akses khusus Super Admin; nilai kode asli tidak boleh disimpan di repository atau Spreadsheet. Implementasi harus memakai verifikasi hash yang aman dan prosedur rotasi secret.
- Jangan menyimpan secret di Google Sheets.
- Autentikasi Google memakai OAuth akun penyedia untuk tiap RT.

## Menjalankan lokal

Perintah umum berikut harus disesuaikan dengan scripts di `package.json`:

```bash
npm install
npm run dev
```

Pemeriksaan jika script tersedia:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Jangan membuat script kosong hanya agar pemeriksaan tampak berhasil.

## Prinsip operasional

1. Setiap RT menggunakan Spreadsheet dan folder Drive sendiri.
2. Semua akses Google dilakukan dari server.
3. Setiap endpoint memvalidasi sesi, kategori akses, `rt_id`, dan kepemilikan data. Akun Pengurus hanya dikelola Ketua RT dan Super Admin.
4. Gunakan UUID, idempotency key, audit log, dan rekonsiliasi.
5. Data kas tidak boleh dihapus atau ditimpa diam-diam.
6. Backup harus diverifikasi sebelum dianggap berhasil.
7. Perubahan skema memiliki versi dan prosedur migrasi.

## Peringatan teknis

Google Sheets bukan database relasional/transaksional. Sebelum produksi, uji kapasitas, kuota, konkurensi, locking lintas Vercel instances, idempotensi, dan pemulihan transaksi parsial. Jangan gunakan sistem untuk transaksi keuangan riil sebelum konsistensi transaksi terbukti.

## Status keputusan

Hal yang masih perlu ditetapkan sebelum produksi:
- Pengujian lock Upstash Redis lintas instance.
- Penyimpanan terpisah untuk Panel Pusat.
- Format nomor surat dan kebijakan retensi data.
