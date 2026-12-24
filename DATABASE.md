# DATABASE.md — Skema Data Web App Manajemen RT

## 1. Tujuan dan prinsip

Dokumen ini mendefinisikan struktur data untuk satu aplikasi web dengan Portal Warga dan Dashboard Pengelola. Google Sheets menjadi penyimpanan operasional; Google Drive menyimpan file. Backend Next.js/API Routes berjalan di Vercel dan mengakses Google melalui API resmi.

Google Sheets bukan database relasional/transaksional penuh. Relasi, validasi, locking, idempotensi, dan rekonsiliasi harus diterapkan di backend. Jangan mengklaim transaksi atomik lintas sheet tanpa mekanisme yang benar-benar menjaminnya.

Prinsip:
- Satu RT memiliki Spreadsheet dan folder Drive terpisah.
- Gunakan UUID sebagai identitas record, bukan nomor baris.
- Simpan nominal Rupiah sebagai integer.
- Gunakan ISO 8601 untuk waktu penyimpanan dan tampilkan WIB.
- Data historis keuangan dan audit tidak dihapus.
- Gunakan `created_at`, `created_by`, `updated_at`, `updated_by` pada data yang dapat berubah.
- Operasi tulis penting memiliki idempotency key.
- Seluruh akses data dilakukan dari backend Vercel.

## 2. Konvensi kolom

| Kolom | Keterangan |
|---|---|
| `id` | UUID unik |
| `rt_id` | Identitas instalasi RT |
| `created_at` | Waktu pembuatan |
| `created_by` | ID pengguna pembuat |
| `updated_at` | Waktu perubahan terakhir |
| `updated_by` | ID pengguna pengubah |
| `is_active` | Status aktif data master |
| `archived_at` | Waktu arsip, jika ada |

Kolom umum digunakan sesuai kebutuhan tabel, bukan dipaksakan pada data yang tidak relevan.

## 3. Daftar sheet dan kolom

### 3.1 `pengaturan_rt`

Direkomendasikan format key-value:
`id`, `rt_id`, `key`, `value`, `value_type`, `updated_at`, `updated_by`.

Key minimum: `nama_rt`, `alamat_lingkungan`, `wa_admin_lupa_pin`, `jam_layanan`, `tanggal_cutoff`, `saldo_awal_tunai`, `saldo_awal_rekening`, `counter_surat`, `status_manual`, `expired_at`, `grace_until`, `spreadsheet_id`, `drive_root_folder_id`, `schema_version`.

Jangan menyimpan secret Google, token, password, PIN asli, kode akses Super Admin, hash kode akses Super Admin, atau secret sinkronisasi lisensi di sheet ini. Kode akses Super Admin dikelola sebagai secret di Vercel/secret manager.

### 3.2 `users`

`id`, `rt_id`, `username`, `password_hash`, `pin_hash`, `role`, `rumah_id`, `must_change_pin`, `failed_login_count`, `locked_until`, `is_active`, `last_login_at`, `created_at`, `created_by`, `updated_at`, `updated_by`.

Role: `warga`, `bendahara`, `sekretaris`, `ketua_rt`, `pengurus`, `super_admin`. Nilai jabatan `bendahara`, `sekretaris`, dan `ketua_rt` dipertahankan untuk identitas/struktur organisasi, tetapi ketiganya memiliki hak operasional yang sama, kecuali akun Pengurus hanya dikelola `ketua_rt`. Jabatan Pengurus lain memakai role `pengurus`. `super_admin` memiliki akses penuh di tiap instalasi; fungsi tingkat platform (lisensi, instalasi platform, konfigurasi global, dan pemulihan sistem) hanya untuk Super Admin. Akun Super Admin penyedia dikelola terpisah dari Spreadsheet RT. Jangan simpan kredensial plaintext.

### 3.3 `active_sessions`

`id`, `rt_id`, `user_id`, `session_token_hash`, `device_label`, `ip_address`, `created_at`, `last_seen_at`, `expires_at`, `revoked_at`, `revoked_by`, `is_active`.

Simpan hash/identifier sesi yang aman, bukan token sesi asli.

### 3.4 `rumah`

`id`, `rt_id`, `blok_rumah`, `alamat_detail`, `status_hunian`, `catatan`, `is_active`, `archived_at`, `created_at`, `created_by`, `updated_at`, `updated_by`.

`status_hunian`: `rumah_tetap`, `rumah_kosong`, `kontrakan`. `blok_rumah` unik per RT setelah trim dan uppercase.

### 3.5 `penghuni`

`id`, `rt_id`, `rumah_id`, `nama`, `nik`, `no_wa`, `hubungan_kepala_keluarga`, `tanggal_lahir`, `status_penghuni`, `is_kepala_keluarga`, `is_active`, `archived_at`, `created_at`, `created_by`, `updated_at`, `updated_by`.

NIK dan nomor WhatsApp unik per RT jika diisi. Batasi akses ke data sensitif.

### 3.6 `iuran`

`id`, `rt_id`, `rumah_id`, `jenis_iuran`, `kategori_iuran`, `periode`, `deskripsi`, `nominal_tagihan`, `nominal_terbayar`, `status`, `tanggal_jatuh_tempo`, `created_at`, `created_by`, `updated_at`, `updated_by`.

`jenis_iuran`: `rutin`, `insidental`. `status`: `belum_bayar`, `sebagian`, `lunas`, `dibatalkan`. Validasi kombinasi rumah, jenis, kategori, dan periode agar tidak ganda.

### 3.7 `pembayaran_iuran` (sheet tambahan yang direkomendasikan)

`id`, `rt_id`, `iuran_id`, `rumah_id`, `nominal_bayar`, `metode_pembayaran`, `tanggal_bayar`, `kas_transaction_id`, `status`, `request_id`, `catatan`, `created_at`, `created_by`.

`status`: `menunggu`, `disetujui`, `ditolak`. Kolom tambahan: `bukti_file_id`, `alasan_ditolak`, `diperiksa_oleh`, `diperiksa_at`. `kas_transaction_id` terisi setelah disetujui.

`metode_pembayaran`: `tunai`, `transfer`, `qris`, `lainnya`. Pembayaran harus terhubung dengan pemasukan `kas_rt`. Koreksi dilakukan dengan catatan pembalik/koreksi, bukan mengubah riwayat lama.

### 3.7A `tarif_iuran`

`id`, `rt_id`, `kategori_rumah`, `nominal`, `tanggal_tagih`, `otomatis_aktif`, `berlaku_mulai`, `created_at`, `created_by`. Tarif lama tidak ditimpa.

### 3.8 `kas_rt`

`id`, `rt_id`, `tanggal_transaksi`, `jenis_transaksi`, `kategori`, `deskripsi`, `nominal`, `sumber_dana`, `referensi_tipe`, `referensi_id`, `related_transaction_id`, `request_id`, `status`, `created_at`, `created_by`.

`jenis_transaksi`: `pemasukan`, `pengeluaran`, `koreksi`, `pembatalan`. `sumber_dana`: `tunai`, `rekening_qris`. Nominal integer positif. Tidak ada hard delete; koreksi membuat record baru yang menunjuk transaksi asal.

### 3.9 `aset`

`id`, `rt_id`, `nama_aset`, `kategori`, `jenis_aset`, `satuan`, `jumlah_tersedia`, `lokasi`, `kondisi`, `status`, `tanggal_perolehan`, `nilai_perolehan`, `kas_transaction_id`, `catatan`, `is_active`, `created_at`, `created_by`, `updated_at`, `updated_by`.

`jenis_aset`: `inventaris_pinjaman`, `habis_pakai`.

### 3.10 `stok`

`id`, `rt_id`, `aset_id`, `jenis_mutasi`, `jumlah`, `arah`, `referensi_id`, `kas_transaction_id`, `request_id`, `catatan`, `created_at`, `created_by`.

`jenis_mutasi`: `stok_awal`, `pembelian`, `pemakaian`, `peminjaman`, `pengembalian`, `penyesuaian`. Riwayat mutasi menjadi sumber audit; saldo dapat dihitung atau disimpan sebagai cache yang dapat dibangun ulang.

### 3.11 `pengumuman`

`id`, `rt_id`, `judul`, `isi`, `status`, `tanggal_terbit`, `tanggal_kedaluwarsa`, `created_at`, `created_by`, `updated_at`, `updated_by`.

`status`: `draft`, `terbit`, `arsip`.

### 3.12 `file_metadata`

`id`, `rt_id`, `drive_file_id`, `parent_folder_id`, `nama_file`, `mime_type`, `ukuran_bytes`, `kategori`, `referensi_tipe`, `referensi_id`, `access_scope`, `uploaded_at`, `uploaded_by`, `is_active`, `deleted_at`.

Kategori: `banner`, `pengumuman`, `surat`, `aduan`, `dokumen_rt`, `notulensi`, `backup`, `lainnya`. `access_scope`: `public_rt`, `private_owner`, `staff_only`, `it_support`. `staff_only` berarti seluruh Pengurus RT tanpa membedakan jabatan; `it_support` berarti Super Admin. File privat harus diakses melalui backend yang memeriksa hak akses. Jangan gunakan scope `chair_only` atau membatasi file operasional hanya untuk Ketua RT.

### 3.13 `pengajuan_surat`

`id`, `rt_id`, `rumah_id`, `pemohon_user_id`, `jenis_surat`, `keperluan`, `nomor_surat`, `status`, `catatan_pengurus`, `file_hasil_id`, `submitted_at`, `processed_at`, `processed_by`, `created_at`, `updated_at`.

Status: `diajukan`, `diproses`, `disetujui`, `ditolak`, `selesai`. Alokasi nomor surat harus menggunakan mekanisme lock/sequence lintas instance yang telah diuji.

### 3.14 `tamu`

`id`, `rt_id`, `rumah_id`, `nama_tamu`, `keterangan_tamu`, `tanggal_kedatangan`, `perkiraan_selesai`, `catatan`, `status`, `created_at`, `created_by`, `updated_at`, `updated_by`.

### 3.15 `aduan`

`id`, `rt_id`, `rumah_id`, `pelapor_user_id`, `judul`, `isi`, `status`, `catatan_tindak_lanjut`, `assigned_to`, `submitted_at`, `resolved_at`, `created_at`, `updated_at`.

Status: `diterima`, `diproses`, `selesai`. Warga hanya dapat membaca aduan milik rumahnya sendiri.

### 3.16 `aduan_status_history`

`id`, `rt_id`, `aduan_id`, `status_sebelumnya`, `status_baru`, `catatan`, `changed_at`, `changed_by`.

### 3.17 `kontak_penting`

`id`, `rt_id`, `nama`, `kategori`, `nomor_telepon`, `nomor_whatsapp`, `keterangan`, `urutan`, `is_active`, `created_at`, `created_by`, `updated_at`, `updated_by`.

### 3.18 `jadwal_kegiatan`

`id`, `rt_id`, `jenis`, `judul`, `deskripsi`, `tanggal_mulai`, `tanggal_selesai`, `lokasi`, `penanggung_jawab`, `status`, `created_at`, `created_by`, `updated_at`, `updated_by`.

Jenis: `kegiatan`, `rapat`, `kerja_bakti`, `ronda`. Status: `terjadwal`, `dibatalkan`, `selesai`.

### 3.19 `tata_tertib`

`id`, `rt_id`, `judul`, `isi`, `status`, `created_at`, `created_by`, `updated_at`, `updated_by`.

### 3.20 `notulensi`

`id`, `rt_id`, `judul_rapat`, `tanggal_rapat`, `ringkasan`, `file_id`, `created_at`, `created_by`, `updated_at`, `updated_by`.

### 3.21 `log_aktivitas`

`id`, `rt_id`, `actor_user_id`, `actor_role`, `action`, `entity_type`, `entity_id`, `summary`, `request_id`, `created_at`, `ip_address`. Catat event login Super Admin berhasil/gagal dan rotasi kode tanpa menyimpan kode, password, token, atau hash secret.

Jangan menyimpan PIN, password, token, atau secret di log. Log keuangan disimpan permanen.

### 3.22 `lisensi_rt` dan `riwayat_perpanjangan` (Panel Pusat)

Data Panel Pusat dipisahkan dari Spreadsheet operasional RT.

`lisensi_rt`: `id`, `rt_id`, `nama_instalasi`, `spreadsheet_id`, `drive_root_folder_id`, `deployment_url`, `status_manual`, `expired_at`, `grace_until`, `license_sync_secret_ref`, `updated_at`.

`riwayat_perpanjangan`: `id`, `rt_id`, `tanggal_transaksi`, `durasi`, `expired_at_sebelumnya`, `expired_at_baru`, `status`, `processed_by`, `created_at`.

`license_sync_secret_ref` hanya referensi secret manager, bukan secret mentah.


## 3A. Kebijakan hak akses (wajib)

- `warga`: hanya informasi publik RT dan data yang terkait dengan `rumah_id` miliknya.
- `bendahara`, `sekretaris`, `ketua_rt`, `pengurus`: hak operasional identik; akun Pengurus hanya dikelola `ketua_rt` dan `super_admin`. Semua Pengurus dapat membaca, membuat, mengubah, mengarsipkan, memproses, dan mengelola seluruh modul operasional RT, termasuk data rumah/penghuni, iuran, pembayaran, kas, aset/stok, surat, pengumuman, tamu, aduan, jadwal, tata tertib, notulensi, pengaturan operasional RT, laporan, dan log aktivitas (log hanya dapat ditinjau, tidak diubah/dihapus).
- Jabatan Pengurus disimpan untuk identitas, tampilan struktur organisasi, dan atribusi audit saja; tidak membatasi izin modul, kecuali pengelolaan akun Pengurus oleh `ketua_rt`.
- `super_admin`: akses penuh di tiap instalasi RT dan seluruh modul operasional, ditambah fungsi tingkat platform seperti lisensi, instalasi platform, konfigurasi global, dan pemulihan sistem.
- Seluruh tindakan sensitif tetap divalidasi di backend dan dicatat di `log_aktivitas`. Akses penuh tidak mengizinkan penghapusan/penimpaan diam-diam atas transaksi keuangan atau log audit.

## 4. Relasi utama

- `rumah` 1—N `penghuni`
- `rumah` 1—N `users`
- `rumah` 1—N `iuran`
- `iuran` 1—N `pembayaran_iuran`
- `pembayaran_iuran` terhubung ke `kas_rt`
- `aset` 1—N `stok`
- `rumah` 1—N `pengajuan_surat`
- `rumah` 1—N `tamu`
- `rumah` 1—N `aduan`
- `aduan` 1—N `aduan_status_history`
- Fitur yang memiliki lampiran terhubung ke `file_metadata`
- Aktivitas penting tercatat di `log_aktivitas`

## 5. Validasi unik

Karena Google Sheets tidak menyediakan unique constraint, backend harus memvalidasi dengan mekanisme koordinasi yang aman.

| Data | Aturan |
|---|---|
| `rumah.blok_rumah` | Unik per RT setelah normalisasi |
| `penghuni.nik` | Unik per RT jika diisi |
| `penghuni.no_wa` | Unik per RT jika diisi |
| `users.username` | Unik per RT |
| `kas_rt.request_id` | Unik |
| `pembayaran_iuran.request_id` | Unik |
| Tagihan iuran | Rumah + jenis + kategori + periode tervalidasi |
| Nomor surat | Unik per RT |

## 6. Konsistensi Google Sheets

- Buat UUID di backend.
- Gunakan idempotency key untuk operasi yang dapat diulang.
- Jangan mengandalkan single-process lock karena Vercel dapat menjalankan beberapa instance.
- `batchUpdate` mengurangi request tetapi bukan jaminan transaksi lintas proses/semua sheet.
- Catat operasi multi-langkah melalui operation journal/status pending agar kegagalan parsial dapat direkonsiliasi.
- Pembayaran iuran, kas, dan stok harus memiliki referensi silang.
- Jika mekanisme lock lintas instance tidak dapat dijamin, pilih layanan koordinasi yang sesuai atau ubah rancangan sebelum produksi. Jangan mengklaim atomicity yang tidak ada.

## 7. Google Drive

Folder induk per RT:
- `Banner`
- `Pengumuman`
- `Surat`
- `Aduan`
- `Dokumen RT`
- `Notulensi`
- `Backup`
- `Arsip`

Gunakan `drive_file_id`, bukan nama file, sebagai identitas. File privat diakses melalui backend setelah pemeriksaan hak akses.

## 8. Versi skema dan migrasi

- Simpan `schema_version`.
- Periksa sheet dan header wajib.
- Migrasi harus idempotent dan mencatat hasil.
- Backup sebelum migrasi berisiko.
- Jangan menghapus kolom lama secara otomatis.
- Laporkan sheet/kolom yang hilang atau tidak sesuai.

## 9. Keputusan yang masih perlu ditetapkan

- Satu akun atau beberapa akun anggota keluarga per rumah.
- Format final nomor surat.
- Retensi data tamu dan aduan.
- Apakah bukti pembayaran wajib atau opsional.
- Penyimpanan khusus Panel Pusat.
- Mekanisme lock/idempotency lintas Vercel instances yang akan dipakai dan diuji.


## Aturan akun (disetujui 23 Des 2026)
- Ketua RT dan Pengurus: username + kata sandi minimal 10 karakter. Warga tetap PIN 6 angka.
- Super Admin membuat akun Ketua RT; Ketua RT membuat akun Pengurus; Pengurus mengurus akun Warga.
- Pengurus lupa sandi direset Ketua RT; Ketua RT direset Super Admin. Sandi sementara wajib diganti.
- Akun Ketua RT, Pengurus, dan Warga ada di sheet `users` milik RT.
- Super Admin tidak disimpan di Google: `SUPER_ADMIN_USERNAME`, `SUPER_ADMIN_PASSWORD_HASH`, `SUPER_ADMIN_ACCESS_CODE_HASH` di Environment Variables project Vercel tiap RT, dengan nilai berbeda per RT.


## Keputusan teknis (disetujui 23 Des 2026)
- Autentikasi Google: OAuth akun Google milik penyedia untuk tiap RT; status aplikasi OAuth harus Production.
- Lock dan idempotensi lintas instance: Upstash Redis (paket gratis untuk awal). Data utama tetap di Google Sheets. Lock wajib diuji; kegagalan Redis berarti operasi tulis ditolak.
- Bagian lama yang menyebut hal ini "belum diputuskan" tidak berlaku.
