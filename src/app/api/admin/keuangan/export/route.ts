import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { isStaffOrSuperAdmin } from "@/lib/rbac";
import { getDataStore } from "@/lib/store";
import { sanitizeCsvCell } from "@/lib/warga-csv";

export async function GET(req: NextRequest) {
  const session = await getCurrentSession("staff");
  if (
    !session ||
    session.mustChangeCredential ||
    !isStaffOrSuperAdmin(session.role)
  ) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const type = req.nextUrl.searchParams.get("type") || "kas";
  const from = req.nextUrl.searchParams.get("from") || "";
  const to = req.nextUrl.searchParams.get("to") || "";

  const store = getDataStore();
  const now = new Date().toISOString();

  if (type === "iuran") {
    const [iuran, rumah] = await Promise.all([
      store.listIuran(),
      store.listRumah(),
    ]);
    const blokById = new Map(rumah.map((r) => [r.id, r.blok_rumah]));
    const lines = [
      `# RT ID: ${sanitizeCsvCell(session.rtId)} | Rekap Iuran | Diekspor: ${now}`,
      ["blok_rumah", "periode", "jenis_iuran", "nominal_tagihan", "nominal_terbayar", "status", "tanggal_jatuh_tempo"].join(","),
      ...iuran.map((i) =>
        [
          blokById.get(i.rumah_id) || i.rumah_id,
          i.periode,
          i.jenis_iuran,
          String(i.nominal_tagihan),
          String(i.nominal_terbayar),
          i.status,
          i.tanggal_jatuh_tempo,
        ]
          .map(sanitizeCsvCell)
          .join(",")
      ),
    ];
    return new NextResponse("\uFEFF" + lines.join("\r\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="rekap-iuran-${session.rtId}.csv"`,
      },
    });
  }

  const kas = (await store.listKasRt()).filter((tx) => {
    if (from && tx.tanggal_transaksi < from) return false;
    if (to && tx.tanggal_transaksi > to) return false;
    return true;
  });

  const lines = [
    `# RT ID: ${sanitizeCsvCell(session.rtId)} | Laporan Kas RT | Diekspor: ${now}`,
    ["tanggal_transaksi", "jenis_transaksi", "sumber_dana", "kategori", "deskripsi", "nominal", "related_transaction_id"].join(","),
    ...kas.map((k) =>
      [
        k.tanggal_transaksi,
        k.jenis_transaksi,
        k.sumber_dana,
        k.kategori,
        k.deskripsi,
        String(k.nominal),
        k.related_transaction_id || "",
      ]
        .map(sanitizeCsvCell)
        .join(",")
    ),
  ];

  return new NextResponse("\uFEFF" + lines.join("\r\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="laporan-kas-${session.rtId}.csv"`,
    },
  });
}
