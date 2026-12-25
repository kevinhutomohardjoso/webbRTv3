import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import {
  getAduanVersionKey,
  getPembayaranVersionKey,
  getSuratVersionKey,
  type PortalUpdateItem,
} from "@/lib/portal-updates";
import { getDataStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getCurrentSession("user");
  if (!session || !session.rumahId) {
    return NextResponse.json({ items: [] });
  }

  const store = getDataStore();
  const [surat, aduan, pembayaran] = await Promise.all([
    store.listSurat(session.rumahId).catch(() => []),
    store.listAduan(session.rumahId).catch(() => []),
    store.listPembayaran(session.rumahId).catch(() => []),
  ]);

  const items: PortalUpdateItem[] = [];

  for (const s of surat) {
    if (s.status !== "diajukan" || s.catatan_pengurus) {
      items.push({
        id: `surat:${s.id}`,
        href: "/portal/layanan?tab=surat",
        versionKey: getSuratVersionKey(s),
      });
    }
  }

  for (const a of aduan) {
    if (a.status !== "diterima" || a.catatan_tindak_lanjut) {
      items.push({
        id: `aduan:${a.id}`,
        href: "/portal/layanan?tab=aduan",
        versionKey: getAduanVersionKey(a),
      });
    }
  }

  for (const p of pembayaran) {
    if (p.status !== "menunggu" || p.alasan_ditolak) {
      items.push({
        id: `bayar:${p.id}`,
        href: "/portal/iuran",
        versionKey: getPembayaranVersionKey(p),
      });
    }
  }

  return NextResponse.json(
    { items },
    { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
  );
}
