import { redirect } from "next/navigation";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";
import { AppShell } from "@/components/AppShell";
import { StitchDashboardView } from "@/components/StitchDashboardView";
import { getCurrentSession } from "@/lib/auth";
import { buildAgendaByDay, buildBlockActivityBars, buildMonthlyKasSeries } from "@/lib/dashboard";
import { computeKasSummary, formatRupiah } from "@/lib/keuangan";
import { getAdminNavItems } from "@/lib/nav";
import { isStaffOrSuperAdmin } from "@/lib/rbac";
import { getDataStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function AdminPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const session = await getCurrentSession("staff");
  if (!session) redirect("/login");
  if (session.mustChangeCredential) redirect("/login");
  if (!isStaffOrSuperAdmin(session.role)) redirect("/portal");

  const resolvedParams = searchParams ? await searchParams : {};
  const activeTab = resolvedParams.tab;
  const sectionMode =
    activeTab === "akun" ? "akun" : activeTab === "log" ? "log" : "overview";

  const store = getDataStore();
  const [pengaturan, users, sessions, logs, rumah] = await Promise.all([
    store.getPengaturan().catch(() => ({} as Record<string, string>)),
    sectionMode !== "log" ? store.listUsers().catch(() => []) : Promise.resolve([]),
    sectionMode !== "log" ? store.listActiveSessions().catch(() => []) : Promise.resolve([]),
    store.listLogs(30).catch(() => []),
    store.listRumah().catch(() => []),
  ]);

  const [penghuni, iuran, pembayaran, kas, surat, aduan, aset, jadwal] =
    sectionMode === "overview"
      ? await Promise.all([
          store.listPenghuni().catch(() => []),
          store.listIuran().catch(() => []),
          store.listPembayaran().catch(() => []),
          store.listKasRt().catch(() => []),
          store.listSurat().catch(() => []),
          store.listAduan().catch(() => []),
          store.listAset().catch(() => []),
          store.listJadwal().catch(() => []),
        ])
      : [[], [], [], [], [], [], [], []];

  const saldoAwalTunai = Number(pengaturan.saldo_awal_tunai || "0") || 0;
  const saldoAwalRekening = Number(pengaturan.saldo_awal_rekening || "0") || 0;
  const summary = computeKasSummary(kas, saldoAwalTunai, saldoAwalRekening);
  const totalArus = Math.max(1, summary.total.totalPemasukan + summary.total.totalPengeluaran);
  const inPct = Math.round((summary.total.totalPemasukan / totalArus) * 100);

  const lunas = iuran.filter((i) => i.status === "lunas").length;
  const sebagian = iuran.filter((i) => i.status === "sebagian").length;
  const belum = iuran.filter((i) => i.status === "belum_bayar").length;
  const kolektabilitas = Math.round((lunas / Math.max(1, iuran.length)) * 100);

  const safeUsers = users.map((u) => ({
    id: u.id,
    username: u.username,
    nama: u.nama,
    role: u.role,
    rumah_id: u.rumah_id,
    is_active: u.is_active,
    locked_until: u.locked_until,
    has_active_session: sessions.some((s) => s.user_id === u.id),
  }));

  const blokById = new Map(rumah.map((r) => [r.id, r.blok_rumah]));
  const waitingPay = pembayaran.filter((p) => p.status === "menunggu").length;
  const aduanAktif = aduan.filter((a) => a.status !== "selesai").length;
  const suratMenunggu = surat.filter((s) => s.status === "diajukan" || s.status === "diproses").length;
  const { seriesA, seriesB } = buildMonthlyKasSeries(kas);
  const blockBars = buildBlockActivityBars(rumah, iuran);
  const agendaByDay = buildAgendaByDay(jadwal);

  return (
    <AppShell
      scopeLabel={pengaturan.nama_rt || session.rtId}
      userName={session.nama}
      userRole={session.role}
      navItems={getAdminNavItems(session.role === "super_admin")}
      topbarBadgeLabel="Lingkungan"
      topbarBadgeValue={pengaturan.nama_rt || session.rtId}
      topbarActionHref="/portal"
      topbarActionLabel="Portal Warga"
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {sectionMode === "overview" ? (
        <StitchDashboardView
          greetingName={session.nama}
          subtitle="Berikut ringkasan iuran, kas, aduan, dan surat di lingkungan RT hari ini."
          ringTitle="Ringkasan Iuran"
          ringPercent={kolektabilitas}
          ringLabel="Kolektabilitas tagihan saat ini"
          kpis={[
            { label: "Rumah Aktif", value: String(rumah.filter((r) => r.is_active).length), sub: `dari ${rumah.length} rumah`, href: "/admin/warga" },
            { label: "Penghuni", value: `${penghuni.length} orang`, sub: "terdata aktif", href: "/admin/warga" },
            { label: "Iuran Lunas", value: String(lunas), sub: `${kolektabilitas}% tagihan`, href: "/admin/keuangan" },
            { label: "Tunggakan", value: String(belum + sebagian), sub: "belum lunas", href: "/admin/keuangan" },
            { label: "Aduan Aktif", value: String(aduanAktif), sub: "perlu tindak lanjut", href: "/admin/layanan" },
            { label: "Surat Menunggu", value: String(suratMenunggu), sub: "dalam antrean", href: "/admin/layanan" },
            { label: "Saldo Kas", value: formatRupiah(summary.total.saldoAkhir), sub: "tunai + rekening", href: "/admin/keuangan" },
            { label: "Aset & Stok", value: `${aset.length} item`, sub: "tercatat aktif", href: "/admin/aset" },
          ]}
          donutTitle="Iuran Bulan Ini"
          donutCenterLabel="Lunas"
          donutLegend={[
            { label: "Lunas", value: lunas, color: "#03624C" },
            { label: "Sebagian", value: sebagian, color: "#00DF81" },
            { label: "Belum bayar", value: belum, color: "#AACBC4" },
          ]}
          trendTitle="Kas Masuk dan Keluar"
          trendLegendA="masuk"
          trendLegendB="keluar"
          seriesA={seriesA}
          seriesB={seriesB}
          barTitle="Kepatuhan Iuran per Blok"
          bars={blockBars}
          kasPreview={{
            title: "Rincian Kas RT",
            saldoAwal: formatRupiah(summary.total.saldoAwal),
            pemasukan: formatRupiah(summary.total.totalPemasukan),
            pengeluaran: formatRupiah(summary.total.totalPengeluaran),
            saldoAkhir: formatRupiah(summary.total.saldoAkhir),
            inPct,
            href: "/admin/keuangan",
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
              title: "Setujui pengajuan surat",
              sub: `${suratMenunggu} menunggu`,
              priority: suratMenunggu > 0 ? "Tinggi" : "Rendah",
              href: "/admin/layanan?tab=surat",
              details: surat
                .filter((s) => s.status === "diajukan" || s.status === "diproses")
                .slice(0, 3)
                .map((s) => `${blokById.get(s.rumah_id) || s.rumah_id}: ${s.jenis_surat} (${s.status})`),
            },
            {
              title: "Verifikasi pembayaran warga",
              sub: `${waitingPay} menunggu`,
              priority: waitingPay > 0 ? "Sedang" : "Rendah",
              href: "/admin/keuangan?tab=verifikasi",
              details: pembayaran
                .filter((p) => p.status === "menunggu")
                .slice(0, 3)
                .map((p) => `${blokById.get(p.rumah_id) || p.rumah_id}: ${formatRupiah(p.nominal_bayar)}`),
            },
            {
              title: "Tinjau aduan aktif",
              sub: `${aduanAktif} aduan`,
              priority: aduanAktif > 0 ? "Sedang" : "Rendah",
              href: "/admin/layanan?tab=aduan",
              details: aduan
                .filter((a) => a.status !== "selesai")
                .slice(0, 3)
                .map((a) => `${blokById.get(a.rumah_id) || a.rumah_id}: ${a.judul} (${a.status})`),
            },
          ]}
          notifications={[
            { text: `${waitingPay} laporan bayar menunggu verifikasi`, time: "Terbaru" },
            { text: `${aduanAktif} aduan warga belum selesai`, time: "Terbaru" },
            { text: `${suratMenunggu} pengajuan surat dalam antrean`, time: "Terbaru" },
          ]}
          sideList={{
            title: "Pengajuan Surat",
            href: "/admin/layanan",
            rows: surat.slice(0, 3).map((s) => ({
              primary: blokById.get(s.rumah_id) || s.rumah_id,
              secondary: s.jenis_surat,
              pill: s.status,
              pillTone: s.status === "selesai" || s.status === "disetujui" ? "ok" : s.status === "ditolak" ? "er" : "wr",
            })),
          }}
          sideCtaTitle="Pengingat Jatuh Tempo"
          sideCtaDesc="Kelola tagihan otomatis dan verifikasi pembayaran warga."
          sideCtaLabel="Buka Iuran & Kas"
          sideCtaHref="/admin/keuangan"
          quickLinks={[
            { label: "Data Warga", href: "/admin/warga" },
            { label: "Iuran", href: "/admin/keuangan?tab=iuran" },
            { label: "Kas RT", href: "/admin/keuangan?tab=kas" },
            { label: "Aset", href: "/admin/aset?tab=aset" },
            { label: "Surat", href: "/admin/layanan?tab=surat" },
            { label: "Aduan", href: "/admin/layanan?tab=aduan" },
            { label: "Info & Jadwal", href: "/admin/info?tab=pengumuman" },
          ]}
          bottomLists={[
            {
              title: "Pembayaran Terbaru",
              href: "/admin/keuangan",
              rows: pembayaran.slice(0, 3).map((p) => ({
                primary: blokById.get(p.rumah_id) || p.rumah_id,
                secondary: `${formatRupiah(p.nominal_bayar)} · ${p.metode_pembayaran}`,
                pill: p.status,
                pillTone: p.status === "disetujui" ? "ok" : p.status === "menunggu" ? "wr" : "er",
              })),
            },
            {
              title: "Aduan Perlu Perhatian",
              href: "/admin/layanan",
              rows: aduan.slice(0, 3).map((a) => ({
                primary: a.judul,
                secondary: blokById.get(a.rumah_id) || a.rumah_id,
                pill: a.status,
                pillTone: a.status === "selesai" ? "ok" : a.status === "diproses" ? "wr" : "er",
              })),
            },
            {
              title: "Jadwal Terdekat",
              href: "/admin/info",
              rows: jadwal.slice(0, 3).map((j) => ({
                primary: j.judul,
                secondary: j.tanggal_mulai,
                pill: j.status,
                pillTone: j.status === "terjadwal" ? "ok" : j.status === "dibatalkan" ? "er" : "wr",
              })),
            },
          ]}
        />
        ) : (
        <AdminDashboardClient
          currentRole={session.role}
          initialUsers={safeUsers}
          initialLogs={logs}
          initialRumah={rumah.map((r) => ({ id: r.id, blok_rumah: r.blok_rumah }))}
          section={sectionMode}
        />
        )}
      </div>
    </AppShell>
  );
}
