import { redirect } from "next/navigation";
import { AdminWargaClient } from "@/components/AdminWargaClient";
import { AppShell, type NavItem } from "@/components/AppShell";
import { getCurrentSession } from "@/lib/auth";
import { getAdminNavItems } from "@/lib/nav";
import { isStaffOrSuperAdmin } from "@/lib/rbac";
import { getDataStore } from "@/lib/store";
import type { RumahWithPenghuni } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminWargaPage() {
  const session = await getCurrentSession("staff");
  if (!session) redirect("/login");
  if (session.mustChangeCredential) redirect("/login");
  if (!isStaffOrSuperAdmin(session.role)) redirect("/portal");

  const store = getDataStore();
  const [pengaturan, rumahList, penghuniList] = await Promise.all([
    store.getPengaturan().catch(() => ({} as Record<string, string>)),
    store.listRumah().catch(() => []),
    store.listPenghuni().catch(() => []),
  ]);

  const byRumah = new Map<string, typeof penghuniList>();
  for (const p of penghuniList) {
    const arr = byRumah.get(p.rumah_id) || [];
    arr.push(p);
    byRumah.set(p.rumah_id, arr);
  }

  const initialRumah: RumahWithPenghuni[] = rumahList.map((r) => ({
    ...r,
    penghuni: byRumah.get(r.id) || [],
  }));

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
    navItems.push({
      href: "/super-admin",
      label: "Panel Super Admin",
      icon: "user-shield",
    });
  }

  return (
    <AppShell
      title="Data Warga & Rumah"
      subtitle="Kelola rumah, anggota keluarga, arsip/hapus keluarga, serta impor & ekspor CSV."
      scopeLabel={pengaturan.nama_rt || session.rtId}
      userName={session.nama}
      userRole={session.role}
      navItems={getAdminNavItems(session.role === "super_admin")}
    >
      <AdminWargaClient initialRumah={initialRumah} />
    </AppShell>
  );
}
