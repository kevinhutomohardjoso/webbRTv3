import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { StitchDashboardView } from "@/components/StitchDashboardView";
import {
  SuperAdminClient,
  type HealthPayload,
} from "@/components/SuperAdminClient";
import { getCurrentSession } from "@/lib/auth";
import { getAppConfig } from "@/lib/config";
import { buildAgendaByDay, buildMonthlyKasSeries } from "@/lib/dashboard";
import { checkGoogleHealth } from "@/lib/google";
import { computeKasSummary, formatRupiah } from "@/lib/keuangan";
import { getSuperAdminNavItems } from "@/lib/nav";
import { canAccessPlatformPanel, isPengurusRole } from "@/lib/rbac";
import { getDataStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function SuperAdminPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const session = await getCurrentSession("super_admin");
  if (!session) redirect("/super_admin_only");
  if (!canAccessPlatformPanel(session.role)) redirect("/portal");

  const resolvedParams = searchParams ? await searchParams : {};
  const activeTab = resolvedParams.tab || "";
  const isOverview =
    !activeTab ||
    !["rt", "lisensi", "google", "backup", "reset"].includes(activeTab);

  const cfg = getAppConfig();
  const store = getDataStore();
  const [googleHealth, licenseStatus, pengaturan, initialBackups, rumah, iuran, kas, sessions, users, logs, jadwal] =
    await Promise.all([
      checkGoogleHealth(),
      store.getLicenseStatus().catch(() => "aktif" as const),
      store.getPengaturan().catch(() => ({} as Record<string, string>)),
      store.listBackups().catch(() => []),
      store.listRumah().catch(() => []),
      store.listIuran().catch(() => []),
      store.listKasRt().catch(() => []),
      store.listActiveSessions().catch(() => []),
      store.listUsers().catch(() => []),
      store.listLogs(10).catch(() => []),
      store.listJadwal().catch(() => []),
    ]);

  const initialHealth: HealthPayload = {
    rtId: cfg.rtId,
    mode: cfg.mode,
    licenseStatus,
    redisConfigured: Boolean(cfg.upstashUrl && cfg.upstashToken),
    googleHealth,
    namaRt: pengaturan.nama_rt || cfg.rtId,
    schemaVersion: pengaturan.schema_version || "1.0.0",
    expiredAt: pengaturan.expired_at || "",
    graceUntil: pengaturan.grace_until || "",
    initialBackups,
    initialPengaturan: {
      nama_rt: pengaturan.nama_rt || "",
      alamat_lingkungan: pengaturan.alamat_lingkungan || "",
      jam_layanan: pengaturan.jam_layanan || "",
      kata_sambutan: pengaturan.kata_sambutan || "",
      wa_admin_lupa_pin: pengaturan.wa_admin_lupa_pin || "",
    },
    initialPengurus: users
      .filter((u) => isPengurusRole(u.role))
      .map((u) => ({
        id: u.id,
        username: u.username,
        nama: u.nama,
        role: u.role,
        is_active: u.is_active,
        must_change_credential: u.must_change_credential,
      })),
  };

  const summary = computeKasSummary(
    kas,
    Number(pengaturan.saldo_awal_tunai || "0") || 0,
    Number(pengaturan.saldo_awal_rekening || "0") || 0
  );
  const lockedCount = users.filter((u) => u.locked_until && Date.parse(u.locked_until) > Date.now()).length;
  const lunas = iuran.filter((i) => i.status === "lunas").length;
  const sebagian = iuran.filter((i) => i.status === "sebagian").length;
  const belum = iuran.filter((i) => i.status === "belum_bayar").length;
  const totalArus = Math.max(1, summary.total.totalPemasukan + summary.total.totalPengeluaran);
  const inPct = Math.round((summary.total.totalPemasukan / totalArus) * 100);
  const { seriesA, seriesB } = buildMonthlyKasSeries(kas);
  const agendaByDay = buildAgendaByDay(jadwal);

  return (
    <AppShell
      scopeLabel={initialHealth.namaRt}
      userName={session.nama}
      userRole={session.role}
      navItems={getSuperAdminNavItems()}
      topbarBadgeLabel="Instalasi"
      topbarBadgeValue={initialHealth.namaRt}
      topbarActionHref="/portal"
      topbarActionLabel="Portal Warga"
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {isOverview ? (
          <StitchDashboardView
          greetingName={session.nama}
          subtitle="Status lisensi, backup, koneksi Google, dan operasional instalasi RT ini."
          ringTitle="Kesehatan Sistem"
          ringPercent={googleHealth.sheets.status === "gagal" ? 45 : 88}
          ringLabel={cfg.mode === "local" ? "Mode simulasi lokal aktif" : "Koneksi Google terverifikasi"}
          kpis={[
            { label: "Rumah Aktif", value: String(rumah.filter((r) => r.is_active).length), sub: "terdata", href: "/admin/warga" },
            { label: "Status Lisensi", value: licenseStatus === "aktif" ? "Aktif" : licenseStatus, sub: pengaturan.expired_at?.slice(0, 10) || "-", href: "/super-admin?tab=lisensi" },
            { label: "Backup Valid", value: String(initialBackups.filter((b) => b.status === "valid").length), sub: "manifest", href: "/super-admin?tab=backup" },
            { label: "Koneksi Google", value: googleHealth.sheets.status, sub: "Sheets & Drive", href: "/super-admin?tab=google" },
            { label: "Akun Terkunci", value: String(lockedCount), sub: "buka kunci", href: "/admin#akun" },
            { label: "Sesi Aktif", value: String(sessions.length), sub: "perangkat", href: "/admin#akun" },
            { label: "Mode Data", value: cfg.mode === "google" ? "Produksi" : "Lokal", sub: `v${initialHealth.schemaVersion}`, href: "/super-admin?tab=google" },
            { label: "Saldo Kas", value: formatRupiah(summary.total.saldoAkhir), sub: "tunai + rekening", href: "/admin/keuangan?tab=kas" },
          ]}
          donutTitle="Iuran RT"
          donutCenterLabel="Lunas"
          donutLegend={[
            { label: "Lunas", value: lunas, color: "#03624C" },
            { label: "Sebagian", value: sebagian, color: "#00DF81" },
            { label: "Belum bayar", value: belum, color: "#AACBC4" },
          ]}
          trendTitle="Arus Kas Sistem"
          trendLegendA="pemasukan"
          trendLegendB="pengeluaran"
          seriesA={seriesA}
          seriesB={seriesB}
          barTitle="Kesiapan Modul"
          bars={[
            { label: "Fondasi & RBAC", percent: 100, color: "#00DF81" },
            { label: "Warga & Keuangan", percent: 100, color: "#2FA98C" },
            { label: "Layanan & Dokumen", percent: 100, color: "#2FA98C" },
            { label: "Backup & Lisensi", percent: 100, color: "#00DF81" },
          ]}
          kasPreview={{
            title: "Rincian Kas RT",
            saldoAwal: formatRupiah(summary.total.saldoAwal),
            pemasukan: formatRupiah(summary.total.totalPemasukan),
            pengeluaran: formatRupiah(summary.total.totalPengeluaran),
            saldoAkhir: formatRupiah(summary.total.saldoAkhir),
            inPct,
            href: "/admin/keuangan?tab=kas",
            rows: kas.slice(0, 4).map((tx) => ({
              tanggal: tx.tanggal_transaksi,
              keterangan: `${tx.kategori} — ${tx.deskripsi}`,
              sumber: tx.sumber_dana === "tunai" ? "Tunai" : "Rekening",
              jenis: tx.jenis_transaksi === "pemasukan" ? "Pemasukan" : "Pengeluaran",
              nominal: `${tx.jenis_transaksi === "pemasukan" ? "+" : "-"}${formatRupiah(tx.nominal)}`,
            })),
          }}
          agendaByDay={agendaByDay}
          tasks={[
            {
              title: "Periksa koneksi Google",
              sub: googleHealth.sheets.status,
              priority: googleHealth.sheets.status === "gagal" ? "Tinggi" : "Sedang",
              href: "/super-admin?tab=google",
              details: [
                `Sheets: ${googleHealth.sheets.status}`,
                `Drive: ${googleHealth.drive.status}`,
              ],
            },
            {
              title: "Verifikasi backup berkala",
              sub: `${initialBackups.length} backup`,
              priority: "Sedang",
              href: "/super-admin?tab=backup",
              details: initialBackups.slice(0, 3).map((b) => `${b.jenis}: ${b.total_rows} baris (${b.status})`),
            },
            {
              title: "Pantau status lisensi RT",
              sub: licenseStatus,
              priority: licenseStatus === "aktif" ? "Rendah" : "Tinggi",
              href: "/super-admin?tab=lisensi",
              details: [`Status: ${licenseStatus}`, `Berakhir: ${pengaturan.expired_at?.slice(0, 10) || "-"}`],
            },
          ]}
          notifications={logs.slice(0, 3).map((l) => ({
            text: l.summary,
            time: l.action,
          }))}
          sideList={{
            title: "Log Teknis Terbaru",
            href: "/admin",
            rows: logs.slice(0, 3).map((l) => ({
              primary: l.action,
              secondary: l.summary,
              pill: "Valid",
              pillTone: "ok",
            })),
          }}
          sideCtaTitle="Backup Sistem"
          sideCtaDesc="Backup terverifikasi sebelum restore atau Factory Reset."
          sideCtaLabel="Kelola di Bawah"
          sideCtaHref="/super-admin?tab=backup"
          quickLinks={[
            { label: "Dasbor RT", href: "/admin" },
            { label: "Data Warga", href: "/admin/warga" },
            { label: "Iuran & Kas", href: "/admin/keuangan?tab=kas" },
            { label: "Info & Jadwal", href: "/admin/info?tab=pengumuman" },
            { label: "Surat & Aduan", href: "/admin/layanan?tab=surat" },
            { label: "Aset & Dokumen", href: "/admin/aset?tab=aset" },
          ]}
          bottomLists={[
            {
              title: "Pembaruan Sistem",
              href: "/super-admin?tab=lisensi",
              rows: [
                { primary: `Lisensi ${initialHealth.namaRt}`, secondary: pengaturan.expired_at?.slice(0, 10) || "-", pill: licenseStatus, pillTone: licenseStatus === "aktif" ? "ok" : "wr" },
                { primary: "Google Sheets & Drive", secondary: googleHealth.mode, pill: googleHealth.sheets.status, pillTone: googleHealth.sheets.status === "gagal" ? "er" : "ok" },
                { primary: "Upstash Redis", secondary: "Lock & idempotency", pill: initialHealth.redisConfigured ? "Aktif" : "Lokal", pillTone: "ok" },
              ],
            },
            {
              title: "Akun & Keamanan",
              href: "/admin",
              rows: [
                { primary: "Akun Terkunci", secondary: `${lockedCount} akun`, pill: lockedCount > 0 ? "Terkunci" : "Aman", pillTone: lockedCount > 0 ? "er" : "ok" },
                { primary: "Sesi Aktif", secondary: `${sessions.length} perangkat`, pill: "Aktif", pillTone: "ok" },
                { primary: "Login Super Admin", secondary: "/super_admin_only", pill: "Valid", pillTone: "ok" },
              ],
            },
            {
              title: "Backup Terakhir",
              href: "/super-admin?tab=backup",
              rows: initialBackups.slice(0, 3).map((b) => ({
                primary: b.jenis,
                secondary: `${b.total_rows} baris`,
                pill: b.status,
                pillTone: b.status === "valid" ? "ok" : "er",
              })),
            },
          ]}
        />
        ) : (
          <SuperAdminClient initialHealth={initialHealth} />
        )}
      </div>
    </AppShell>
  );
}
