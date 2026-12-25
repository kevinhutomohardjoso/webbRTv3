import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getCurrentSession } from "@/lib/auth";
import { normalizeBlokRumah } from "@/lib/credential-policy";
import { isOperationalWriteAllowed, isStaffOrSuperAdmin } from "@/lib/rbac";
import { withDistributedLock } from "@/lib/redis";
import { getClientMeta } from "@/lib/request";
import { getDataStore } from "@/lib/store";
import { normalizeNik, normalizeWa, parseWargaCsv } from "@/lib/warga-csv";

export async function POST(req: NextRequest) {
  const session = await getCurrentSession("staff");
  if (
    !session ||
    session.mustChangeCredential ||
    !isStaffOrSuperAdmin(session.role)
  ) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const store = getDataStore();
  let body: { csvText?: string; confirm?: boolean };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  if (!body.csvText?.trim()) {
    return NextResponse.json(
      { error: "Isi file CSV tidak boleh kosong." },
      { status: 400 }
    );
  }

  const [rumahList, penghuniList] = await Promise.all([
    store.listRumah(),
    store.listPenghuni(),
  ]);

  const existingBloks = new Set(
    rumahList.map((r) => normalizeBlokRumah(r.blok_rumah))
  );
  const existingNiks = new Set(
    penghuniList.map((p) => normalizeNik(p.nik)).filter(Boolean)
  );
  const existingWas = new Set(
    penghuniList.map((p) => normalizeWa(p.no_wa)).filter(Boolean)
  );

  const preview = parseWargaCsv(body.csvText, {
    bloks: existingBloks,
    niks: existingNiks,
    was: existingWas,
  });

  if (preview.headerError) {
    return NextResponse.json({ error: preview.headerError }, { status: 400 });
  }

  if (!body.confirm) {
    return NextResponse.json({
      preview: true,
      validCount: preview.validCount,
      errorCount: preview.errorCount,
      rows: preview.rows,
    });
  }

  const license = await store.getLicenseStatus();
  if (!isOperationalWriteAllowed(license)) {
    return NextResponse.json(
      { error: "Aplikasi sedang dalam mode baca saja (lisensi tidak aktif)." },
      { status: 403 }
    );
  }

  const { ipAddress } = getClientMeta(req);
  const validRows = preview.rows.filter((r) => r.errors.length === 0);

  const result = await withDistributedLock(`import-warga:${session.rtId}`, async () => {
    const blokToId = new Map<string, string>();
    for (const r of await store.listRumah()) {
      blokToId.set(normalizeBlokRumah(r.blok_rumah), r.id);
    }

    let createdRumah = 0;
    let createdPenghuni = 0;

    for (const row of validRows) {
      let rumahId = blokToId.get(row.blok_rumah);
      if (!rumahId) {
        const rec = await store.createRumah({
          rt_id: session.rtId,
          blok_rumah: row.blok_rumah,
          no_kk: row.no_kk,
          alamat_detail: row.alamat_detail,
          status_hunian: row.status_hunian,
          catatan: "Diimpor dari CSV",
          is_active: true,
          archived_at: null,
          created_by: session.userId,
          updated_by: session.userId,
        });
        rumahId = rec.id;
        blokToId.set(row.blok_rumah, rumahId);
        createdRumah += 1;
      }

      await store.createPenghuni({
        rt_id: session.rtId,
        rumah_id: rumahId,
        nama: row.nama,
        nik: row.nik,
        no_wa: row.no_wa,
        hubungan_kepala_keluarga: row.hubungan_kepala_keluarga,
        tanggal_lahir: "",
        status_penghuni: "aktif",
        is_kepala_keluarga: row.is_kepala_keluarga,
        is_active: true,
        archived_at: null,
        created_by: session.userId,
        updated_by: session.userId,
      });
      createdPenghuni += 1;
    }

    await store.appendLog({
      rt_id: session.rtId,
      actor_user_id: session.userId,
      actor_role: session.role,
      action: "IMPORT_WARGA_CSV",
      entity_type: "rumah",
      entity_id: session.rtId,
      summary: `Impor CSV selesai: ${createdRumah} rumah baru, ${createdPenghuni} penghuni ditambahkan (${preview.errorCount} baris bermasalah dilewati).`,
      request_id: randomUUID(),
      ip_address: ipAddress,
    });

    return { createdRumah, createdPenghuni, skippedErrors: preview.errorCount };
  });

  return NextResponse.json({ ok: true, ...result });
}
