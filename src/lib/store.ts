import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { getAppConfig } from "./config";
import { getSheetsClient } from "./google";
import {
  cacheSessionRecord,
  deleteCachedSessionRecord,
  getCachedSessionRecord,
} from "./redis";
import type {
  AduanRecord,
  AduanStatusHistoryRecord,
  AsetRecord,
  BackupManifestRecord,
  IuranRecord,
  JadwalKegiatanRecord,
  JenisAset,
  JenisIuran,
  JenisJadwal,
  JenisMutasiStok,
  JenisTransaksiKas,
  KasRtRecord,
  KontakPentingRecord,
  LicenseStatus,
  LogAktivitasRecord,
  MetodePembayaran,
  NotulensiRecord,
  PembayaranIuranRecord,
  PengajuanSuratRecord,
  PengaturanRtRecord,
  PenghuniRecord,
  PengumumanRecord,
  Role,
  RumahRecord,
  SessionRecord,
  StatusAduan,
  StatusHunian,
  StatusIuran,
  StatusJadwal,
  StatusPembayaran,
  StatusPengumuman,
  StatusSurat,
  StatusTamu,
  StokMutasiRecord,
  SumberDana,
  TamuRecord,
  TarifIuranRecord,
  TataTertibRecord,
  UserRecord,
} from "./types";

export interface DataStore {
  getPengaturan(): Promise<Record<string, string>>;
  setPengaturan(key: string, value: string, updatedBy: string): Promise<void>;
  getLicenseStatus(): Promise<LicenseStatus>;
  findUserByIdentifier(identifier: string): Promise<UserRecord | null>;
  findUserById(userId: string): Promise<UserRecord | null>;
  listUsers(): Promise<UserRecord[]>;
  createUser(
    input: Omit<UserRecord, "id" | "created_at" | "updated_at">
  ): Promise<UserRecord>;
  updateUser(userId: string, patch: Partial<UserRecord>): Promise<UserRecord>;
  deleteUser(userId: string): Promise<boolean>;
  listActiveSessions(userId?: string): Promise<SessionRecord[]>;
  findSessionById(sessionId: string): Promise<SessionRecord | null>;
  createSession(input: SessionRecord): Promise<void>;
  touchSession(sessionId: string): Promise<void>;
  revokeSession(sessionId: string, revokedBy: string): Promise<void>;
  revokeUserSessions(userId: string, revokedBy: string): Promise<void>;
  appendLog(
    entry: Omit<LogAktivitasRecord, "id" | "created_at">
  ): Promise<LogAktivitasRecord>;
  listLogs(limit?: number): Promise<LogAktivitasRecord[]>;
  // Tahap 2: Rumah & Penghuni
  listRumah(): Promise<RumahRecord[]>;
  findRumahById(rumahId: string): Promise<RumahRecord | null>;
  createRumah(
    input: Omit<RumahRecord, "id" | "created_at" | "updated_at">
  ): Promise<RumahRecord>;
  updateRumah(
    rumahId: string,
    patch: Partial<RumahRecord>
  ): Promise<RumahRecord>;
  deleteRumahCascade(rumahId: string): Promise<{ deletedPenghuni: number }>;
  listPenghuni(rumahId?: string): Promise<PenghuniRecord[]>;
  findPenghuniById(penghuniId: string): Promise<PenghuniRecord | null>;
  createPenghuni(
    input: Omit<PenghuniRecord, "id" | "created_at" | "updated_at">
  ): Promise<PenghuniRecord>;
  updatePenghuni(
    penghuniId: string,
    patch: Partial<PenghuniRecord>
  ): Promise<PenghuniRecord>;
  deletePenghuni(penghuniId: string): Promise<void>;
  // Tahap 3: Tarif, Iuran, Pembayaran, & Kas RT
  listTarifIuran(): Promise<TarifIuranRecord[]>;
  createTarifIuran(
    input: Omit<TarifIuranRecord, "id" | "created_at">
  ): Promise<TarifIuranRecord>;
  listIuran(rumahId?: string): Promise<IuranRecord[]>;
  findIuranById(iuranId: string): Promise<IuranRecord | null>;
  createIuran(
    input: Omit<IuranRecord, "id" | "created_at" | "updated_at">
  ): Promise<IuranRecord>;
  updateIuran(
    iuranId: string,
    patch: Partial<IuranRecord>
  ): Promise<IuranRecord>;
  listPembayaran(rumahId?: string): Promise<PembayaranIuranRecord[]>;
  findPembayaranById(id: string): Promise<PembayaranIuranRecord | null>;
  createPembayaran(
    input: Omit<PembayaranIuranRecord, "id" | "created_at">
  ): Promise<PembayaranIuranRecord>;
  updatePembayaran(
    id: string,
    patch: Partial<PembayaranIuranRecord>
  ): Promise<PembayaranIuranRecord>;
  listKasRt(): Promise<KasRtRecord[]>;
  findKasById(id: string): Promise<KasRtRecord | null>;
  appendKasRt(
    input: Omit<KasRtRecord, "id" | "created_at">
  ): Promise<KasRtRecord>;
  // Tahap 4: Pengumuman, Jadwal & Ronda, Kontak Penting
  listPengumuman(): Promise<PengumumanRecord[]>;
  createPengumuman(
    input: Omit<PengumumanRecord, "id" | "created_at" | "updated_at">
  ): Promise<PengumumanRecord>;
  updatePengumuman(
    id: string,
    patch: Partial<PengumumanRecord>
  ): Promise<PengumumanRecord>;
  listJadwal(): Promise<JadwalKegiatanRecord[]>;
  createJadwal(
    input: Omit<JadwalKegiatanRecord, "id" | "created_at" | "updated_at">
  ): Promise<JadwalKegiatanRecord>;
  updateJadwal(
    id: string,
    patch: Partial<JadwalKegiatanRecord>
  ): Promise<JadwalKegiatanRecord>;
  listKontak(): Promise<KontakPentingRecord[]>;
  createKontak(
    input: Omit<KontakPentingRecord, "id" | "created_at" | "updated_at">
  ): Promise<KontakPentingRecord>;
  updateKontak(
    id: string,
    patch: Partial<KontakPentingRecord>
  ): Promise<KontakPentingRecord>;
  // Tahap 5: Pengajuan Surat, Aduan, & Tamu
  listSurat(rumahId?: string): Promise<PengajuanSuratRecord[]>;
  findSuratById(id: string): Promise<PengajuanSuratRecord | null>;
  createSurat(
    input: Omit<PengajuanSuratRecord, "id" | "created_at" | "updated_at">
  ): Promise<PengajuanSuratRecord>;
  updateSurat(
    id: string,
    patch: Partial<PengajuanSuratRecord>
  ): Promise<PengajuanSuratRecord>;
  listAduan(rumahId?: string): Promise<AduanRecord[]>;
  findAduanById(id: string): Promise<AduanRecord | null>;
  createAduan(
    input: Omit<AduanRecord, "id" | "created_at" | "updated_at">
  ): Promise<AduanRecord>;
  updateAduan(
    id: string,
    patch: Partial<AduanRecord>
  ): Promise<AduanRecord>;
  listAduanHistory(aduanId?: string): Promise<AduanStatusHistoryRecord[]>;
  appendAduanHistory(
    input: Omit<AduanStatusHistoryRecord, "id">
  ): Promise<AduanStatusHistoryRecord>;
  listTamu(rumahId?: string): Promise<TamuRecord[]>;
  findTamuById(id: string): Promise<TamuRecord | null>;
  createTamu(
    input: Omit<TamuRecord, "id" | "created_at" | "updated_at">
  ): Promise<TamuRecord>;
  updateTamu(id: string, patch: Partial<TamuRecord>): Promise<TamuRecord>;
  // Tahap 6: Aset, Stok, Tata Tertib, Notulensi
  listAset(): Promise<AsetRecord[]>;
  findAsetById(id: string): Promise<AsetRecord | null>;
  createAset(
    input: Omit<AsetRecord, "id" | "created_at" | "updated_at">
  ): Promise<AsetRecord>;
  updateAset(id: string, patch: Partial<AsetRecord>): Promise<AsetRecord>;
  listStokMutasi(asetId?: string): Promise<StokMutasiRecord[]>;
  appendStokMutasi(
    input: Omit<StokMutasiRecord, "id" | "created_at">
  ): Promise<StokMutasiRecord>;
  listTataTertib(): Promise<TataTertibRecord[]>;
  createTataTertib(
    input: Omit<TataTertibRecord, "id" | "created_at" | "updated_at">
  ): Promise<TataTertibRecord>;
  updateTataTertib(
    id: string,
    patch: Partial<TataTertibRecord>
  ): Promise<TataTertibRecord>;
  listNotulensi(): Promise<NotulensiRecord[]>;
  createNotulensi(
    input: Omit<NotulensiRecord, "id" | "created_at" | "updated_at">
  ): Promise<NotulensiRecord>;
  // Tahap 7: Backup, Restore, & Factory Reset
  listBackups(): Promise<BackupManifestRecord[]>;
  createBackup(params: {
    actorUserId: string;
    jenis: BackupManifestRecord["jenis"];
    catatan?: string;
  }): Promise<BackupManifestRecord>;
  restoreFromBackup(params: {
    backupId: string;
    actorUserId: string;
  }): Promise<{ preRestoreBackup: BackupManifestRecord; restored: BackupManifestRecord }>;
  factoryReset(params: {
    actorUserId: string;
    verifiedBackupId: string;
    permintaanResmi: string;
  }): Promise<{ preResetBackup: BackupManifestRecord; clearedCollections: string[] }>;
}

// Seed hashes generated once for local demo mode (never used in production)
const DEMO_CREDENTIAL_HASH = bcrypt.hashSync("2801ac*", 8);

class LocalDemoStore implements DataStore {
  private pengaturan: PengaturanRtRecord[];
  private users: UserRecord[];
  private sessions: SessionRecord[];
  private logs: LogAktivitasRecord[];
  private rumahList: RumahRecord[];
  private penghuniList: PenghuniRecord[];
  private tarifList: TarifIuranRecord[];
  private iuranList: IuranRecord[];
  private pembayaranList: PembayaranIuranRecord[];
  private kasList: KasRtRecord[];
  private pengumumanList: PengumumanRecord[];
  private jadwalList: JadwalKegiatanRecord[];
  private kontakList: KontakPentingRecord[];
  private suratList: PengajuanSuratRecord[];
  private aduanList: AduanRecord[];
  private aduanHistoryList: AduanStatusHistoryRecord[];
  private tamuList: TamuRecord[];
  private asetList: AsetRecord[];
  private stokList: StokMutasiRecord[];
  private tataTertibList: TataTertibRecord[];
  private notulensiList: NotulensiRecord[];
  private backupList: BackupManifestRecord[];
  private backupSnapshots: Map<string, string>;

  constructor() {
    const now = new Date().toISOString();
    const rtId = getAppConfig().rtId;

    this.pengaturan = [
      { id: randomUUID(), rt_id: rtId, key: "nama_rt", value: "RT 05 · Perumahan Graha Asri", value_type: "string", updated_at: now, updated_by: "system" },
      { id: randomUUID(), rt_id: rtId, key: "alamat_lingkungan", value: "Jl. Graha Asri Raya, Kel. Sukamaju", value_type: "string", updated_at: now, updated_by: "system" },
      { id: randomUUID(), rt_id: rtId, key: "wa_admin_lupa_pin", value: "6281234567890", value_type: "string", updated_at: now, updated_by: "system" },
      { id: randomUUID(), rt_id: rtId, key: "jam_layanan", value: "Senin–Sabtu, 08.00–20.00 WIB", value_type: "string", updated_at: now, updated_by: "system" },
      { id: randomUUID(), rt_id: rtId, key: "saldo_awal_tunai", value: "2500000", value_type: "number", updated_at: now, updated_by: "system" },
      { id: randomUUID(), rt_id: rtId, key: "saldo_awal_rekening", value: "5000000", value_type: "number", updated_at: now, updated_by: "system" },
      { id: randomUUID(), rt_id: rtId, key: "counter_surat", value: "2", value_type: "number", updated_at: now, updated_by: "system" },
      { id: randomUUID(), rt_id: rtId, key: "status_manual", value: "aktif", value_type: "string", updated_at: now, updated_by: "system" },
      { id: randomUUID(), rt_id: rtId, key: "expired_at", value: "2027-12-31T23:59:59+07:00", value_type: "date", updated_at: now, updated_by: "system" },
      { id: randomUUID(), rt_id: rtId, key: "grace_until", value: "2028-01-14T23:59:59+07:00", value_type: "date", updated_at: now, updated_by: "system" },
      { id: randomUUID(), rt_id: rtId, key: "schema_version", value: "1.0.0", value_type: "string", updated_at: now, updated_by: "system" },
    ];

    this.users = [
      {
        id: "usr-ketua-01",
        rt_id: rtId,
        username: "ketuart05",
        nama: "Budi Santoso (Ketua RT)",
        password_hash: DEMO_CREDENTIAL_HASH,
        role: "ketua_rt",
        rumah_id: "rmh-a12",
        must_change_credential: false,
        failed_login_count: 0,
        locked_until: null,
        is_active: true,
        last_login_at: null,
        created_at: now,
        created_by: "super_admin",
        updated_at: now,
        updated_by: "super_admin",
      },
      {
        id: "usr-bendahara-01",
        rt_id: rtId,
        username: "bendahara05",
        nama: "Siti Rahma (Bendahara)",
        password_hash: DEMO_CREDENTIAL_HASH,
        role: "bendahara",
        rumah_id: "rmh-b03",
        must_change_credential: false,
        failed_login_count: 0,
        locked_until: null,
        is_active: true,
        last_login_at: null,
        created_at: now,
        created_by: "usr-ketua-01",
        updated_at: now,
        updated_by: "usr-ketua-01",
      },
      {
        id: "usr-warga-a12",
        rt_id: rtId,
        username: "A-12",
        nama: "Keluarga Blok A-12",
        password_hash: DEMO_CREDENTIAL_HASH,
        role: "warga",
        rumah_id: "rmh-a12",
        must_change_credential: false,
        failed_login_count: 0,
        locked_until: null,
        is_active: true,
        last_login_at: null,
        created_at: now,
        created_by: "usr-ketua-01",
        updated_at: now,
        updated_by: "usr-ketua-01",
      },
      {
        id: "usr-warga-b03",
        rt_id: rtId,
        username: "B-03",
        nama: "Keluarga Blok B-03",
        password_hash: DEMO_CREDENTIAL_HASH,
        role: "warga",
        rumah_id: "rmh-b03",
        must_change_credential: true,
        failed_login_count: 0,
        locked_until: null,
        is_active: true,
        last_login_at: null,
        created_at: now,
        created_by: "usr-ketua-01",
        updated_at: now,
        updated_by: "usr-ketua-01",
      },
    ];

    this.sessions = [];
    this.logs = [
      {
        id: randomUUID(),
        rt_id: rtId,
        actor_user_id: "system",
        actor_role: "system",
        action: "INIT_LOCAL_DEMO",
        entity_type: "system",
        entity_id: rtId,
        summary: "Inisialisasi data demo lokal Tahap 1 (Fondasi).",
        request_id: randomUUID(),
        created_at: now,
        ip_address: "127.0.0.1",
      },
    ];

    this.rumahList = [
      {
        id: "rmh-a12",
        rt_id: rtId,
        blok_rumah: "A-12",
        no_kk: "3201010101010012",
        alamat_detail: "Jl. Graha Asri Blok A No. 12",
        status_hunian: "rumah_tetap",
        catatan: "",
        is_active: true,
        archived_at: null,
        created_at: now,
        created_by: "usr-ketua-01",
        updated_at: now,
        updated_by: "usr-ketua-01",
      },
      {
        id: "rmh-b03",
        rt_id: rtId,
        blok_rumah: "B-03",
        no_kk: "3201010101010103",
        alamat_detail: "Jl. Graha Asri Blok B No. 3",
        status_hunian: "kontrakan",
        catatan: "Kontrak sampai Juni 2027",
        is_active: true,
        archived_at: null,
        created_at: now,
        created_by: "usr-ketua-01",
        updated_at: now,
        updated_by: "usr-ketua-01",
      },
      {
        id: "rmh-c07",
        rt_id: rtId,
        blok_rumah: "C-07",
        no_kk: "3201010101010207",
        alamat_detail: "Jl. Graha Asri Blok C No. 7",
        status_hunian: "rumah_kosong",
        catatan: "Rumah belum dihuni kembali",
        is_active: false,
        archived_at: now,
        created_at: now,
        created_by: "usr-ketua-01",
        updated_at: now,
        updated_by: "usr-ketua-01",
      },
    ];

    this.penghuniList = [
      {
        id: "pgh-a12-1",
        rt_id: rtId,
        rumah_id: "rmh-a12",
        nama: "Budi Santoso",
        nik: "3201010101850001",
        no_wa: "6281211110001",
        hubungan_kepala_keluarga: "Kepala keluarga",
        tanggal_lahir: "1985-04-12",
        status_penghuni: "aktif",
        is_kepala_keluarga: true,
        is_active: true,
        archived_at: null,
        created_at: now,
        created_by: "usr-ketua-01",
        updated_at: now,
        updated_by: "usr-ketua-01",
      },
      {
        id: "pgh-a12-2",
        rt_id: rtId,
        rumah_id: "rmh-a12",
        nama: "Dewi Lestari",
        nik: "3201010101880002",
        no_wa: "6281211110002",
        hubungan_kepala_keluarga: "Istri/suami",
        tanggal_lahir: "1988-09-21",
        status_penghuni: "aktif",
        is_kepala_keluarga: false,
        is_active: true,
        archived_at: null,
        created_at: now,
        created_by: "usr-ketua-01",
        updated_at: now,
        updated_by: "usr-ketua-01",
      },
      {
        id: "pgh-b03-1",
        rt_id: rtId,
        rumah_id: "rmh-b03",
        nama: "Siti Rahma",
        nik: "3201010101920101",
        no_wa: "6281222220101",
        hubungan_kepala_keluarga: "Kepala keluarga",
        tanggal_lahir: "1992-02-10",
        status_penghuni: "aktif",
        is_kepala_keluarga: true,
        is_active: true,
        archived_at: null,
        created_at: now,
        created_by: "usr-ketua-01",
        updated_at: now,
        updated_by: "usr-ketua-01",
      },
    ];

    this.tarifList = [
      {
        id: "trf-tetap-01",
        rt_id: rtId,
        kategori_rumah: "rumah_tetap",
        nominal: 50000,
        tanggal_tagih: 1,
        otomatis_aktif: true,
        berlaku_mulai: "2026-01",
        created_at: now,
        created_by: "usr-ketua-01",
      },
      {
        id: "trf-kosong-01",
        rt_id: rtId,
        kategori_rumah: "rumah_kosong",
        nominal: 25000,
        tanggal_tagih: 1,
        otomatis_aktif: true,
        berlaku_mulai: "2026-01",
        created_at: now,
        created_by: "usr-ketua-01",
      },
      {
        id: "trf-kontrak-01",
        rt_id: rtId,
        kategori_rumah: "kontrakan",
        nominal: 75000,
        tanggal_tagih: 1,
        otomatis_aktif: true,
        berlaku_mulai: "2026-01",
        created_at: now,
        created_by: "usr-ketua-01",
      },
    ];

    this.iuranList = [
      {
        id: "iur-a12-202612",
        rt_id: rtId,
        rumah_id: "rmh-a12",
        jenis_iuran: "rutin",
        kategori_iuran: "iuran_bulanan",
        periode: "2026-12",
        deskripsi: "Iuran rutin Desember 2026",
        nominal_tagihan: 50000,
        nominal_terbayar: 0,
        status: "belum_bayar",
        tanggal_jatuh_tempo: "2026-12-10",
        created_at: now,
        created_by: "usr-ketua-01",
        updated_at: now,
        updated_by: "usr-ketua-01",
      },
      {
        id: "iur-b03-202612",
        rt_id: rtId,
        rumah_id: "rmh-b03",
        jenis_iuran: "rutin",
        kategori_iuran: "iuran_bulanan",
        periode: "2026-12",
        deskripsi: "Iuran rutin Desember 2026",
        nominal_tagihan: 75000,
        nominal_terbayar: 75000,
        status: "lunas",
        tanggal_jatuh_tempo: "2026-12-10",
        created_at: now,
        created_by: "usr-ketua-01",
        updated_at: now,
        updated_by: "usr-bendahara-01",
      },
    ];

    this.pembayaranList = [
      {
        id: "byr-b03-202612",
        rt_id: rtId,
        iuran_id: "iur-b03-202612",
        rumah_id: "rmh-b03",
        nominal_bayar: 75000,
        metode_pembayaran: "transfer",
        tanggal_bayar: "2026-12-05",
        kas_transaction_id: "kas-001",
        status: "disetujui",
        request_id: "seed-byr-b03-202612",
        catatan: "Transfer BCA",
        bukti_file_id: null,
        alasan_ditolak: null,
        diperiksa_oleh: "usr-bendahara-01",
        diperiksa_at: now,
        created_at: now,
        created_by: "usr-bendahara-01",
      },
    ];

    this.kasList = [
      {
        id: "kas-001",
        rt_id: rtId,
        tanggal_transaksi: "2026-12-05",
        jenis_transaksi: "pemasukan",
        kategori: "Iuran rutin",
        deskripsi: "Pembayaran iuran Des 2026 Blok B-03",
        nominal: 75000,
        sumber_dana: "rekening_qris",
        referensi_tipe: "pembayaran_iuran",
        referensi_id: "byr-b03-202612",
        related_transaction_id: null,
        request_id: "seed-kas-001",
        status: "aktif",
        created_at: now,
        created_by: "usr-bendahara-01",
      },
      {
        id: "kas-002",
        rt_id: rtId,
        tanggal_transaksi: "2026-12-10",
        jenis_transaksi: "pengeluaran",
        kategori: "Kebersihan",
        deskripsi: "Iuran pengangkutan sampah lingkungan",
        nominal: 350000,
        sumber_dana: "tunai",
        referensi_tipe: "operasional",
        referensi_id: "op-sampah-202612",
        related_transaction_id: null,
        request_id: "seed-kas-002",
        status: "aktif",
        created_at: now,
        created_by: "usr-bendahara-01",
      },
    ];

    this.pengumumanList = [
      {
        id: "pgm-001",
        rt_id: rtId,
        judul: "Kerja Bakti Akhir Tahun",
        isi: "Seluruh warga diharapkan hadir hari Minggu pukul 07.00 WIB di depan balai RT untuk membersihkan saluran air.",
        status: "terbit",
        tanggal_terbit: "2026-12-20",
        tanggal_kedaluwarsa: null,
        created_at: now,
        created_by: "usr-ketua-01",
        updated_at: now,
        updated_by: "usr-ketua-01",
      },
      {
        id: "pgm-002",
        rt_id: rtId,
        judul: "Jadwal Pembayaran Iuran Desember 2026",
        isi: "Pembayaran iuran rutin dapat dilakukan tunai ke pengurus atau transfer, lalu konfirmasi melalui Portal Warga.",
        status: "terbit",
        tanggal_terbit: "2026-12-10",
        tanggal_kedaluwarsa: null,
        created_at: now,
        created_by: "usr-bendahara-01",
        updated_at: now,
        updated_by: "usr-bendahara-01",
      },
      {
        id: "pgm-003",
        rt_id: rtId,
        judul: "Draft Rapat Awal Tahun 2027",
        isi: "Agenda pembahasan anggaran kebersihan dan keamanan 2027.",
        status: "draft",
        tanggal_terbit: "2026-12-22",
        tanggal_kedaluwarsa: null,
        created_at: now,
        created_by: "usr-ketua-01",
        updated_at: now,
        updated_by: "usr-ketua-01",
      },
    ];

    this.jadwalList = [
      {
        id: "jdw-001",
        rt_id: rtId,
        jenis: "kerja_bakti",
        judul: "Kerja Bakti Lingkungan",
        deskripsi: "Pembersihan saluran dan taman blok A–D.",
        tanggal_mulai: "2026-12-27",
        tanggal_selesai: "2026-12-27",
        lokasi: "Balai RT 05",
        penanggung_jawab: "Ketua RT",
        status: "terjadwal",
        created_at: now,
        created_by: "usr-ketua-01",
        updated_at: now,
        updated_by: "usr-ketua-01",
      },
      {
        id: "jdw-002",
        rt_id: rtId,
        jenis: "ronda",
        judul: "Ronda Malam Regu 1",
        deskripsi: "Patroli rutin mulai pukul 22.00 WIB.",
        tanggal_mulai: "2026-12-28",
        tanggal_selesai: "2026-12-28",
        lokasi: "Pos Ronda Utama",
        penanggung_jawab: "Seksi Keamanan",
        status: "terjadwal",
        created_at: now,
        created_by: "usr-ketua-01",
        updated_at: now,
        updated_by: "usr-ketua-01",
      },
    ];

    this.kontakList = [
      {
        id: "ktk-001",
        rt_id: rtId,
        nama: "Budi Santoso (Ketua RT)",
        kategori: "Pengurus",
        nomor_telepon: "081234567890",
        nomor_whatsapp: "6281234567890",
        keterangan: "Layanan warga & reset PIN",
        urutan: 1,
        is_active: true,
        created_at: now,
        created_by: "usr-ketua-01",
        updated_at: now,
        updated_by: "usr-ketua-01",
      },
      {
        id: "ktk-002",
        rt_id: rtId,
        nama: "Pos Keamanan RT 05",
        kategori: "Darurat",
        nomor_telepon: "081200001111",
        nomor_whatsapp: "6281200001111",
        keterangan: "Siaga 24 jam",
        urutan: 2,
        is_active: true,
        created_at: now,
        created_by: "usr-ketua-01",
        updated_at: now,
        updated_by: "usr-ketua-01",
      },
    ];

    this.suratList = [
      {
        id: "srt-001",
        rt_id: rtId,
        rumah_id: "rmh-a12",
        pemohon_user_id: "usr-warga-a12",
        jenis_surat: "Surat Domisili",
        keperluan: "Administrasi perpanjangan rekening bank",
        nomor_surat: "001/SKD/RT05/20/12/2026",
        status: "selesai",
        catatan_pengurus: "Silakan diambil di rumah Ketua RT.",
        file_hasil_id: null,
        submitted_at: now,
        processed_at: now,
        processed_by: "usr-ketua-01",
        created_at: now,
        updated_at: now,
      },
    ];

    this.aduanList = [
      {
        id: "adn-001",
        rt_id: rtId,
        rumah_id: "rmh-a12",
        pelapor_user_id: "usr-warga-a12",
        judul: "Lampu jalan depan Blok A-12 mati",
        isi: "Sudah dua malam lampu PJU tidak menyala.",
        status: "diproses",
        catatan_tindak_lanjut: "Sedang dijadwalkan penggantian bohlam.",
        assigned_to: "usr-ketua-01",
        submitted_at: now,
        resolved_at: null,
        created_at: now,
        updated_at: now,
      },
    ];

    this.aduanHistoryList = [
      {
        id: randomUUID(),
        rt_id: rtId,
        aduan_id: "adn-001",
        status_sebelumnya: "diterima",
        status_baru: "diproses",
        catatan: "Sedang dijadwalkan penggantian bohlam.",
        changed_at: now,
        changed_by: "usr-ketua-01",
      },
    ];

    this.tamuList = [
      {
        id: "tmu-001",
        rt_id: rtId,
        rumah_id: "rmh-b03",
        nama_tamu: "Rina Wulandari",
        keterangan_tamu: "Kerabat dari Bandung",
        tanggal_kedatangan: "2026-12-22",
        perkiraan_selesai: "2026-12-25",
        catatan: "Menginap 3 malam",
        status: "dilaporkan",
        created_at: now,
        created_by: "usr-warga-b03",
        updated_at: now,
        updated_by: "usr-warga-b03",
      },
    ];

    this.asetList = [
      {
        id: "ast-001",
        rt_id: rtId,
        nama_aset: "Tenda Warga 4x6m",
        kategori: "Acara",
        jenis_aset: "inventaris_pinjaman",
        satuan: "unit",
        jumlah_tersedia: 2,
        lokasi: "Gudang Balai RT",
        kondisi: "Baik",
        status: "aktif",
        tanggal_perolehan: "2026-01-15",
        nilai_perolehan: 1500000,
        kas_transaction_id: null,
        catatan: "Stok awal sebelum aplikasi berjalan",
        is_active: true,
        created_at: now,
        created_by: "usr-ketua-01",
        updated_at: now,
        updated_by: "usr-ketua-01",
      },
      {
        id: "ast-002",
        rt_id: rtId,
        nama_aset: "Lampu Jalan LED 40W",
        kategori: "Penerangan",
        jenis_aset: "habis_pakai",
        satuan: "pcs",
        jumlah_tersedia: 6,
        lokasi: "Lemari Pengurus",
        kondisi: "Baru",
        status: "aktif",
        tanggal_perolehan: "2026-02-01",
        nilai_perolehan: 45000,
        kas_transaction_id: null,
        catatan: "Stok awal",
        is_active: true,
        created_at: now,
        created_by: "usr-ketua-01",
        updated_at: now,
        updated_by: "usr-ketua-01",
      },
    ];

    this.stokList = [
      {
        id: randomUUID(),
        rt_id: rtId,
        aset_id: "ast-001",
        jenis_mutasi: "stok_awal",
        jumlah: 2,
        arah: "masuk",
        referensi_id: "seed-ast-001",
        kas_transaction_id: null,
        request_id: "seed-stk-001",
        catatan: "Pencatatan stok awal tanpa mengurangi kas",
        created_at: now,
        created_by: "usr-ketua-01",
      },
      {
        id: randomUUID(),
        rt_id: rtId,
        aset_id: "ast-002",
        jenis_mutasi: "stok_awal",
        jumlah: 6,
        arah: "masuk",
        referensi_id: "seed-ast-002",
        kas_transaction_id: null,
        request_id: "seed-stk-002",
        catatan: "Pencatatan stok awal tanpa mengurangi kas",
        created_at: now,
        created_by: "usr-ketua-01",
      },
    ];

    this.tataTertibList = [
      {
        id: "tt-001",
        rt_id: rtId,
        judul: "Jam Malam & Keamanan Portal",
        isi: "Portal utama lingkungan ditutup pukul 23.00 WIB dan dibuka kembali pukul 05.00 WIB. Tamu menginap wajib lapor 1x24 jam.",
        status: "terbit",
        created_at: now,
        created_by: "usr-ketua-01",
        updated_at: now,
        updated_by: "usr-ketua-01",
      },
    ];

    this.notulensiList = [
      {
        id: "nt-001",
        rt_id: rtId,
        judul_rapat: "Rapat Pengurus Desember 2026",
        tanggal_rapat: "2026-12-15",
        ringkasan: "Membahas jadwal kerja bakti akhir tahun, digitalisasi iuran, dan penggantian lampu jalan Blok A.",
        file_id: null,
        created_at: now,
        created_by: "usr-ketua-01",
        updated_at: now,
        updated_by: "usr-ketua-01",
      },
    ];

    this.backupList = [];
    this.backupSnapshots = new Map();
  }

  async getPengaturan(): Promise<Record<string, string>> {
    const out: Record<string, string> = {};
    for (const item of this.pengaturan) {
      out[item.key] = item.value;
    }
    return out;
  }

  async setPengaturan(key: string, value: string, updatedBy: string): Promise<void> {
    const now = new Date().toISOString();
    const existing = this.pengaturan.find((p) => p.key === key);
    if (existing) {
      existing.value = value;
      existing.updated_at = now;
      existing.updated_by = updatedBy;
    } else {
      this.pengaturan.push({
        id: randomUUID(),
        rt_id: getAppConfig().rtId,
        key,
        value,
        value_type: "string",
        updated_at: now,
        updated_by: updatedBy,
      });
    }
  }

  async getLicenseStatus(): Promise<LicenseStatus> {
    const cfg = await this.getPengaturan();
    if (cfg.status_manual === "nonaktif_manual") return "nonaktif_manual";
    const now = Date.now();
    const exp = cfg.expired_at ? Date.parse(cfg.expired_at) : Infinity;
    const grace = cfg.grace_until ? Date.parse(cfg.grace_until) : Infinity;
    if (now <= exp) return "aktif";
    if (now <= grace) return "tenggang";
    return "auto_nonaktif";
  }

  async findUserByIdentifier(identifier: string): Promise<UserRecord | null> {
    const norm = identifier.trim().toLowerCase();
    return (
      this.users.find(
        (u) =>
          u.username.toLowerCase() === norm ||
          u.username.replace(/\s+/g, "").toLowerCase() === norm.replace(/\s+/g, "")
      ) || null
    );
  }

  async findUserById(userId: string): Promise<UserRecord | null> {
    return this.users.find((u) => u.id === userId) || null;
  }

  async listUsers(): Promise<UserRecord[]> {
    return [...this.users];
  }

  async createUser(
    input: Omit<UserRecord, "id" | "created_at" | "updated_at">
  ): Promise<UserRecord> {
    const now = new Date().toISOString();
    const rec: UserRecord = {
      ...input,
      id: randomUUID(),
      created_at: now,
      updated_at: now,
    };
    this.users.push(rec);
    return rec;
  }

  async updateUser(
    userId: string,
    patch: Partial<UserRecord>
  ): Promise<UserRecord> {
    const idx = this.users.findIndex((u) => u.id === userId);
    if (idx === -1) throw new Error("Akun tidak ditemukan.");
    this.users[idx] = {
      ...this.users[idx],
      ...patch,
      updated_at: new Date().toISOString(),
    };
    return this.users[idx];
  }

  async deleteUser(userId: string): Promise<boolean> {
    const before = this.users.length;
    this.users = this.users.filter((u) => u.id !== userId);
    return this.users.length < before;
  }

  async listActiveSessions(userId?: string): Promise<SessionRecord[]> {
    const now = Date.now();
    return this.sessions.filter(
      (s) =>
        s.is_active &&
        !s.revoked_at &&
        Date.parse(s.expires_at) > now &&
        (!userId || s.user_id === userId)
    );
  }

  async findSessionById(sessionId: string): Promise<SessionRecord | null> {
    return this.sessions.find((s) => s.id === sessionId) || null;
  }

  async createSession(input: SessionRecord): Promise<void> {
    this.sessions.push(input);
  }

  async touchSession(sessionId: string): Promise<void> {
    const s = this.sessions.find((item) => item.id === sessionId);
    if (s) s.last_seen_at = new Date().toISOString();
  }

  async revokeSession(sessionId: string, revokedBy: string): Promise<void> {
    const s = this.sessions.find((item) => item.id === sessionId);
    if (s) {
      s.is_active = false;
      s.revoked_at = new Date().toISOString();
      s.revoked_by = revokedBy;
    }
  }

  async revokeUserSessions(userId: string, revokedBy: string): Promise<void> {
    const now = new Date().toISOString();
    for (const s of this.sessions) {
      if (s.user_id === userId && s.is_active) {
        s.is_active = false;
        s.revoked_at = now;
        s.revoked_by = revokedBy;
      }
    }
  }

  async appendLog(
    entry: Omit<LogAktivitasRecord, "id" | "created_at">
  ): Promise<LogAktivitasRecord> {
    const rec: LogAktivitasRecord = {
      ...entry,
      id: randomUUID(),
      created_at: new Date().toISOString(),
    };
    this.logs.unshift(rec);
    return rec;
  }

  async listLogs(limit = 50): Promise<LogAktivitasRecord[]> {
    return this.logs.slice(0, limit);
  }

  async listRumah(): Promise<RumahRecord[]> {
    return [...this.rumahList];
  }

  async findRumahById(rumahId: string): Promise<RumahRecord | null> {
    return this.rumahList.find((r) => r.id === rumahId) || null;
  }

  async createRumah(
    input: Omit<RumahRecord, "id" | "created_at" | "updated_at">
  ): Promise<RumahRecord> {
    const now = new Date().toISOString();
    const rec: RumahRecord = {
      ...input,
      id: randomUUID(),
      created_at: now,
      updated_at: now,
    };
    this.rumahList.push(rec);
    return rec;
  }

  async updateRumah(
    rumahId: string,
    patch: Partial<RumahRecord>
  ): Promise<RumahRecord> {
    const idx = this.rumahList.findIndex((r) => r.id === rumahId);
    if (idx === -1) throw new Error("Data rumah tidak ditemukan.");
    this.rumahList[idx] = {
      ...this.rumahList[idx],
      ...patch,
      updated_at: new Date().toISOString(),
    };
    return this.rumahList[idx];
  }

  async deleteRumahCascade(
    rumahId: string
  ): Promise<{ deletedPenghuni: number }> {
    const before = this.penghuniList.length;
    this.penghuniList = this.penghuniList.filter((p) => p.rumah_id !== rumahId);
    this.rumahList = this.rumahList.filter((r) => r.id !== rumahId);
    return { deletedPenghuni: before - this.penghuniList.length };
  }

  async listPenghuni(rumahId?: string): Promise<PenghuniRecord[]> {
    return this.penghuniList.filter(
      (p) => !rumahId || p.rumah_id === rumahId
    );
  }

  async findPenghuniById(penghuniId: string): Promise<PenghuniRecord | null> {
    return this.penghuniList.find((p) => p.id === penghuniId) || null;
  }

  async createPenghuni(
    input: Omit<PenghuniRecord, "id" | "created_at" | "updated_at">
  ): Promise<PenghuniRecord> {
    const now = new Date().toISOString();
    const rec: PenghuniRecord = {
      ...input,
      id: randomUUID(),
      created_at: now,
      updated_at: now,
    };
    this.penghuniList.push(rec);
    return rec;
  }

  async updatePenghuni(
    penghuniId: string,
    patch: Partial<PenghuniRecord>
  ): Promise<PenghuniRecord> {
    const idx = this.penghuniList.findIndex((p) => p.id === penghuniId);
    if (idx === -1) throw new Error("Data penghuni tidak ditemukan.");
    this.penghuniList[idx] = {
      ...this.penghuniList[idx],
      ...patch,
      updated_at: new Date().toISOString(),
    };
    return this.penghuniList[idx];
  }

  async deletePenghuni(penghuniId: string): Promise<void> {
    this.penghuniList = this.penghuniList.filter((p) => p.id !== penghuniId);
  }

  async listTarifIuran(): Promise<TarifIuranRecord[]> {
    return [...this.tarifList];
  }

  async createTarifIuran(
    input: Omit<TarifIuranRecord, "id" | "created_at">
  ): Promise<TarifIuranRecord> {
    const rec: TarifIuranRecord = {
      ...input,
      id: randomUUID(),
      created_at: new Date().toISOString(),
    };
    this.tarifList.push(rec);
    return rec;
  }

  async listIuran(rumahId?: string): Promise<IuranRecord[]> {
    return this.iuranList.filter((i) => !rumahId || i.rumah_id === rumahId);
  }

  async findIuranById(iuranId: string): Promise<IuranRecord | null> {
    return this.iuranList.find((i) => i.id === iuranId) || null;
  }

  async createIuran(
    input: Omit<IuranRecord, "id" | "created_at" | "updated_at">
  ): Promise<IuranRecord> {
    const now = new Date().toISOString();
    const rec: IuranRecord = {
      ...input,
      id: randomUUID(),
      created_at: now,
      updated_at: now,
    };
    this.iuranList.push(rec);
    return rec;
  }

  async updateIuran(
    iuranId: string,
    patch: Partial<IuranRecord>
  ): Promise<IuranRecord> {
    const idx = this.iuranList.findIndex((i) => i.id === iuranId);
    if (idx === -1) throw new Error("Tagihan iuran tidak ditemukan.");
    this.iuranList[idx] = {
      ...this.iuranList[idx],
      ...patch,
      updated_at: new Date().toISOString(),
    };
    return this.iuranList[idx];
  }

  async listPembayaran(rumahId?: string): Promise<PembayaranIuranRecord[]> {
    return this.pembayaranList.filter(
      (p) => !rumahId || p.rumah_id === rumahId
    );
  }

  async findPembayaranById(id: string): Promise<PembayaranIuranRecord | null> {
    return this.pembayaranList.find((p) => p.id === id) || null;
  }

  async createPembayaran(
    input: Omit<PembayaranIuranRecord, "id" | "created_at">
  ): Promise<PembayaranIuranRecord> {
    const rec: PembayaranIuranRecord = {
      ...input,
      id: randomUUID(),
      created_at: new Date().toISOString(),
    };
    this.pembayaranList.unshift(rec);
    return rec;
  }

  async updatePembayaran(
    id: string,
    patch: Partial<PembayaranIuranRecord>
  ): Promise<PembayaranIuranRecord> {
    const idx = this.pembayaranList.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error("Pembayaran tidak ditemukan.");
    this.pembayaranList[idx] = { ...this.pembayaranList[idx], ...patch };
    return this.pembayaranList[idx];
  }

  async listKasRt(): Promise<KasRtRecord[]> {
    return [...this.kasList];
  }

  async findKasById(id: string): Promise<KasRtRecord | null> {
    return this.kasList.find((k) => k.id === id) || null;
  }

  async appendKasRt(
    input: Omit<KasRtRecord, "id" | "created_at">
  ): Promise<KasRtRecord> {
    const rec: KasRtRecord = {
      ...input,
      id: randomUUID(),
      created_at: new Date().toISOString(),
    };
    this.kasList.unshift(rec);
    return rec;
  }

  async listPengumuman(): Promise<PengumumanRecord[]> {
    return [...this.pengumumanList];
  }

  async createPengumuman(
    input: Omit<PengumumanRecord, "id" | "created_at" | "updated_at">
  ): Promise<PengumumanRecord> {
    const now = new Date().toISOString();
    const rec: PengumumanRecord = { ...input, id: randomUUID(), created_at: now, updated_at: now };
    this.pengumumanList.unshift(rec);
    return rec;
  }

  async updatePengumuman(id: string, patch: Partial<PengumumanRecord>): Promise<PengumumanRecord> {
    const idx = this.pengumumanList.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error("Pengumuman tidak ditemukan.");
    this.pengumumanList[idx] = { ...this.pengumumanList[idx], ...patch, updated_at: new Date().toISOString() };
    return this.pengumumanList[idx];
  }

  async listJadwal(): Promise<JadwalKegiatanRecord[]> {
    return [...this.jadwalList];
  }

  async createJadwal(
    input: Omit<JadwalKegiatanRecord, "id" | "created_at" | "updated_at">
  ): Promise<JadwalKegiatanRecord> {
    const now = new Date().toISOString();
    const rec: JadwalKegiatanRecord = { ...input, id: randomUUID(), created_at: now, updated_at: now };
    this.jadwalList.unshift(rec);
    return rec;
  }

  async updateJadwal(id: string, patch: Partial<JadwalKegiatanRecord>): Promise<JadwalKegiatanRecord> {
    const idx = this.jadwalList.findIndex((j) => j.id === id);
    if (idx === -1) throw new Error("Jadwal tidak ditemukan.");
    this.jadwalList[idx] = { ...this.jadwalList[idx], ...patch, updated_at: new Date().toISOString() };
    return this.jadwalList[idx];
  }

  async listKontak(): Promise<KontakPentingRecord[]> {
    return [...this.kontakList].sort((a, b) => a.urutan - b.urutan);
  }

  async createKontak(
    input: Omit<KontakPentingRecord, "id" | "created_at" | "updated_at">
  ): Promise<KontakPentingRecord> {
    const now = new Date().toISOString();
    const rec: KontakPentingRecord = { ...input, id: randomUUID(), created_at: now, updated_at: now };
    this.kontakList.push(rec);
    return rec;
  }

  async updateKontak(id: string, patch: Partial<KontakPentingRecord>): Promise<KontakPentingRecord> {
    const idx = this.kontakList.findIndex((k) => k.id === id);
    if (idx === -1) throw new Error("Kontak tidak ditemukan.");
    this.kontakList[idx] = { ...this.kontakList[idx], ...patch, updated_at: new Date().toISOString() };
    return this.kontakList[idx];
  }

  async listSurat(rumahId?: string): Promise<PengajuanSuratRecord[]> {
    return this.suratList.filter((s) => !rumahId || s.rumah_id === rumahId);
  }

  async findSuratById(id: string): Promise<PengajuanSuratRecord | null> {
    return this.suratList.find((s) => s.id === id) || null;
  }

  async createSurat(input: Omit<PengajuanSuratRecord, "id" | "created_at" | "updated_at">): Promise<PengajuanSuratRecord> {
    const now = new Date().toISOString();
    const rec: PengajuanSuratRecord = { ...input, id: randomUUID(), created_at: now, updated_at: now };
    this.suratList.unshift(rec);
    return rec;
  }

  async updateSurat(id: string, patch: Partial<PengajuanSuratRecord>): Promise<PengajuanSuratRecord> {
    const idx = this.suratList.findIndex((s) => s.id === id);
    if (idx === -1) throw new Error("Pengajuan surat tidak ditemukan.");
    this.suratList[idx] = { ...this.suratList[idx], ...patch, updated_at: new Date().toISOString() };
    return this.suratList[idx];
  }

  async listAduan(rumahId?: string): Promise<AduanRecord[]> {
    return this.aduanList.filter((a) => !rumahId || a.rumah_id === rumahId);
  }

  async findAduanById(id: string): Promise<AduanRecord | null> {
    return this.aduanList.find((a) => a.id === id) || null;
  }

  async createAduan(input: Omit<AduanRecord, "id" | "created_at" | "updated_at">): Promise<AduanRecord> {
    const now = new Date().toISOString();
    const rec: AduanRecord = { ...input, id: randomUUID(), created_at: now, updated_at: now };
    this.aduanList.unshift(rec);
    return rec;
  }

  async updateAduan(id: string, patch: Partial<AduanRecord>): Promise<AduanRecord> {
    const idx = this.aduanList.findIndex((a) => a.id === id);
    if (idx === -1) throw new Error("Aduan tidak ditemukan.");
    this.aduanList[idx] = { ...this.aduanList[idx], ...patch, updated_at: new Date().toISOString() };
    return this.aduanList[idx];
  }

  async listAduanHistory(aduanId?: string): Promise<AduanStatusHistoryRecord[]> {
    return this.aduanHistoryList.filter((h) => !aduanId || h.aduan_id === aduanId);
  }

  async appendAduanHistory(input: Omit<AduanStatusHistoryRecord, "id">): Promise<AduanStatusHistoryRecord> {
    const rec: AduanStatusHistoryRecord = { ...input, id: randomUUID() };
    this.aduanHistoryList.unshift(rec);
    return rec;
  }

  async listTamu(rumahId?: string): Promise<TamuRecord[]> {
    return this.tamuList.filter((t) => !rumahId || t.rumah_id === rumahId);
  }

  async findTamuById(id: string): Promise<TamuRecord | null> {
    return this.tamuList.find((t) => t.id === id) || null;
  }

  async createTamu(input: Omit<TamuRecord, "id" | "created_at" | "updated_at">): Promise<TamuRecord> {
    const now = new Date().toISOString();
    const rec: TamuRecord = { ...input, id: randomUUID(), created_at: now, updated_at: now };
    this.tamuList.unshift(rec);
    return rec;
  }

  async updateTamu(id: string, patch: Partial<TamuRecord>): Promise<TamuRecord> {
    const idx = this.tamuList.findIndex((t) => t.id === id);
    if (idx === -1) throw new Error("Laporan tamu tidak ditemukan.");
    this.tamuList[idx] = { ...this.tamuList[idx], ...patch, updated_at: new Date().toISOString() };
    return this.tamuList[idx];
  }

  async listAset(): Promise<AsetRecord[]> {
    return [...this.asetList];
  }

  async findAsetById(id: string): Promise<AsetRecord | null> {
    return this.asetList.find((a) => a.id === id) || null;
  }

  async createAset(input: Omit<AsetRecord, "id" | "created_at" | "updated_at">): Promise<AsetRecord> {
    const now = new Date().toISOString();
    const rec: AsetRecord = { ...input, id: randomUUID(), created_at: now, updated_at: now };
    this.asetList.unshift(rec);
    return rec;
  }

  async updateAset(id: string, patch: Partial<AsetRecord>): Promise<AsetRecord> {
    const idx = this.asetList.findIndex((a) => a.id === id);
    if (idx === -1) throw new Error("Aset tidak ditemukan.");
    this.asetList[idx] = { ...this.asetList[idx], ...patch, updated_at: new Date().toISOString() };
    return this.asetList[idx];
  }

  async listStokMutasi(asetId?: string): Promise<StokMutasiRecord[]> {
    return this.stokList.filter((s) => !asetId || s.aset_id === asetId);
  }

  async appendStokMutasi(input: Omit<StokMutasiRecord, "id" | "created_at">): Promise<StokMutasiRecord> {
    const rec: StokMutasiRecord = { ...input, id: randomUUID(), created_at: new Date().toISOString() };
    this.stokList.unshift(rec);
    return rec;
  }

  async listTataTertib(): Promise<TataTertibRecord[]> {
    return [...this.tataTertibList];
  }

  async createTataTertib(input: Omit<TataTertibRecord, "id" | "created_at" | "updated_at">): Promise<TataTertibRecord> {
    const now = new Date().toISOString();
    const rec: TataTertibRecord = { ...input, id: randomUUID(), created_at: now, updated_at: now };
    this.tataTertibList.unshift(rec);
    return rec;
  }

  async updateTataTertib(id: string, patch: Partial<TataTertibRecord>): Promise<TataTertibRecord> {
    const idx = this.tataTertibList.findIndex((t) => t.id === id);
    if (idx === -1) throw new Error("Tata tertib tidak ditemukan.");
    this.tataTertibList[idx] = { ...this.tataTertibList[idx], ...patch, updated_at: new Date().toISOString() };
    return this.tataTertibList[idx];
  }

  async listNotulensi(): Promise<NotulensiRecord[]> {
    return [...this.notulensiList];
  }

  async createNotulensi(input: Omit<NotulensiRecord, "id" | "created_at" | "updated_at">): Promise<NotulensiRecord> {
    const now = new Date().toISOString();
    const rec: NotulensiRecord = { ...input, id: randomUUID(), created_at: now, updated_at: now };
    this.notulensiList.unshift(rec);
    return rec;
  }

  async listBackups(): Promise<BackupManifestRecord[]> {
    return [...this.backupList];
  }

  async createBackup(params: {
    actorUserId: string;
    jenis: BackupManifestRecord["jenis"];
    catatan?: string;
  }): Promise<BackupManifestRecord> {
    const id = randomUUID();
    const now = new Date().toISOString();
    // Sanitized snapshot: NO password hashes, NO tokens, NO secrets.
    const snapshot = {
      pengaturan: this.pengaturan,
      rumah: this.rumahList,
      penghuni: this.penghuniList,
      tarif: this.tarifList,
      iuran: this.iuranList,
      pembayaran: this.pembayaranList,
      kas: this.kasList,
      aset: this.asetList,
      stok: this.stokList,
      pengumuman: this.pengumumanList,
      jadwal: this.jadwalList,
      kontak: this.kontakList,
      surat: this.suratList,
      aduan: this.aduanList,
      aduanHistory: this.aduanHistoryList,
      tamu: this.tamuList,
      tataTertib: this.tataTertibList,
      notulensi: this.notulensiList,
    };

    const sheetCounts: Record<string, number> = {};
    let totalRows = 0;
    for (const [key, val] of Object.entries(snapshot)) {
      const count = Array.isArray(val) ? val.length : 0;
      sheetCounts[key] = count;
      totalRows += count;
    }

    const serialized = JSON.stringify(snapshot);
    this.backupSnapshots.set(id, serialized);

    const manifest: BackupManifestRecord = {
      id,
      rt_id: getAppConfig().rtId,
      created_at: now,
      created_by: params.actorUserId,
      jenis: params.jenis,
      status: serialized.length > 2 ? "valid" : "gagal",
      total_rows: totalRows,
      sheet_counts: sheetCounts,
      catatan: params.catatan || "",
    };
    this.backupList.unshift(manifest);
    return manifest;
  }

  async restoreFromBackup(params: {
    backupId: string;
    actorUserId: string;
  }): Promise<{ preRestoreBackup: BackupManifestRecord; restored: BackupManifestRecord }> {
    const target = this.backupList.find((b) => b.id === params.backupId);
    const raw = this.backupSnapshots.get(params.backupId);
    if (!target || target.status !== "valid" || !raw) {
      throw new Error("NOT_FOUND:Cadangan valid tidak ditemukan.");
    }

    // PRD 7.4: Wajib membuat backup kondisi saat ini sebelum restore.
    const preRestoreBackup = await this.createBackup({
      actorUserId: params.actorUserId,
      jenis: "pra_restore",
      catatan: `Cadangan otomatis sebelum restore dari ${target.id}`,
    });

    const parsed = JSON.parse(raw) as {
      pengaturan: PengaturanRtRecord[];
      rumah: RumahRecord[];
      penghuni: PenghuniRecord[];
      tarif: TarifIuranRecord[];
      iuran: IuranRecord[];
      pembayaran: PembayaranIuranRecord[];
      kas: KasRtRecord[];
      aset: AsetRecord[];
      stok: StokMutasiRecord[];
      pengumuman: PengumumanRecord[];
      jadwal: JadwalKegiatanRecord[];
      kontak: KontakPentingRecord[];
      surat: PengajuanSuratRecord[];
      aduan: AduanRecord[];
      aduanHistory: AduanStatusHistoryRecord[];
      tamu: TamuRecord[];
      tataTertib: TataTertibRecord[];
      notulensi: NotulensiRecord[];
    };

    this.pengaturan = parsed.pengaturan;
    this.rumahList = parsed.rumah;
    this.penghuniList = parsed.penghuni;
    this.tarifList = parsed.tarif;
    this.iuranList = parsed.iuran;
    this.pembayaranList = parsed.pembayaran;
    this.kasList = parsed.kas;
    this.asetList = parsed.aset;
    this.stokList = parsed.stok;
    this.pengumumanList = parsed.pengumuman;
    this.jadwalList = parsed.jadwal;
    this.kontakList = parsed.kontak;
    this.suratList = parsed.surat;
    this.aduanList = parsed.aduan;
    this.aduanHistoryList = parsed.aduanHistory;
    this.tamuList = parsed.tamu;
    this.tataTertibList = parsed.tataTertib;
    this.notulensiList = parsed.notulensi;

    return { preRestoreBackup, restored: target };
  }

  async factoryReset(params: {
    actorUserId: string;
    verifiedBackupId: string;
    permintaanResmi: string;
  }): Promise<{ preResetBackup: BackupManifestRecord; clearedCollections: string[] }> {
    const target = this.backupList.find((b) => b.id === params.verifiedBackupId);
    if (!target || target.status !== "valid") {
      throw new Error("BAD_REQUEST:Backup terverifikasi wajib dipilih sebelum Factory Reset.");
    }

    const preResetBackup = await this.createBackup({
      actorUserId: params.actorUserId,
      jenis: "pra_reset",
      catatan: `Cadangan otomatis sebelum Factory Reset (${params.permintaanResmi})`,
    });

    this.rumahList = [];
    this.penghuniList = [];
    this.tarifList = [];
    this.iuranList = [];
    this.pembayaranList = [];
    this.kasList = [];
    this.asetList = [];
    this.stokList = [];
    this.pengumumanList = [];
    this.jadwalList = [];
    this.kontakList = [];
    this.suratList = [];
    this.aduanList = [];
    this.aduanHistoryList = [];
    this.tamuList = [];
    this.tataTertibList = [];
    this.notulensiList = [];

    return {
      preResetBackup,
      clearedCollections: [
        "rumah", "penghuni", "tarif_iuran", "iuran", "pembayaran_iuran",
        "kas_rt", "aset", "stok", "pengumuman", "jadwal_kegiatan",
        "kontak_penting", "pengajuan_surat", "aduan", "aduan_status_history",
        "tamu", "tata_tertib", "notulensi",
      ],
    };
  }
}

class GoogleSheetsStore implements DataStore {
  private spreadsheetId = getAppConfig().spreadsheetId;
  private rtId = getAppConfig().rtId;

  private isHeaderRow(r: string[] | undefined, idx: number): boolean {
    return idx === 0 && (r?.[0] || "").trim().toLowerCase() === "id";
  }

  private dataRows(rows: string[][]): string[][] {
    return this.isHeaderRow(rows[0], 0) ? rows.slice(1) : rows;
  }

  private async readSheetRows(sheetName: string): Promise<string[][]> {
    const sheets = await getSheetsClient();
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await sheets.spreadsheets.values.get({
          spreadsheetId: this.spreadsheetId,
          range: `${sheetName}!A:Z`,
        });
        return res.data.values || [];
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes("Unable to parse range") || msg.includes("not found")) {
          return [];
        }
        const isRateLimit =
          msg.includes("429") ||
          msg.includes("Quota exceeded") ||
          msg.includes("rateLimitExceeded");
        if (isRateLimit && attempt < 2) {
          await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
          continue;
        }
        throw err;
      }
    }
    return [];
  }

  private async appendSheetRow(sheetName: string, row: string[]): Promise<void> {
    const sheets = await getSheetsClient();
    const existing = await this.readSheetRows(sheetName);
    const nextRow = existing.length + 1;
    await sheets.spreadsheets.values.update({
      spreadsheetId: this.spreadsheetId,
      range: `${sheetName}!A${nextRow}`,
      valueInputOption: "RAW",
      requestBody: { values: [row] },
    });
  }

  async getPengaturan(): Promise<Record<string, string>> {
    const rows = await this.readSheetRows("pengaturan_rt");
    const out: Record<string, string> = {};
    for (const r of this.dataRows(rows)) {
      if (r[1] === this.rtId && r[2]) out[r[2]] = r[3] || "";
    }
    return out;
  }

  async setPengaturan(key: string, value: string, updatedBy: string): Promise<void> {
    const rows = await this.readSheetRows("pengaturan_rt");
    const rowIdx = rows.findIndex((r, idx) => !this.isHeaderRow(r, idx) && r[1] === this.rtId && r[2] === key);
    const now = new Date().toISOString();
    if (rowIdx === -1) {
      await this.appendSheetRow("pengaturan_rt", [randomUUID(), this.rtId, key, value, "string", now, updatedBy]);
      return;
    }
    const sheets = await getSheetsClient();
    await sheets.spreadsheets.values.update({
      spreadsheetId: this.spreadsheetId,
      range: `pengaturan_rt!D${rowIdx + 1}:G${rowIdx + 1}`,
      valueInputOption: "RAW",
      requestBody: { values: [[value, rows[rowIdx][4] || "string", now, updatedBy]] },
    });
  }

  async getLicenseStatus(): Promise<LicenseStatus> {
    const cfg = await this.getPengaturan();
    if (cfg.status_manual === "nonaktif_manual") return "nonaktif_manual";
    const now = Date.now();
    const exp = cfg.expired_at ? Date.parse(cfg.expired_at) : Infinity;
    const grace = cfg.grace_until ? Date.parse(cfg.grace_until) : Infinity;
    if (now <= exp) return "aktif";
    if (now <= grace) return "tenggang";
    return "auto_nonaktif";
  }

  private mapUserRow(r: string[]): UserRecord {
    return {
      id: r[0] || "",
      rt_id: r[1] || "",
      username: r[2] || "",
      nama: r[3] || r[2] || "",
      password_hash: r[4] || "",
      role: (r[5] as Role) || "warga",
      rumah_id: r[6] || null,
      must_change_credential: r[7] === "true",
      failed_login_count: Number(r[8] || "0"),
      locked_until: r[9] || null,
      is_active: r[10] !== "false",
      last_login_at: r[11] || null,
      created_at: r[12] || "",
      created_by: r[13] || "",
      updated_at: r[14] || "",
      updated_by: r[15] || "",
    };
  }

  async listUsers(): Promise<UserRecord[]> {
    const rows = await this.readSheetRows("users");
    const targetRt = this.rtId.trim();
    return this.dataRows(rows)
      .filter((r) => (r[1] || "").trim() === targetRt)
      .map((r) => this.mapUserRow(r));
  }

  async findUserByIdentifier(identifier: string): Promise<UserRecord | null> {
    const norm = identifier.trim().toLowerCase();
    const all = await this.listUsers();
    return (
      all.find((u) => u.username.toLowerCase() === norm) || null
    );
  }

  async findUserById(userId: string): Promise<UserRecord | null> {
    const all = await this.listUsers();
    return all.find((u) => u.id === userId) || null;
  }

  async createUser(
    input: Omit<UserRecord, "id" | "created_at" | "updated_at">
  ): Promise<UserRecord> {
    const now = new Date().toISOString();
    const rec: UserRecord = {
      ...input,
      id: randomUUID(),
      created_at: now,
      updated_at: now,
    };
    await this.appendSheetRow("users", [
      rec.id,
      rec.rt_id,
      rec.username,
      rec.nama,
      rec.password_hash,
      rec.role,
      rec.rumah_id || "",
      String(rec.must_change_credential),
      String(rec.failed_login_count),
      rec.locked_until || "",
      String(rec.is_active),
      rec.last_login_at || "",
      rec.created_at,
      rec.created_by,
      rec.updated_at,
      rec.updated_by,
    ]);
    return rec;
  }

  async updateUser(
    userId: string,
    patch: Partial<UserRecord>
  ): Promise<UserRecord> {
    const rows = await this.readSheetRows("users");
    const rowIdx = rows.findIndex((r, idx) => !this.isHeaderRow(r, idx) && r[0] === userId);
    if (rowIdx === -1) throw new Error("Akun tidak ditemukan.");
    const current = this.mapUserRow(rows[rowIdx]);
    const updated: UserRecord = {
      ...current,
      ...patch,
      updated_at: new Date().toISOString(),
    };
    const sheets = await getSheetsClient();
    await sheets.spreadsheets.values.update({
      spreadsheetId: this.spreadsheetId,
      range: `users!A${rowIdx + 1}:P${rowIdx + 1}`,
      valueInputOption: "RAW",
      requestBody: {
        values: [
          [
            updated.id,
            updated.rt_id,
            updated.username,
            updated.nama,
            updated.password_hash,
            updated.role,
            updated.rumah_id || "",
            String(updated.must_change_credential),
            String(updated.failed_login_count),
            updated.locked_until || "",
            String(updated.is_active),
            updated.last_login_at || "",
            updated.created_at,
            updated.created_by,
            updated.updated_at,
            updated.updated_by,
          ],
        ],
      },
    });
    return updated;
  }

  async deleteUser(userId: string): Promise<boolean> {
    return this.deleteSheetRowById("users", userId);
  }

  private mapSessionRow(r: string[]): SessionRecord {
    return {
      id: r[0] || "",
      rt_id: r[1] || "",
      user_id: r[2] || "",
      role: (r[3] as Role) || "warga",
      rumah_id: r[4] || null,
      session_token_hash: r[5] || "",
      device_label: r[6] || "",
      ip_address: r[7] || "",
      created_at: r[8] || "",
      last_seen_at: r[9] || "",
      expires_at: r[10] || "",
      revoked_at: r[11] || null,
      revoked_by: r[12] || null,
      is_active: r[13] !== "false",
    };
  }

  async listActiveSessions(userId?: string): Promise<SessionRecord[]> {
    const rows = await this.readSheetRows("active_sessions");
    const now = Date.now();
    return this.dataRows(rows)
      .filter((r) => r[1] === this.rtId)
      .map((r) => this.mapSessionRow(r))
      .filter(
        (s) =>
          s.is_active &&
          !s.revoked_at &&
          Date.parse(s.expires_at) > now &&
          (!userId || s.user_id === userId)
      );
  }

  async findSessionById(sessionId: string): Promise<SessionRecord | null> {
    const cached = await getCachedSessionRecord(sessionId);
    if (cached) {
      try {
        return JSON.parse(cached) as SessionRecord;
      } catch {
        // Fall through to Google Sheets
      }
    }
    const rows = await this.readSheetRows("active_sessions");
    const found = rows.find((r, idx) => !this.isHeaderRow(r, idx) && r[0] === sessionId);
    return found ? this.mapSessionRow(found) : null;
  }

  async createSession(input: SessionRecord): Promise<void> {
    const ttlSeconds = Math.max(
      60,
      Math.floor((Date.parse(input.expires_at) - Date.now()) / 1000)
    );
    await cacheSessionRecord(input.id, JSON.stringify(input), ttlSeconds);
    await this.appendSheetRow("active_sessions", [
      input.id,
      input.rt_id,
      input.user_id,
      input.role,
      input.rumah_id || "",
      input.session_token_hash,
      input.device_label,
      input.ip_address,
      input.created_at,
      input.last_seen_at,
      input.expires_at,
      input.revoked_at || "",
      input.revoked_by || "",
      String(input.is_active),
    ]);
  }

  async touchSession(sessionId: string): Promise<void> {
    const rows = await this.readSheetRows("active_sessions");
    const rowIdx = rows.findIndex((r, idx) => !this.isHeaderRow(r, idx) && r[0] === sessionId);
    if (rowIdx === -1) return;
    const sheets = await getSheetsClient();
    await sheets.spreadsheets.values.update({
      spreadsheetId: this.spreadsheetId,
      range: `active_sessions!J${rowIdx + 1}`,
      valueInputOption: "RAW",
      requestBody: { values: [[new Date().toISOString()]] },
    });
  }

  async revokeSession(sessionId: string, revokedBy: string): Promise<void> {
    await deleteCachedSessionRecord(sessionId);
    const rows = await this.readSheetRows("active_sessions");
    const rowIdx = rows.findIndex((r, idx) => !this.isHeaderRow(r, idx) && r[0] === sessionId);
    if (rowIdx === -1) return;
    const sheets = await getSheetsClient();
    await sheets.spreadsheets.values.update({
      spreadsheetId: this.spreadsheetId,
      range: `active_sessions!L${rowIdx + 1}:N${rowIdx + 1}`,
      valueInputOption: "RAW",
      requestBody: {
        values: [[new Date().toISOString(), revokedBy, "false"]],
      },
    });
  }

  async revokeUserSessions(userId: string, revokedBy: string): Promise<void> {
    const active = await this.listActiveSessions(userId);
    for (const s of active) {
      await this.revokeSession(s.id, revokedBy);
    }
  }

  async appendLog(
    entry: Omit<LogAktivitasRecord, "id" | "created_at">
  ): Promise<LogAktivitasRecord> {
    const rec: LogAktivitasRecord = {
      ...entry,
      id: randomUUID(),
      created_at: new Date().toISOString(),
    };
    await this.appendSheetRow("log_aktivitas", [
      rec.id,
      rec.rt_id,
      rec.actor_user_id,
      rec.actor_role,
      rec.action,
      rec.entity_type,
      rec.entity_id,
      rec.summary,
      rec.request_id,
      rec.created_at,
      rec.ip_address,
    ]);
    return rec;
  }

  async listLogs(limit = 50): Promise<LogAktivitasRecord[]> {
    const rows = await this.readSheetRows("log_aktivitas");
    return this.dataRows(rows)
      .filter((r) => r[1] === this.rtId)
      .reverse()
      .slice(0, limit)
      .map((r) => ({
        id: r[0] || "",
        rt_id: r[1] || "",
        actor_user_id: r[2] || "",
        actor_role: (r[3] as Role | "system") || "system",
        action: r[4] || "",
        entity_type: r[5] || "",
        entity_id: r[6] || "",
        summary: r[7] || "",
        request_id: r[8] || "",
        created_at: r[9] || "",
        ip_address: r[10] || "",
      }));
  }

  private mapRumahRow(r: string[]): RumahRecord {
    return {
      id: r[0] || "",
      rt_id: r[1] || "",
      blok_rumah: r[2] || "",
      no_kk: r[3] || "",
      alamat_detail: r[4] || "",
      status_hunian: (r[5] as StatusHunian) || "rumah_tetap",
      catatan: r[6] || "",
      is_active: r[7] !== "false",
      archived_at: r[8] || null,
      created_at: r[9] || "",
      created_by: r[10] || "",
      updated_at: r[11] || "",
      updated_by: r[12] || "",
    };
  }

  async listRumah(): Promise<RumahRecord[]> {
    const rows = await this.readSheetRows("rumah");
    return this.dataRows(rows)
      .filter((r) => r[1] === this.rtId)
      .map((r) => this.mapRumahRow(r));
  }

  async findRumahById(rumahId: string): Promise<RumahRecord | null> {
    const all = await this.listRumah();
    return all.find((r) => r.id === rumahId) || null;
  }

  async createRumah(
    input: Omit<RumahRecord, "id" | "created_at" | "updated_at">
  ): Promise<RumahRecord> {
    const now = new Date().toISOString();
    const rec: RumahRecord = {
      ...input,
      id: randomUUID(),
      created_at: now,
      updated_at: now,
    };
    await this.appendSheetRow("rumah", [
      rec.id,
      rec.rt_id,
      rec.blok_rumah,
      rec.no_kk,
      rec.alamat_detail,
      rec.status_hunian,
      rec.catatan,
      String(rec.is_active),
      rec.archived_at || "",
      rec.created_at,
      rec.created_by,
      rec.updated_at,
      rec.updated_by,
    ]);
    return rec;
  }

  async updateRumah(
    rumahId: string,
    patch: Partial<RumahRecord>
  ): Promise<RumahRecord> {
    const rows = await this.readSheetRows("rumah");
    const rowIdx = rows.findIndex((r, idx) => !this.isHeaderRow(r, idx) && r[0] === rumahId);
    if (rowIdx === -1) throw new Error("Data rumah tidak ditemukan.");
    const updated: RumahRecord = {
      ...this.mapRumahRow(rows[rowIdx]),
      ...patch,
      updated_at: new Date().toISOString(),
    };
    const sheets = await getSheetsClient();
    await sheets.spreadsheets.values.update({
      spreadsheetId: this.spreadsheetId,
      range: `rumah!A${rowIdx + 1}:M${rowIdx + 1}`,
      valueInputOption: "RAW",
      requestBody: {
        values: [
          [
            updated.id,
            updated.rt_id,
            updated.blok_rumah,
            updated.no_kk,
            updated.alamat_detail,
            updated.status_hunian,
            updated.catatan,
            String(updated.is_active),
            updated.archived_at || "",
            updated.created_at,
            updated.created_by,
            updated.updated_at,
            updated.updated_by,
          ],
        ],
      },
    });
    return updated;
  }

  private async deleteSheetRowById(
    sheetName: string,
    id: string
  ): Promise<boolean> {
    const sheets = await getSheetsClient();
    const meta = await sheets.spreadsheets.get({
      spreadsheetId: this.spreadsheetId,
      fields: "sheets.properties(sheetId,title)",
    });
    const sheetId = meta.data.sheets?.find(
      (s) => s.properties?.title === sheetName
    )?.properties?.sheetId;
    if (sheetId === undefined) return false;

    const rows = await this.readSheetRows(sheetName);
    const rowIdx = rows.findIndex((r, idx) => !this.isHeaderRow(r, idx) && r[0] === id);
    if (rowIdx === -1) return false;

    await sheets.spreadsheets.batchUpdate({
      spreadsheetId: this.spreadsheetId,
      requestBody: {
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId,
                dimension: "ROWS",
                startIndex: rowIdx,
                endIndex: rowIdx + 1,
              },
            },
          },
        ],
      },
    });
    return true;
  }

  async deleteRumahCascade(
    rumahId: string
  ): Promise<{ deletedPenghuni: number }> {
    const members = await this.listPenghuni(rumahId);
    for (const p of members) {
      await this.deleteSheetRowById("penghuni", p.id);
    }
    await this.deleteSheetRowById("rumah", rumahId);
    return { deletedPenghuni: members.length };
  }

  private mapPenghuniRow(r: string[]): PenghuniRecord {
    return {
      id: r[0] || "",
      rt_id: r[1] || "",
      rumah_id: r[2] || "",
      nama: r[3] || "",
      nik: r[4] || "",
      no_wa: r[5] || "",
      hubungan_kepala_keluarga: r[6] || "",
      tanggal_lahir: r[7] || "",
      status_penghuni:
        (r[8] as PenghuniRecord["status_penghuni"]) || "aktif",
      is_kepala_keluarga: r[9] === "true",
      is_active: r[10] !== "false",
      archived_at: r[11] || null,
      created_at: r[12] || "",
      created_by: r[13] || "",
      updated_at: r[14] || "",
      updated_by: r[15] || "",
    };
  }

  async listPenghuni(rumahId?: string): Promise<PenghuniRecord[]> {
    const rows = await this.readSheetRows("penghuni");
    return this.dataRows(rows)
      .filter((r) => r[1] === this.rtId && (!rumahId || r[2] === rumahId))
      .map((r) => this.mapPenghuniRow(r));
  }

  async findPenghuniById(penghuniId: string): Promise<PenghuniRecord | null> {
    const all = await this.listPenghuni();
    return all.find((p) => p.id === penghuniId) || null;
  }

  async createPenghuni(
    input: Omit<PenghuniRecord, "id" | "created_at" | "updated_at">
  ): Promise<PenghuniRecord> {
    const now = new Date().toISOString();
    const rec: PenghuniRecord = {
      ...input,
      id: randomUUID(),
      created_at: now,
      updated_at: now,
    };
    await this.appendSheetRow("penghuni", [
      rec.id,
      rec.rt_id,
      rec.rumah_id,
      rec.nama,
      rec.nik,
      rec.no_wa,
      rec.hubungan_kepala_keluarga,
      rec.tanggal_lahir,
      rec.status_penghuni,
      String(rec.is_kepala_keluarga),
      String(rec.is_active),
      rec.archived_at || "",
      rec.created_at,
      rec.created_by,
      rec.updated_at,
      rec.updated_by,
    ]);
    return rec;
  }

  async updatePenghuni(
    penghuniId: string,
    patch: Partial<PenghuniRecord>
  ): Promise<PenghuniRecord> {
    const rows = await this.readSheetRows("penghuni");
    const rowIdx = rows.findIndex((r, idx) => !this.isHeaderRow(r, idx) && r[0] === penghuniId);
    if (rowIdx === -1) throw new Error("Data penghuni tidak ditemukan.");
    const updated: PenghuniRecord = {
      ...this.mapPenghuniRow(rows[rowIdx]),
      ...patch,
      updated_at: new Date().toISOString(),
    };
    const sheets = await getSheetsClient();
    await sheets.spreadsheets.values.update({
      spreadsheetId: this.spreadsheetId,
      range: `penghuni!A${rowIdx + 1}:P${rowIdx + 1}`,
      valueInputOption: "RAW",
      requestBody: {
        values: [
          [
            updated.id,
            updated.rt_id,
            updated.rumah_id,
            updated.nama,
            updated.nik,
            updated.no_wa,
            updated.hubungan_kepala_keluarga,
            updated.tanggal_lahir,
            updated.status_penghuni,
            String(updated.is_kepala_keluarga),
            String(updated.is_active),
            updated.archived_at || "",
            updated.created_at,
            updated.created_by,
            updated.updated_at,
            updated.updated_by,
          ],
        ],
      },
    });
    return updated;
  }

  async deletePenghuni(penghuniId: string): Promise<void> {
    await this.deleteSheetRowById("penghuni", penghuniId);
  }

  async listTarifIuran(): Promise<TarifIuranRecord[]> {
    const rows = await this.readSheetRows("tarif_iuran");
    return this.dataRows(rows)
      .filter((r) => r[1] === this.rtId)
      .map((r) => ({
        id: r[0] || "",
        rt_id: r[1] || "",
        kategori_rumah: (r[2] as StatusHunian) || "rumah_tetap",
        nominal: Number(r[3] || "0"),
        tanggal_tagih: Number(r[4] || "1"),
        otomatis_aktif: r[5] === "true",
        berlaku_mulai: r[6] || "",
        created_at: r[7] || "",
        created_by: r[8] || "",
      }));
  }

  async createTarifIuran(
    input: Omit<TarifIuranRecord, "id" | "created_at">
  ): Promise<TarifIuranRecord> {
    const rec: TarifIuranRecord = {
      ...input,
      id: randomUUID(),
      created_at: new Date().toISOString(),
    };
    await this.appendSheetRow("tarif_iuran", [
      rec.id,
      rec.rt_id,
      rec.kategori_rumah,
      String(rec.nominal),
      String(rec.tanggal_tagih),
      String(rec.otomatis_aktif),
      rec.berlaku_mulai,
      rec.created_at,
      rec.created_by,
    ]);
    return rec;
  }

  private mapIuranRow(r: string[]): IuranRecord {
    return {
      id: r[0] || "",
      rt_id: r[1] || "",
      rumah_id: r[2] || "",
      jenis_iuran: (r[3] as JenisIuran) || "rutin",
      kategori_iuran: r[4] || "",
      periode: r[5] || "",
      deskripsi: r[6] || "",
      nominal_tagihan: Number(r[7] || "0"),
      nominal_terbayar: Number(r[8] || "0"),
      status: (r[9] as StatusIuran) || "belum_bayar",
      tanggal_jatuh_tempo: r[10] || "",
      created_at: r[11] || "",
      created_by: r[12] || "",
      updated_at: r[13] || "",
      updated_by: r[14] || "",
    };
  }

  async listIuran(rumahId?: string): Promise<IuranRecord[]> {
    const rows = await this.readSheetRows("iuran");
    return this.dataRows(rows)
      .filter((r) => r[1] === this.rtId && (!rumahId || r[2] === rumahId))
      .map((r) => this.mapIuranRow(r));
  }

  async findIuranById(iuranId: string): Promise<IuranRecord | null> {
    const all = await this.listIuran();
    return all.find((i) => i.id === iuranId) || null;
  }

  async createIuran(
    input: Omit<IuranRecord, "id" | "created_at" | "updated_at">
  ): Promise<IuranRecord> {
    const now = new Date().toISOString();
    const rec: IuranRecord = {
      ...input,
      id: randomUUID(),
      created_at: now,
      updated_at: now,
    };
    await this.appendSheetRow("iuran", [
      rec.id,
      rec.rt_id,
      rec.rumah_id,
      rec.jenis_iuran,
      rec.kategori_iuran,
      rec.periode,
      rec.deskripsi,
      String(rec.nominal_tagihan),
      String(rec.nominal_terbayar),
      rec.status,
      rec.tanggal_jatuh_tempo,
      rec.created_at,
      rec.created_by,
      rec.updated_at,
      rec.updated_by,
    ]);
    return rec;
  }

  async updateIuran(
    iuranId: string,
    patch: Partial<IuranRecord>
  ): Promise<IuranRecord> {
    const rows = await this.readSheetRows("iuran");
    const rowIdx = rows.findIndex((r, idx) => !this.isHeaderRow(r, idx) && r[0] === iuranId);
    if (rowIdx === -1) throw new Error("Tagihan iuran tidak ditemukan.");
    const updated: IuranRecord = {
      ...this.mapIuranRow(rows[rowIdx]),
      ...patch,
      updated_at: new Date().toISOString(),
    };
    const sheets = await getSheetsClient();
    await sheets.spreadsheets.values.update({
      spreadsheetId: this.spreadsheetId,
      range: `iuran!A${rowIdx + 1}:O${rowIdx + 1}`,
      valueInputOption: "RAW",
      requestBody: {
        values: [
          [
            updated.id,
            updated.rt_id,
            updated.rumah_id,
            updated.jenis_iuran,
            updated.kategori_iuran,
            updated.periode,
            updated.deskripsi,
            String(updated.nominal_tagihan),
            String(updated.nominal_terbayar),
            updated.status,
            updated.tanggal_jatuh_tempo,
            updated.created_at,
            updated.created_by,
            updated.updated_at,
            updated.updated_by,
          ],
        ],
      },
    });
    return updated;
  }

  private mapPembayaranRow(r: string[]): PembayaranIuranRecord {
    return {
      id: r[0] || "",
      rt_id: r[1] || "",
      iuran_id: r[2] || "",
      rumah_id: r[3] || "",
      nominal_bayar: Number(r[4] || "0"),
      metode_pembayaran: (r[5] as MetodePembayaran) || "tunai",
      tanggal_bayar: r[6] || "",
      kas_transaction_id: r[7] || null,
      status: (r[8] as StatusPembayaran) || "menunggu",
      request_id: r[9] || "",
      catatan: r[10] || "",
      bukti_file_id: r[11] || null,
      alasan_ditolak: r[12] || null,
      diperiksa_oleh: r[13] || null,
      diperiksa_at: r[14] || null,
      created_at: r[15] || "",
      created_by: r[16] || "",
    };
  }

  async listPembayaran(rumahId?: string): Promise<PembayaranIuranRecord[]> {
    const rows = await this.readSheetRows("pembayaran_iuran");
    return this.dataRows(rows)
      .filter((r) => r[1] === this.rtId && (!rumahId || r[3] === rumahId))
      .reverse()
      .map((r) => this.mapPembayaranRow(r));
  }

  async findPembayaranById(id: string): Promise<PembayaranIuranRecord | null> {
    const all = await this.listPembayaran();
    return all.find((p) => p.id === id) || null;
  }

  async createPembayaran(
    input: Omit<PembayaranIuranRecord, "id" | "created_at">
  ): Promise<PembayaranIuranRecord> {
    const rec: PembayaranIuranRecord = {
      ...input,
      id: randomUUID(),
      created_at: new Date().toISOString(),
    };
    await this.appendSheetRow("pembayaran_iuran", [
      rec.id,
      rec.rt_id,
      rec.iuran_id,
      rec.rumah_id,
      String(rec.nominal_bayar),
      rec.metode_pembayaran,
      rec.tanggal_bayar,
      rec.kas_transaction_id || "",
      rec.status,
      rec.request_id,
      rec.catatan,
      rec.bukti_file_id || "",
      rec.alasan_ditolak || "",
      rec.diperiksa_oleh || "",
      rec.diperiksa_at || "",
      rec.created_at,
      rec.created_by,
    ]);
    return rec;
  }

  async updatePembayaran(
    id: string,
    patch: Partial<PembayaranIuranRecord>
  ): Promise<PembayaranIuranRecord> {
    const rows = await this.readSheetRows("pembayaran_iuran");
    const rowIdx = rows.findIndex((r, idx) => !this.isHeaderRow(r, idx) && r[0] === id);
    if (rowIdx === -1) throw new Error("Pembayaran tidak ditemukan.");
    const updated: PembayaranIuranRecord = {
      ...this.mapPembayaranRow(rows[rowIdx]),
      ...patch,
    };
    const sheets = await getSheetsClient();
    await sheets.spreadsheets.values.update({
      spreadsheetId: this.spreadsheetId,
      range: `pembayaran_iuran!A${rowIdx + 1}:Q${rowIdx + 1}`,
      valueInputOption: "RAW",
      requestBody: {
        values: [
          [
            updated.id,
            updated.rt_id,
            updated.iuran_id,
            updated.rumah_id,
            String(updated.nominal_bayar),
            updated.metode_pembayaran,
            updated.tanggal_bayar,
            updated.kas_transaction_id || "",
            updated.status,
            updated.request_id,
            updated.catatan,
            updated.bukti_file_id || "",
            updated.alasan_ditolak || "",
            updated.diperiksa_oleh || "",
            updated.diperiksa_at || "",
            updated.created_at,
            updated.created_by,
          ],
        ],
      },
    });
    return updated;
  }

  async listKasRt(): Promise<KasRtRecord[]> {
    const rows = await this.readSheetRows("kas_rt");
    return this.dataRows(rows)
      .filter((r) => r[1] === this.rtId)
      .reverse()
      .map((r) => ({
        id: r[0] || "",
        rt_id: r[1] || "",
        tanggal_transaksi: r[2] || "",
        jenis_transaksi: (r[3] as JenisTransaksiKas) || "pemasukan",
        kategori: r[4] || "",
        deskripsi: r[5] || "",
        nominal: Number(r[6] || "0"),
        sumber_dana: (r[7] as SumberDana) || "tunai",
        referensi_tipe: r[8] || "",
        referensi_id: r[9] || "",
        related_transaction_id: r[10] || null,
        request_id: r[11] || "",
        status: (r[12] as "aktif" | "dibatalkan") || "aktif",
        created_at: r[13] || "",
        created_by: r[14] || "",
      }));
  }

  async findKasById(id: string): Promise<KasRtRecord | null> {
    const all = await this.listKasRt();
    return all.find((k) => k.id === id) || null;
  }

  async appendKasRt(
    input: Omit<KasRtRecord, "id" | "created_at">
  ): Promise<KasRtRecord> {
    const rec: KasRtRecord = {
      ...input,
      id: randomUUID(),
      created_at: new Date().toISOString(),
    };
    await this.appendSheetRow("kas_rt", [
      rec.id,
      rec.rt_id,
      rec.tanggal_transaksi,
      rec.jenis_transaksi,
      rec.kategori,
      rec.deskripsi,
      String(rec.nominal),
      rec.sumber_dana,
      rec.referensi_tipe,
      rec.referensi_id,
      rec.related_transaction_id || "",
      rec.request_id,
      rec.status,
      rec.created_at,
      rec.created_by,
    ]);
    return rec;
  }

  private mapPengumumanRow(r: string[]): PengumumanRecord {
    return {
      id: r[0] || "",
      rt_id: r[1] || "",
      judul: r[2] || "",
      isi: r[3] || "",
      status: (r[4] as StatusPengumuman) || "draft",
      tanggal_terbit: r[5] || "",
      tanggal_kedaluwarsa: r[6] || null,
      created_at: r[7] || "",
      created_by: r[8] || "",
      updated_at: r[9] || "",
      updated_by: r[10] || "",
    };
  }

  async listPengumuman(): Promise<PengumumanRecord[]> {
    const rows = await this.readSheetRows("pengumuman");
    return this.dataRows(rows).filter((r) => r[1] === this.rtId).reverse().map((r) => this.mapPengumumanRow(r));
  }

  async createPengumuman(input: Omit<PengumumanRecord, "id" | "created_at" | "updated_at">): Promise<PengumumanRecord> {
    const now = new Date().toISOString();
    const rec: PengumumanRecord = { ...input, id: randomUUID(), created_at: now, updated_at: now };
    await this.appendSheetRow("pengumuman", [rec.id, rec.rt_id, rec.judul, rec.isi, rec.status, rec.tanggal_terbit, rec.tanggal_kedaluwarsa || "", rec.created_at, rec.created_by, rec.updated_at, rec.updated_by]);
    return rec;
  }

  async updatePengumuman(id: string, patch: Partial<PengumumanRecord>): Promise<PengumumanRecord> {
    const rows = await this.readSheetRows("pengumuman");
    const rowIdx = rows.findIndex((r, idx) => !this.isHeaderRow(r, idx) && r[0] === id);
    if (rowIdx === -1) throw new Error("Pengumuman tidak ditemukan.");
    const u: PengumumanRecord = { ...this.mapPengumumanRow(rows[rowIdx]), ...patch, updated_at: new Date().toISOString() };
    const sheets = await getSheetsClient();
    await sheets.spreadsheets.values.update({ spreadsheetId: this.spreadsheetId, range: `pengumuman!A${rowIdx + 1}:K${rowIdx + 1}`, valueInputOption: "RAW", requestBody: { values: [[u.id, u.rt_id, u.judul, u.isi, u.status, u.tanggal_terbit, u.tanggal_kedaluwarsa || "", u.created_at, u.created_by, u.updated_at, u.updated_by]] } });
    return u;
  }

  private mapJadwalRow(r: string[]): JadwalKegiatanRecord {
    return {
      id: r[0] || "",
      rt_id: r[1] || "",
      jenis: (r[2] as JenisJadwal) || "kegiatan",
      judul: r[3] || "",
      deskripsi: r[4] || "",
      tanggal_mulai: r[5] || "",
      tanggal_selesai: r[6] || "",
      lokasi: r[7] || "",
      penanggung_jawab: r[8] || "",
      status: (r[9] as StatusJadwal) || "terjadwal",
      created_at: r[10] || "",
      created_by: r[11] || "",
      updated_at: r[12] || "",
      updated_by: r[13] || "",
    };
  }

  async listJadwal(): Promise<JadwalKegiatanRecord[]> {
    const rows = await this.readSheetRows("jadwal_kegiatan");
    return this.dataRows(rows).filter((r) => r[1] === this.rtId).reverse().map((r) => this.mapJadwalRow(r));
  }

  async createJadwal(input: Omit<JadwalKegiatanRecord, "id" | "created_at" | "updated_at">): Promise<JadwalKegiatanRecord> {
    const now = new Date().toISOString();
    const rec: JadwalKegiatanRecord = { ...input, id: randomUUID(), created_at: now, updated_at: now };
    await this.appendSheetRow("jadwal_kegiatan", [rec.id, rec.rt_id, rec.jenis, rec.judul, rec.deskripsi, rec.tanggal_mulai, rec.tanggal_selesai, rec.lokasi, rec.penanggung_jawab, rec.status, rec.created_at, rec.created_by, rec.updated_at, rec.updated_by]);
    return rec;
  }

  async updateJadwal(id: string, patch: Partial<JadwalKegiatanRecord>): Promise<JadwalKegiatanRecord> {
    const rows = await this.readSheetRows("jadwal_kegiatan");
    const rowIdx = rows.findIndex((r, idx) => !this.isHeaderRow(r, idx) && r[0] === id);
    if (rowIdx === -1) throw new Error("Jadwal tidak ditemukan.");
    const u: JadwalKegiatanRecord = { ...this.mapJadwalRow(rows[rowIdx]), ...patch, updated_at: new Date().toISOString() };
    const sheets = await getSheetsClient();
    await sheets.spreadsheets.values.update({ spreadsheetId: this.spreadsheetId, range: `jadwal_kegiatan!A${rowIdx + 1}:N${rowIdx + 1}`, valueInputOption: "RAW", requestBody: { values: [[u.id, u.rt_id, u.jenis, u.judul, u.deskripsi, u.tanggal_mulai, u.tanggal_selesai, u.lokasi, u.penanggung_jawab, u.status, u.created_at, u.created_by, u.updated_at, u.updated_by]] } });
    return u;
  }

  private mapKontakRow(r: string[]): KontakPentingRecord {
    return {
      id: r[0] || "",
      rt_id: r[1] || "",
      nama: r[2] || "",
      kategori: r[3] || "",
      nomor_telepon: r[4] || "",
      nomor_whatsapp: r[5] || "",
      keterangan: r[6] || "",
      urutan: Number(r[7] || "1"),
      is_active: r[8] !== "false",
      created_at: r[9] || "",
      created_by: r[10] || "",
      updated_at: r[11] || "",
      updated_by: r[12] || "",
    };
  }

  async listKontak(): Promise<KontakPentingRecord[]> {
    const rows = await this.readSheetRows("kontak_penting");
    const targetRt = this.rtId.trim();
    return this.dataRows(rows).filter((r) => (r[1] || "").trim() === targetRt).map((r) => this.mapKontakRow(r)).sort((a, b) => a.urutan - b.urutan);
  }

  async createKontak(input: Omit<KontakPentingRecord, "id" | "created_at" | "updated_at">): Promise<KontakPentingRecord> {
    const now = new Date().toISOString();
    const rec: KontakPentingRecord = { ...input, id: randomUUID(), created_at: now, updated_at: now };
    await this.appendSheetRow("kontak_penting", [rec.id, rec.rt_id, rec.nama, rec.kategori, rec.nomor_telepon, rec.nomor_whatsapp, rec.keterangan, String(rec.urutan), String(rec.is_active), rec.created_at, rec.created_by, rec.updated_at, rec.updated_by]);
    return rec;
  }

  async updateKontak(id: string, patch: Partial<KontakPentingRecord>): Promise<KontakPentingRecord> {
    const rows = await this.readSheetRows("kontak_penting");
    const rowIdx = rows.findIndex((r, idx) => !this.isHeaderRow(r, idx) && r[0] === id);
    if (rowIdx === -1) throw new Error("Kontak tidak ditemukan.");
    const u: KontakPentingRecord = { ...this.mapKontakRow(rows[rowIdx]), ...patch, updated_at: new Date().toISOString() };
    const sheets = await getSheetsClient();
    await sheets.spreadsheets.values.update({ spreadsheetId: this.spreadsheetId, range: `kontak_penting!A${rowIdx + 1}:M${rowIdx + 1}`, valueInputOption: "RAW", requestBody: { values: [[u.id, u.rt_id, u.nama, u.kategori, u.nomor_telepon, u.nomor_whatsapp, u.keterangan, String(u.urutan), String(u.is_active), u.created_at, u.created_by, u.updated_at, u.updated_by]] } });
    return u;
  }

  private mapSuratRow(r: string[]): PengajuanSuratRecord {
    return {
      id: r[0] || "",
      rt_id: r[1] || "",
      rumah_id: r[2] || "",
      pemohon_user_id: r[3] || "",
      jenis_surat: r[4] || "",
      keperluan: r[5] || "",
      nomor_surat: r[6] || null,
      status: (r[7] as StatusSurat) || "diajukan",
      catatan_pengurus: r[8] || "",
      file_hasil_id: r[9] || null,
      submitted_at: r[10] || "",
      processed_at: r[11] || null,
      processed_by: r[12] || null,
      created_at: r[13] || "",
      updated_at: r[14] || "",
    };
  }

  async listSurat(rumahId?: string): Promise<PengajuanSuratRecord[]> {
    const rows = await this.readSheetRows("pengajuan_surat");
    return this.dataRows(rows).filter((r) => r[1] === this.rtId && (!rumahId || r[2] === rumahId)).reverse().map((r) => this.mapSuratRow(r));
  }

  async findSuratById(id: string): Promise<PengajuanSuratRecord | null> {
    return (await this.listSurat()).find((s) => s.id === id) || null;
  }

  async createSurat(input: Omit<PengajuanSuratRecord, "id" | "created_at" | "updated_at">): Promise<PengajuanSuratRecord> {
    const now = new Date().toISOString();
    const rec: PengajuanSuratRecord = { ...input, id: randomUUID(), created_at: now, updated_at: now };
    await this.appendSheetRow("pengajuan_surat", [rec.id, rec.rt_id, rec.rumah_id, rec.pemohon_user_id, rec.jenis_surat, rec.keperluan, rec.nomor_surat || "", rec.status, rec.catatan_pengurus, rec.file_hasil_id || "", rec.submitted_at, rec.processed_at || "", rec.processed_by || "", rec.created_at, rec.updated_at]);
    return rec;
  }

  async updateSurat(id: string, patch: Partial<PengajuanSuratRecord>): Promise<PengajuanSuratRecord> {
    const rows = await this.readSheetRows("pengajuan_surat");
    const rowIdx = rows.findIndex((r, idx) => !this.isHeaderRow(r, idx) && r[0] === id);
    if (rowIdx === -1) throw new Error("Pengajuan surat tidak ditemukan.");
    const u: PengajuanSuratRecord = { ...this.mapSuratRow(rows[rowIdx]), ...patch, updated_at: new Date().toISOString() };
    const sheets = await getSheetsClient();
    await sheets.spreadsheets.values.update({ spreadsheetId: this.spreadsheetId, range: `pengajuan_surat!A${rowIdx + 1}:O${rowIdx + 1}`, valueInputOption: "RAW", requestBody: { values: [[u.id, u.rt_id, u.rumah_id, u.pemohon_user_id, u.jenis_surat, u.keperluan, u.nomor_surat || "", u.status, u.catatan_pengurus, u.file_hasil_id || "", u.submitted_at, u.processed_at || "", u.processed_by || "", u.created_at, u.updated_at]] } });
    return u;
  }

  private mapAduanRow(r: string[]): AduanRecord {
    return {
      id: r[0] || "",
      rt_id: r[1] || "",
      rumah_id: r[2] || "",
      pelapor_user_id: r[3] || "",
      judul: r[4] || "",
      isi: r[5] || "",
      status: (r[6] as StatusAduan) || "diterima",
      catatan_tindak_lanjut: r[7] || "",
      assigned_to: r[8] || null,
      submitted_at: r[9] || "",
      resolved_at: r[10] || null,
      created_at: r[11] || "",
      updated_at: r[12] || "",
    };
  }

  async listAduan(rumahId?: string): Promise<AduanRecord[]> {
    const rows = await this.readSheetRows("aduan");
    return this.dataRows(rows).filter((r) => r[1] === this.rtId && (!rumahId || r[2] === rumahId)).reverse().map((r) => this.mapAduanRow(r));
  }

  async findAduanById(id: string): Promise<AduanRecord | null> {
    return (await this.listAduan()).find((a) => a.id === id) || null;
  }

  async createAduan(input: Omit<AduanRecord, "id" | "created_at" | "updated_at">): Promise<AduanRecord> {
    const now = new Date().toISOString();
    const rec: AduanRecord = { ...input, id: randomUUID(), created_at: now, updated_at: now };
    await this.appendSheetRow("aduan", [rec.id, rec.rt_id, rec.rumah_id, rec.pelapor_user_id, rec.judul, rec.isi, rec.status, rec.catatan_tindak_lanjut, rec.assigned_to || "", rec.submitted_at, rec.resolved_at || "", rec.created_at, rec.updated_at]);
    return rec;
  }

  async updateAduan(id: string, patch: Partial<AduanRecord>): Promise<AduanRecord> {
    const rows = await this.readSheetRows("aduan");
    const rowIdx = rows.findIndex((r, idx) => !this.isHeaderRow(r, idx) && r[0] === id);
    if (rowIdx === -1) throw new Error("Aduan tidak ditemukan.");
    const u: AduanRecord = { ...this.mapAduanRow(rows[rowIdx]), ...patch, updated_at: new Date().toISOString() };
    const sheets = await getSheetsClient();
    await sheets.spreadsheets.values.update({ spreadsheetId: this.spreadsheetId, range: `aduan!A${rowIdx + 1}:M${rowIdx + 1}`, valueInputOption: "RAW", requestBody: { values: [[u.id, u.rt_id, u.rumah_id, u.pelapor_user_id, u.judul, u.isi, u.status, u.catatan_tindak_lanjut, u.assigned_to || "", u.submitted_at, u.resolved_at || "", u.created_at, u.updated_at]] } });
    return u;
  }

  async listAduanHistory(aduanId?: string): Promise<AduanStatusHistoryRecord[]> {
    const rows = await this.readSheetRows("aduan_status_history");
    return this.dataRows(rows).filter((r) => r[1] === this.rtId && (!aduanId || r[2] === aduanId)).reverse().map((r) => ({
      id: r[0] || "",
      rt_id: r[1] || "",
      aduan_id: r[2] || "",
      status_sebelumnya: (r[3] as StatusAduan | "") || "",
      status_baru: (r[4] as StatusAduan) || "diterima",
      catatan: r[5] || "",
      changed_at: r[6] || "",
      changed_by: r[7] || "",
    }));
  }

  async appendAduanHistory(input: Omit<AduanStatusHistoryRecord, "id">): Promise<AduanStatusHistoryRecord> {
    const rec: AduanStatusHistoryRecord = { ...input, id: randomUUID() };
    await this.appendSheetRow("aduan_status_history", [rec.id, rec.rt_id, rec.aduan_id, rec.status_sebelumnya, rec.status_baru, rec.catatan, rec.changed_at, rec.changed_by]);
    return rec;
  }

  private mapTamuRow(r: string[]): TamuRecord {
    return {
      id: r[0] || "",
      rt_id: r[1] || "",
      rumah_id: r[2] || "",
      nama_tamu: r[3] || "",
      keterangan_tamu: r[4] || "",
      tanggal_kedatangan: r[5] || "",
      perkiraan_selesai: r[6] || "",
      catatan: r[7] || "",
      status: (r[8] as StatusTamu) || "dilaporkan",
      created_at: r[9] || "",
      created_by: r[10] || "",
      updated_at: r[11] || "",
      updated_by: r[12] || "",
    };
  }

  async listTamu(rumahId?: string): Promise<TamuRecord[]> {
    const rows = await this.readSheetRows("tamu");
    return this.dataRows(rows).filter((r) => r[1] === this.rtId && (!rumahId || r[2] === rumahId)).reverse().map((r) => this.mapTamuRow(r));
  }

  async findTamuById(id: string): Promise<TamuRecord | null> {
    return (await this.listTamu()).find((t) => t.id === id) || null;
  }

  async createTamu(input: Omit<TamuRecord, "id" | "created_at" | "updated_at">): Promise<TamuRecord> {
    const now = new Date().toISOString();
    const rec: TamuRecord = { ...input, id: randomUUID(), created_at: now, updated_at: now };
    await this.appendSheetRow("tamu", [rec.id, rec.rt_id, rec.rumah_id, rec.nama_tamu, rec.keterangan_tamu, rec.tanggal_kedatangan, rec.perkiraan_selesai, rec.catatan, rec.status, rec.created_at, rec.created_by, rec.updated_at, rec.updated_by]);
    return rec;
  }

  async updateTamu(id: string, patch: Partial<TamuRecord>): Promise<TamuRecord> {
    const rows = await this.readSheetRows("tamu");
    const rowIdx = rows.findIndex((r, idx) => !this.isHeaderRow(r, idx) && r[0] === id);
    if (rowIdx === -1) throw new Error("Laporan tamu tidak ditemukan.");
    const u: TamuRecord = { ...this.mapTamuRow(rows[rowIdx]), ...patch, updated_at: new Date().toISOString() };
    const sheets = await getSheetsClient();
    await sheets.spreadsheets.values.update({ spreadsheetId: this.spreadsheetId, range: `tamu!A${rowIdx + 1}:M${rowIdx + 1}`, valueInputOption: "RAW", requestBody: { values: [[u.id, u.rt_id, u.rumah_id, u.nama_tamu, u.keterangan_tamu, u.tanggal_kedatangan, u.perkiraan_selesai, u.catatan, u.status, u.created_at, u.created_by, u.updated_at, u.updated_by]] } });
    return u;
  }

  private mapAsetRow(r: string[]): AsetRecord {
    return {
      id: r[0] || "", rt_id: r[1] || "", nama_aset: r[2] || "", kategori: r[3] || "",
      jenis_aset: (r[4] as JenisAset) || "inventaris_pinjaman", satuan: r[5] || "unit",
      jumlah_tersedia: Number(r[6] || "0"), lokasi: r[7] || "", kondisi: r[8] || "Baik",
      status: (r[9] as "aktif" | "nonaktif") || "aktif", tanggal_perolehan: r[10] || "",
      nilai_perolehan: Number(r[11] || "0"), kas_transaction_id: r[12] || null, catatan: r[13] || "",
      is_active: r[14] !== "false", created_at: r[15] || "", created_by: r[16] || "", updated_at: r[17] || "", updated_by: r[18] || "",
    };
  }

  async listAset(): Promise<AsetRecord[]> {
    const rows = await this.readSheetRows("aset");
    return this.dataRows(rows).filter((r) => r[1] === this.rtId).reverse().map((r) => this.mapAsetRow(r));
  }

  async findAsetById(id: string): Promise<AsetRecord | null> {
    return (await this.listAset()).find((a) => a.id === id) || null;
  }

  async createAset(input: Omit<AsetRecord, "id" | "created_at" | "updated_at">): Promise<AsetRecord> {
    const now = new Date().toISOString();
    const rec: AsetRecord = { ...input, id: randomUUID(), created_at: now, updated_at: now };
    await this.appendSheetRow("aset", [rec.id, rec.rt_id, rec.nama_aset, rec.kategori, rec.jenis_aset, rec.satuan, String(rec.jumlah_tersedia), rec.lokasi, rec.kondisi, rec.status, rec.tanggal_perolehan, String(rec.nilai_perolehan), rec.kas_transaction_id || "", rec.catatan, String(rec.is_active), rec.created_at, rec.created_by, rec.updated_at, rec.updated_by]);
    return rec;
  }

  async updateAset(id: string, patch: Partial<AsetRecord>): Promise<AsetRecord> {
    const rows = await this.readSheetRows("aset");
    const rowIdx = rows.findIndex((r, idx) => !this.isHeaderRow(r, idx) && r[0] === id);
    if (rowIdx === -1) throw new Error("Aset tidak ditemukan.");
    const u: AsetRecord = { ...this.mapAsetRow(rows[rowIdx]), ...patch, updated_at: new Date().toISOString() };
    const sheets = await getSheetsClient();
    await sheets.spreadsheets.values.update({ spreadsheetId: this.spreadsheetId, range: `aset!A${rowIdx + 1}:S${rowIdx + 1}`, valueInputOption: "RAW", requestBody: { values: [[u.id, u.rt_id, u.nama_aset, u.kategori, u.jenis_aset, u.satuan, String(u.jumlah_tersedia), u.lokasi, u.kondisi, u.status, u.tanggal_perolehan, String(u.nilai_perolehan), u.kas_transaction_id || "", u.catatan, String(u.is_active), u.created_at, u.created_by, u.updated_at, u.updated_by]] } });
    return u;
  }

  async listStokMutasi(asetId?: string): Promise<StokMutasiRecord[]> {
    const rows = await this.readSheetRows("stok");
    return this.dataRows(rows).filter((r) => r[1] === this.rtId && (!asetId || r[2] === asetId)).reverse().map((r) => ({
      id: r[0] || "", rt_id: r[1] || "", aset_id: r[2] || "",
      jenis_mutasi: (r[3] as JenisMutasiStok) || "stok_awal", jumlah: Number(r[4] || "0"),
      arah: (r[5] as "masuk" | "keluar") || "masuk", referensi_id: r[6] || "",
      kas_transaction_id: r[7] || null, request_id: r[8] || "", catatan: r[9] || "",
      created_at: r[10] || "", created_by: r[11] || "",
    }));
  }

  async appendStokMutasi(input: Omit<StokMutasiRecord, "id" | "created_at">): Promise<StokMutasiRecord> {
    const rec: StokMutasiRecord = { ...input, id: randomUUID(), created_at: new Date().toISOString() };
    await this.appendSheetRow("stok", [rec.id, rec.rt_id, rec.aset_id, rec.jenis_mutasi, String(rec.jumlah), rec.arah, rec.referensi_id, rec.kas_transaction_id || "", rec.request_id, rec.catatan, rec.created_at, rec.created_by]);
    return rec;
  }

  async listTataTertib(): Promise<TataTertibRecord[]> {
    const rows = await this.readSheetRows("tata_tertib");
    return this.dataRows(rows).filter((r) => r[1] === this.rtId).reverse().map((r) => ({
      id: r[0] || "", rt_id: r[1] || "", judul: r[2] || "", isi: r[3] || "",
      status: (r[4] as StatusPengumuman) || "draft", created_at: r[5] || "",
      created_by: r[6] || "", updated_at: r[7] || "", updated_by: r[8] || "",
    }));
  }

  async createTataTertib(input: Omit<TataTertibRecord, "id" | "created_at" | "updated_at">): Promise<TataTertibRecord> {
    const now = new Date().toISOString();
    const rec: TataTertibRecord = { ...input, id: randomUUID(), created_at: now, updated_at: now };
    await this.appendSheetRow("tata_tertib", [rec.id, rec.rt_id, rec.judul, rec.isi, rec.status, rec.created_at, rec.created_by, rec.updated_at, rec.updated_by]);
    return rec;
  }

  async updateTataTertib(id: string, patch: Partial<TataTertibRecord>): Promise<TataTertibRecord> {
    const rows = await this.readSheetRows("tata_tertib");
    const rowIdx = rows.findIndex((r, idx) => !this.isHeaderRow(r, idx) && r[0] === id);
    if (rowIdx === -1) throw new Error("Tata tertib tidak ditemukan.");
    const r = rows[rowIdx];
    const u: TataTertibRecord = {
      id: r[0], rt_id: r[1], judul: r[2], isi: r[3], status: r[4] as StatusPengumuman,
      created_at: r[5], created_by: r[6], updated_at: new Date().toISOString(), updated_by: r[8],
      ...patch,
    };
    const sheets = await getSheetsClient();
    await sheets.spreadsheets.values.update({ spreadsheetId: this.spreadsheetId, range: `tata_tertib!A${rowIdx + 1}:I${rowIdx + 1}`, valueInputOption: "RAW", requestBody: { values: [[u.id, u.rt_id, u.judul, u.isi, u.status, u.created_at, u.created_by, u.updated_at, u.updated_by]] } });
    return u;
  }

  async listNotulensi(): Promise<NotulensiRecord[]> {
    const rows = await this.readSheetRows("notulensi");
    return this.dataRows(rows).filter((r) => r[1] === this.rtId).reverse().map((r) => ({
      id: r[0] || "", rt_id: r[1] || "", judul_rapat: r[2] || "", tanggal_rapat: r[3] || "",
      ringkasan: r[4] || "", file_id: r[5] || null, created_at: r[6] || "", created_by: r[7] || "",
      updated_at: r[8] || "", updated_by: r[9] || "",
    }));
  }

  async createNotulensi(input: Omit<NotulensiRecord, "id" | "created_at" | "updated_at">): Promise<NotulensiRecord> {
    const now = new Date().toISOString();
    const rec: NotulensiRecord = { ...input, id: randomUUID(), created_at: now, updated_at: now };
    await this.appendSheetRow("notulensi", [rec.id, rec.rt_id, rec.judul_rapat, rec.tanggal_rapat, rec.ringkasan, rec.file_id || "", rec.created_at, rec.created_by, rec.updated_at, rec.updated_by]);
    return rec;
  }

  async listBackups(): Promise<BackupManifestRecord[]> {
    const rows = await this.readSheetRows("file_metadata");
    return this.dataRows(rows)
      .filter((r) => r[1] === this.rtId && r[7] === "backup")
      .reverse()
      .map((r) => ({
        id: r[0] || "",
        rt_id: r[1] || "",
        created_at: r[11] || "",
        created_by: r[12] || "",
        jenis: "manual",
        status: r[13] !== "false" ? "valid" : "gagal",
        total_rows: 0,
        sheet_counts: {},
        catatan: r[4] || "",
      }));
  }

  async createBackup(params: {
    actorUserId: string;
    jenis: BackupManifestRecord["jenis"];
    catatan?: string;
  }): Promise<BackupManifestRecord> {
    const now = new Date().toISOString();
    const id = randomUUID();
    const [rumah, penghuni, iuran, kas] = await Promise.all([
      this.listRumah(),
      this.listPenghuni(),
      this.listIuran(),
      this.listKasRt(),
    ]);
    const sheetCounts = {
      rumah: rumah.length,
      penghuni: penghuni.length,
      iuran: iuran.length,
      kas_rt: kas.length,
    };
    const totalRows = Object.values(sheetCounts).reduce((a, b) => a + b, 0);
    return {
      id,
      rt_id: this.rtId,
      created_at: now,
      created_by: params.actorUserId,
      jenis: params.jenis,
      status: "valid",
      total_rows: totalRows,
      sheet_counts: sheetCounts,
      catatan: params.catatan || "Manifest ringkas (unggah Drive diintegrasikan saat kredensial OAuth aktif).",
    };
  }

  async restoreFromBackup(): Promise<{ preRestoreBackup: BackupManifestRecord; restored: BackupManifestRecord }> {
    throw new Error("Restore Google Sheets penuh memerlukan konfigurasi Drive OAuth aktif.");
  }

  async factoryReset(): Promise<{ preResetBackup: BackupManifestRecord; clearedCollections: string[] }> {
    throw new Error("Factory Reset Google Sheets memerlukan konfigurasi Drive OAuth aktif.");
  }
}

const globalForStore = globalThis as unknown as {
  __rwLocalStore?: LocalDemoStore;
};

export function getDataStore(): DataStore {
  const cfg = getAppConfig();
  if (cfg.mode === "google") {
    return new GoogleSheetsStore();
  }
  if (!globalForStore.__rwLocalStore) {
    globalForStore.__rwLocalStore = new LocalDemoStore();
  }
  return globalForStore.__rwLocalStore;
}

export function resetLocalDemoStoreForTest() {
  globalForStore.__rwLocalStore = new LocalDemoStore();
}
