import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { isStaffOrSuperAdmin } from "@/lib/rbac";
import { getDataStore } from "@/lib/store";
import { formatStatusHunian, sanitizeCsvCell } from "@/lib/warga-csv";

export async function GET() {
  const session = await getCurrentSession("staff");
  if (
    !session ||
    session.mustChangeCredential ||
    !isStaffOrSuperAdmin(session.role)
  ) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const store = getDataStore();
  const [rumahList, penghuniList] = await Promise.all([
    store.listRumah(),
    store.listPenghuni(),
  ]);

  const byRumah = new Map<string, typeof penghuniList>();
  for (const p of penghuniList) {
    const arr = byRumah.get(p.rumah_id) || [];
    arr.push(p);
    byRumah.set(p.rumah_id, arr);
  }

  const now = new Date().toISOString();
  const lines: string[] = [
    `# RT ID: ${sanitizeCsvCell(session.rtId)} | Diekspor pada: ${now}`,
    [
      "blok_rumah",
      "no_kk",
      "status_hunian",
      "status_rumah",
      "nama",
      "hubungan_kepala_keluarga",
      "nik",
      "no_wa",
      "status_penghuni",
    ].join(","),
  ];

  for (const r of rumahList) {
    const members = byRumah.get(r.id) || [];
    const statusRumah = r.is_active ? "Aktif" : "Diarsipkan";
    if (members.length === 0) {
      lines.push(
        [
          r.blok_rumah,
          r.no_kk,
          formatStatusHunian(r.status_hunian),
          statusRumah,
          "",
          "",
          "",
          "",
          "",
        ]
          .map(sanitizeCsvCell)
          .join(",")
      );
      continue;
    }

    for (const p of members) {
      lines.push(
        [
          r.blok_rumah,
          r.no_kk,
          formatStatusHunian(r.status_hunian),
          statusRumah,
          p.nama,
          p.hubungan_kepala_keluarga,
          p.nik,
          p.no_wa,
          p.status_penghuni,
        ]
          .map(sanitizeCsvCell)
          .join(",")
      );
    }
  }

  const csvBody = "\uFEFF" + lines.join("\r\n");
  return new NextResponse(csvBody, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="data-warga-${session.rtId}.csv"`,
    },
  });
}
