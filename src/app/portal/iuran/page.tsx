import { redirect } from "next/navigation";
import { AppShell, type NavItem } from "@/components/AppShell";
import { PortalIuranClient } from "@/components/PortalIuranClient";
import { getCurrentSession } from "@/lib/auth";
import { getPortalNavItems } from "@/lib/nav";
import { isStaffOrSuperAdmin } from "@/lib/rbac";
import { getDataStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function PortalIuranPage() {
  const session = await getCurrentSession("user");
  if (!session) redirect("/login");
  if (session.mustChangeCredential) redirect("/login");

  const store = getDataStore();
  const [iuran, pembayaran] = session.rumahId
    ? await Promise.all([
        store.listIuran(session.rumahId),
        store.listPembayaran(session.rumahId),
      ])
    : [[], []];

  const navItems: NavItem[] = [
    { href: "/portal", label: "Beranda", icon: "home" },
    { href: "/portal/rumah", label: "Rumah Saya", icon: "users" },
    { href: "/portal/iuran", label: "Iuran Saya", icon: "receipt" },
    { href: "/portal/info", label: "Info & Jadwal", icon: "calendar-event" },
    { href: "/portal/layanan", label: "Surat, Aduan & Tamu", icon: "mail" },
    { href: "/portal/dokumen", label: "Tata Tertib & Notulensi", icon: "mail" },
  ];
  if (isStaffOrSuperAdmin(session.role)) {
    navItems.push({ href: "/admin/keuangan", label: "Kelola Iuran & Kas", icon: "layout-dashboard" });
  }

  return (
    <AppShell
      title="Iuran Saya"
      subtitle="Tagihan dan riwayat pembayaran rumah Anda sendiri."
      scopeLabel={session.username}
      userName={session.nama}
      userRole={session.role}
      navItems={getPortalNavItems(isStaffOrSuperAdmin(session.role))}
    >
      <PortalIuranClient initialIuran={iuran} initialPembayaran={pembayaran} />
    </AppShell>
  );
}
