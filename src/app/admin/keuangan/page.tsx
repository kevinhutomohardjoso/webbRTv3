import { redirect } from "next/navigation";
import { AdminKeuanganClient } from "@/components/AdminKeuanganClient";
import { AppShell, type NavItem } from "@/components/AppShell";
import { getCurrentSession } from "@/lib/auth";
import { computeKasSummary, formatWaKasReport } from "@/lib/keuangan";
import { getAdminNavItems } from "@/lib/nav";
import { isStaffOrSuperAdmin } from "@/lib/rbac";
import { getDataStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function AdminKeuanganPage() {
  const session = await getCurrentSession("staff");
  if (!session) redirect("/login");
  if (session.mustChangeCredential) redirect("/login");
  if (!isStaffOrSuperAdmin(session.role)) redirect("/portal");

  const store = getDataStore();
  const [pengaturan, rumah, tarif, iuran, pembayaran, kas] = await Promise.all([
    store.getPengaturan().catch(() => ({} as Record<string, string>)),
    store.listRumah().catch(() => []),
    store.listTarifIuran().catch(() => []),
    store.listIuran().catch(() => []),
    store.listPembayaran().catch(() => []),
    store.listKasRt().catch(() => []),
  ]);

  const saldoAwalTunai = Number(pengaturan.saldo_awal_tunai || "0") || 0;
  const saldoAwalRekening = Number(pengaturan.saldo_awal_rekening || "0") || 0;
  const summary = computeKasSummary(kas, saldoAwalTunai, saldoAwalRekening);
  const waReport = formatWaKasReport({
    namaRt: pengaturan.nama_rt || session.rtId,
    periodeLabel: "Semua Periode",
    summary,
    iuranLunasCount: iuran.filter((i) => i.status === "lunas").length,
    iuranTotalCount: iuran.filter((i) => i.status !== "dibatalkan").length,
  });

  const navItems: NavItem[] = [
    { href: "/admin", label: "Dasbor & Sesi", icon: "layout-dashboard" },
    { href: "/admin/warga", label: "Data Warga", icon: "users" },
    { href: "/admin/keuangan", label: "Iuran & Kas", icon: "receipt" },
    { href: "/admin/info", label: "Info & Jadwal", icon: "calendar-event" },
    { href: "/admin/layanan", label: "Surat, Aduan & Tamu", icon: "mail" },
    { href: "/admin/aset", label: "Aset & Dokumen", icon: "receipt" },
    { href: "/portal", label: "Portal Warga", icon: "home" },
  ];
  if (session.role === "super_admin") {
    navItems.push({ href: "/super-admin", label: "Panel Super Admin", icon: "user-shield" });
  }

  return (
    <AppShell
      title="Iuran & Kas RT"
      subtitle="Kelola tagihan otomatis, verifikasi bukti bayar warga, buku kas append-only, dan laporan."
      scopeLabel={pengaturan.nama_rt || session.rtId}
      userName={session.nama}
      userRole={session.role}
      navItems={getAdminNavItems(session.role === "super_admin")}
    >
      <AdminKeuanganClient
        initialData={{
          rumah: rumah.map((r) => ({
            id: r.id,
            blok_rumah: r.blok_rumah,
            status_hunian: r.status_hunian,
            is_active: r.is_active,
          })),
          tarif,
          iuran,
          pembayaran,
          kas,
          summary,
          waReport,
        }}
      />
    </AppShell>
  );
}
