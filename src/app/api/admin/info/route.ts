import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getCurrentSession } from "@/lib/auth";
import { isOperationalWriteAllowed, isStaffOrSuperAdmin } from "@/lib/rbac";
import { getClientMeta } from "@/lib/request";
import { getDataStore } from "@/lib/store";
import type { JenisJadwal, StatusJadwal, StatusPengumuman } from "@/lib/types";
import { normalizeWa } from "@/lib/warga-csv";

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
  const [pengaturan, pengumuman, jadwal, kontak] = await Promise.all([
    store.getPengaturan(),
    store.listPengumuman(),
    store.listJadwal(),
    store.listKontak(),
  ]);

  return NextResponse.json({
    pengumuman,
    jadwal,
    kontak,
    profil: {
      nama_rt: pengaturan.nama_rt || "",
      alamat_lingkungan: pengaturan.alamat_lingkungan || "",
      jam_layanan: pengaturan.jam_layanan || "",
      kata_sambutan: pengaturan.kata_sambutan || "",
      wa_admin_lupa_pin: pengaturan.wa_admin_lupa_pin || "",
    },
  });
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

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  const action = String(body.action || "");
  const { ipAddress } = getClientMeta(req);

  if (action === "create_pengumuman") {
    const judul = String(body.judul || "").trim();
    const isi = String(body.isi || "").trim();
    const status = String(body.status || "draft") as StatusPengumuman;
    if (!judul || !isi || !["draft", "terbit", "arsip"].includes(status)) {
      return NextResponse.json(
        { error: "Judul, isi, dan status pengumuman wajib valid." },
        { status: 400 }
      );
    }
    const rec = await store.createPengumuman({
      rt_id: session.rtId,
      judul,
      isi,
      status,
      tanggal_terbit: String(
        body.tanggal_terbit || new Date().toISOString().slice(0, 10)
      ),
      tanggal_kedaluwarsa: body.tanggal_kedaluwarsa
        ? String(body.tanggal_kedaluwarsa)
        : null,
      created_by: session.userId,
      updated_by: session.userId,
    });
    await store.appendLog({
      rt_id: session.rtId,
      actor_user_id: session.userId,
      actor_role: session.role,
      action: "CREATE_PENGUMUMAN",
      entity_type: "pengumuman",
      entity_id: rec.id,
      summary: `Pengumuman "${rec.judul}" dibuat (${rec.status}).`,
      request_id: randomUUID(),
      ip_address: ipAddress,
    });
    return NextResponse.json({ pengumuman: rec }, { status: 201 });
  }

  if (action === "set_pengumuman_status") {
    const id = String(body.id || "");
    const status = String(body.status || "") as StatusPengumuman;
    if (!id || !["draft", "terbit", "arsip"].includes(status)) {
      return NextResponse.json({ error: "Parameter tidak valid." }, { status: 400 });
    }
    let rec;
    try {
      rec = await store.updatePengumuman(id, {
        status,
        updated_by: session.userId,
      });
    } catch {
      return NextResponse.json(
        { error: "Pengumuman tidak ditemukan." },
        { status: 404 }
      );
    }
    await store.appendLog({
      rt_id: session.rtId,
      actor_user_id: session.userId,
      actor_role: session.role,
      action: "UPDATE_PENGUMUMAN_STATUS",
      entity_type: "pengumuman",
      entity_id: rec.id,
      summary: `Status pengumuman "${rec.judul}" diubah ke ${status}.`,
      request_id: randomUUID(),
      ip_address: ipAddress,
    });
    return NextResponse.json({ pengumuman: rec });
  }

  if (action === "create_jadwal") {
    const judul = String(body.judul || "").trim();
    const jenis = String(body.jenis || "kegiatan") as JenisJadwal;
    const tanggal = String(body.tanggal_mulai || "").trim();
    if (
      !judul ||
      !tanggal ||
      !["kegiatan", "rapat", "kerja_bakti", "ronda"].includes(jenis)
    ) {
      return NextResponse.json(
        { error: "Judul, jenis, dan tanggal jadwal wajib valid." },
        { status: 400 }
      );
    }
    const rec = await store.createJadwal({
      rt_id: session.rtId,
      jenis,
      judul,
      deskripsi: String(body.deskripsi || "").trim(),
      tanggal_mulai: tanggal,
      tanggal_selesai: String(body.tanggal_selesai || tanggal),
      lokasi: String(body.lokasi || "Lingkungan RT").trim(),
      penanggung_jawab: String(body.penanggung_jawab || "Pengurus RT").trim(),
      status: "terjadwal",
      created_by: session.userId,
      updated_by: session.userId,
    });
    await store.appendLog({
      rt_id: session.rtId,
      actor_user_id: session.userId,
      actor_role: session.role,
      action: "CREATE_JADWAL",
      entity_type: "jadwal_kegiatan",
      entity_id: rec.id,
      summary: `Jadwal "${rec.judul}" (${rec.jenis}) ditambahkan.`,
      request_id: randomUUID(),
      ip_address: ipAddress,
    });
    return NextResponse.json({ jadwal: rec }, { status: 201 });
  }

  if (action === "set_jadwal_status") {
    const id = String(body.id || "");
    const status = String(body.status || "") as StatusJadwal;
    if (!id || !["terjadwal", "dibatalkan", "selesai"].includes(status)) {
      return NextResponse.json({ error: "Parameter tidak valid." }, { status: 400 });
    }
    let rec;
    try {
      rec = await store.updateJadwal(id, {
        status,
        updated_by: session.userId,
      });
    } catch {
      return NextResponse.json(
        { error: "Jadwal tidak ditemukan." },
        { status: 404 }
      );
    }
    await store.appendLog({
      rt_id: session.rtId,
      actor_user_id: session.userId,
      actor_role: session.role,
      action: "UPDATE_JADWAL_STATUS",
      entity_type: "jadwal_kegiatan",
      entity_id: rec.id,
      summary: `Status jadwal "${rec.judul}" diubah ke ${status}.`,
      request_id: randomUUID(),
      ip_address: ipAddress,
    });
    return NextResponse.json({ jadwal: rec });
  }

  if (action === "create_kontak") {
    const nama = String(body.nama || "").trim();
    const kategori = String(body.kategori || "Umum").trim();
    const tel = String(body.nomor_telepon || "").trim();
    if (!nama || !tel) {
      return NextResponse.json(
        { error: "Nama dan nomor telepon wajib diisi." },
        { status: 400 }
      );
    }
    const rec = await store.createKontak({
      rt_id: session.rtId,
      nama,
      kategori,
      nomor_telepon: tel,
      nomor_whatsapp: normalizeWa(String(body.nomor_whatsapp || tel)),
      keterangan: String(body.keterangan || "").trim(),
      urutan: Number(body.urutan || 99),
      is_active: true,
      created_by: session.userId,
      updated_by: session.userId,
    });
    await store.appendLog({
      rt_id: session.rtId,
      actor_user_id: session.userId,
      actor_role: session.role,
      action: "CREATE_KONTAK",
      entity_type: "kontak_penting",
      entity_id: rec.id,
      summary: `Kontak penting "${rec.nama}" ditambahkan.`,
      request_id: randomUUID(),
      ip_address: ipAddress,
    });
    return NextResponse.json({ kontak: rec }, { status: 201 });
  }

  if (action === "toggle_kontak") {
    const id = String(body.id || "");
    const isActive = Boolean(body.is_active);
    let rec;
    try {
      rec = await store.updateKontak(id, {
        is_active: isActive,
        updated_by: session.userId,
      });
    } catch {
      return NextResponse.json(
        { error: "Kontak tidak ditemukan." },
        { status: 404 }
      );
    }
    return NextResponse.json({ kontak: rec });
  }

  if (action === "update_profil") {
    const namaRt = String(body.nama_rt || "").trim();
    const alamat = String(body.alamat_lingkungan || "").trim();
    const jam = String(body.jam_layanan || "").trim();
    const sambutan = String(body.kata_sambutan || "").trim();
    const waAdmin = normalizeWa(String(body.wa_admin_lupa_pin || "").trim());

    if (namaRt) await store.setPengaturan("nama_rt", namaRt, session.userId);
    if (alamat) await store.setPengaturan("alamat_lingkungan", alamat, session.userId);
    if (jam) await store.setPengaturan("jam_layanan", jam, session.userId);
    if (sambutan) await store.setPengaturan("kata_sambutan", sambutan, session.userId);
    if (waAdmin) await store.setPengaturan("wa_admin_lupa_pin", waAdmin, session.userId);

    await store.appendLog({
      rt_id: session.rtId,
      actor_user_id: session.userId,
      actor_role: session.role,
      action: "UPDATE_PROFIL_RT",
      entity_type: "pengaturan_rt",
      entity_id: session.rtId,
      summary: `Pengurus memperbarui profil & footer landing page (${namaRt || session.rtId}).`,
      request_id: randomUUID(),
      ip_address: ipAddress,
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Aksi tidak dikenal." }, { status: 400 });
}
