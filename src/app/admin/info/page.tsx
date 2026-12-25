import { redirect } from "next/navigation";
import { AdminInfoClient } from "@/components/AdminInfoClient";
import { AppShell, type NavItem } from "@/components/AppShell";
import { getCurrentSession } from "@/lib/auth";
import { getAdminNavItems } from "@/lib/nav";
import { isStaffOrSuperAdmin } from "@/lib/rbac";
import { getDataStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function AdminInfoPage() {
  const session = await getCurrentSession("staff");
  if (!session) redirect("/login");
  if (session.mustChangeCredential) redirect("/login");
  if (!isStaffOrSuperAdmin(session.role)) redirect("/portal");

  const store = getDataStore();
  const [pengaturan, pengumuman, jadwal, kontak] = await Promise.all([
    store.getPengaturan().catch(() => ({} as Record<string, string>)),
    store.listPengumuman().catch(() => []),
    store.listJadwal().catch(() => []),
    store.listKontak().catch(() => []),
  ]);

  const navItems: NavItem[] = [
    { href: "/admin", label: "Dasbor & Sesi", icon: "layout-dashboard" },
    { href: "/admin/warga", label: "Data Warga", icon: "users" },
    { href: "/admin/keuangan", label: "Iuran & Kas", icon: "receipt" },
    { href: "/admin/info", label: "Pengumuman & Jadwal", icon: "calendar-event" },
    { href: "/admin/layanan", label: "Surat, Aduan & Tamu", icon: "mail" },
    { href: "/admin/aset", label: "Aset & Dokumen", icon: "receipt" },
    { href: "/portal", label: "Portal Warga", icon: "home" },
  ];
  if (session.role === "super_admin") {
    navItems.push({ href: "/super-admin", label: "Panel Super Admin", icon: "user-shield" });
  }

  return (
    <AppShell
      title="Pengumuman, Jadwal & Kontak"
      subtitle="Informasi publik RT yang tampil di Landing Page dan Portal Warga."
      scopeLabel={pengaturan.nama_rt || session.rtId}
      userName={session.nama}
      userRole={session.role}
      navItems={getAdminNavItems(session.role === "super_admin")}
    >
      <AdminInfoClient
        initialData={{
          pengumuman,
          jadwal,
          kontak,
          profil: {
            nama_rt: pengaturan.nama_rt || "",
            alamat_lingkungan: pengaturan.alamat_lingkungan || "",
            jam_layanan: pengaturan.jam_layanan || "",
            kata_sambutan: pengaturan.kata_sambutan || "",
            wa_admin_lupa_pin: pengaturan.wa_admin_lupa_pin || "",
          },
        }}
      />
    </AppShell>
  );
}
