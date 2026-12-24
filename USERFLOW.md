# USERFLOW.md — Alur Pengguna Web App Manajemen RT

## 1. Aktor

- **Pengunjung:** belum login; hanya melihat informasi publik.
- **Warga:** mengakses informasi RT dan data rumah sendiri.
- **Pengurus (termasuk Ketua RT, Bendahara, dan Sekretaris):** mengelola semua modul operasional RT; hanya Ketua RT yang mengelola akun Pengurus.
- **Super Admin:** memiliki akses penuh di tiap instalasi, termasuk seluruh modul operasional, serta fungsi khusus tingkat platform seperti lisensi, instalasi platform, konfigurasi global, dan pemulihan sistem.

## 2. Alur tingkat tinggi

```mermaid
flowchart TD
    A[Pengunjung membuka aplikasi] --> B{Sudah login?}
    B -- Tidak --> C[Informasi umum RT]
    C --> D[Login]
    B -- Ya --> E[Validasi sesi di backend]
    D --> E
    E --> F{Sesi valid?}
    F -- Tidak --> G[Login ulang]
    F -- Ya --> H{Peran pengguna}
    H -- Warga --> I[Portal Warga]
    H -- Pengurus --> J[Portal Warga + Dashboard Pengelola]
    H -- Super Admin --> M[Dashboard RT + Panel Platform]
```

## 2.1 Jalur khusus Super Admin

Alamat khusus: `/super_admin_only`.

```mermaid
flowchart TD
    A[Super Admin membuka /super_admin_only] --> B[Form login khusus]
    B --> C[Masukkan username, password, dan kode akses]
    C --> D[Backend validasi format dan rate limit]
    D --> E[Verifikasi akun dan password]
    E --> F{Akun dan password valid?}
    F -- Tidak --> X[Tolak dengan pesan generik dan catat percobaan]
    F -- Ya --> G[Verifikasi kode akses dari secret Vercel]
    G --> H{Kode akses valid?}
    H -- Tidak --> X
    H -- Ya --> I[Periksa role Super Admin dan otorisasi akses instalasi]
    I --> J{Role dan cakupan valid?}
    J -- Tidak --> X
    J -- Ya --> K[Buat sesi Super Admin yang aman]
    K --> L[Masuk Panel Super Admin]
```

Mengetahui alamat `/super_admin_only` atau kode akses saja tidak cukup untuk masuk. Username, password, kode akses, dan pemeriksaan role tetap wajib. Kode akses tidak boleh dikirim ke browser, disimpan di Google Sheets, atau dicatat dalam log.

## 3. Login dan sesi

```mermaid
flowchart TD
    A[Pengguna mengisi identitas dan PIN/password] --> B[Backend validasi format]
    B --> C[Ambil akun dari sumber data/registry yang sesuai]
    C --> D{Akun aktif dan tidak terkunci?}
    D -- Tidak --> E[Tolak login dengan pesan aman]
    D -- Ya --> F[Verifikasi hash kredensial]
    F --> G{Kredensial benar?}
    G -- Tidak --> H[Tambah jumlah gagal]
    H --> I{Gagal 5 kali?}
    I -- Ya --> J[Kunci akun 15 menit]
    I -- Tidak --> E
    G -- Ya --> K{Sesi lama masih aktif?}
    K -- Ya --> L[Tolak atau minta reset sesi sesuai kebijakan]
    K -- Tidak --> M[Buat sesi aman]
    M --> N{Wajib ganti PIN?}
    N -- Ya --> O[Pengguna mengganti PIN]
    N -- Tidak --> P[Masuk sesuai peran]
    O --> P
```

## 4. Portal Warga

```mermaid
flowchart TD
    A[Warga login] --> B[Backend mengambil rumah_id dari sesi]
    B --> C[Portal Warga]
    C --> D[Pengumuman dan informasi publik]
    C --> E[Ringkasan rumah sendiri]
    C --> F[Iuran saya]
    C --> G[Aduan saya]
    C --> H[Pengajuan surat saya]
    C --> I[Jadwal dan kontak]
    F --> J[Detail tagihan dan riwayat pembayaran sendiri]
    G --> K[Detail aduan dan status sendiri]
    H --> L[Detail pengajuan dan status sendiri]
```

`rumah_id` untuk data pribadi harus ditentukan dari sesi/relasi akun di backend, bukan diterima bebas dari browser sebagai dasar otorisasi.

## 5. Pengajuan aduan

```mermaid
flowchart TD
    A[Warga membuka Aduan Saya] --> B[Isi judul dan uraian]
    B --> C[Tambah lampiran opsional]
    C --> D[Backend validasi sesi, rumah, tipe dan ukuran file]
    D --> E[Upload file ke folder Drive Aduan]
    E --> F[Simpan metadata file dan aduan]
    F --> G[Status Diterima]
    G --> H[Pengurus membuka daftar aduan]
    H --> I[Ubah status menjadi Diproses]
    I --> J[Catat tindak lanjut]
    J --> K[Ubah status menjadi Selesai]
    K --> L[Warga melihat status dan catatan yang boleh ditampilkan]
```

Jika upload berhasil tetapi metadata gagal disimpan, lakukan rekonsiliasi file yatim. Jangan menyatakan aduan berhasil sebelum data wajib tersimpan.

## 6. Pengajuan surat

```mermaid
flowchart TD
    A[Warga mengajukan surat] --> B[Validasi rumah dan jenis surat]
    B --> C[Simpan pengajuan status Diajukan]
    C --> D[Pengurus membuka antrean surat]
    D --> E[Periksa data dan persyaratan]
    E --> F{Disetujui?}
    F -- Tidak --> G[Status Ditolak dan alasan]
    F -- Ya --> H[Alokasikan nomor surat dengan aman]
    H --> I[Siapkan dokumen]
    I --> J[Upload hasil ke Google Drive]
    J --> K[Simpan metadata dan status hasil]
    G --> L[Warga melihat status]
    K --> L
```

Nomor surat tidak boleh dialokasikan dengan baca-counter-tulis biasa yang rentan race condition. Gunakan mekanisme koordinasi lintas instance yang sudah diuji.

## 7. Pembayaran iuran

```mermaid
flowchart TD
    A[Pengurus memilih rumah dan tagihan] --> B[Backend memuat saldo tagihan]
    B --> C[Masukkan nominal dan metode pembayaran]
    C --> D[Validasi nominal, status, dan idempotency key]
    D --> E[Mulai operasi tercatat]
    E --> F[Buat pembayaran_iuran]
    F --> G[Buat pemasukan kas_rt dengan referensi]
    G --> H[Perbarui ringkasan tagihan]
    H --> I[Verifikasi seluruh langkah]
    I --> J{Lengkap?}
    J -- Ya --> K[Konfirmasi berhasil]
    J -- Tidak --> L[Tandai perlu rekonsiliasi]
```

Penulisan ke beberapa sheet bukan otomatis satu transaksi atomik. Proses parsial harus dapat dideteksi dan dipulihkan.

### 7.1 Warga mengirim bukti bayar

```mermaid
flowchart TD
    A[Warga memilih tagihan sendiri] --> B[Isi nominal, metode, lampirkan bukti]
    B --> C[Status menunggu]
    C --> D[Pengurus atau Super Admin memeriksa]
    D --> E{Disetujui?}
    E -- Tidak --> F[Status ditolak dan alasan]
    E -- Ya --> G[Status disetujui, catat kas, perbarui tagihan]
```

### 7.2 Tagihan otomatis

Pada tanggal yang diatur, jika fitur menyala, sistem membuat tagihan rutin tiap rumah aktif tanpa duplikasi.

## 8. Pencatatan kas

```mermaid
flowchart TD
    A[Pengurus memilih pemasukan/pengeluaran] --> B[Isi tanggal, kategori, nominal, sumber dana, keterangan]
    B --> C[Backend validasi role dan data]
    C --> D[Periksa idempotency key dan aturan saldo]
    D --> E[Simpan transaksi kas append-only]
    E --> F[Verifikasi penyimpanan]
    F --> G{Berhasil?}
    G -- Ya --> H[Perbarui ringkasan/laporan]
    G -- Tidak --> I[Catat untuk rekonsiliasi]
    H --> J[Transaksi tampil di riwayat]
```

Kesalahan transaksi diselesaikan melalui transaksi koreksi/pembatalan, bukan mengedit atau menghapus transaksi asal.

## 9. Pengelolaan data warga

```mermaid
flowchart TD
    A[Pengurus membuka data warga] --> B[Cari atau tambah rumah]
    B --> C[Isi data rumah dan penghuni]
    C --> D[Backend normalisasi blok, NIK, dan nomor WA]
    D --> E[Validasi duplikasi]
    E --> F{Valid?}
    F -- Tidak --> G[Tampilkan data bermasalah]
    F -- Ya --> H[Simpan dan catat log]
    H --> I[Data tersedia sesuai hak akses]
    I --> J[Jika tidak aktif, arsipkan]
```

## 10. Pengumuman dan jadwal

```mermaid
flowchart TD
    A[Pengurus membuka modul] --> B[Pilih Pengumuman atau Jadwal]
    B --> C[Isi data]
    C --> D{Ada lampiran?}
    D -- Ya --> E[Upload ke Google Drive]
    D -- Tidak --> F[Simpan data]
    E --> F
    F --> G[Validasi dan catat log]
    G --> H[Terbitkan atau simpan]
    H --> I[Warga melihat informasi yang dipublikasikan]
```

## 11. Backup dan restore

```mermaid
flowchart TD
    A[IT Support memulai backup] --> B[Validasi akses RT dan koneksi Google]
    B --> C[Ekspor sheet dan manifest file]
    C --> D[Simpan backup di Google Drive]
    D --> E[Verifikasi sheet, baris, dan file]
    E --> F{Verifikasi lolos?}
    F -- Tidak --> G[Backup gagal dan catat error]
    F -- Ya --> H[Tandai backup valid]
    H --> I[Backup dapat dipilih untuk restore]
    I --> J[Buat backup kondisi saat ini]
    J --> K[Konfirmasi restore]
    K --> L[Pulihkan data]
    L --> M[Validasi skema dan referensi file]
    M --> N[Catat hasil restore]
```

## 12. Lisensi dan mode baca saja

```mermaid
flowchart TD
    A[Panel Pusat mengubah status lisensi] --> B[Backend validasi secret dan request ID]
    B --> C[Sinkronkan status ke instalasi RT]
    C --> D[Catat hasil sinkronisasi]
    D --> E{Status layanan}
    E -- Aktif --> F[Operasional normal]
    E -- Tenggang --> G[Operasional berjalan dan pengurus diberi informasi]
    E -- Auto nonaktif --> H[Mode baca saja]
    E -- Nonaktif manual --> H
    H --> I[GET dan ekspor yang diizinkan tetap berjalan]
    H --> J[Operasi tulis operasional ditolak backend]
```

## 13. Aturan akses di semua alur

- Semua request privat memvalidasi sesi.
- Semua request memvalidasi role dan `rt_id`.
- Warga hanya membaca data rumah sendiri.
- Warga tidak dapat mengirim `rumah_id` lain untuk mengambil data.
- Pengurus memiliki hak operasional setara; akun Pengurus hanya dikelola Ketua RT dan Super Admin.
- Super Admin memiliki akses penuh di tiap instalasi.
- Fungsi khusus platform (lisensi, instalasi platform, konfigurasi global, pemulihan sistem) hanya tersedia untuk Super Admin.
- Operasi penting dicatat di audit log.
- Jika Google API gagal, sistem tidak boleh menampilkan konfirmasi sukses palsu.


## Aturan akun (disetujui 23 Des 2026)
- Ketua RT dan Pengurus: username + kata sandi minimal 10 karakter. Warga tetap PIN 6 angka.
- Super Admin membuat akun Ketua RT; Ketua RT membuat akun Pengurus; Pengurus mengurus akun Warga.
- Pengurus lupa sandi direset Ketua RT; Ketua RT direset Super Admin. Sandi sementara wajib diganti.
- Akun Ketua RT, Pengurus, dan Warga ada di sheet `users` milik RT.
- Super Admin tidak disimpan di Google: `SUPER_ADMIN_USERNAME`, `SUPER_ADMIN_PASSWORD_HASH`, `SUPER_ADMIN_ACCESS_CODE_HASH` di Environment Variables project Vercel tiap RT, dengan nilai berbeda per RT.
