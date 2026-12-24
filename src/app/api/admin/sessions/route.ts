import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getCurrentSession, hashCredential } from "@/lib/auth";
import { validateUserCredential } from "@/lib/credential-policy";
import {
  canManagePengurusAccounts,
  canManageWargaAccounts,
  isPengurusRole,
  isStaffOrSuperAdmin,
} from "@/lib/rbac";
import { getClientMeta } from "@/lib/request";
import { getDataStore } from "@/lib/store";

export async function GET() {
  const session = await getCurrentSession();
  if (
    !session ||
    session.mustChangeCredential ||
    !isStaffOrSuperAdmin(session.role)
  ) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const store = getDataStore();
  const [sessions, users, logs] = await Promise.all([
    store.listActiveSessions(),
    store.listUsers(),
    store.listLogs(40),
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

  return NextResponse.json({
    users: safeUsers,
    sessions,
    logs,
  });
}

export async function POST(req: NextRequest) {
  const session = await getCurrentSession();
  if (
    !session ||
    session.mustChangeCredential ||
    !isStaffOrSuperAdmin(session.role)
  ) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  let body: {
    action?: "reset_session" | "unlock_user" | "reset_credential";
    targetUserId?: string;
    tempCredential?: string;
  };
  try {
    body = (await req.json()) as {
      action?: "reset_session" | "unlock_user" | "reset_credential";
      targetUserId?: string;
      tempCredential?: string;
    };
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  if (!body.action || !body.targetUserId) {
    return NextResponse.json(
      { error: "Parameter aksi dan target akun wajib diisi." },
      { status: 400 }
    );
  }

  const store = getDataStore();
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

  const { ipAddress } = getClientMeta(req);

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
}
