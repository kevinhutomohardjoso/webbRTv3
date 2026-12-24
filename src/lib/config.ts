export function getAppConfig() {
  const isProd = process.env.NODE_ENV === "production";
  const mode: "google" | "local" = isProd
    ? "google"
    : process.env.DATA_ADAPTER_MODE === "google"
    ? "google"
    : "local";
  const rtId = process.env.DEFAULT_RT_ID || "rt-05-graha-asri";
  const sessionSecret =
    process.env.SESSION_SECRET ||
    (mode === "local" ? "dev-local-session-secret-change-in-production-32chars" : "");

  const ttlDaysRaw = Number(process.env.SESSION_TTL_DAYS || "14");
  const sessionTtlDays = Number.isFinite(ttlDaysRaw)
    ? Math.min(30, Math.max(7, ttlDaysRaw))
    : 14;

  const singleSessionPolicy = process.env.SINGLE_SESSION_POLICY !== "false";

  return {
    mode,
    rtId,
    sessionSecret,
    sessionTtlDays,
    singleSessionPolicy,
    spreadsheetId: process.env.DEFAULT_SPREADSHEET_ID || "",
    driveRootFolderId: process.env.DEFAULT_DRIVE_ROOT_FOLDER_ID || "",
    googleClientId: process.env.GOOGLE_CLIENT_ID || "",
    googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    googleRefreshToken: process.env.GOOGLE_REFRESH_TOKEN || "",
    upstashUrl: process.env.UPSTASH_REDIS_REST_URL || "",
    upstashToken: process.env.UPSTASH_REDIS_REST_TOKEN || "",
    superAdminUsername: process.env.SUPER_ADMIN_USERNAME || "",
    superAdminPasswordHash: process.env.SUPER_ADMIN_PASSWORD_HASH || "",
    licenseSyncSecret: process.env.LICENSE_SYNC_SECRET || "",
  };
}

export const REQUIRED_SHEETS = [
  "pengaturan_rt",
  "users",
  "active_sessions",
  "rumah",
  "penghuni",
  "iuran",
  "pembayaran_iuran",
  "tarif_iuran",
  "kas_rt",
  "aset",
  "stok",
  "pengumuman",
  "file_metadata",
  "pengajuan_surat",
  "tamu",
  "aduan",
  "aduan_status_history",
  "kontak_penting",
  "jadwal_kegiatan",
  "tata_tertib",
  "notulensi",
  "log_aktivitas",
] as const;

export const REQUIRED_DRIVE_SUBFOLDERS = [
  "Banner",
  "Pengumuman",
  "Surat",
  "Aduan",
  "Dokumen RT",
  "Notulensi",
  "Backup",
  "Arsip",
] as const;
