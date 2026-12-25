import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { StitchDashboardView } from "@/components/StitchDashboardView";
import { getCurrentSession } from "@/lib/auth";
import { buildAgendaByDay, buildMonthlyIuranSeries } from "@/lib/dashboard";
import { formatRupiah } from "@/lib/keuangan";
import { getPortalNavItems } from "@/lib/nav";
import { isStaffOrSuperAdmin } from "@/lib/rbac";
import { getDataStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function PortalWargaPage() {
  const session = await getCurrentSession("user");
  if (!session) redirect("/login");
  if (session.mustChangeCredential) redirect("/login");

  const store = getDataStore();
  const [pengaturan, rumah, penghuni, iuran, aduan, surat, umumAll, jadwalAll, kontakAll] =
    await Promise.all([
      store.getPengaturan().catch(() => ({} as Record<string, string>)),
      session.rumahId ? store.findRumahById(session.rumahId).catch(() => null) : Promise.resolve(null),
      session.rumahId ? store.listPenghuni(session.rumahId).catch(() => []) : Promise.resolve([]),
      session.rumahId ? store.listIuran(session.rumahId).catch(() => []) : Promise.resolve([]),
      session.rumahId ? store.listAduan(session.rumahId).catch(() => []) : Promise.resolve([]),
      session.rumahId ? store.listSurat(session.rumahId).catch(() => []) : Promise.resolve([]),
      store.listPengumuman().catch(() => []),
      store.listJadwal().catch(() => []),
      store.listKontak().catch(() => []),
    ]);

  const lunas = iuran.filter((i) => i.status === "lunas").length;
  const sebagian = iuran.filter((i) => i.status === "sebagian").length;
  const belum = iuran.filter((i) => i.status === "belum_bayar").length;
  const totalTagihan = Math.max(1, iuran.length);
  const kepatuhan = Math.round((lunas / totalTagihan) * 100);
  const tunggakanNominal = iuran
    .filter((i) => i.status !== "lunas" && i.status !== "dibatalkan")
    .reduce((acc, i) => acc + Math.max(0, i.nominal_tagihan - i.nominal_terbayar), 0);

  const umumTerbit = umumAll.filter((p) => p.status === "terbit");
  const jadwalAktif = jadwalAll.filter((j) => j.status === "terjadwal");
  const kontakAktif = kontakAll.filter((k) => k.is_active);
  const aduanAktif = aduan.filter((a) => a.status !== "selesai").length;
  const suratProses = surat.filter((s) => s.status === "diajukan" || s.status === "diproses").length;

  const waAdmin = pengaturan.wa_admin_lupa_pin || "6281234567890";
  const { seriesA, seriesB } = buildMonthlyIuranSeries(iuran);
  const agendaByDay = buildAgendaByDay(jadwalAktif);

  return (
    <AppShell
      scopeLabel={rumah ? `Blok ${rumah.blok_rumah}` : session.username}
      userName={session.nama}
      userRole={session.role}
      navItems={getPortalNavItems(isStaffOrSuperAdmin(session.role))}
      topbarBadgeLabel="Data rumah"
      topbarBadgeValue={rumah ? `Blok ${rumah.blok_rumah}` : session.username}
    >
      <StitchDashboardView
        greetingName={session.nama}
        subtitle={`Berikut ringkasan iuran, aduan, dan surat untuk rumah Anda di ${pengaturan.nama_rt || "RT"}.`}
        ringTitle="Kepatuhan Iuran"
        ringPercent={kepatuhan}
        ringLabel="tagihan rumah sudah lunas"
        kpis={[
          { label: "Tagihan Aktif", value: String(belum + sebagian), sub: "perlu dibayar", href: "/portal/iuran" },
          { label: "Tunggakan", value: formatRupiah(tunggakanNominal), sub: "sisa tagihan", href: "/portal/iuran" },
          { label: "Aduan Aktif", value: String(aduanAktif), sub: "diproses", href: "/portal/layanan" },
          { label: "Surat Diproses", value: String(suratProses), sub: "pengajuan aktif", href: "/portal/layanan" },
          { label: "Pengumuman", value: String(umumTerbit.length), sub: "terbit", href: "/portal/info" },
          { label: "Jadwal Terdekat", value: jadwalAktif[0]?.tanggal_mulai?.slice(5) || "-", sub: jadwalAktif[0]?.judul || "kosong", href: "/portal/info" },
          { label: "Anggota Rumah", value: `${penghuni.length} orang`, sub: rumah ? `Blok ${rumah.blok_rumah}` : "-", href: "/portal/rumah" },
          { label: "Kontak Penting", value: `${kontakAktif.length} kontak`, sub: "telepon & WA", href: "/portal/info" },
        ]}
        donutTitle="Status Tagihan"
        donutCenterLabel="Lunas"
        donutLegend={[
          { label: "Lunas", value: lunas, color: "#03624C" },
          { label: "Sebagian", value: sebagian, color: "#00DF81" },
          { label: "Belum bayar", value: belum, color: "#AACBC4" },
        ]}
        trendTitle="Riwayat Iuran Saya"
        trendLegendA="dibayar"
        trendLegendB="tagihan"
        seriesA={seriesA}
        seriesB={seriesB}
        barTitle="Status Layanan Saya"
        bars={[
          { label: "Iuran Lunas", percent: kepatuhan, color: "#00DF81" },
          { label: "Surat Selesai", percent: surat.length ? Math.round((surat.filter((s) => s.status === "selesai" || s.status === "disetujui").length / surat.length) * 100) : 0, color: "#2FA98C" },
          { label: "Aduan Selesai", percent: aduan.length ? Math.round((aduan.filter((a) => a.status === "selesai").length / aduan.length) * 100) : 0, color: "#F5B73B" },
        ]}
        agendaByDay={agendaByDay}
        tasks={[
          {
            title: "Cek tagihan iuran bulan ini",
            sub: formatRupiah(tunggakanNominal),
            priority: tunggakanNominal > 0 ? "Tinggi" : "Rendah",
            href: "/portal/iuran",
            details: iuran
              .filter((i) => i.status !== "lunas" && i.status !== "dibatalkan")
              .slice(0, 3)
              .map((i) => `${i.periode}: ${i.deskripsi} (${i.status})`),
          },
          {
            title: "Pantau status aduan",
            sub: `${aduanAktif} aduan aktif`,
            priority: aduanAktif > 0 ? "Sedang" : "Rendah",
            href: "/portal/layanan?tab=aduan",
            details: aduan
              .filter((a) => a.status !== "selesai")
              .slice(0, 3)
              .map((a) => `${a.judul} (${a.status})`),
          },
          {
            title: "Lengkapi data anggota",
            sub: rumah ? `Blok ${rumah.blok_rumah}` : "-",
            priority: "Rendah",
            href: "/portal/rumah",
            details: penghuni.slice(0, 3).map((p) => `${p.nama} (${p.hubungan_kepala_keluarga})`),
          },
        ]}
        notifications={[
          { text: `${umumTerbit.length} pengumuman aktif tersedia`, time: "Hari ini" },
          { text: `${aduanAktif} aduan sedang ditindaklanjuti`, time: "Terbaru" },
          { text: `${surat.length} riwayat pengajuan surat`, time: "Terbaru" },
        ]}
        sideList={{
          title: "Anggota Rumah",
          href: "/portal/rumah",
          rows: penghuni.slice(0, 3).map((p) => ({
            primary: p.nama,
            secondary: p.hubungan_kepala_keluarga,
            pill: "Aktif",
            pillTone: "ok",
          })),
        }}
        sideCtaTitle="Butuh bantuan?"
        sideCtaDesc="Hubungi admin RT pada jam layanan melalui WhatsApp resmi."
        sideCtaLabel="Hubungi lewat WhatsApp"
        sideCtaHref={`https://wa.me/${waAdmin}`}
        quickLinks={[
          { label: "Iuran", href: "/portal/iuran" },
          { label: "Aduan", href: "/portal/layanan" },
          { label: "Surat", href: "/portal/layanan" },
          { label: "Pengumuman", href: "/portal/info" },
          { label: "Jadwal", href: "/portal/info" },
          { label: "Kontak", href: "/portal/info" },
          { label: "Kartu Rumah", href: "/portal/rumah" },
        ]}
        bottomLists={[
          {
            title: "Tagihan Saya",
            href: "/portal/iuran",
            rows: iuran.slice(0, 3).map((i) => ({
              primary: i.deskripsi,
              secondary: formatRupiah(i.nominal_tagihan),
              pill: i.status === "lunas" ? "Lunas" : i.status === "sebagian" ? "Sebagian" : "Belum bayar",
              pillTone: i.status === "lunas" ? "ok" : i.status === "sebagian" ? "wr" : "er",
            })),
          },
          {
            title: "Aduan Saya",
            href: "/portal/layanan",
            rows: aduan.slice(0, 3).map((a) => ({
              primary: a.judul,
              secondary: a.catatan_tindak_lanjut || "Menunggu tindak lanjut",
              pill: a.status,
              pillTone: a.status === "selesai" ? "ok" : a.status === "diproses" ? "wr" : "er",
            })),
          },
          {
            title: "Jadwal Terdekat",
            href: "/portal/info",
            rows: jadwalAktif.slice(0, 3).map((j) => ({
              primary: j.judul,
              secondary: `${j.tanggal_mulai} · ${j.lokasi}`,
              pill: "Terjadwal",
              pillTone: "ok",
            })),
          },
        ]}
      />
    </AppShell>
  );
}
