import { redirect } from "next/navigation";
import { AppShell, type NavItem } from "@/components/AppShell";
import { PortalLayananClient } from "@/components/PortalLayananClient";
import { getCurrentSession } from "@/lib/auth";
import { getPortalNavItems } from "@/lib/nav";
import { isStaffOrSuperAdmin } from "@/lib/rbac";
import { getDataStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function PortalLayananPage() {
  const session = await getCurrentSession("user");
  if (!session) redirect("/login");
  if (session.mustChangeCredential) redirect("/login");

  const store = getDataStore();
  const [surat, aduan, tamu] = session.rumahId
    ? await Promise.all([
        store.listSurat(session.rumahId),
        store.listAduan(session.rumahId),
        store.listTamu(session.rumahId),
      ])
    : [[], [], []];

  const navItems: NavItem[] = [
    { href: "/portal", label: "Beranda", icon: "home" },
    { href: "/portal/rumah", label: "Rumah Saya", icon: "users" },
    { href: "/portal/iuran", label: "Iuran Saya", icon: "receipt" },
    { href: "/portal/info", label: "Info & Jadwal", icon: "calendar-event" },
    { href: "/portal/layanan", label: "Surat, Aduan & Tamu", icon: "mail" },
    { href: "/portal/dokumen", label: "Tata Tertib & Notulensi", icon: "mail" },
  ];
  if (isStaffOrSuperAdmin(session.role)) {
    navItems.push({ href: "/admin/layanan", label: "Kelola Layanan", icon: "layout-dashboard" });
  }

  return (
    <AppShell
      title="Layanan Warga"
      subtitle="Ajukan surat pengantar, kirim aduan lingkungan, dan lapor tamu menginap."
      scopeLabel={session.username}
      userName={session.nama}
      userRole={session.role}
      navItems={getPortalNavItems(isStaffOrSuperAdmin(session.role))}
    >
      <PortalLayananClient initialSurat={surat} initialAduan={aduan} initialTamu={tamu} />
    </AppShell>
  );
}
