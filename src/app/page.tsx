import { getCurrentSession } from "@/lib/auth";
import { getAppConfig } from "@/lib/config";
import { getDataStore } from "@/lib/store";
import { LandingClient } from "@/components/LandingClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const cfg = getAppConfig();
  const store = getDataStore();
  const [pengaturan, session, pengumumanAll, jadwalAll, kontakAll] =
    await Promise.all([
      store.getPengaturan().catch(() => ({} as Record<string, string>)),
      getCurrentSession("user").catch(() => null),
      store.listPengumuman().catch(() => []),
      store.listJadwal().catch(() => []),
      store.listKontak().catch(() => []),
    ]);

  // Public landing page: ONLY published announcements, scheduled events, and active contacts.
  const publicPengumuman = pengumumanAll
    .filter((p) => p.status === "terbit")
    .slice(0, 5)
    .map((p) => ({
      id: p.id,
      judul: p.judul,
      isi: p.isi,
      tanggal_terbit: p.tanggal_terbit,
    }));

  const publicJadwal = jadwalAll
    .filter((j) => j.status === "terjadwal")
    .slice(0, 4)
    .map((j) => ({
      id: j.id,
      judul: j.judul,
      jenis: j.jenis,
      tanggal_mulai: j.tanggal_mulai,
      lokasi: j.lokasi,
    }));

  const publicKontak = kontakAll
    .filter((k) => k.is_active)
    .slice(0, 6)
    .map((k) => ({
      id: k.id,
      nama: k.nama,
      kategori: k.kategori,
      nomor_telepon: k.nomor_telepon,
      nomor_whatsapp: k.nomor_whatsapp,
    }));

  const portalRole =
    session && session.role !== "super_admin" ? session.role : null;

  return (
    <LandingClient
      namaRt={pengaturan.nama_rt || cfg.rtId}
      alamat={pengaturan.alamat_lingkungan || "Lingkungan RT"}
      jamLayanan={pengaturan.jam_layanan || "Senin–Sabtu, 08.00–20.00 WIB"}
      kataSambutan={
        pengaturan.kata_sambutan ||
        "Selamat datang di portal digital lingkungan kita. Mari bersama mewujudkan lingkungan yang aman, rukun, dan transparan."
      }
      waAdminPhone={pengaturan.wa_admin_lupa_pin || "6281234567890"}
      loggedInRole={portalRole}
      pengumuman={publicPengumuman}
      jadwal={publicJadwal}
      kontak={publicKontak}
    />
  );
}
