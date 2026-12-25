import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getCurrentSession } from "@/lib/auth";
import { isOperationalWriteAllowed, isStaffOrSuperAdmin } from "@/lib/rbac";
import { withDistributedLock } from "@/lib/redis";
import { getClientMeta } from "@/lib/request";
import { getDataStore } from "@/lib/store";
import { normalizeNik, normalizeWa } from "@/lib/warga-csv";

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
  const license = await store.getLicenseStatus();
  if (!isOperationalWriteAllowed(license)) {
    return NextResponse.json(
      { error: "Aplikasi sedang dalam mode baca saja (lisensi tidak aktif)." },
      { status: 403 }
    );
  }

  let body: {
    rumah_id?: string;
    nama?: string;
    nik?: string;
    no_wa?: string;
    hubungan_kepala_keluarga?: string;
    tanggal_lahir?: string;
    is_kepala_keluarga?: boolean;
    confirmDuplicateName?: boolean;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  const rumahId = (body.rumah_id || "").trim();
  const nama = (body.nama || "").trim();
  const nik = normalizeNik(body.nik || "");
  const noWa = normalizeWa(body.no_wa || "");

  if (!rumahId || !nama) {
    return NextResponse.json(
      { error: "Rumah dan nama penghuni wajib diisi." },
      { status: 400 }
    );
  }
  if (nik && nik.length !== 16) {
    return NextResponse.json(
      { error: "NIK harus 16 digit jika diisi." },
      { status: 400 }
    );
  }

  const rumah = await store.findRumahById(rumahId);
  if (!rumah) {
    return NextResponse.json(
      { error: "Data rumah tidak ditemukan." },
      { status: 404 }
    );
  }

  const { ipAddress } = getClientMeta(req);

  try {
    const created = await withDistributedLock(
      `penghuni:${session.rtId}`,
      async () => {
        const all = await store.listPenghuni();
        if (nik && all.some((p) => p.nik && normalizeNik(p.nik) === nik)) {
          throw new Error("DUPLICATE:NIK sudah terdaftar pada penghuni lain.");
        }
        if (noWa && all.some((p) => p.no_wa && normalizeWa(p.no_wa) === noWa)) {
          throw new Error(
            "DUPLICATE:No. WhatsApp sudah terdaftar pada penghuni lain."
          );
        }

        const sameNameInHouse = all.some(
          (p) =>
            p.rumah_id === rumahId &&
            p.nama.trim().toLowerCase() === nama.toLowerCase()
        );
        if (sameNameInHouse && !body.confirmDuplicateName) {
          throw new Error(
            `CONFIRM_NAME:Nama "${nama}" sudah ada di rumah ${rumah.blok_rumah}. Konfirmasi untuk tetap menambahkan.`
          );
        }

        const rec = await store.createPenghuni({
          rt_id: session.rtId,
          rumah_id: rumahId,
          nama,
          nik,
          no_wa: noWa,
          hubungan_kepala_keluarga: (
            body.hubungan_kepala_keluarga || "Anggota keluarga"
          ).trim(),
          tanggal_lahir: (body.tanggal_lahir || "").trim(),
          status_penghuni: "aktif",
          is_kepala_keluarga: Boolean(body.is_kepala_keluarga),
          is_active: true,
          archived_at: null,
          created_by: session.userId,
          updated_by: session.userId,
        });

        await store.appendLog({
          rt_id: session.rtId,
          actor_user_id: session.userId,
          actor_role: session.role,
          action: "CREATE_PENGHUNI",
          entity_type: "penghuni",
          entity_id: rec.id,
          summary: `Menambah penghuni ${rec.nama} ke rumah ${rumah.blok_rumah}.`,
          request_id: randomUUID(),
          ip_address: ipAddress,
        });

        return rec;
      }
    );

    return NextResponse.json({ penghuni: created }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gagal menambah penghuni.";
    if (msg.startsWith("DUPLICATE:")) {
      return NextResponse.json(
        { error: msg.slice("DUPLICATE:".length) },
        { status: 409 }
      );
    }
    if (msg.startsWith("CONFIRM_NAME:")) {
      return NextResponse.json(
        {
          needsConfirmation: true,
          error: msg.slice("CONFIRM_NAME:".length),
        },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const session = await getCurrentSession("staff");
  if (
    !session ||
    session.mustChangeCredential ||
    !isStaffOrSuperAdmin(session.role)
  ) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const store = getDataStore();
  const license = await store.getLicenseStatus();
  if (!isOperationalWriteAllowed(license)) {
    return NextResponse.json(
      { error: "Aplikasi sedang dalam mode baca saja (lisensi tidak aktif)." },
      { status: 403 }
    );
  }

  const id = req.nextUrl.searchParams.get("id") || "";
  if (!id) {
    return NextResponse.json(
      { error: "ID penghuni wajib diisi." },
      { status: 400 }
    );
  }

  const target = await store.findPenghuniById(id);
  if (!target) {
    return NextResponse.json(
      { error: "Data penghuni tidak ditemukan." },
      { status: 404 }
    );
  }

  const { ipAddress } = getClientMeta(req);
  await store.deletePenghuni(target.id);
  await store.appendLog({
    rt_id: session.rtId,
    actor_user_id: session.userId,
    actor_role: session.role,
    action: "DELETE_PENGHUNI",
    entity_type: "penghuni",
    entity_id: target.id,
    summary: `Menghapus penghuni ${target.nama}.`,
    request_id: randomUUID(),
    ip_address: ipAddress,
  });

  return NextResponse.json({ ok: true });
}
