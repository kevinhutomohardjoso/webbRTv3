import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { getDataStore } from "@/lib/store";
import { maskNik } from "@/lib/warga-csv";

export async function GET() {
  const session = await getCurrentSession("user");
  if (!session || session.mustChangeCredential) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 401 });
  }

  // Always derive rumah_id from the authenticated session, never from request params.
  if (!session.rumahId) {
    return NextResponse.json({ rumah: null, penghuni: [] });
  }

  const store = getDataStore();
  const [rumah, penghuni] = await Promise.all([
    store.findRumahById(session.rumahId),
    store.listPenghuni(session.rumahId),
  ]);

  return NextResponse.json({
    rumah,
    penghuni: penghuni.map((p) => ({
      id: p.id,
      nama: p.nama,
      hubungan_kepala_keluarga: p.hubungan_kepala_keluarga,
      nik_masked: maskNik(p.nik),
      no_wa: p.no_wa,
      is_kepala_keluarga: p.is_kepala_keluarga,
      status_penghuni: p.status_penghuni,
    })),
  });
}
