# PRD — Web App Manajemen Lingkungan RT

> **Model (23 Des 2026):** satu web = satu RT. Satu repo GitHub; tiap RT punya project Vercel, akun Google, Spreadsheet, folder Drive, secret, dan login Super Admin sendiri. "Seluruh RT" bagi Super Admin berarti login di instalasi masing-masing. Desain Stitch hanya acuan tampilan.

## 1. Tujuan Produk

Membangun satu aplikasi web administrasi RT yang ringan, aman, mudah dikelola, dan memiliki pencatatan keuangan yang dapat dipertanggungjawabkan. Satu aplikasi menyediakan Portal Warga dan Dashboard Pengelola/Super Admin berdasarkan hak akses. Deployment dan backend tetap menggunakan Vercel; Google Sheets menjadi penyimpanan data dan Google Drive menjadi penyimpanan file.

Sistem harus mendukung kegiatan operasional RT dari ponsel maupun komputer, termasuk pendataan warga, iuran, kas, aset, surat, pengumuman, jadwal, tamu, aduan, laporan, dan pengelolaan masa layanan.

## 2. Model Layanan dan Arsitektur

### 2.1 Model layanan

- Model bisnis: sewa/jasa kelola tahunan.
- Setiap RT memiliki aplikasi dan penyimpanan data operasional yang terpisah.
- Satu repositori kode utama digunakan untuk seluruh instalasi RT.
- Konfigurasi, data, file, dan lisensi setiap RT tidak boleh tercampur dengan RT lain.
- Kepemilikan data harus dapat diserahkan kepada RT ketika masa layanan berakhir.

### 2.2 Arsitektur Google

**Google Sheets menjadi penyimpanan data operasional utama. Google Drive menjadi penyimpanan file, dokumen, lampiran, dan arsip.**

| Komponen | Teknologi/peran |
|---|---|
| Frontend | Next.js (App Router) dan TypeScript |
| Hosting aplikasi | Vercel |
| Backend/integrasi | Next.js server-side logic dan API Routes di Vercel; akses Google melalui Google Sheets API dan Google Drive API |
| Database operasional | Google Sheets API / Google Spreadsheet |
| Penyimpanan file | Google Drive API / Google Drive |
| Login aplikasi | Autentikasi internal aplikasi; bukan kewajiban login akun Google bagi warga |
| Notifikasi WhatsApp | Tautan gratis `https://wa.me/...`; tidak menggunakan WhatsApp Business API berbayar |
| Repositori | Satu repo Git master untuk seluruh instalasi |

### 2.3 Pemisahan data per RT

Setiap RT wajib memiliki:

- Satu Google Spreadsheet utama untuk data operasional.
- Satu folder Google Drive khusus untuk file dan arsip RT.
- Folder terpisah untuk lampiran pengumuman, aduan, surat, dan dokumen lain.
- Konfigurasi ID Spreadsheet dan ID folder Drive yang hanya berlaku untuk RT tersebut.
- Hak akses Google yang dibatasi sesuai kebutuhan integrasi.

Data satu RT tidak boleh disimpan di Spreadsheet RT lain. Aplikasi harus memvalidasi identitas instalasi sebelum membaca atau menulis data.

### 2.4 Struktur Spreadsheet

Spreadsheet utama menjadi sumber data operasional. Minimal menyediakan sheet berikut:

- `pengaturan_rt`
- `users`
- `rumah`
- `penghuni`
- `iuran`
- `kas_rt`
- `aset`
- `stok`
- `pengumuman`
- `pengajuan_surat`
- `tamu`
- `aduan`
- `kontak_penting`
- `jadwal_kegiatan`
- `pembayaran_iuran`
- `tarif_iuran`
- `file_metadata`
- `aduan_status_history`
- `tata_tertib`
- `notulensi`
- `log_aktivitas`
- `active_sessions`
- `lisensi_rt` dan `riwayat_perpanjangan` untuk Panel Pusat

Nama sheet dan kolom harus konsisten pada seluruh instalasi. Sistem wajib memiliki pemeriksaan struktur Spreadsheet dan memberikan laporan jika sheet atau kolom wajib tidak tersedia.

### 2.5 Aturan integrasi Google

- Seluruh akses Google Sheets dan Google Drive dilakukan melalui backend, bukan langsung dari browser warga.
- Kredensial integrasi Google tidak boleh dikirim ke frontend, ditulis di source code publik, atau disimpan dalam Spreadsheet operasional.
- Setiap operasi tulis harus memvalidasi sesi, peran, hak akses, dan identitas RT.
- Backend harus menangani kegagalan API, batas kuota, percobaan ulang yang aman, dan pencatatan error.
- Operasi tulis penting harus memiliki ID transaksi unik untuk mencegah data ganda ketika permintaan dikirim ulang.
- Sistem harus menyediakan pemeriksaan koneksi dan izin akses Google.
- Jika Google Sheets atau Drive tidak dapat diakses, sistem menampilkan kegagalan secara jelas dan tidak menganggap transaksi berhasil.
- Sistem tidak boleh menyimpan salinan data operasional permanen di penyimpanan lain tanpa ketentuan yang jelas.

### 2.6 Panel Pusat Lisensi

Panel Pusat merupakan aplikasi terpisah milik penyedia jasa, misalnya `admin.domainmu.id`.

Fungsi:

- Mengelola daftar RT terdaftar.
- Menyimpan identitas instalasi, ID Spreadsheet, ID folder Drive, status layanan, dan masa berlaku.
- Menyediakan tindakan `Aktif`, `Nonaktif`, dan `Perpanjang`.
- Menyimpan `riwayat_perpanjangan`.
- Mengirim perubahan status lisensi ke aplikasi RT.
- Tidak menjadi ketergantungan untuk aktivitas harian ketika aplikasi RT sedang aktif.

Panel Pusat dibangun terakhir. Data Panel Pusat harus dipisahkan dari Spreadsheet operasional milik masing-masing RT.


## 2.7 Satu Aplikasi Web dengan Dua Tampilan Utama

Produk merupakan **satu aplikasi web**, satu sistem autentikasi, satu backend, dan satu arsitektur data untuk tiap instalasi RT. Aplikasi menyediakan dua tampilan utama berdasarkan peran pengguna. Bukan dua website atau dua aplikasi yang dikembangkan terpisah.

### Tampilan 1 — Portal Warga

Portal Warga adalah halaman utama bagi warga setelah login. Sebelum login, rute `/` hanya menampilkan informasi umum yang memang ditetapkan sebagai publik; data pribadi warga tidak pernah ditampilkan sebelum autentikasi. Struktur informasinya mengutamakan informasi lingkungan dan ringkasan data milik rumah yang sedang login.

Bagian utama Portal Warga:

1. **Informasi utama RT:** nama RT, informasi layanan, pengumuman penting, dan banner informasi.
2. **Pengumuman terbaru:** daftar pengumuman, detail isi, tanggal, dan lampiran jika tersedia.
3. **Ringkasan rumah saya:** status hunian dan informasi rumah yang sedang login.
4. **Iuran saya:** jumlah tagihan belum dibayar, tagihan berjalan, status pembayaran, dan riwayat pembayaran rumah sendiri.
5. **Aduan saya:** daftar aduan yang dikirim oleh rumah tersebut, status `Diterima`, `Diproses`, atau `Selesai`, serta catatan tindak lanjut yang boleh dilihat pelapor.
6. **Pengajuan surat saya:** daftar pengajuan surat milik rumah tersebut, nomor surat jika sudah diterbitkan, status, dan dokumen hasil jika tersedia.
7. **Jadwal lingkungan:** jadwal kegiatan, kerja bakti, rapat, dan ronda yang dapat dilihat warga.
8. **Kontak penting:** kontak pengurus, nomor darurat, dan layanan terkait.
9. **Akses tindakan warga:** ajukan surat, lapor tamu, kirim aduan, dan tindakan lain yang diizinkan.

Portal Warga tidak boleh menampilkan daftar tunggakan, aduan, pengajuan surat, identitas, nomor telepon, atau informasi privat milik rumah lain.

### Tampilan 2 — Dashboard Pengelola dan Super Admin

Dashboard Pengelola adalah area kerja untuk seluruh Pengurus RT dengan hak operasional setara. Pengecualian: akun Pengurus hanya dikelola Ketua RT dan Super Admin. Super Admin memiliki akses penuh ke seluruh modul di instalasi, serta fungsi khusus tingkat platform.

Bagian utama Dashboard Pengelola:

1. **Ringkasan operasional:** jumlah rumah aktif, jumlah penghuni, total tagihan belum lunas, penerimaan iuran, saldo kas, aduan yang belum selesai, dan pengajuan surat yang perlu diproses.
2. **Aktivitas terbaru:** pembayaran, aduan, pengajuan surat, perubahan data, dan aktivitas penting lain.
3. **Peringatan dan pekerjaan tertunda:** iuran belum dibayar, aduan belum ditangani, pengajuan surat menunggu proses, stok menipis, dan jadwal terdekat.
4. **Akses cepat:** tambah pembayaran, catat pemasukan/pengeluaran, tambah pengumuman, proses aduan, proses surat, dan tambah jadwal.
5. **Data dan laporan:** akses ke modul warga, rumah, iuran, kas, aset, surat, pengumuman, jadwal, dan laporan sesuai peran.
6. **Kalender kegiatan:** melihat jadwal kegiatan dan pekerjaan pengurus.
7. **Pencarian data:** pencarian lintas data yang hanya mengembalikan hasil sesuai hak akses pengguna.

Fungsi tambahan Super Admin/IT Support:

- Mengelola konfigurasi instalasi RT ini.
- Memeriksa koneksi Google Sheets dan Google Drive.
- Memeriksa konfigurasi integrasi Google.
- Mengelola sesi dan pemulihan akses. Kode akses khusus Super Admin dapat dirotasi melalui konfigurasi secret Vercel dengan prosedur yang aman.
- Menjalankan backup, restore, dan Factory Reset.
- Mengelola status lisensi dan sinkronisasi.
- Melihat log teknis dan hasil proses sistem.

### Perilaku halaman berdasarkan status login dan peran

| Kondisi pengguna | Halaman yang dapat diakses |
|---|---|
| Belum login | Halaman informasi umum RT yang hanya memuat konten publik |
| Warga login | Portal Warga dan data rumahnya sendiri |
| Bendahara, Sekretaris, atau Ketua RT login | Portal Warga dan Dashboard Pengelola dengan akses ke seluruh modul operasional RT (akun Pengurus hanya oleh Ketua RT) |
| Super Admin login | Akses penuh di instalasi: seluruh modul operasional, dan fungsi tingkat platform |

Satu akun pengurus dapat memiliki akses ke Portal Warga dan Dashboard Pengelola. Sistem menampilkan pilihan atau navigasi menuju Dashboard Pengelola untuk semua akun Pengurus; jabatan Pengurus tidak membatasi modul yang dapat diakses.

### Struktur rute aplikasi

- `/` — halaman informasi umum jika belum login; Portal Warga jika sudah login.
- `/login` — login warga dan pengurus.
- `/portal` — Portal Warga.
- `/portal/iuran` — tagihan dan riwayat pembayaran rumah sendiri.
- `/portal/aduan` — aduan rumah sendiri.
- `/portal/surat` — pengajuan surat rumah sendiri.
- `/portal/profil` — profil rumah dan akun sendiri.
- `/admin` — Dashboard Pengelola.
- `/admin/warga` — data warga dan rumah.
- `/admin/keuangan` — iuran dan kas.
- `/admin/aduan` — seluruh aduan RT; dapat dikelola seluruh Pengurus.
- `/admin/surat` — seluruh pengajuan surat RT; dapat dikelola seluruh Pengurus.
- `/admin/pengaturan` — seluruh pengaturan operasional RT; dapat dikelola seluruh Pengurus.
- `/super_admin_only` — pintu masuk khusus Super Admin/IT Support. Rute ini menampilkan autentikasi khusus berupa username, password, dan kode akses Super Admin.
- `/super-admin` — Panel IT Support.

Rute tersebut merupakan pemisahan fungsi dalam satu aplikasi, bukan proyek atau deployment terpisah. Tiap RT dipasang sebagai project Vercel sendiri dari repo yang sama. Backend wajib memeriksa autentikasi, peran, dan kepemilikan data pada setiap permintaan; menyembunyikan menu saja tidak cukup.

### 3.4.1 Jalur Akses Khusus Super Admin

- Super Admin mengakses halaman khusus melalui `/super_admin_only`.
- Halaman ini tidak ditampilkan sebagai tautan navigasi pada Portal Warga.
- Pengguna wajib memasukkan username, password, dan kode akses khusus Super Admin.
- Ketiga faktor tersebut diverifikasi di backend sebelum sesi Super Admin dibuat.
- Kode akses khusus merupakan lapisan tambahan, bukan pengganti username dan password.
- Kode akses disimpan sebagai secret di konfigurasi Vercel atau secret manager yang sesuai. Kode asli tidak boleh disimpan di Google Sheets, source code, repository, log, maupun frontend.
- Backend membandingkan kode secara aman; jangan mengirim nilai kode atau hash rahasianya ke browser.
- Kode akses dapat dirotasi oleh pemilik sistem melalui prosedur operasional yang aman.
- Terapkan pembatasan percobaan, jeda/lock sementara, pencatatan percobaan, dan perlindungan terhadap brute force. Gunakan mekanisme rate limit yang bekerja lintas instance Vercel, bukan hanya variabel memori lokal.
- Pesan kegagalan tidak boleh mengungkap apakah username, password, atau kode akses yang salah.
- Setelah autentikasi berhasil, buat sesi Super Admin dengan cookie `HttpOnly`, `Secure`, dan `SameSite` yang sesuai, serta masa berlaku terbatas.
- Seluruh endpoint Panel Super Admin tetap wajib memvalidasi sesi dan role di backend. Mengetahui URL atau kode saja tidak memberikan hak akses.
- Logout dan pencabutan sesi harus tersedia. Aktivitas login, kegagalan autentikasi, rotasi kode, dan tindakan administratif penting dicatat dalam audit log tanpa menyimpan kode atau password.
- Jika kode akses belum dikonfigurasi, akses Super Admin harus ditolak secara aman; jangan menonaktifkan pemeriksaan kode secara otomatis.


## 3.5 Matriks Hak Akses dan Privasi Data

| Data/Fungsi | Warga | Seluruh Pengurus (Ketua RT, Bendahara, Sekretaris, Pengurus lain) | Super Admin |
|---|---|---|---|
| Pengumuman | Lihat publik | Kelola penuh | Kelola penuh di tiap instalasi |
| Data rumah/penghuni | Rumah sendiri | Kelola penuh RT sendiri | Kelola penuh di tiap instalasi |
| Iuran dan pembayaran | Rumah sendiri | Kelola penuh RT sendiri | Kelola penuh di tiap instalasi |
| Kas RT dan laporan | Bukti pembayaran sendiri; bukan buku kas internal | Kelola penuh dan lihat seluruh laporan RT sendiri | Kelola penuh di tiap instalasi |
| Aset dan stok | Tidak | Kelola penuh RT sendiri | Kelola penuh di tiap instalasi |
| Aduan dan pengajuan surat | Milik rumah sendiri | Kelola data dan proses RT sendiri | Kelola di tiap instalasi |
| Jadwal, kontak, tata tertib, notulensi, tamu | Informasi yang diizinkan | Kelola penuh RT sendiri | Kelola penuh di tiap instalasi |
| Akun Pengurus | Tidak | Hanya Ketua RT | Kelola penuh |
| Pengaturan operasional RT | Tidak | Kelola penuh | Kelola penuh di tiap instalasi |
| Log aktivitas | Tidak | Lihat seluruh log RT secara read-only | Lihat seluruh log instalasi; tidak boleh manipulasi diam-diam |
| Lisensi, instalasi platform, konfigurasi global, pemulihan sistem | Tidak | Tidak | Kelola penuh |

Ketentuan:

- Urutan: Super Admin > Ketua RT > Pengurus RT > Warga. Hak operasional Ketua RT dan Pengurus sama; hanya Ketua RT (dan Super Admin) yang menambah, mengubah, atau menghapus akun Pengurus.
- Di luar pengelolaan akun Pengurus, jabatan hanya menjadi identitas, label tampilan, dan atribusi audit.
- Super Admin memiliki akses penuh di tiap instalasi. Fungsi khusus tingkat platform hanya dapat dilakukan oleh Super Admin.
- Warga hanya dapat membaca data rumahnya sendiri dan informasi publik RT.
- Setiap akses data privat diperiksa di backend. Akses lintas rumah oleh Pengurus hanya berlaku dalam RT tempat akun tersebut terdaftar; Super Admin mengakses tiap instalasi dengan login instalasi itu.
- Semua tindakan penting dicatat. Hak akses penuh tidak mengizinkan penghapusan transaksi keuangan atau log aktivitas secara diam-diam.

## 3. Peran Pengguna dan Wewenang

### 3.1 Warga

- Satu rumah dapat memiliki satu akun utama.
- Login menggunakan Blok/Kode Rumah atau Nomor WhatsApp dan PIN 6 digit.
- NIK dan Nomor WhatsApp bersifat opsional. NIK hanya terlihat oleh Pengurus, Super Admin, dan warga untuk anggota keluarganya sendiri.
- Dapat melihat informasi RT, pengumuman, jadwal, kontak penting, dan profil rumah.
- Dapat mengajukan surat, melaporkan tamu, dan mengirim aduan.
- Tidak dapat mengakses data rumah tangga lain yang bersifat pribadi.

### 3.2 Seluruh Pengurus RT

Peran identitas: `bendahara`, `sekretaris`, `ketua_rt`, dan jabatan Pengurus lain yang ditetapkan.

- Semua Pengurus memiliki hak operasional yang sama pada RT-nya, kecuali pengelolaan akun Pengurus.
- Setiap Pengurus dapat mengelola seluruh modul: data rumah/penghuni, iuran, pembayaran, kas, aset/stok, surat, pengumuman, tamu, aduan, jadwal, kontak, tata tertib, notulensi, pengaturan operasional RT, dan laporan. Akun/role Pengurus hanya dikelola Ketua RT dan Super Admin.
- Satu-satunya pembeda jabatan: pengelolaan akun Pengurus oleh Ketua RT.
- Jabatan tetap disimpan untuk identitas organisasi, tampilan struktur kepengurusan, dan pencatatan pelaku pada audit log.
- Semua Pengurus dapat melihat log aktivitas RT secara read-only.
- Riwayat transaksi kas dan log aktivitas tidak dapat dihapus atau diubah diam-diam. Koreksi transaksi dilakukan melalui record koreksi/pembatalan.

### 3.3 Super Admin / IT Support

Peran: `super_admin`.

- Login melalui `/super_admin_only` menggunakan username, password, dan kode akses khusus Super Admin.
- Memiliki akses penuh di tiap instalasi, termasuk seluruh modul operasional.
- Dapat mengelola instalasi RT, koneksi Google, konfigurasi teknis, sesi, backup, restore, Factory Reset, dan pemulihan akses.
- Satu-satunya peran yang dapat mengelola lisensi, instalasi platform, konfigurasi global/tingkat platform, dan pemulihan sistem.
- Semua tindakan Super Admin wajib dicatat di `log_aktivitas` atau audit log platform.
- Tidak boleh menghapus atau menimpa transaksi keuangan maupun log audit secara diam-diam.

## 4. Login, Sesi, dan Keamanan

### 4.1 Autentikasi internal

- Warga tidak diwajibkan memiliki akun Google.
- ID login warga dipetakan ke identitas internal aplikasi.
- Password/PIN disimpan dalam bentuk hash yang aman, bukan teks biasa.
- PIN warga terdiri dari 6 digit.
- Super Admin menggunakan username, password kuat, dan kode akses.
- Hak akses diperiksa di backend pada setiap operasi penting.

### 4.2 Pengelolaan sesi

- Sistem mendukung pembatasan satu sesi aktif per akun sesuai kebijakan instalasi.
- Login baru ditolak jika sesi lama masih aktif dan belum kedaluwarsa, kecuali dilakukan reset sesi oleh pihak berwenang.
- Masa sesi dapat dikonfigurasi, dengan nilai awal 7–30 hari.
- Pengurus memiliki fitur `Reset Sesi`.
- IT Support dapat melihat dan mengeluarkan sesi aktif.
- Informasi sesi minimal mencakup akun, waktu login, waktu aktivitas terakhir, dan identitas perangkat jika tersedia.

### 4.3 Lupa PIN dan penguncian akun

- Warga memilih `Lupa PIN? Minta Reset ke Pengurus`.
- Sistem membuka tautan WhatsApp menuju nomor pengurus yang ditentukan.
- Pengurus dapat membuat PIN sementara melalui fitur reset.
- Warga wajib mengganti PIN sementara saat login berikutnya.
- Salah PIN 5 kali berturut-turut mengunci akun selama 15 menit.

### 4.4 Validasi data warga

- `blok_rumah` harus unik setelah normalisasi huruf besar dan penghapusan spasi berlebih.
- `no_wa` harus unik jika diisi.
- `nik` harus unik jika diisi.
- Nama penghuni tidak wajib unik.
- Jika nama yang sama dimasukkan dalam satu rumah, sistem meminta konfirmasi sebelum menyimpan.

### 4.5 Keamanan Google

- Kredensial Google disimpan di sisi server atau mekanisme penyimpanan rahasia yang sesuai.
- Akses Spreadsheet dan Drive menggunakan izin minimum yang diperlukan.
- Aplikasi tidak boleh meminta akses penuh ke seluruh Drive pengguna jika akses folder tertentu sudah cukup.
- ID Spreadsheet dan folder Drive harus divalidasi terhadap konfigurasi instalasi.
- Aktivitas baca/tulis sensitif dicatat dalam log.
- PIN, password, token, dan secret tidak boleh masuk ke log.
- Sistem harus menangani pencabutan izin Google, token kedaluwarsa, kuota API, dan kegagalan koneksi.

## 5. Fitur Utama

### A. Beranda dan Informasi RT

- Menampilkan informasi penting dan ringkasan operasional RT.
- Menampilkan banner informasi yang sumber filenya dapat berasal dari Google Drive.
- Pengurus dapat mengganti banner melalui pemilihan atau pengunggahan file.
- Sistem menyimpan file banner di folder Drive RT yang ditentukan.
- IT Support dapat mengatur tautan atau ID file Drive yang digunakan sebagai banner.
- Sistem memvalidasi akses file sebelum banner ditampilkan.
- Informasi beranda dapat dikelola tanpa mengubah kode aplikasi.

### B. Keuangan dan Kas RT

- Seluruh nilai uang menggunakan bilangan bulat Rupiah; dilarang menggunakan tipe pecahan untuk nominal uang.
- Mendukung pemasukan, pengeluaran, saldo awal, koreksi, dan pembatalan transaksi.
- Riwayat transaksi kas bersifat permanen dan tidak boleh dihapus atau ditimpa diam-diam.
- Kesalahan transaksi diperbaiki dengan transaksi koreksi atau pembatalan yang memiliki referensi ke transaksi asal.
- Saldo awal mendukung pemisahan Tunai dan Rekening/QRIS.
- Saldo awal dikunci setelah transaksi berjalan untuk mencegah perubahan historis; seluruh Pengurus dapat menjalankan prosedur koreksi saldo awal yang tervalidasi dan tercatat, tanpa mengubah transaksi lama.
- Rumus rekonsiliasi: `Saldo Awal + Total Pemasukan - Total Pengeluaran = Saldo Akhir`.
- Sistem menyediakan laporan saldo Tunai dan Rekening/QRIS secara terpisah.
- Sistem menyediakan laporan periode harian, bulanan, dan rentang tanggal.
- Sistem menyediakan `Salin Teks Laporan WA` tanpa emoji dan tanpa kalimat basa-basi.
- Sistem menyediakan ekspor CSV.
- Data ekspor harus berasal dari data yang sama dengan tampilan laporan.

**Konsistensi transaksi pada Google Sheets:**

- Setiap transaksi memiliki ID unik dan waktu pencatatan.
- Operasi yang mengubah beberapa sheet terkait harus diproses sebagai satu alur transaksi terkontrol.
- Sistem harus mencegah dua permintaan bersamaan menghasilkan transaksi ganda atau saldo yang salah.
- Sebelum operasi penting, backend memvalidasi saldo dan data terkait.
- Jika proses gagal di tengah jalan, sistem harus dapat mendeteksi transaksi yang belum selesai dan menjalankan mekanisme pemulihan atau penandaan untuk pemeriksaan.
- Sistem tidak boleh menampilkan status berhasil sebelum seluruh langkah penyimpanan yang diwajibkan terkonfirmasi.

### C. Iuran Warga

- Mendukung kategori rumah `rumah_tetap`, `rumah_kosong`, dan `kontrakan`.
- Tarif iuran dapat berbeda berdasarkan kategori rumah.
- Tarif baru berlaku sesuai periode yang ditentukan dan tidak mengubah catatan periode sebelumnya.
- Mendukung `jenis_iuran`: `rutin` dan `insidental`.
- Mencatat periode, nominal tagihan, nominal pembayaran, tanggal pembayaran, metode pembayaran, dan petugas pencatat.
- Mendukung status belum bayar, sebagian, dan lunas.
- Menyediakan riwayat pembayaran per rumah dan rekap seluruh warga.
- Pembayaran iuran yang diterima harus tercatat pada kas sesuai aturan pembukuan.
- Warga dapat mengirim info dan bukti pembayaran. Status: `menunggu` → `disetujui` atau `ditolak` (dengan alasan) oleh Pengurus atau Super Admin. Kas dan tagihan baru berubah setelah disetujui.
- Tagihan rutin dibuat otomatis. Pengurus dapat menyalakan/mematikan serta mengubah nominal dan tanggalnya; tagihan tidak boleh dibuat ganda.

### D. Aset dan Stok

- Memisahkan `Inventaris Pinjaman` dan `Habis Pakai/Stok`.
- Inventaris pinjaman mencakup barang seperti tenda, kursi, dan sound system.
- Stok habis pakai mencakup barang seperti lampu jalan dan kantong sampah.
- Mencatat stok awal tanpa mengurangi saldo kas.
- Mencatat pembelian, penambahan, pemakaian, peminjaman, pengembalian, dan penyesuaian stok.
- Pembelian barang harus menghasilkan catatan aset/stok dan transaksi pengeluaran kas yang saling terhubung.
- Sistem harus mencegah pencatatan pembelian ganda.
- Riwayat perubahan stok harus dapat ditelusuri.

### E. Data Rumah dan Penghuni

- Menambah, mengubah, mencari, dan melihat detail rumah.
- Mengelola data penghuni dalam setiap rumah.
- Mendukung status rumah tetap, kosong, dan kontrakan.
- Mendukung import data awal melalui CSV.
- Memvalidasi data duplikat sebelum import.
- Rumah atau penghuni yang tidak lagi aktif diarsipkan, bukan dihapus permanen.
- Riwayat iuran dan transaksi tetap terhubung dengan data rumah yang diarsipkan.
- Menyediakan rekap data warga untuk seluruh Pengurus.

### F. Pengaturan Dasar RT

- Dapat dikelola oleh seluruh Pengurus dengan hak yang sama; Super Admin juga dapat mengelola pengaturan RT di seluruh instalasi.
- Memuat nama RT, alamat lingkungan, nomor WhatsApp lupa PIN, jam layanan, dan tarif iuran periode berikutnya.
- Menyimpan tanggal cut-off dan saldo awal sebagai pengaturan operasional RT yang dapat dikelola seluruh Pengurus melalui validasi dan audit log.
- Perubahan pengaturan penting wajib dicatat dalam log aktivitas.

### G. Pengumuman

- Pengurus dapat membuat, mengubah, mengarsipkan, dan menerbitkan pengumuman.
- Data pengumuman mencakup judul, isi pesan, tanggal, status, dan foto/lampiran opsional.
- Lampiran disimpan di Google Drive RT.
- Warga dapat melihat daftar dan detail pengumuman.
- Pengumuman dapat difilter berdasarkan status atau kategori jika kategori digunakan.

### H. Pengajuan Surat

- Warga dapat mengajukan surat melalui aplikasi.
- Pengurus dapat melihat, memproses, menyetujui, atau menolak pengajuan.
- Nomor surat dibuat otomatis berdasarkan `counter_surat`.
- Sistem mencegah nomor surat ganda ketika beberapa pengajuan diproses bersamaan.
- Riwayat status dan petugas pemroses disimpan.
- Dokumen surat dapat disimpan di Google Drive RT dan dihubungkan ke data pengajuan.

### I. Daftar Tamu Wajib Lapor

- Warga dapat mengirim laporan tamu melalui formulir singkat.
- Data laporan mencakup rumah tujuan, identitas atau keterangan tamu, waktu kedatangan, perkiraan lama kunjungan, dan catatan.
- Laporan masuk ke daftar pengurus.
- Sistem mendukung penandaan laporan sudah ditindaklanjuti.
- Data tamu mengikuti kebijakan retensi yang ditentukan RT.

### J. Direktori Kontak Penting

- Menyimpan nomor darurat, pengurus, dan penyedia jasa yang relevan.
- Data mencakup nama, kategori, nomor telepon/WhatsApp, dan keterangan.
- Warga dapat langsung melakukan panggilan atau membuka WhatsApp melalui tautan.

### K. Jadwal Kegiatan dan Ronda

- Menyediakan jadwal kegiatan bulanan.
- Mendukung kegiatan kerja bakti, rapat, kegiatan warga, dan jadwal ronda.
- Data jadwal mencakup nama kegiatan, tanggal, waktu, lokasi, penanggung jawab, dan keterangan.
- Pengurus dapat menambah, mengubah, dan membatalkan jadwal.
- Warga dapat melihat jadwal yang berlaku.

### L. Aduan Warga

- Warga dapat mengirim aduan atau keluhan.
- Aduan dapat menyertakan foto/lampiran yang disimpan di Google Drive.
- Status aduan: `Diterima` → `Diproses` → `Selesai`.
- Pengurus dapat menambahkan catatan tindak lanjut.
- Warga dapat melihat perkembangan aduannya sendiri.
- Data aduan tidak boleh dapat dilihat warga lain.

### M. Tata Tertib dan Notulensi Rapat

- Pengurus dapat menambah, mengubah, dan mengarsipkan tata tertib.
- Pengurus dapat menyimpan notulensi rapat beserta tanggal dan keterangan.
- Dokumen pendukung dapat disimpan di Google Drive.
- Data yang belum tersedia ditampilkan sebagai kondisi kosong yang informatif, bukan dianggap sebagai error.

### N. Kartu Digital Rumah

- Menampilkan informasi identitas rumah yang sedang login.
- Memuat nama RT, kode/blok rumah, status hunian, dan kode ID.
- Warga hanya dapat melihat kartu rumah miliknya sendiri.

## 6. Google Drive: File dan Arsip

### 6.1 Struktur folder

Setiap RT memiliki folder induk sendiri. Struktur minimal:

- `Banner`
- `Pengumuman`
- `Surat`
- `Aduan`
- `Dokumen RT`
- `Notulensi`
- `Backup`
- `Arsip`

### 6.2 Ketentuan file

- Setiap file yang diunggah harus dikaitkan dengan RT dan fitur asalnya.
- Metadata file disimpan di Google Sheets, sedangkan file fisik disimpan di Google Drive.
- Metadata minimal: ID file Drive, nama file, MIME type, ukuran, pemilik data, waktu unggah, pengunggah, dan kategori.
- Sistem harus memvalidasi tipe dan ukuran file.
- Penghapusan file harus mengikuti kebijakan arsip dan hak akses.
- File yang sudah dipakai sebagai bukti transaksi atau dokumen resmi tidak boleh dihapus tanpa prosedur.
- Akses file harus dibatasi agar dokumen privat tidak menjadi publik tanpa sengaja.

### 6.3 Gangguan Drive

- Jika unggahan gagal, metadata tidak boleh ditandai berhasil.
- Jika file berhasil diunggah tetapi penyimpanan metadata gagal, sistem harus menyediakan proses rekonsiliasi agar file yatim dapat ditemukan.
- Sistem harus dapat memeriksa apakah file masih tersedia dan dapat diakses.

## 7. Ekspor, Impor, dan Pencadangan

### 7.1 Ekspor data

- Seluruh Pengurus dapat mengunduh rekap warga, iuran, kas, dan aset untuk RT masing-masing.
- Mendukung CSV untuk data tabular.
- Mendukung salinan teks laporan keuangan untuk WhatsApp.
- IT Support dapat mengekspor seluruh data operasional untuk kebutuhan serah terima.
- Ekspor harus menyertakan waktu pembuatan dan identitas RT.

### 7.2 Impor data

- Mendukung impor data awal warga/rumah dari CSV.
- Menyediakan validasi kolom wajib, format, dan duplikasi sebelum data dimasukkan.
- Menampilkan pratinjau serta ringkasan baris valid dan bermasalah.
- Impor tidak boleh langsung menimpa data lama tanpa konfirmasi.
- Setiap proses impor dicatat di log aktivitas.

### 7.3 Cadangan 1:1

- Cadangan dilakukan ke folder `Backup` pada Google Drive RT.
- Cadangan mencakup seluruh data dari sheet operasional, konfigurasi, metadata file, serta daftar referensi file Drive.
- File lampiran yang diperlukan harus tetap berada di folder Drive RT dan masuk dalam manifest backup.
- Cadangan tidak boleh berisi PIN/password asli atau token rahasia.
- Sistem menghasilkan manifest berisi waktu backup, identitas RT, daftar sheet, jumlah baris, daftar file, dan status proses.
- Backup harus dapat diverifikasi dan digunakan untuk proses restore.
- IT Support dapat menjalankan backup manual dan melihat riwayat backup.

### 7.4 Pemulihan data

- IT Support dapat memulihkan data dari cadangan yang valid.
- Sebelum restore, sistem wajib membuat backup kondisi saat ini.
- Restore harus memiliki konfirmasi dan dicatat dalam log.
- Sistem harus memvalidasi struktur sheet dan file setelah pemulihan.

### 7.5 Factory Reset

- Hanya dapat dilakukan IT Support.
- Wajib ada permintaan resmi dari Pengurus RT yang berwenang.
- Wajib membuat dan memverifikasi backup sebelum reset.
- Wajib mengetik frasa konfirmasi `HAPUS SEMUA DATA`.
- Menghapus data operasional sesuai cakupan reset, tetapi tidak menghapus akun penyedia layanan yang diperlukan untuk mengelola instalasi.
- File Drive hanya dihapus jika termasuk cakupan reset yang disetujui.
- Seluruh proses wajib dicatat.

## 8. Log Aktivitas dan Retensi

- Setiap aktivitas penting dicatat dalam `log_aktivitas`.
- Log minimal memuat waktu, akun, peran, RT, tindakan, objek yang berubah, dan ringkasan perubahan.
- Log tidak boleh menyimpan PIN, password, token, atau secret.
- Seluruh Pengurus dapat melihat log aktivitas RT secara read-only.
- IT Support tidak boleh menghapus atau mengubah log secara diam-diam.
- Log keuangan disimpan permanen.
- Retensi log teknis dapat dikonfigurasi, dengan kebijakan awal 6–12 bulan.
- Proses pembersihan log harus tercatat dan tidak boleh menghapus data keuangan.
- Sistem menyediakan pencarian dan filter log berdasarkan tanggal, akun, jenis tindakan, dan objek.

## 9. Lisensi, Masa Tenggang, dan Mode Baca Saja

### 9.1 Status layanan

Status layanan dikelola melalui Panel Pusat dan disinkronkan ke aplikasi RT.

1. `aktif`: layanan berjalan normal sampai `expired_at`.
2. `tenggang`: setelah masa berlaku berakhir sampai `grace_until` (default 14 hari); fitur operasional tetap berjalan dan pengurus mendapat pemberitahuan.
3. `auto_nonaktif`: setelah masa tenggang berakhir; aplikasi masuk mode baca saja.
4. `nonaktif_manual`: dinonaktifkan secara manual oleh IT Support.

### 9.2 Fitur yang tetap berjalan dalam mode baca saja

- Login dan logout.
- Reset sesi.
- Melihat data dan riwayat.
- Menyalin laporan WhatsApp.
- Mengunduh rekap CSV.
- Melakukan backup.
- Mengakses fitur restore dan Factory Reset oleh IT Support sesuai kewenangan.
- Memeriksa status koneksi Google.

### 9.3 Fitur yang dikunci

- Seluruh penambahan, perubahan, dan pemrosesan data operasional.
- Permintaan surat, laporan tamu, dan aduan baru.
- Perubahan data warga, iuran, kas, aset, pengumuman, dan jadwal.

Backend harus menolak operasi tulis yang tidak diizinkan dan mengembalikan status yang sesuai. Pembatasan tidak boleh hanya dilakukan dengan menyembunyikan tombol di frontend.

### 9.4 Sinkronisasi lisensi

- Panel Pusat menyediakan tindakan `Aktifkan`, `Nonaktifkan`, dan `Perpanjang`.
- Perubahan status dikirim ke aplikasi RT melalui endpoint backend yang terlindungi.
- Setiap instalasi memiliki secret sinkronisasi unik.
- Secret tidak boleh disimpan di frontend atau log.
- Setiap sinkronisasi harus memiliki waktu, status, dan ID permintaan untuk mencegah pemrosesan ganda.
- Hasil sinkronisasi dicatat dalam `log_aktivitas`.

### 9.5 Aturan perpanjangan

- Pembayaran sebelum masa berlaku habis atau selama masa tenggang: masa berlaku baru dihitung dari `expired_at` lama.
- Pembayaran setelah masa tenggang: masa berlaku baru dihitung dari tanggal pembayaran.
- Riwayat perpanjangan wajib menyimpan tanggal, durasi, status pembayaran, dan petugas yang memproses.

### 9.6 Penghentian layanan

- Sebelum layanan dihentikan, penyedia menyerahkan backup dan rekap data kepada RT.
- Pengurus mengonfirmasi bahwa file telah diterima dan dapat dibuka.
- Hosting dapat dihentikan setelah proses serah terima selesai.
- Factory Reset hanya dilakukan jika diminta secara resmi oleh RT.

## 10. Persyaratan Nonfungsional

### 10.1 Keandalan data

- Sistem harus mencegah duplikasi akibat klik berulang, pengiriman ulang, atau permintaan bersamaan.
- Semua operasi penting harus memiliki validasi sebelum dan sesudah penyimpanan.
- Kegagalan Google API harus ditangani tanpa memberikan status sukses palsu.
- Sistem harus menyediakan mekanisme rekonsiliasi untuk data yang penyimpanannya tidak selesai.
- Data keuangan harus dapat ditelusuri dari transaksi asal hingga koreksi/pembatalannya.

### 10.2 Batasan Google Sheets dan Google Drive

- Google Sheets digunakan sebagai penyimpanan operasional untuk skala RT, bukan diasumsikan memiliki kemampuan database relasional penuh.
- Sistem harus memperhitungkan batas kuota API, ukuran Spreadsheet, jumlah baris, dan frekuensi permintaan.
- Operasi baca harus dioptimalkan agar tidak mengambil seluruh sheet untuk setiap tampilan.
- Operasi tulis harus dikelompokkan jika memungkinkan dan dilindungi dari konflik.
- Sistem harus memiliki strategi pagination, cache data non-sensitif, dan penanganan rate limit.
- Sistem harus memiliki prosedur pemindahan/arsip data jika Spreadsheet mendekati batas kapasitas.
- Ketersediaan aplikasi bergantung pada akses Google dan kuota layanan yang digunakan.

### 10.3 Privasi dan akses

- Warga hanya dapat mengakses data miliknya atau informasi publik RT.
- Seluruh Pengurus memiliki akses setara ke data operasional RT; warga tetap dibatasi pada data rumahnya sendiri.
- File pribadi tidak boleh dibagikan secara publik.
- Seluruh pemeriksaan izin dilakukan di backend.
- Data sensitif tidak boleh ditampilkan dalam ekspor yang tidak berwenang.

### 10.4 Audit dan pemeliharaan

- Sistem menyediakan pemeriksaan kesehatan koneksi Google Sheets dan Drive.
- Sistem menyediakan informasi error yang dapat dipahami pengelola tanpa membocorkan secret.
- Perubahan struktur Spreadsheet harus memiliki versi dan prosedur migrasi.
- Setiap perubahan skema harus kompatibel atau disertai proses migrasi data.
- Kode yang sama harus dapat dipasang di beberapa instalasi RT tanpa mencampur konfigurasi.

## 11. Kriteria Penerimaan Utama

1. Setiap RT hanya membaca dan menulis Spreadsheet serta folder Drive miliknya.
2. Warga dapat login tanpa akun Google.
3. PIN/password tidak disimpan sebagai teks biasa.
4. Hak akses warga, seluruh Pengurus dengan izin operasional setara, dan Super Admin diterapkan di backend.
5. Pencatatan kas tidak dapat dihapus atau ditimpa diam-diam.
6. Transaksi bersamaan tidak boleh menyebabkan transaksi ganda atau saldo tidak konsisten.
7. Pembayaran iuran dapat ditelusuri dan masuk ke rekap kas sesuai aturan.
8. Pembelian aset/stok memiliki hubungan yang jelas dengan transaksi pengeluaran kas.
9. Lampiran fitur tersimpan di Google Drive dan metadata-nya tercatat di Spreadsheet.
10. Backup dapat dibuat, diverifikasi, dan dipakai untuk restore.
11. Setiap tindakan penting tercatat di log aktivitas.
12. Status lisensi dapat disinkronkan tanpa membuka akses tulis kepada pihak yang tidak berwenang.
13. Mode baca saja benar-benar menolak operasi tulis dari backend.
14. Kegagalan Google Sheets/Drive tidak boleh menghasilkan konfirmasi transaksi berhasil.
15. Data dapat diserahkan kepada RT dalam format yang dapat dibaca dan dikelola melalui akun Google yang ditetapkan.

---

## Catatan Keputusan Teknis yang Wajib Divalidasi Sebelum Implementasi

1. **Kepemilikan Google (diputuskan):** tiap RT memakai akun Google baru yang dikelola penyedia (Super Admin). Data diserahkan ke RT saat layanan berakhir.
2. **Metode autentikasi Google (belum diputuskan):** usulan OAuth akun tersebut.
3. **Konsistensi transaksi:** Google Sheets bukan database transaksional penuh. Mekanisme penguncian, idempotensi, pemulihan transaksi parsial, dan rekonsiliasi wajib diuji sebelum fitur keuangan digunakan.
4. **Kapasitas dan kuota:** lakukan uji beban untuk jumlah rumah, pengguna aktif, transaksi, dan file yang realistis bagi satu RT.
5. **Batas Vercel dan Google API:** validasi durasi fungsi, kuota, dan konkurensi.
6. **Pemisahan Panel Pusat:** tentukan penyimpanan khusus Panel Pusat yang tidak bercampur dengan data operasional RT.


## 12. Aturan Prioritas dan Penyelesaian Konflik Spesifikasi

Jika ada ketentuan lama yang bertentangan dengan bagian ini, gunakan urutan prioritas berikut:

1. Keamanan, privasi, dan pemisahan data antar-RT.
2. Matriks hak akses pada Bagian 3.5.
3. Konsep satu aplikasi dengan Portal Warga dan Dashboard Pengelola pada Bagian 2.7.
4. Aturan penyimpanan Google Sheets/Drive dan backend Vercel pada Bagian 2.
5. Ketentuan fitur masing-masing modul.

Keputusan penyelesaian konflik:

- **Satu web, bukan dua aplikasi:** Portal Warga dan Dashboard Pengelola adalah dua area dalam satu aplikasi, satu backend, dan satu project Vercel per RT.
- **Beranda publik vs data pribadi:** sebelum login hanya informasi umum yang boleh ditampilkan. Setelah login, warga melihat beranda personal dan data rumahnya sendiri.
- **Pengurus vs warga:** pengurus menggunakan akun yang sama untuk masuk ke Portal Warga dan Dashboard Pengelola. Hak akses tambahan muncul berdasarkan peran.
- **Pengurus vs Super Admin:** Pengurus memiliki kewenangan operasional setara, dengan akun Pengurus hanya dikelola Ketua RT. Super Admin memiliki akses penuh di tiap instalasi; fungsi khusus tingkat platform tetap hanya untuk Super Admin.
- **Akses lintas rumah/RT:** seluruh Pengurus dapat mengakses data lintas rumah dalam RT tempat akunnya terdaftar. Super Admin dapat mengakses tiap instalasi dengan login instalasi itu. Semua akses sensitif dicatat.
- **Vercel vs Google:** Vercel tetap menjadi tempat deployment dan menjalankan backend/API. Google Sheets API digunakan untuk operasi data; Google Drive API digunakan untuk file. Google Apps Script tidak digunakan sebagai backend utama dalam arsitektur ini.
- **Prioritas fitur:** seluruh modul yang telah disebutkan tetap menjadi cakupan produk, tetapi setiap modul harus menerapkan hak akses dan aturan privasi pada dokumen ini.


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
