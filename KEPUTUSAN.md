# KEPUTUSAN.md (per 23 Desember 2026)

Jika bertentangan dengan dokumen lama, ikuti bagian "Sudah diputuskan". Bagian "Usulan" belum boleh dikerjakan sebelum disetujui.

## Sudah diputuskan
1. Satu web untuk satu RT. Satu repo GitHub; project Vercel, akun Google, data, secret, dan super admin terpisah per RT. Golongan: warga, pengurus RT (termasuk ketua), super admin.
2. Super admin masuk lewat alamat khusus `/super_admin_only` menggunakan **username dan kata sandi saja** (tanpa kode akses terpisah).
3. Google Drive milik penyedia (super admin), akun baru tiap RT. Tiap RT punya Spreadsheet dan folder sendiri. Akses langsung ke Google hanya untuk super admin.
4. Satu rumah satu akun warga.
5. Warga bisa mengirim info pembayaran dan bukti (**opsional**, karena ada pembayaran tunai/cash). Pengurus atau super admin memeriksa, lalu menyetujui atau menolak. Kas baru bertambah setelah disetujui.
6. Urutan jabatan: super admin > ketua RT > pengurus RT > warga.
7. NIK disimpan. Di web hanya terlihat oleh pengurus RT itu, super admin, dan warga untuk anggota keluarganya sendiri.
8. Perkiraan awal: 5 RT, masing-masing 90-100 rumah.
9. Landing page berisi info RT untuk warga.
10. Tagihan iuran otomatis, bisa diubah: nyala/mati, nominal, dan tanggal.
11. Hanya ketua RT (dan super admin) yang mengelola akun pengurus. Modul lain tetap sama.
12. Semua fitur PRD dibangun **bertahap (Tahap 1–7)**, untuk dipakai jangka panjang.
13. Desain Stitch menjadi acuan tampilan. Fitur dan aturan ikut PRD dan dokumen pendampingnya, disesuaikan dengan keputusan di file ini.
14. Data Warga mendukung **Arsipkan** dan **Hapus Keluarga** (sesuai desain Stitch).
15. Format nomor surat otomatis: `nomor/singkatan_jenis_surat/rt/tgl/bln/tahun` (contoh: `001/SKD/RT05/23/12/2026`).

## Usulan (menunggu persetujuan)
- Satu project Vercel percobaan berisi data palsu.
- Vercel paket Pro diambil saat mulai dipakai RT yang membayar; sebelumnya bangun di komputer sendiri (mode lokal/simulasi dulu sebelum kredensial Google & Redis disiapkan).

## Tahapan pengerjaan (disetujui bertahap, tiap tahap diuji sebelum lanjut)
1. **Fondasi:** kerangka Next.js, tema (Terang/Gelap/AMOLED), sambungan Google, konfigurasi per RT, login, hak akses, catatan log, super admin.
2. **Data Warga:** data rumah dan penghuni, arsip/hapus keluarga, impor CSV.
3. **Keuangan:** iuran, tagihan otomatis, bukti bayar (opsional), kas, laporan, dan cadangan data sederhana.
4. **Informasi & Publik:** pengumuman, jadwal dan ronda, kontak, landing page. Lalu uji coba di 1 RT.
5. **Layanan Warga:** surat (format `nomor/singkatan/rt/tgl/bln/tahun`), aduan, tamu.
6. **Operasional Lanjutan:** aset dan stok, tata tertib, notulensi, kartu rumah.
7. **Platform & Pemulihan:** backup, restore, Factory Reset, lisensi dan Panel Pusat. Wajib selesai sebelum dipakai RT lain.

## Dokumen
PRD, AGENT, USERFLOW, DATABASE, dan README sudah disesuaikan dengan keputusan di atas.


## Aturan akun (diperbarui 23 Des 2026)
- Warga, Ketua RT, dan Pengurus: semuanya menggunakan kredensial kombinasi **huruf, angka, dan karakter khusus** (contoh: `2801ac*`), bukan angka saja.
- Super Admin membuat akun Ketua RT; Ketua RT membuat akun Pengurus; Pengurus mengurus akun Warga.
- Pengurus lupa sandi direset Ketua RT; Ketua RT direset Super Admin. Sandi sementara wajib diganti saat login berikutnya.
- Akun Ketua RT, Pengurus, dan Warga ada di sheet `users` milik RT.
- Super Admin tidak disimpan di Google: `SUPER_ADMIN_USERNAME` dan `SUPER_ADMIN_PASSWORD_HASH` disimpan di Environment Variables project Vercel tiap RT, dengan nilai berbeda per RT.


## Keputusan teknis (disetujui 23 Des 2026)
- Autentikasi Google: OAuth akun Google milik penyedia untuk tiap RT; status aplikasi OAuth harus Production.
- Lock dan idempotensi lintas instance: Upstash Redis (paket gratis untuk awal). Data utama tetap di Google Sheets. Lock wajib diuji; kegagalan Redis berarti operasi tulis ditolak.
- Bagian lama yang menyebut hal ini "belum diputuskan" tidak berlaku.
