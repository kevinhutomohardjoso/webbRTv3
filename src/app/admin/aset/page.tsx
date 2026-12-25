import { redirect } from "next/navigation";
import { AdminAsetClient } from "@/components/AdminAsetClient";
import { AppShell, type NavItem } from "@/components/AppShell";
import { getCurrentSession } from "@/lib/auth";
import { getAdminNavItems } from "@/lib/nav";
import { isStaffOrSuperAdmin } from "@/lib/rbac";
import { getDataStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function AdminAsetPage() {
  const session = await getCurrentSession("staff");
  if (!session) redirect("/login");
  if (session.mustChangeCredential) redirect("/login");
  if (!isStaffOrSuperAdmin(session.role)) redirect("/portal");

  const store = getDataStore();
  const [pengaturan, aset, mutasi, tataTertib, notulensi] = await Promise.all([
    store.getPengaturan().catch(() => ({} as Record<string, string>)),
    store.listAset().catch(() => []),
    store.listStokMutasi().catch(() => []),
    store.listTataTertib().catch(() => []),
    store.listNotulensi().catch(() => []),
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
      title="Aset, Stok & Dokumen RT"
      subtitle="Kelola inventaris pinjaman, stok habis pakai (terhubung kas), tata tertib, dan notulensi rapat."
      scopeLabel={pengaturan.nama_rt || session.rtId}
      userName={session.nama}
      userRole={session.role}
      navItems={getAdminNavItems(session.role === "super_admin")}
    >
      <AdminAsetClient initialData={{ aset, mutasi, tataTertib, notulensi }} />
    </AppShell>
  );
}
