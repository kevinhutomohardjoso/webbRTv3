import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getCurrentSession } from "@/lib/auth";
import { parseRupiahInteger } from "@/lib/keuangan";
import { isOperationalWriteAllowed } from "@/lib/rbac";
import { claimIdempotencyKey } from "@/lib/redis";
import { getClientMeta } from "@/lib/request";
import { getDataStore } from "@/lib/store";
import type { MetodePembayaran } from "@/lib/types";

export async function GET() {
  const session = await getCurrentSession("user");
  if (!session || session.mustChangeCredential) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 401 });
  }
  if (!session.rumahId) {
    return NextResponse.json({ iuran: [], pembayaran: [] });
  }

  const store = getDataStore();
  // Always scoped strictly to session.rumahId (never exposes internal kas_rt or other houses!)
  const [iuran, pembayaran] = await Promise.all([
    store.listIuran(session.rumahId),
    store.listPembayaran(session.rumahId),
  ]);

  return NextResponse.json({ iuran, pembayaran });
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

  let body: {
    iuran_id?: string;
    nominal_bayar?: unknown;
    metode_pembayaran?: MetodePembayaran;
    tanggal_bayar?: string;
    catatan?: string;
    bukti_file_id?: string | null;
    request_id?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  const nominal = parseRupiahInteger(body.nominal_bayar);
  if (!body.iuran_id || !nominal) {
    return NextResponse.json(
      { error: "Tagihan dan nominal bilangan bulat Rupiah wajib valid." },
      { status: 400 }
    );
  }

  const iuran = await store.findIuranById(body.iuran_id);
  if (!iuran || iuran.rumah_id !== session.rumahId) {
    return NextResponse.json(
      { error: "Tagihan tidak ditemukan pada rumah Anda." },
      { status: 404 }
    );
  }

  const requestId = body.request_id || randomUUID();
  const claimed = await claimIdempotencyKey(`warga-pay:${requestId}`, 300);
  if (!claimed) {
    return NextResponse.json(
      { error: "Pengiriman duplikat terdeteksi." },
      { status: 409 }
    );
  }

  // Bukti bayar OPSIONAL (KEPUTUSAN.md #5: agar pembayaran tunai/cash tetap bisa melapor)
  // Status mulai dari "menunggu"; kas & tagihan BARU berubah setelah disetujui pengurus/super admin.
  const rec = await store.createPembayaran({
    rt_id: session.rtId,
    iuran_id: iuran.id,
    rumah_id: session.rumahId,
    nominal_bayar: nominal,
    metode_pembayaran: body.metode_pembayaran || "tunai",
    tanggal_bayar: body.tanggal_bayar || new Date().toISOString().slice(0, 10),
    kas_transaction_id: null,
    status: "menunggu",
    request_id: requestId,
    catatan: (body.catatan || "").trim(),
    bukti_file_id: body.bukti_file_id || null,
    alasan_ditolak: null,
    diperiksa_oleh: null,
    diperiksa_at: null,
    created_by: session.userId,
  });

  const { ipAddress } = getClientMeta(req);
  await store.appendLog({
    rt_id: session.rtId,
    actor_user_id: session.userId,
    actor_role: session.role,
    action: "SUBMIT_BUKTI_IURAN",
    entity_type: "pembayaran_iuran",
    entity_id: rec.id,
    summary: `Warga mengirim laporan pembayaran Rp ${nominal} (${rec.metode_pembayaran}) menunggu verifikasi.`,
    request_id: requestId,
    ip_address: ipAddress,
  });

  return NextResponse.json({ ok: true, pembayaran: rec }, { status: 201 });
}
