import { redirect } from "next/navigation";
import { AdminLayananClient } from "@/components/AdminLayananClient";
import { AppShell, type NavItem } from "@/components/AppShell";
import { getCurrentSession } from "@/lib/auth";
import { getAdminNavItems } from "@/lib/nav";
import { isStaffOrSuperAdmin } from "@/lib/rbac";
import { getDataStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function AdminLayananPage() {
  const session = await getCurrentSession("staff");
  if (!session) redirect("/login");
  if (session.mustChangeCredential) redirect("/login");
  if (!isStaffOrSuperAdmin(session.role)) redirect("/portal");

  const store = getDataStore();
  const [pengaturan, rumah, surat, aduan, aduanHistory, tamu] = await Promise.all([
    store.getPengaturan().catch(() => ({} as Record<string, string>)),
    store.listRumah().catch(() => []),
    store.listSurat().catch(() => []),
    store.listAduan().catch(() => []),
    store.listAduanHistory().catch(() => []),
    store.listTamu().catch(() => []),
  ]);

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
      title="Surat, Aduan & Tamu"
      subtitle="Proses pengajuan surat bernomor otomatis, kelola aduan warga, dan tindak lanjuti laporan tamu."
      scopeLabel={pengaturan.nama_rt || session.rtId}
      userName={session.nama}
      userRole={session.role}
      navItems={getAdminNavItems(session.role === "super_admin")}
    >
      <AdminLayananClient
        initialData={{
          rumah: rumah.map((r) => ({ id: r.id, blok_rumah: r.blok_rumah })),
          surat,
          aduan,
          aduanHistory,
          tamu,
        }}
      />
    </AppShell>
  );
}
