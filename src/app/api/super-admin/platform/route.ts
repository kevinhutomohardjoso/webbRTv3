import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getCurrentSession } from "@/lib/auth";
import {
  calculateExtendedLicenseDates,
  deriveLicenseStatus,
} from "@/lib/license";
import { canAccessPlatformPanel } from "@/lib/rbac";
import { withDistributedLock } from "@/lib/redis";
import { getClientMeta } from "@/lib/request";
import { getDataStore } from "@/lib/store";

export async function GET() {
  const session = await getCurrentSession();
  if (!session || !canAccessPlatformPanel(session.role)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const store = getDataStore();
  const [backups, pengaturan] = await Promise.all([
    store.listBackups(),
    store.getPengaturan(),
  ]);

  return NextResponse.json({
    backups,
    license: {
      status: deriveLicenseStatus({
        statusManual: pengaturan.status_manual,
        expiredAt: pengaturan.expired_at,
        graceUntil: pengaturan.grace_until,
      }),
      statusManual: pengaturan.status_manual || "aktif",
      expiredAt: pengaturan.expired_at || "",
      graceUntil: pengaturan.grace_until || "",
    },
  });
}

export async function POST(req: NextRequest) {
  const session = await getCurrentSession();
  if (!session || !canAccessPlatformPanel(session.role)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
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
  const store = getDataStore();
  const { ipAddress } = getClientMeta(req);

  try {
    if (action === "create_backup") {
      const manifest = await withDistributedLock(`platform:${session.rtId}`, async () => {
        const b = await store.createBackup({
          actorUserId: session.userId,
          jenis: "manual",
          catatan: String(body.catatan || "Backup manual oleh Super Admin").trim(),
        });
        await store.appendLog({
          rt_id: session.rtId,
          actor_user_id: session.userId,
          actor_role: session.role,
          action: "CREATE_BACKUP",
          entity_type: "backup",
          entity_id: b.id,
          summary: `Backup manual (${b.status}): ${b.total_rows} baris data operasional.`,
          request_id: randomUUID(),
          ip_address: ipAddress,
        });
        return b;
      });
      return NextResponse.json({ ok: true, backup: manifest }, { status: 201 });
    }

    if (action === "restore_backup") {
      const backupId = String(body.backup_id || "").trim();
      const phrase = String(body.confirm_phrase || "").trim();
      if (!backupId || phrase !== "PULIHKAN") {
        return NextResponse.json(
          { error: 'ID cadangan wajib dipilih dan ketik frasa konfirmasi "PULIHKAN".' },
          { status: 400 }
        );
      }

      const res = await withDistributedLock(`platform:${session.rtId}`, async () => {
        const result = await store.restoreFromBackup({
          backupId,
          actorUserId: session.userId,
        });
        await store.appendLog({
          rt_id: session.rtId,
          actor_user_id: session.userId,
          actor_role: session.role,
          action: "RESTORE_BACKUP",
          entity_type: "backup",
          entity_id: backupId,
          summary: `Restore dari backup ${backupId}. Cadangan pra-restore: ${result.preRestoreBackup.id}.`,
          request_id: randomUUID(),
          ip_address: ipAddress,
        });
        return result;
      });

      return NextResponse.json({ ok: true, ...res });
    }

    if (action === "factory_reset") {
      const backupId = String(body.backup_id || "").trim();
      const phrase = String(body.confirm_phrase || "").trim();
      const permintaanResmi = String(body.permintaan_resmi || "").trim();

      if (phrase !== "HAPUS SEMUA DATA") {
        return NextResponse.json(
          { error: 'Frasa konfirmasi harus persis "HAPUS SEMUA DATA".' },
          { status: 400 }
        );
      }
      if (!permintaanResmi) {
        return NextResponse.json(
          { error: "Referensi permintaan resmi dari Pengurus RT wajib diisi." },
          { status: 400 }
        );
      }
      if (!backupId) {
        return NextResponse.json(
          { error: "Backup terverifikasi wajib dipilih sebelum Factory Reset." },
          { status: 400 }
        );
      }

      const res = await withDistributedLock(`platform:${session.rtId}`, async () => {
        const result = await store.factoryReset({
          actorUserId: session.userId,
          verifiedBackupId: backupId,
          permintaanResmi,
        });
        await store.appendLog({
          rt_id: session.rtId,
          actor_user_id: session.userId,
          actor_role: session.role,
          action: "FACTORY_RESET",
          entity_type: "system",
          entity_id: session.rtId,
          summary: `Factory Reset selesai (${permintaanResmi}). Backup pra-reset: ${result.preResetBackup.id}.`,
          request_id: randomUUID(),
          ip_address: ipAddress,
        });
        return result;
      });

      return NextResponse.json({ ok: true, ...res });
    }

    if (action === "update_license") {
      const mode = String(body.mode || "");
      const pengaturan = await store.getPengaturan();

      if (mode === "deactivate") {
        await store.setPengaturan("status_manual", "nonaktif_manual", session.userId);
      } else if (mode === "activate") {
        await store.setPengaturan("status_manual", "aktif", session.userId);
      } else if (mode === "extend") {
        const months = Math.max(1, Number(body.duration_months || 12));
        const dates = calculateExtendedLicenseDates({
          currentExpiredAt: pengaturan.expired_at,
          currentGraceUntil: pengaturan.grace_until,
          durationMonths: months,
        });
        await store.setPengaturan("status_manual", "aktif", session.userId);
        await store.setPengaturan("expired_at", dates.expiredAt, session.userId);
        await store.setPengaturan("grace_until", dates.graceUntil, session.userId);
      } else {
        return NextResponse.json({ error: "Mode lisensi tidak valid." }, { status: 400 });
      }

      const nextPengaturan = await store.getPengaturan();
      const status = deriveLicenseStatus({
        statusManual: nextPengaturan.status_manual,
        expiredAt: nextPengaturan.expired_at,
        graceUntil: nextPengaturan.grace_until,
      });

      await store.appendLog({
        rt_id: session.rtId,
        actor_user_id: session.userId,
        actor_role: session.role,
        action: "UPDATE_LICENSE",
        entity_type: "lisensi_rt",
        entity_id: session.rtId,
        summary: `Lisensi diubah (${mode}) -> status ${status}.`,
        request_id: randomUUID(),
        ip_address: ipAddress,
      });

      return NextResponse.json({
        ok: true,
        license: {
          status,
          statusManual: nextPengaturan.status_manual || "aktif",
          expiredAt: nextPengaturan.expired_at || "",
          graceUntil: nextPengaturan.grace_until || "",
        },
      });
    }

    return NextResponse.json({ error: "Aksi tidak dikenal." }, { status: 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gagal memproses operasi platform.";
    if (msg.startsWith("NOT_FOUND:")) {
      return NextResponse.json({ error: msg.slice("NOT_FOUND:".length) }, { status: 404 });
    }
    if (msg.startsWith("BAD_REQUEST:")) {
      return NextResponse.json({ error: msg.slice("BAD_REQUEST:".length) }, { status: 400 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
