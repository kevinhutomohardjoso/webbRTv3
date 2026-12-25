import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { getCurrentSession } from "@/lib/auth";
import { getPortalNavItems } from "@/lib/nav";
import { isStaffOrSuperAdmin } from "@/lib/rbac";
import { getDataStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function PortalInfoPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const session = await getCurrentSession("user");
  if (!session) redirect("/login");
  if (session.mustChangeCredential) redirect("/login");

  const resolvedParams = searchParams ? await searchParams : {};
  const tab =
    resolvedParams.tab === "jadwal" || resolvedParams.tab === "kontak"
      ? resolvedParams.tab
      : "pengumuman";

  const store = getDataStore();
  const [pengaturan, pengumumanAll, jadwalAll, kontakAll] = await Promise.all([
    store.getPengaturan().catch(() => ({} as Record<string, string>)),
    store.listPengumuman().catch(() => []),
    store.listJadwal().catch(() => []),
    store.listKontak().catch(() => []),
  ]);

  const pengumuman = pengumumanAll.filter((p) => p.status === "terbit");
  const jadwal = jadwalAll.filter((j) => j.status === "terjadwal");
  const kontak = kontakAll.filter((k) => k.is_active);
  const waAdmin = pengaturan.wa_admin_lupa_pin || "";

  return (
    <AppShell
      title="Info, Jadwal & Kontak RT"
      subtitle="Pengumuman terbaru, jadwal kegiatan/ronda, dan nomor penting lingkungan."
      scopeLabel={session.username}
      userName={session.nama}
      userRole={session.role}
      navItems={getPortalNavItems(isStaffOrSuperAdmin(session.role))}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {(
            [
              ["pengumuman", `Pengumuman (${pengumuman.length})`],
              ["jadwal", `Jadwal & Ronda (${jadwal.length})`],
              ["kontak", `Kontak Penting (${kontak.length})`],
            ] as const
          ).map(([key, label]) => (
            <Link
              key={key}
              href={`/portal/info?tab=${key}`}
              className={`rw-btn ${tab === key ? "rw-btn-primary" : "rw-btn-outline"}`}
              style={{ minHeight: 36, padding: "0 16px", fontSize: 13 }}
            >
              {label}
            </Link>
          ))}
        </div>

        {tab === "pengumuman" && (
        <section id="pengumuman" className="rw-card">
          <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 10 }}>Pengumuman Terbaru</h2>
          {pengumuman.length === 0 ? (
            <p className="mu">Belum ada pengumuman yang diterbitkan.</p>
          ) : pengumuman.map((p) => (
            <div key={p.id} style={{ padding: "12px 0", borderTop: "1px solid var(--bd2)" }}>
              <div style={{ fontWeight: 600 }}>{p.judul}</div>
              <div style={{ fontSize: 12, color: "var(--mu)", marginTop: 2 }}>{p.tanggal_terbit}</div>
              <p style={{ fontSize: 14, color: "var(--tx)", marginTop: 6, lineHeight: 1.5 }}>{p.isi}</p>
            </div>
          ))}
        </section>
        )}

        {tab === "jadwal" && (
        <section id="jadwal" className="rw-card">
          <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 10 }}>Jadwal Kegiatan &amp; Ronda</h2>
          {jadwal.length === 0 ? (
            <p className="mu">Belum ada jadwal aktif.</p>
          ) : jadwal.map((j) => (
            <div key={j.id} style={{ padding: "10px 0", borderTop: "1px solid var(--bd2)", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
              <div>
                <div style={{ fontWeight: 600 }}>{j.judul}</div>
                <div style={{ fontSize: 12, color: "var(--mu)" }}>{j.lokasi} · PJ: {j.penanggung_jawab}</div>
              </div>
              <span className="rw-pill rw-pill-ok">{j.tanggal_mulai}</span>
            </div>
          ))}
        </section>
        )}

        {tab === "kontak" && (
        <section id="kontak" className="rw-card">
          <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 10 }}>Kontak Penting</h2>
          {kontak.length === 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <p className="mu">
                Belum ada kontak penting tambahan yang didaftarkan oleh pengurus.
              </p>
              {waAdmin && (
                <div>
                  <a
                    href={`https://wa.me/${waAdmin}`}
                    target="_blank"
                    rel="noreferrer"
                    className="rw-btn rw-btn-primary"
                    style={{ minHeight: 34, padding: "0 14px", fontSize: 13 }}
                  >
                    Hubungi Admin RT (WhatsApp: {waAdmin})
                  </a>
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
              {kontak.map((k) => (
                <div key={k.id} style={{ border: "1px solid var(--bd2)", borderRadius: 12, padding: 14 }}>
                  <div style={{ fontWeight: 600 }}>{k.nama}</div>
                  <div style={{ fontSize: 12, color: "var(--mu)", margin: "4px 0 10px" }}>{k.kategori} · {k.keterangan || k.nomor_telepon}</div>
                  <div style={{ display: "flex", gap: 8 }}>
                    {k.nomor_telepon && (
                      <a href={`tel:${k.nomor_telepon}`} className="rw-btn rw-btn-outline" style={{ minHeight: 32, padding: "0 12px", fontSize: 12 }}>Telepon</a>
                    )}
                    {k.nomor_whatsapp && (
                      <a href={`https://wa.me/${k.nomor_whatsapp}`} target="_blank" rel="noreferrer" className="rw-btn rw-btn-primary" style={{ minHeight: 32, padding: "0 12px", fontSize: 12 }}>WhatsApp</a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
        )}
      </div>
    </AppShell>
  );
}
