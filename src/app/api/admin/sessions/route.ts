import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getCurrentSession, hashCredential } from "@/lib/auth";
import { getAppConfig } from "@/lib/config";
import { validateUserCredential } from "@/lib/credential-policy";
import {
  canManagePengurusAccounts,
  canManageWargaAccounts,
  isPengurusRole,
  isStaffOrSuperAdmin,
} from "@/lib/rbac";
import { getClientMeta } from "@/lib/request";
import { getDataStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getCurrentSession("staff");
  if (
    !session ||
    session.mustChangeCredential ||
    !isStaffOrSuperAdmin(session.role)
  ) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  try {
    const store = getDataStore();
    const [sessions, users, logs] = await Promise.all([
      store.listActiveSessions().catch(() => []),
      store.listUsers(),
      store.listLogs(40).catch(() => []),
    ]);

    const safeUsers = users.map((u) => ({
      id: u.id,
      username: u.username,
      nama: u.nama,
      role: u.role,
      rumah_id: u.rumah_id,
      is_active: u.is_active,
      locked_until: u.locked_until,
      last_login_at: u.last_login_at,
      has_active_session: sessions.some((s) => s.user_id === u.id),
    }));

    return NextResponse.json(
      {
        users: safeUsers,
        sessions,
        logs,
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat data akun." },
      { status: 500 }
    );
  }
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

  let body: {
    action?:
      | "reset_session"
      | "unlock_user"
      | "reset_credential"
      | "create_warga_account"
      | "edit_account"
      | "toggle_active";
    targetUserId?: string;
    tempCredential?: string;
    username?: string;
    nama?: string;
    rumah_id?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  const rtId = getAppConfig().rtId;
  const store = getDataStore();
  const { ipAddress } = getClientMeta(req);

  try {
  if (body.action === "create_warga_account") {
    if (!canManageWargaAccounts(session.role)) {
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    }
    const username = String(body.username || "").trim();
    const nama = String(body.nama || "").trim();
    const rumahId = String(body.rumah_id || "").trim();
    const tempCredential = String(body.tempCredential || "").trim();

    if (!username || !nama || !rumahId) {
      return NextResponse.json(
        { error: "Rumah, ID login, dan nama wajib diisi." },
        { status: 400 }
      );
    }
    const check = validateUserCredential(tempCredential);
    if (!check.valid) {
      return NextResponse.json(
        { error: check.error || "PIN / kata sandi tidak memenuhi syarat." },
        { status: 400 }
      );
    }
    const existing = await store.findUserByIdentifier(username);
    if (existing) {
      return NextResponse.json(
        { error: `ID login "${username}" sudah terdaftar.` },
        { status: 409 }
      );
    }
    const rumah = await store.findRumahById(rumahId);
    if (!rumah) {
      return NextResponse.json(
        { error: "Data rumah tidak ditemukan." },
        { status: 404 }
      );
    }

    const passwordHash = await hashCredential(tempCredential);
    const created = await store.createUser({
      rt_id: rtId,
      username,
      nama,
      password_hash: passwordHash,
      role: "warga",
      rumah_id: rumah.id,
      must_change_credential: true,
      failed_login_count: 0,
      locked_until: null,
      is_active: true,
      last_login_at: null,
      created_by: session.userId,
      updated_by: session.userId,
    });

    const verified = await store.findUserById(created.id);
    if (!verified) {
      return NextResponse.json(
        {
          error: `Akun tertulis ke Google Sheets tetapi tidak terbaca kembali (rt_id=${rtId}). Periksa tab 'users' di Google Sheets Anda.`,
        },
        { status: 500 }
      );
    }

    await store.appendLog({
      rt_id: rtId,
      actor_user_id: session.userId,
      actor_role: session.role,
      action: "CREATE_WARGA_ACCOUNT",
      entity_type: "users",
      entity_id: created.id,
      summary: `Membuat akun login warga ${created.username} untuk Blok ${rumah.blok_rumah}.`,
      request_id: randomUUID(),
      ip_address: ipAddress,
    });

    return NextResponse.json(
      {
        ok: true,
        message: `Akun warga ${created.username} berhasil dibuat.`,
        user: {
          id: created.id,
          username: created.username,
          nama: created.nama,
          role: created.role,
          rumah_id: created.rumah_id,
          is_active: created.is_active,
          locked_until: created.locked_until,
          has_active_session: false,
        },
      },
      { status: 201 }
    );
  }

  if (!body.action || !body.targetUserId) {
    return NextResponse.json(
      { error: "Parameter aksi dan target akun wajib diisi." },
      { status: 400 }
    );
  }

  const target = await store.findUserById(body.targetUserId);
  if (!target) {
    return NextResponse.json(
      { error: "Akun tidak ditemukan." },
      { status: 404 }
    );
  }

  const isTargetPengurus = isPengurusRole(target.role);
  if (isTargetPengurus && !canManagePengurusAccounts(session.role)) {
    return NextResponse.json(
      {
        error:
          "Hanya Ketua RT atau Super Admin yang dapat mengelola akun Pengurus.",
      },
      { status: 403 }
    );
  }
  if (!isTargetPengurus && !canManageWargaAccounts(session.role)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  if (body.action === "edit_account") {
    const nextUsername = String(body.username || target.username).trim();
    const nextNama = String(body.nama || target.nama).trim();
    const nextRumahId =
      body.rumah_id !== undefined ? body.rumah_id || null : target.rumah_id;
    const nextPass = String(body.tempCredential || "").trim();

    if (!nextUsername || !nextNama) {
      return NextResponse.json(
        { error: "ID login dan nama wajib diisi." },
        { status: 400 }
      );
    }
    if (nextUsername.toLowerCase() !== target.username.toLowerCase()) {
      const dup = await store.findUserByIdentifier(nextUsername);
      if (dup && dup.id !== target.id) {
        return NextResponse.json(
          { error: `ID login "${nextUsername}" sudah digunakan.` },
          { status: 409 }
        );
      }
    }

    const patch: Parameters<typeof store.updateUser>[1] = {
      username: nextUsername,
      nama: nextNama,
      rumah_id: nextRumahId,
      updated_by: session.userId,
    };

    if (nextPass) {
      const check = validateUserCredential(nextPass);
      if (!check.valid) {
        return NextResponse.json(
          { error: check.error || "PIN / kata sandi tidak memenuhi syarat." },
          { status: 400 }
        );
      }
      patch.password_hash = await hashCredential(nextPass);
      patch.must_change_credential = true;
    }

    await store.updateUser(target.id, patch);
    await store.appendLog({
      rt_id: session.rtId,
      actor_user_id: session.userId,
      actor_role: session.role,
      action: "EDIT_ACCOUNT",
      entity_type: "users",
      entity_id: target.id,
      summary: `Mengubah akun ${nextUsername}${nextPass ? " dan reset sandi" : ""}.`,
      request_id: randomUUID(),
      ip_address: ipAddress,
    });
    return NextResponse.json({
      ok: true,
      message: `Akun ${nextUsername} berhasil diperbarui.`,
    });
  }

  if (body.action === "toggle_active") {
    const nextActive = !target.is_active;
    await store.updateUser(target.id, {
      is_active: nextActive,
      updated_by: session.userId,
    });
    if (!nextActive) {
      await store.revokeUserSessions(target.id, session.userId);
    }
    return NextResponse.json({
      ok: true,
      message: `Akun ${target.username} ${nextActive ? "diaktifkan" : "dinonaktifkan"}.`,
    });
  }

  if (body.action === "reset_session") {
    await store.revokeUserSessions(target.id, session.userId);
    await store.appendLog({
      rt_id: session.rtId,
      actor_user_id: session.userId,
      actor_role: session.role,
      action: "RESET_SESSION",
      entity_type: "users",
      entity_id: target.id,
      summary: `Reset sesi login untuk akun ${target.username}.`,
      request_id: randomUUID(),
      ip_address: ipAddress,
    });
    return NextResponse.json({
      ok: true,
      message: "Sesi direset. Pengguna dapat login ulang.",
    });
  }

  if (body.action === "unlock_user") {
    await store.updateUser(target.id, {
      failed_login_count: 0,
      locked_until: null,
      updated_by: session.userId,
    });
    await store.appendLog({
      rt_id: session.rtId,
      actor_user_id: session.userId,
      actor_role: session.role,
      action: "UNLOCK_ACCOUNT",
      entity_type: "users",
      entity_id: target.id,
      summary: `Buka kunci akun ${target.username}.`,
      request_id: randomUUID(),
      ip_address: ipAddress,
    });
    return NextResponse.json({
      ok: true,
      message: "Kunci akun berhasil dibuka.",
    });
  }

  if (body.action === "reset_credential") {
    const temp = body.tempCredential?.trim() || "";
    const check = validateUserCredential(temp);
    if (!check.valid) {
      return NextResponse.json(
        { error: check.error || "Kredensial sementara tidak valid." },
        { status: 400 }
      );
    }
    const newHash = await hashCredential(temp);
    await store.updateUser(target.id, {
      password_hash: newHash,
      must_change_credential: true,
      failed_login_count: 0,
      locked_until: null,
      updated_by: session.userId,
    });
    await store.revokeUserSessions(target.id, session.userId);
    await store.appendLog({
      rt_id: session.rtId,
      actor_user_id: session.userId,
      actor_role: session.role,
      action: "RESET_CREDENTIAL",
      entity_type: "users",
      entity_id: target.id,
      summary: `Reset PIN / kata sandi sementara untuk ${target.username}.`,
      request_id: randomUUID(),
      ip_address: ipAddress,
    });
    return NextResponse.json({
      ok: true,
      message:
        "PIN / kata sandi sementara disimpan. Pengguna wajib menggantinya saat login berikutnya.",
    });
  }

  return NextResponse.json({ error: "Aksi tidak dikenal." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat memproses akun.",
      },
      { status: 500 }
    );
  }
}
