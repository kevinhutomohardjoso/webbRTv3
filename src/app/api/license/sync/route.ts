import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getAppConfig } from "@/lib/config";
import {
  calculateExtendedLicenseDates,
  deriveLicenseStatus,
  verifyConstantTimeSecret,
} from "@/lib/license";
import { claimIdempotencyKey } from "@/lib/redis";
import { getClientMeta } from "@/lib/request";
import { getDataStore } from "@/lib/store";

export async function POST(req: NextRequest) {
  const cfg = getAppConfig();
  if (!cfg.licenseSyncSecret) {
    return NextResponse.json(
      { error: "LICENSE_SYNC_SECRET belum dikonfigurasi." },
      { status: 503 }
    );
  }

  const providedSecret = req.headers.get("x-license-sync-secret") || "";
  if (!verifyConstantTimeSecret(providedSecret, cfg.licenseSyncSecret)) {
    return NextResponse.json({ error: "Tidak diizinkan." }, { status: 401 });
  }

  let body: {
    request_id?: string;
    rt_id?: string;
    action?: "activate" | "deactivate" | "extend";
    duration_months?: number;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  if (!body.request_id || !body.action) {
    return NextResponse.json(
      { error: "request_id dan action wajib diisi." },
      { status: 400 }
    );
  }

  if (body.rt_id && body.rt_id !== cfg.rtId) {
    return NextResponse.json(
      { error: "rt_id tidak cocok dengan instalasi ini." },
      { status: 403 }
    );
  }

  const claimed = await claimIdempotencyKey(`lic-sync:${body.request_id}`, 3600);
  if (!claimed) {
    return NextResponse.json(
      { error: "Permintaan sinkronisasi sudah pernah diproses." },
      { status: 409 }
    );
  }

  const store = getDataStore();
  const pengaturan = await store.getPengaturan();

  if (body.action === "deactivate") {
    await store.setPengaturan("status_manual", "nonaktif_manual", "panel_pusat");
  } else if (body.action === "activate") {
    await store.setPengaturan("status_manual", "aktif", "panel_pusat");
  } else if (body.action === "extend") {
    const dates = calculateExtendedLicenseDates({
      currentExpiredAt: pengaturan.expired_at,
      currentGraceUntil: pengaturan.grace_until,
      durationMonths: body.duration_months || 12,
    });
    await store.setPengaturan("status_manual", "aktif", "panel_pusat");
    await store.setPengaturan("expired_at", dates.expiredAt, "panel_pusat");
    await store.setPengaturan("grace_until", dates.graceUntil, "panel_pusat");
  } else {
    return NextResponse.json({ error: "Action tidak dikenal." }, { status: 400 });
  }

  const next = await store.getPengaturan();
  const status = deriveLicenseStatus({
    statusManual: next.status_manual,
    expiredAt: next.expired_at,
    graceUntil: next.grace_until,
  });

  const { ipAddress } = getClientMeta(req);
  await store.appendLog({
    rt_id: cfg.rtId,
    actor_user_id: "panel_pusat",
    actor_role: "system",
    action: "LICENSE_SYNC",
    entity_type: "lisensi_rt",
    entity_id: cfg.rtId,
    summary: `Sinkronisasi lisensi (${body.action}) -> ${status}.`,
    request_id: body.request_id || randomUUID(),
    ip_address: ipAddress,
  });

  return NextResponse.json({
    ok: true,
    rt_id: cfg.rtId,
    status,
    expired_at: next.expired_at,
    grace_until: next.grace_until,
  });
}
