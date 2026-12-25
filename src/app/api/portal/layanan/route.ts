import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getCurrentSession } from "@/lib/auth";
import { isOperationalWriteAllowed } from "@/lib/rbac";
import { getClientMeta } from "@/lib/request";
import { getDataStore } from "@/lib/store";

export async function GET() {
  const session = await getCurrentSession("user");
  if (!session || session.mustChangeCredential) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 401 });
  }
  if (!session.rumahId) {
    return NextResponse.json({ surat: [], aduan: [], tamu: [] });
  }

  const store = getDataStore();
  // Always scoped strictly to session.rumahId (privacy isolation across households)
  const [surat, aduan, tamu] = await Promise.all([
    store.listSurat(session.rumahId),
    store.listAduan(session.rumahId),
    store.listTamu(session.rumahId),
  ]);

  return NextResponse.json({ surat, aduan, tamu });
}

export async function POST(req: NextRequest) {
  const session = await getCurrentSession("user");
  if (!session || session.mustChangeCredential) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 401 });
  }
  if (!session.rumahId) {
    return NextResponse.json(
      { error: "Akun belum terhubung ke data rumah." },
      { status: 400 }
    );
  }

  const store = getDataStore();
  const license = await store.getLicenseStatus();
  if (!isOperationalWriteAllowed(license)) {
    return NextResponse.json(
      { error: "Aplikasi sedang dalam mode baca saja." },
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
  const nowIso = new Date().toISOString();
  const { ipAddress } = getClientMeta(req);

  if (action === "create_surat") {
    const jenisSurat = String(body.jenis_surat || "").trim();
    const keperluan = String(body.keperluan || "").trim();
    if (!jenisSurat || !keperluan) {
      return NextResponse.json(
        { error: "Jenis surat dan keperluan wajib diisi." },
        { status: 400 }
      );
    }

    const rec = await store.createSurat({
      rt_id: session.rtId,
      rumah_id: session.rumahId,
      pemohon_user_id: session.userId,
      jenis_surat: jenisSurat,
      keperluan,
      nomor_surat: null,
      status: "diajukan",
      catatan_pengurus: "",
      file_hasil_id: null,
      submitted_at: nowIso,
      processed_at: null,
      processed_by: null,
    });

    await store.appendLog({
      rt_id: session.rtId,
      actor_user_id: session.userId,
      actor_role: session.role,
      action: "CREATE_SURAT",
      entity_type: "pengajuan_surat",
      entity_id: rec.id,
      summary: `Warga mengajukan surat ${rec.jenis_surat}.`,
      request_id: randomUUID(),
      ip_address: ipAddress,
    });

    return NextResponse.json({ ok: true, surat: rec }, { status: 201 });
  }

  if (action === "create_aduan") {
    const judul = String(body.judul || "").trim();
    const isi = String(body.isi || "").trim();
    if (!judul || !isi) {
      return NextResponse.json(
        { error: "Judul dan uraian aduan wajib diisi." },
        { status: 400 }
      );
    }

    const rec = await store.createAduan({
      rt_id: session.rtId,
      rumah_id: session.rumahId,
      pelapor_user_id: session.userId,
      judul,
      isi,
      status: "diterima",
      catatan_tindak_lanjut: "",
      assigned_to: null,
      submitted_at: nowIso,
      resolved_at: null,
    });

    await store.appendAduanHistory({
      rt_id: session.rtId,
      aduan_id: rec.id,
      status_sebelumnya: "",
      status_baru: "diterima",
      catatan: "Aduan diterima sistem.",
      changed_at: nowIso,
      changed_by: session.userId,
    });

    await store.appendLog({
      rt_id: session.rtId,
      actor_user_id: session.userId,
      actor_role: session.role,
      action: "CREATE_ADUAN",
      entity_type: "aduan",
      entity_id: rec.id,
      summary: `Warga mengirim aduan "${rec.judul}".`,
      request_id: randomUUID(),
      ip_address: ipAddress,
    });

    return NextResponse.json({ ok: true, aduan: rec }, { status: 201 });
  }

  if (action === "create_tamu") {
    const namaTamu = String(body.nama_tamu || "").trim();
    const tanggalKedatangan = String(body.tanggal_kedatangan || "").trim();
    if (!namaTamu || !tanggalKedatangan) {
      return NextResponse.json(
        { error: "Nama tamu dan tanggal kedatangan wajib diisi." },
        { status: 400 }
      );
    }

    const rec = await store.createTamu({
      rt_id: session.rtId,
      rumah_id: session.rumahId,
      nama_tamu: namaTamu,
      keterangan_tamu: String(body.keterangan_tamu || "").trim(),
      tanggal_kedatangan: tanggalKedatangan,
      perkiraan_selesai: String(body.perkiraan_selesai || tanggalKedatangan),
      catatan: String(body.catatan || "").trim(),
      status: "dilaporkan",
      created_by: session.userId,
      updated_by: session.userId,
    });

    await store.appendLog({
      rt_id: session.rtId,
      actor_user_id: session.userId,
      actor_role: session.role,
      action: "CREATE_TAMU",
      entity_type: "tamu",
      entity_id: rec.id,
      summary: `Warga melaporkan tamu "${rec.nama_tamu}".`,
      request_id: randomUUID(),
      ip_address: ipAddress,
    });

    return NextResponse.json({ ok: true, tamu: rec }, { status: 201 });
  }

  return NextResponse.json({ error: "Aksi tidak dikenal." }, { status: 400 });
}
