import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getCurrentSession } from "@/lib/auth";
import { isOperationalWriteAllowed, isStaffOrSuperAdmin } from "@/lib/rbac";
import { withDistributedLock } from "@/lib/redis";
import { getClientMeta } from "@/lib/request";
import { getDataStore } from "@/lib/store";
import { formatNomorSurat } from "@/lib/surat";
import type { StatusAduan, StatusSurat, StatusTamu } from "@/lib/types";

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
  const [rumah, surat, aduan, aduanHistory, tamu] = await Promise.all([
    store.listRumah(),
    store.listSurat(),
    store.listAduan(),
    store.listAduanHistory(),
    store.listTamu(),
  ]);

  return NextResponse.json({
    rumah: rumah.map((r) => ({ id: r.id, blok_rumah: r.blok_rumah })),
    surat,
    aduan,
    aduanHistory,
    tamu,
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

  try {
    if (action === "process_surat") {
      const id = String(body.id || "");
      const status = String(body.status || "") as StatusSurat;
      const catatan = String(body.catatan_pengurus || "").trim();

      if (
        !id ||
        !["diproses", "disetujui", "ditolak", "selesai"].includes(status)
      ) {
        return NextResponse.json(
          { error: "Parameter surat tidak valid." },
          { status: 400 }
        );
      }

      if (status === "ditolak" && !catatan) {
        return NextResponse.json(
          { error: "Alasan penolakan surat wajib diisi." },
          { status: 400 }
        );
      }

      const updated = await withDistributedLock(
        `surat-counter:${session.rtId}`,
        async () => {
          const target = await store.findSuratById(id);
          if (!target) {
            throw new Error("NOT_FOUND:Pengajuan surat tidak ditemukan.");
          }

          let nomorSurat = target.nomor_surat;
          if ((status === "disetujui" || status === "selesai") && !nomorSurat) {
            const pengaturan = await store.getPengaturan();
            const currentCounter = Math.max(
              1,
              Number(pengaturan.counter_surat || "1") || 1
            );
            nomorSurat = formatNomorSurat({
              counter: currentCounter,
              jenisSurat: target.jenis_surat,
              namaRtOrId: pengaturan.nama_rt || session.rtId,
            });
            await store.setPengaturan(
              "counter_surat",
              String(currentCounter + 1),
              session.userId
            );
          }

          const nowIso = new Date().toISOString();
          const rec = await store.updateSurat(target.id, {
            status,
            nomor_surat: nomorSurat,
            catatan_pengurus: catatan || target.catatan_pengurus,
            processed_at: nowIso,
            processed_by: session.userId,
          });

          await store.appendLog({
            rt_id: session.rtId,
            actor_user_id: session.userId,
            actor_role: session.role,
            action: "PROCESS_SURAT",
            entity_type: "pengajuan_surat",
            entity_id: rec.id,
            summary: `Surat ${rec.jenis_surat} -> ${status}${rec.nomor_surat ? ` (${rec.nomor_surat})` : ""}.`,
            request_id: randomUUID(),
            ip_address: ipAddress,
          });

          return rec;
        }
      );

      return NextResponse.json({ ok: true, surat: updated });
    }

    if (action === "update_aduan") {
      const id = String(body.id || "");
      const status = String(body.status || "") as StatusAduan;
      const catatan = String(body.catatan_tindak_lanjut || "").trim();

      if (!id || !["diterima", "diproses", "selesai"].includes(status)) {
        return NextResponse.json(
          { error: "Parameter aduan tidak valid." },
          { status: 400 }
        );
      }

      const target = await store.findAduanById(id);
      if (!target) {
        return NextResponse.json(
          { error: "Aduan tidak ditemukan." },
          { status: 404 }
        );
      }

      const nowIso = new Date().toISOString();
      const updated = await store.updateAduan(target.id, {
        status,
        catatan_tindak_lanjut: catatan || target.catatan_tindak_lanjut,
        assigned_to: session.userId,
        resolved_at: status === "selesai" ? nowIso : target.resolved_at,
      });

      await store.appendAduanHistory({
        rt_id: session.rtId,
        aduan_id: target.id,
        status_sebelumnya: target.status,
        status_baru: status,
        catatan: catatan || `Status diubah menjadi ${status}.`,
        changed_at: nowIso,
        changed_by: session.userId,
      });

      await store.appendLog({
        rt_id: session.rtId,
        actor_user_id: session.userId,
        actor_role: session.role,
        action: "UPDATE_ADUAN",
        entity_type: "aduan",
        entity_id: target.id,
        summary: `Aduan "${target.judul}" -> ${status}.`,
        request_id: randomUUID(),
        ip_address: ipAddress,
      });

      return NextResponse.json({ ok: true, aduan: updated });
    }

    if (action === "update_tamu") {
      const id = String(body.id || "");
      const status = String(body.status || "ditindaklanjuti") as StatusTamu;
      if (!id || !["dilaporkan", "ditindaklanjuti"].includes(status)) {
        return NextResponse.json(
          { error: "Parameter laporan tamu tidak valid." },
          { status: 400 }
        );
      }
      const target = await store.findTamuById(id);
      if (!target) {
        return NextResponse.json(
          { error: "Laporan tamu tidak ditemukan." },
          { status: 404 }
        );
      }
      const updated = await store.updateTamu(target.id, {
        status,
        updated_by: session.userId,
      });
      await store.appendLog({
        rt_id: session.rtId,
        actor_user_id: session.userId,
        actor_role: session.role,
        action: "UPDATE_TAMU",
        entity_type: "tamu",
        entity_id: target.id,
        summary: `Laporan tamu "${target.nama_tamu}" -> ${status}.`,
        request_id: randomUUID(),
        ip_address: ipAddress,
      });
      return NextResponse.json({ ok: true, tamu: updated });
    }

    return NextResponse.json({ error: "Aksi tidak dikenal." }, { status: 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gagal memproses layanan.";
    if (msg.startsWith("NOT_FOUND:")) {
      return NextResponse.json(
        { error: msg.slice("NOT_FOUND:".length) },
        { status: 404 }
      );
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
