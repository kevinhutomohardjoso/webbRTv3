import { redirect } from "next/navigation";
import { AppShell, type NavItem } from "@/components/AppShell";
import { getCurrentSession } from "@/lib/auth";
import { getPortalNavItems } from "@/lib/nav";
import { isStaffOrSuperAdmin } from "@/lib/rbac";
import { getDataStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function PortalDokumenPage() {
  const session = await getCurrentSession("user");
  if (!session) redirect("/login");
  if (session.mustChangeCredential) redirect("/login");

  const store = getDataStore();
  const [tataAll, notulensi] = await Promise.all([
    store.listTataTertib(),
    store.listNotulensi(),
  ]);
  const tataTertib = tataAll.filter((t) => t.status === "terbit");

  const navItems: NavItem[] = [
    { href: "/portal", label: "Beranda", icon: "home" },
    { href: "/portal/rumah", label: "Rumah & Kartu", icon: "users" },
    { href: "/portal/iuran", label: "Iuran Saya", icon: "receipt" },
    { href: "/portal/info", label: "Info & Jadwal", icon: "calendar-event" },
    { href: "/portal/layanan", label: "Surat, Aduan & Tamu", icon: "mail" },
    { href: "/portal/dokumen", label: "Tata Tertib & Notulensi", icon: "mail" },
  ];
  if (isStaffOrSuperAdmin(session.role)) {
    navItems.push({ href: "/admin/aset", label: "Kelola Aset & Dokumen", icon: "layout-dashboard" });
  }

  return (
    <AppShell
      title="Tata Tertib & Notulensi"
      subtitle="Aturan lingkungan dan ringkasan hasil rapat RT."
      scopeLabel={session.username}
      userName={session.nama}
      userRole={session.role}
      navItems={getPortalNavItems(isStaffOrSuperAdmin(session.role))}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <section className="rw-card">
          <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 10 }}>Tata Tertib Lingkungan</h2>
          {tataTertib.length === 0 ? (
            <p style={{ fontSize: 13, color: "var(--mu)" }}>Belum ada tata tertib yang diterbitkan.</p>
          ) : (
            tataTertib.map((t) => (
              <div key={t.id} style={{ padding: "12px 0", borderTop: "1px solid var(--bd2)" }}>
                <div style={{ fontWeight: 600 }}>{t.judul}</div>
                <p style={{ fontSize: 14, color: "var(--tx)", marginTop: 4, lineHeight: 1.5 }}>{t.isi}</p>
              </div>
            ))
          )}
        </section>

        <section className="rw-card">
          <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 10 }}>Notulensi Rapat</h2>
          {notulensi.length === 0 ? (
            <p style={{ fontSize: 13, color: "var(--mu)" }}>Belum ada notulensi rapat tersimpan.</p>
          ) : (
            notulensi.map((n) => (
              <div key={n.id} style={{ padding: "12px 0", borderTop: "1px solid var(--bd2)" }}>
                <div style={{ fontWeight: 600 }}>{n.judul_rapat} <span className="rw-pill rw-pill-ok" style={{ marginLeft: 6 }}>{n.tanggal_rapat}</span></div>
                <p style={{ fontSize: 14, color: "var(--tx)", marginTop: 4, lineHeight: 1.5 }}>{n.ringkasan}</p>
              </div>
            ))
          )}
        </section>
      </div>
    </AppShell>
  );
}
