import { redirect } from "next/navigation";
import { AppShell, type NavItem } from "@/components/AppShell";
import { getCurrentSession } from "@/lib/auth";
import { getPortalNavItems } from "@/lib/nav";
import { isStaffOrSuperAdmin } from "@/lib/rbac";
import { getDataStore } from "@/lib/store";
import { formatStatusHunian, maskNik } from "@/lib/warga-csv";

export const dynamic = "force-dynamic";

export default async function PortalRumahPage() {
  const session = await getCurrentSession("user");
  if (!session) redirect("/login");
  if (session.mustChangeCredential) redirect("/login");

  const store = getDataStore();
  const pengaturan = await store.getPengaturan();
  const rumah = session.rumahId
    ? await store.findRumahById(session.rumahId)
    : null;
  const penghuni = session.rumahId
    ? await store.listPenghuni(session.rumahId)
    : [];

  const navItems: NavItem[] = [
    { href: "/portal", label: "Beranda", icon: "home" },
    { href: "/portal/rumah", label: "Rumah Saya", icon: "users" },
    { href: "/portal/iuran", label: "Iuran Saya", icon: "receipt" },
    { href: "/portal/info", label: "Info & Jadwal", icon: "calendar-event" },
    { href: "/portal/layanan", label: "Surat, Aduan & Tamu", icon: "mail" },
    { href: "/portal/dokumen", label: "Tata Tertib & Notulensi", icon: "mail" },
  ];

  if (isStaffOrSuperAdmin(session.role)) {
    navItems.push({
      href: "/admin/warga",
      label: "Kelola Data Warga",
      icon: "layout-dashboard",
    });
  }

  return (
    <AppShell
      title="Rumah Saya"
      subtitle="Data rumah dan anggota keluarga Anda (NIK disamarkan sebagian)."
      scopeLabel={session.username}
      userName={session.nama}
      userRole={session.role}
      navItems={getPortalNavItems(isStaffOrSuperAdmin(session.role))}
    >
      {rumah ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Kartu Digital Rumah (PRD 5.N) */}
          <section
            style={{
              background: "linear-gradient(135deg, #032221 45%, #03624C)",
              color: "#FFFFFF",
              borderRadius: 20,
              padding: 24,
              maxWidth: 460,
              boxShadow: "0 12px 32px rgba(2, 27, 26, 0.25)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 12, color: "#00DF81", fontWeight: 600 }}>
                KARTU DIGITAL RUMAH
              </span>
              <span style={{ fontSize: 11, color: "#AACBC4" }}>
                {pengaturan.nama_rt || session.rtId}
              </span>
            </div>
            <div style={{ fontSize: 32, fontWeight: 600, marginTop: 14 }}>
              Blok {rumah.blok_rumah}
            </div>
            <div style={{ fontSize: 13, color: "#AACBC4", marginTop: 4 }}>
              {formatStatusHunian(rumah.status_hunian)} · {rumah.alamat_detail || "-"}
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginTop: 18,
                paddingTop: 12,
                borderTop: "1px solid rgba(170,203,196,0.25)",
                fontSize: 12,
              }}
            >
              <div>
                <div style={{ color: "#AACBC4" }}>Kode ID Rumah</div>
                <div style={{ fontFamily: "monospace", fontWeight: 600 }}>{rumah.id}</div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ color: "#AACBC4" }}>No. KK</div>
                <div style={{ fontFamily: "monospace", fontWeight: 600 }}>{rumah.no_kk || "-"}</div>
              </div>
            </div>
          </section>

          <section className="rw-card">
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 10 }}>
              Anggota Keluarga ({penghuni.length} orang)
            </h2>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr
                    style={{
                      borderBottom: "1px solid var(--bd2)",
                      color: "var(--mu)",
                      fontSize: 12,
                      textAlign: "left",
                    }}
                  >
                    <th style={{ padding: "8px" }}>Nama</th>
                    <th style={{ padding: "8px" }}>Hubungan</th>
                    <th style={{ padding: "8px" }}>NIK</th>
                    <th style={{ padding: "8px" }}>No. WA</th>
                  </tr>
                </thead>
                <tbody>
                  {penghuni.map((p) => (
                    <tr
                      key={p.id}
                      style={{
                        borderBottom: "1px solid var(--bd2)",
                        fontSize: 13,
                      }}
                    >
                      <td style={{ padding: "8px", fontWeight: 500 }}>{p.nama}</td>
                      <td style={{ padding: "8px" }}>
                        {p.hubungan_kepala_keluarga}
                      </td>
                      <td style={{ padding: "8px" }}>{maskNik(p.nik)}</td>
                      <td style={{ padding: "8px" }}>{p.no_wa || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p style={{ fontSize: 12, color: "var(--mu)", marginTop: 12 }}>
              Untuk perubahan data anggota keluarga di {pengaturan.nama_rt || "RT"}, silakan hubungi pengurus RT.
            </p>
          </section>
        </div>
      ) : (
        <section className="rw-card">
          <p style={{ color: "var(--mu)", fontSize: 14 }}>
            Akun ini belum terhubung ke data rumah.
          </p>
        </section>
      )}
    </AppShell>
  );
}
