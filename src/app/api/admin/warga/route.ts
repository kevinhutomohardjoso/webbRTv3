import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getCurrentSession } from "@/lib/auth";
import { normalizeBlokRumah } from "@/lib/credential-policy";
import { isOperationalWriteAllowed, isStaffOrSuperAdmin } from "@/lib/rbac";
import { withDistributedLock } from "@/lib/redis";
import { getClientMeta } from "@/lib/request";
import { getDataStore } from "@/lib/store";
import type { RumahWithPenghuni, StatusHunian } from "@/lib/types";
import { parseStatusHunian } from "@/lib/warga-csv";

export async function GET(req: NextRequest) {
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

  const q = (req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
  const statusFilter = req.nextUrl.searchParams.get("status") || "semua";

  let result: RumahWithPenghuni[] = rumahList.map((r) => ({
    ...r,
    penghuni: byRumah.get(r.id) || [],
  }));

  if (statusFilter === "aktif") {
    result = result.filter((r) => r.is_active);
  } else if (statusFilter === "diarsipkan") {
    result = result.filter((r) => !r.is_active);
  }

  if (q) {
    result = result.filter((r) => {
      if (
        r.blok_rumah.toLowerCase().includes(q) ||
        r.no_kk.toLowerCase().includes(q) ||
        r.alamat_detail.toLowerCase().includes(q)
      ) {
        return true;
      }
      return r.penghuni.some(
        (p) =>
          p.nama.toLowerCase().includes(q) ||
          p.nik.toLowerCase().includes(q) ||
          p.no_wa.toLowerCase().includes(q)
      );
    });
  }

  return NextResponse.json({ rumah: result });
}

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
    blok_rumah?: string;
    no_kk?: string;
    alamat_detail?: string;
    status_hunian?: StatusHunian;
    catatan?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  const blok = normalizeBlokRumah(body.blok_rumah || "");
  if (!blok) {
    return NextResponse.json(
      { error: "Blok rumah wajib diisi." },
      { status: 400 }
    );
  }

  const { ipAddress } = getClientMeta(req);

  try {
    const created = await withDistributedLock(`rumah:${session.rtId}`, async () => {
      const existing = await store.listRumah();
      if (existing.some((r) => normalizeBlokRumah(r.blok_rumah) === blok)) {
        throw new Error(`DUPLICATE:Blok rumah ${blok} sudah terdaftar.`);
      }

      const rec = await store.createRumah({
        rt_id: session.rtId,
        blok_rumah: blok,
        no_kk: (body.no_kk || "").trim(),
        alamat_detail: (body.alamat_detail || "").trim(),
        status_hunian: parseStatusHunian(body.status_hunian || "rumah_tetap"),
        catatan: (body.catatan || "").trim(),
        is_active: true,
        archived_at: null,
        created_by: session.userId,
        updated_by: session.userId,
      });

      await store.appendLog({
        rt_id: session.rtId,
        actor_user_id: session.userId,
        actor_role: session.role,
        action: "CREATE_RUMAH",
        entity_type: "rumah",
        entity_id: rec.id,
        summary: `Menambah rumah ${rec.blok_rumah}.`,
        request_id: randomUUID(),
        ip_address: ipAddress,
      });

      return rec;
    });

    return NextResponse.json({ rumah: created }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gagal menambah rumah.";
    if (msg.startsWith("DUPLICATE:")) {
      return NextResponse.json(
        { error: msg.slice("DUPLICATE:".length) },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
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
    id?: string;
    action?: "update" | "archive" | "unarchive";
    blok_rumah?: string;
    no_kk?: string;
    alamat_detail?: string;
    status_hunian?: StatusHunian;
    catatan?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  if (!body.id) {
    return NextResponse.json(
      { error: "ID rumah wajib diisi." },
      { status: 400 }
    );
  }

  const target = await store.findRumahById(body.id);
  if (!target) {
    return NextResponse.json(
      { error: "Data rumah tidak ditemukan." },
      { status: 404 }
    );
  }

  const { ipAddress } = getClientMeta(req);

  if (body.action === "archive") {
    const updated = await store.updateRumah(target.id, {
      is_active: false,
      archived_at: new Date().toISOString(),
      updated_by: session.userId,
    });
    await store.appendLog({
      rt_id: session.rtId,
      actor_user_id: session.userId,
      actor_role: session.role,
      action: "ARCHIVE_RUMAH",
      entity_type: "rumah",
      entity_id: target.id,
      summary: `Mengarsipkan rumah ${target.blok_rumah}.`,
      request_id: randomUUID(),
      ip_address: ipAddress,
    });
    return NextResponse.json({ rumah: updated });
  }

  if (body.action === "unarchive") {
    const updated = await store.updateRumah(target.id, {
      is_active: true,
      archived_at: null,
      updated_by: session.userId,
    });
    await store.appendLog({
      rt_id: session.rtId,
      actor_user_id: session.userId,
      actor_role: session.role,
      action: "UNARCHIVE_RUMAH",
      entity_type: "rumah",
      entity_id: target.id,
      summary: `Mengaktifkan kembali rumah ${target.blok_rumah}.`,
      request_id: randomUUID(),
      ip_address: ipAddress,
    });
    return NextResponse.json({ rumah: updated });
  }

  const nextBlok = body.blok_rumah
    ? normalizeBlokRumah(body.blok_rumah)
    : target.blok_rumah;
  if (!nextBlok) {
    return NextResponse.json(
      { error: "Blok rumah tidak boleh kosong." },
      { status: 400 }
    );
  }

  try {
    const updated = await withDistributedLock(`rumah:${session.rtId}`, async () => {
      const existing = await store.listRumah();
      if (
        existing.some(
          (r) =>
            r.id !== target.id && normalizeBlokRumah(r.blok_rumah) === nextBlok
        )
      ) {
        throw new Error(`DUPLICATE:Blok rumah ${nextBlok} sudah digunakan.`);
      }
      const rec = await store.updateRumah(target.id, {
        blok_rumah: nextBlok,
        no_kk: body.no_kk !== undefined ? body.no_kk.trim() : target.no_kk,
        alamat_detail:
          body.alamat_detail !== undefined
            ? body.alamat_detail.trim()
            : target.alamat_detail,
        status_hunian: body.status_hunian
          ? parseStatusHunian(body.status_hunian)
          : target.status_hunian,
        catatan:
          body.catatan !== undefined ? body.catatan.trim() : target.catatan,
        updated_by: session.userId,
      });
      await store.appendLog({
        rt_id: session.rtId,
        actor_user_id: session.userId,
        actor_role: session.role,
        action: "UPDATE_RUMAH",
        entity_type: "rumah",
        entity_id: target.id,
        summary: `Memperbarui data rumah ${rec.blok_rumah}.`,
        request_id: randomUUID(),
        ip_address: ipAddress,
      });
      return rec;
    });
    return NextResponse.json({ rumah: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gagal memperbarui rumah.";
    if (msg.startsWith("DUPLICATE:")) {
      return NextResponse.json(
        { error: msg.slice("DUPLICATE:".length) },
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
      { error: "ID rumah wajib diisi." },
      { status: 400 }
    );
  }

  const target = await store.findRumahById(id);
  if (!target) {
    return NextResponse.json(
      { error: "Data rumah tidak ditemukan." },
      { status: 404 }
    );
  }

  const { ipAddress } = getClientMeta(req);
  const { deletedPenghuni } = await withDistributedLock(
    `rumah:${session.rtId}`,
    async () => {
      const res = await store.deleteRumahCascade(target.id);
      await store.appendLog({
        rt_id: session.rtId,
        actor_user_id: session.userId,
        actor_role: session.role,
        action: "DELETE_KELUARGA",
        entity_type: "rumah",
        entity_id: target.id,
        summary: `Menghapus keluarga rumah ${target.blok_rumah} (${res.deletedPenghuni} anggota).`,
        request_id: randomUUID(),
        ip_address: ipAddress,
      });
      return res;
    }
  );

  return NextResponse.json({ ok: true, deletedPenghuni });
}
