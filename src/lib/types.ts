export type Role =
  | "warga"
  | "pengurus"
  | "bendahara"
  | "sekretaris"
  | "ketua_rt"
  | "super_admin";

export type LicenseStatus =
  | "aktif"
  | "tenggang"
  | "auto_nonaktif"
  | "nonaktif_manual";

export interface UserRecord {
  id: string;
  rt_id: string;
  username: string;
  nama: string;
  password_hash: string;
  role: Role;
  rumah_id: string | null;
  must_change_credential: boolean;
  failed_login_count: number;
  locked_until: string | null;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  created_by: string;
  updated_at: string;
  updated_by: string;
}

export interface SessionRecord {
  id: string;
  rt_id: string;
  user_id: string;
  role: Role;
  rumah_id: string | null;
  session_token_hash: string;
  device_label: string;
  ip_address: string;
  created_at: string;
  last_seen_at: string;
  expires_at: string;
  revoked_at: string | null;
  revoked_by: string | null;
  is_active: boolean;
}

export interface LogAktivitasRecord {
  id: string;
  rt_id: string;
  actor_user_id: string;
  actor_role: Role | "system";
  action: string;
  entity_type: string;
  entity_id: string;
  summary: string;
  request_id: string;
  created_at: string;
  ip_address: string;
}

export interface PengaturanRtRecord {
  id: string;
  rt_id: string;
  key: string;
  value: string;
  value_type: "string" | "number" | "boolean" | "date";
  updated_at: string;
  updated_by: string;
}

export type StatusHunian = "rumah_tetap" | "rumah_kosong" | "kontrakan";

export interface RumahRecord {
  id: string;
  rt_id: string;
  blok_rumah: string;
  no_kk: string;
  alamat_detail: string;
  status_hunian: StatusHunian;
  catatan: string;
  is_active: boolean;
  archived_at: string | null;
  created_at: string;
  created_by: string;
  updated_at: string;
  updated_by: string;
}

export interface PenghuniRecord {
  id: string;
  rt_id: string;
  rumah_id: string;
  nama: string;
  nik: string;
  no_wa: string;
  hubungan_kepala_keluarga: string;
  tanggal_lahir: string;
  status_penghuni: "aktif" | "pindah" | "meninggal" | "diarsipkan";
  is_kepala_keluarga: boolean;
  is_active: boolean;
  archived_at: string | null;
  created_at: string;
  created_by: string;
  updated_at: string;
  updated_by: string;
}

export interface RumahWithPenghuni extends RumahRecord {
  penghuni: PenghuniRecord[];
}

export type JenisIuran = "rutin" | "insidental";
export type StatusIuran = "belum_bayar" | "sebagian" | "lunas" | "dibatalkan";
export type MetodePembayaran = "tunai" | "transfer" | "qris" | "lainnya";
export type StatusPembayaran = "menunggu" | "disetujui" | "ditolak";
export type JenisTransaksiKas = "pemasukan" | "pengeluaran" | "koreksi" | "pembatalan";
export type SumberDana = "tunai" | "rekening_qris";

export interface TarifIuranRecord {
  id: string;
  rt_id: string;
  kategori_rumah: StatusHunian;
  nominal: number;
  tanggal_tagih: number;
  otomatis_aktif: boolean;
  berlaku_mulai: string;
  created_at: string;
  created_by: string;
}

export interface IuranRecord {
  id: string;
  rt_id: string;
  rumah_id: string;
  jenis_iuran: JenisIuran;
  kategori_iuran: string;
  periode: string;
  deskripsi: string;
  nominal_tagihan: number;
  nominal_terbayar: number;
  status: StatusIuran;
  tanggal_jatuh_tempo: string;
  created_at: string;
  created_by: string;
  updated_at: string;
  updated_by: string;
}

export interface PembayaranIuranRecord {
  id: string;
  rt_id: string;
  iuran_id: string;
  rumah_id: string;
  nominal_bayar: number;
  metode_pembayaran: MetodePembayaran;
  tanggal_bayar: string;
  kas_transaction_id: string | null;
  status: StatusPembayaran;
  request_id: string;
  catatan: string;
  bukti_file_id: string | null;
  alasan_ditolak: string | null;
  diperiksa_oleh: string | null;
  diperiksa_at: string | null;
  created_at: string;
  created_by: string;
}

export interface KasRtRecord {
  id: string;
  rt_id: string;
  tanggal_transaksi: string;
  jenis_transaksi: JenisTransaksiKas;
  kategori: string;
  deskripsi: string;
  nominal: number;
  sumber_dana: SumberDana;
  referensi_tipe: string;
  referensi_id: string;
  related_transaction_id: string | null;
  request_id: string;
  status: "aktif" | "dibatalkan";
  created_at: string;
  created_by: string;
}

export type StatusPengumuman = "draft" | "terbit" | "arsip";
export type JenisJadwal = "kegiatan" | "rapat" | "kerja_bakti" | "ronda";
export type StatusJadwal = "terjadwal" | "dibatalkan" | "selesai";

export interface PengumumanRecord {
  id: string;
  rt_id: string;
  judul: string;
  isi: string;
  status: StatusPengumuman;
  tanggal_terbit: string;
  tanggal_kedaluwarsa: string | null;
  created_at: string;
  created_by: string;
  updated_at: string;
  updated_by: string;
}

export interface JadwalKegiatanRecord {
  id: string;
  rt_id: string;
  jenis: JenisJadwal;
  judul: string;
  deskripsi: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  lokasi: string;
  penanggung_jawab: string;
  status: StatusJadwal;
  created_at: string;
  created_by: string;
  updated_at: string;
  updated_by: string;
}

export interface KontakPentingRecord {
  id: string;
  rt_id: string;
  nama: string;
  kategori: string;
  nomor_telepon: string;
  nomor_whatsapp: string;
  keterangan: string;
  urutan: number;
  is_active: boolean;
  created_at: string;
  created_by: string;
  updated_at: string;
  updated_by: string;
}

export type StatusSurat =
  | "diajukan"
  | "diproses"
  | "disetujui"
  | "ditolak"
  | "selesai";

export interface PengajuanSuratRecord {
  id: string;
  rt_id: string;
  rumah_id: string;
  pemohon_user_id: string;
  jenis_surat: string;
  keperluan: string;
  nomor_surat: string | null;
  status: StatusSurat;
  catatan_pengurus: string;
  file_hasil_id: string | null;
  submitted_at: string;
  processed_at: string | null;
  processed_by: string | null;
  created_at: string;
  updated_at: string;
}

export type StatusAduan = "diterima" | "diproses" | "selesai";

export interface AduanRecord {
  id: string;
  rt_id: string;
  rumah_id: string;
  pelapor_user_id: string;
  judul: string;
  isi: string;
  status: StatusAduan;
  catatan_tindak_lanjut: string;
  assigned_to: string | null;
  submitted_at: string;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AduanStatusHistoryRecord {
  id: string;
  rt_id: string;
  aduan_id: string;
  status_sebelumnya: StatusAduan | "";
  status_baru: StatusAduan;
  catatan: string;
  changed_at: string;
  changed_by: string;
}

export type StatusTamu = "dilaporkan" | "ditindaklanjuti";

export interface TamuRecord {
  id: string;
  rt_id: string;
  rumah_id: string;
  nama_tamu: string;
  keterangan_tamu: string;
  tanggal_kedatangan: string;
  perkiraan_selesai: string;
  catatan: string;
  status: StatusTamu;
  created_at: string;
  created_by: string;
  updated_at: string;
  updated_by: string;
}

export type JenisAset = "inventaris_pinjaman" | "habis_pakai";
export type JenisMutasiStok =
  | "stok_awal"
  | "pembelian"
  | "pemakaian"
  | "peminjaman"
  | "pengembalian"
  | "penyesuaian";

export interface AsetRecord {
  id: string;
  rt_id: string;
  nama_aset: string;
  kategori: string;
  jenis_aset: JenisAset;
  satuan: string;
  jumlah_tersedia: number;
  lokasi: string;
  kondisi: string;
  status: "aktif" | "nonaktif";
  tanggal_perolehan: string;
  nilai_perolehan: number;
  kas_transaction_id: string | null;
  catatan: string;
  is_active: boolean;
  created_at: string;
  created_by: string;
  updated_at: string;
  updated_by: string;
}

export interface StokMutasiRecord {
  id: string;
  rt_id: string;
  aset_id: string;
  jenis_mutasi: JenisMutasiStok;
  jumlah: number;
  arah: "masuk" | "keluar";
  referensi_id: string;
  kas_transaction_id: string | null;
  request_id: string;
  catatan: string;
  created_at: string;
  created_by: string;
}

export interface TataTertibRecord {
  id: string;
  rt_id: string;
  judul: string;
  isi: string;
  status: StatusPengumuman;
  created_at: string;
  created_by: string;
  updated_at: string;
  updated_by: string;
}

export interface NotulensiRecord {
  id: string;
  rt_id: string;
  judul_rapat: string;
  tanggal_rapat: string;
  ringkasan: string;
  file_id: string | null;
  created_at: string;
  created_by: string;
  updated_at: string;
  updated_by: string;
}

export interface BackupManifestRecord {
  id: string;
  rt_id: string;
  created_at: string;
  created_by: string;
  jenis: "manual" | "pra_restore" | "pra_reset";
  status: "valid" | "gagal";
  total_rows: number;
  sheet_counts: Record<string, number>;
  catatan: string;
}

export interface SessionPayload {
  sessionId: string;
  userId: string;
  rtId: string;
  role: Role;
  rumahId: string | null;
  nama: string;
  username: string;
  mustChangeCredential: boolean;
}
