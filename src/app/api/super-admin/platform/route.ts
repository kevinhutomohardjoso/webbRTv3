import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getCurrentSession, hashCredential } from "@/lib/auth";
import { validateUserCredential } from "@/lib/credential-policy";
import {
  calculateExtendedLicenseDates,
  deriveLicenseStatus,
} from "@/lib/license";
import { canAccessPlatformPanel, isPengurusRole } from "@/lib/rbac";
import { withDistributedLock } from "@/lib/redis";
import { getClientMeta } from "@/lib/request";
import { getDataStore } from "@/lib/store";
import type { Role } from "@/lib/types";
import { normalizeWa } from "@/lib/warga-csv";

export async function GET() {
  const session = await getCurrentSession("super_admin");
  if (!session || !canAccessPlatformPanel(session.role)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const store = getDataStore();
  const [backups, pengaturan, users] = await Promise.all([
    store.listBackups(),
    store.getPengaturan(),
    store.listUsers(),
  ]);

  const pengurus = users
    .filter((u) => isPengurusRole(u.role))
    .map((u) => ({
      id: u.id,
      username: u.username,
      nama: u.nama,
      role: u.role,
      is_active: u.is_active,
      must_change_credential: u.must_change_credential,
    }));

  return NextResponse.json({
    backups,
    pengaturan: {
      nama_rt: pengaturan.nama_rt || "",
      alamat_lingkungan: pengaturan.alamat_lingkungan || "",
      jam_layanan: pengaturan.jam_layanan || "",
      kata_sambutan: pengaturan.kata_sambutan || "",
      wa_admin_lupa_pin: pengaturan.wa_admin_lupa_pin || "",
    },
    pengurus,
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
  const session = await getCurrentSession("super_admin");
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

    if (action === "update_rt_profile") {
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
        action: "UPDATE_RT_PROFILE",
        entity_type: "pengaturan_rt",
        entity_id: session.rtId,
        summary: `Super Admin memperbarui profil RT (${namaRt || session.rtId}).`,
        request_id: randomUUID(),
        ip_address: ipAddress,
      });

      return NextResponse.json({ ok: true });
    }

    if (action === "create_pengurus") {
      const nama = String(body.nama || "").trim();
      const username = String(body.username || "").trim();
      const role = String(body.role || "ketua_rt") as Role;
      const password = String(body.password || "").trim();

      if (!nama || !username || !isPengurusRole(role)) {
        return NextResponse.json(
          { error: "Nama, username, dan jabatan pengurus wajib valid." },
          { status: 400 }
        );
      }

      const check = validateUserCredential(password);
      if (!check.valid) {
        return NextResponse.json(
          { error: check.error || "PIN / kata sandi sementara tidak memenuhi syarat." },
          { status: 400 }
        );
      }

      const existing = await store.findUserByIdentifier(username);
      if (existing) {
        return NextResponse.json(
          { error: `Username "${username}" sudah terdaftar.` },
          { status: 409 }
        );
      }

      const passwordHash = await hashCredential(password);
      const created = await store.createUser({
        rt_id: session.rtId,
        username,
        nama,
        password_hash: passwordHash,
        role,
        rumah_id: null,
        must_change_credential: true,
        failed_login_count: 0,
        locked_until: null,
        is_active: true,
        last_login_at: null,
        created_by: session.userId,
        updated_by: session.userId,
      });

      await store.appendLog({
        rt_id: session.rtId,
        actor_user_id: session.userId,
        actor_role: session.role,
        action: "CREATE_PENGURUS",
        entity_type: "users",
        entity_id: created.id,
        summary: `Menambahkan akun pengurus ${created.nama} (${created.role}).`,
        request_id: randomUUID(),
        ip_address: ipAddress,
      });

      return NextResponse.json({ ok: true, id: created.id }, { status: 201 });
    }

    if (action === "toggle_user_active") {
      const userId = String(body.user_id || "").trim();
      const target = await store.findUserById(userId);
      if (!target || target.role === "super_admin") {
        return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });
      }
      const nextActive = !target.is_active;
      await store.updateUser(target.id, {
        is_active: nextActive,
        updated_by: session.userId,
      });
      await store.appendLog({
        rt_id: session.rtId,
        actor_user_id: session.userId,
        actor_role: session.role,
        action: nextActive ? "ACTIVATE_USER" : "DEACTIVATE_USER",
        entity_type: "users",
        entity_id: target.id,
        summary: `${nextActive ? "Mengaktifkan" : "Menonaktifkan"} akun ${target.username}.`,
        request_id: randomUUID(),
        ip_address: ipAddress,
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "edit_pengurus") {
      const userId = String(body.user_id || "").trim();
      const target = await store.findUserById(userId);
      if (!target || !isPengurusRole(target.role)) {
        return NextResponse.json({ error: "Akun pengurus tidak ditemukan." }, { status: 404 });
      }
      const nama = String(body.nama || target.nama).trim();
      const username = String(body.username || target.username).trim();
      const role = String(body.role || target.role) as Role;
      const newPassword = String(body.password || "").trim();

      if (!nama || !username || !isPengurusRole(role)) {
        return NextResponse.json({ error: "Nama, username, dan jabatan wajib valid." }, { status: 400 });
      }

      if (username.toLowerCase() !== target.username.toLowerCase()) {
        const dup = await store.findUserByIdentifier(username);
        if (dup && dup.id !== target.id) {
          return NextResponse.json({ error: `Username "${username}" sudah digunakan.` }, { status: 409 });
        }
      }

      const patch: Parameters<typeof store.updateUser>[1] = {
        nama,
        username,
        role,
        updated_by: session.userId,
      };

      if (newPassword) {
        const check = validateUserCredential(newPassword);
        if (!check.valid) {
          return NextResponse.json(
            { error: check.error || "PIN / kata sandi tidak memenuhi syarat." },
            { status: 400 }
          );
        }
        patch.password_hash = await hashCredential(newPassword);
        patch.must_change_credential = true;
      }

      await store.updateUser(target.id, patch);
      await store.appendLog({
        rt_id: session.rtId,
        actor_user_id: session.userId,
        actor_role: session.role,
        action: "EDIT_PENGURUS",
        entity_type: "users",
        entity_id: target.id,
        summary: `Memperbarui akun pengurus ${nama} (${username} · ${role})${newPassword ? " + reset sandi" : ""}.`,
        request_id: randomUUID(),
        ip_address: ipAddress,
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "delete_pengurus") {
      const userId = String(body.user_id || "").trim();
      const target = await store.findUserById(userId);
      if (!target || !isPengurusRole(target.role)) {
        return NextResponse.json({ error: "Akun pengurus tidak ditemukan." }, { status: 404 });
      }
      await store.revokeUserSessions(target.id, session.userId);
      await store.deleteUser(target.id);
      await store.appendLog({
        rt_id: session.rtId,
        actor_user_id: session.userId,
        actor_role: session.role,
        action: "DELETE_PENGURUS",
        entity_type: "users",
        entity_id: target.id,
        summary: `Menghapus akun pengurus ${target.nama} (${target.username}).`,
        request_id: randomUUID(),
        ip_address: ipAddress,
      });
      return NextResponse.json({ ok: true });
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
