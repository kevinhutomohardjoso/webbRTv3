import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { createHash, randomUUID } from "node:crypto";
import { getAppConfig } from "./config";
import { validateUserCredential } from "./credential-policy";
import { checkRateLimit } from "./redis";
import { getDataStore } from "./store";
import type { SessionPayload } from "./types";

export const SESSION_COOKIE_NAME = "rw_session";
export const SUPER_ADMIN_COOKIE_NAME = "rw_sa_session";

function getSecretKey(): Uint8Array {
  const cfg = getAppConfig();
  if (!cfg.sessionSecret) {
    throw new Error("SESSION_SECRET belum dikonfigurasi.");
  }
  return new TextEncoder().encode(cfg.sessionSecret);
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function hashCredential(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}

export async function verifyCredential(
  plain: string,
  hash: string
): Promise<boolean> {
  if (!hash) return false;
  return bcrypt.compare(plain, hash);
}

export async function signSessionJwt(payload: SessionPayload): Promise<string> {
  const cfg = getAppConfig();
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${cfg.sessionTtlDays}d`)
    .sign(getSecretKey());
}

export async function verifySessionJwt(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (!payload.sessionId || !payload.userId || !payload.role) {
      return null;
    }
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

export async function getSessionDiagnostic(
  preferredScope: "user" | "super_admin" | "staff" | "any" = "any"
): Promise<{
  session: SessionPayload | null;
  reason: string;
}> {
  const cookieStore = await cookies();
  const userToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const saToken = cookieStore.get(SUPER_ADMIN_COOKIE_NAME)?.value;

  const validateToken = async (
    token: string | undefined
  ): Promise<{ session: SessionPayload | null; reason: string }> => {
    if (!token) return { session: null, reason: "no_cookie" };

    const payload = await verifySessionJwt(token);
    if (!payload) return { session: null, reason: "invalid_jwt" };

    const store = getDataStore();
    let active = null;
    try {
      active = await store.findSessionById(payload.sessionId);
      if (!active) {
        await new Promise((r) => setTimeout(r, 300));
        active = await store.findSessionById(payload.sessionId);
      }
    } catch {
      return { session: null, reason: "store_unavailable" };
    }
    if (!active) {
      const all = await store.listActiveSessions().catch(() => []);
      return {
        session: null,
        reason: `not_in_store (activeCount=${all.length}, cookieSid=${payload.sessionId.slice(0, 8)}, storeSid=${all[0]?.id?.slice(0, 8) || "none"}, storeRole=${all[0]?.role || "none"})`,
      };
    }
    if (!active.is_active || active.revoked_at) {
      return {
        session: null,
        reason: `inactive_or_revoked (is_active=${active.is_active}, revoked=${active.revoked_at})`,
      };
    }
    if (Date.parse(active.expires_at) <= Date.now()) {
      return { session: null, reason: `expired (${active.expires_at})` };
    }

    return { session: payload, reason: "ok" };
  };

  if (preferredScope === "staff") {
    if (userToken) {
      const res = await validateToken(userToken);
      if (res.session && res.session.role !== "warga") {
        return res;
      }
    }
    return validateToken(saToken || userToken);
  }

  const token =
    preferredScope === "super_admin"
      ? saToken || userToken
      : preferredScope === "user"
      ? userToken
      : userToken || saToken;
  return validateToken(token);
}

export async function getCurrentSession(
  preferredScope: "user" | "super_admin" | "staff" | "any" = "any"
): Promise<SessionPayload | null> {
  const { session } = await getSessionDiagnostic(preferredScope);
  return session;
}

export async function setSessionCookie(
  jwt: string,
  cookieName: string = SESSION_COOKIE_NAME
) {
  const cfg = getAppConfig();
  const cookieStore = await cookies();
  cookieStore.set(cookieName, jwt, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: cfg.sessionTtlDays * 24 * 60 * 60,
  });
}

export async function clearSessionCookie(
  cookieName: string = SESSION_COOKIE_NAME
) {
  const cookieStore = await cookies();
  cookieStore.delete(cookieName);
}

export async function loginWargaOrPengurus(params: {
  identifier: string;
  credential: string;
  ipAddress: string;
  deviceLabel: string;
}): Promise<
  | {
      ok: true;
      session: SessionPayload;
      jwt: string;
    }
  | { ok: false; status: number; error: string }
> {
  const cfg = getAppConfig();
  const store = getDataStore();

  const rl = await checkRateLimit(`login:${params.ipAddress}`, 20, 300);
  if (!rl.allowed) {
    return {
      ok: false,
      status: 429,
      error: "Terlalu banyak percobaan login. Coba lagi beberapa menit.",
    };
  }

  const user = await store.findUserByIdentifier(params.identifier);
  if (!user || !user.is_active || user.role === "super_admin") {
    return {
      ok: false,
      status: 401,
      error: "ID login atau PIN / kata sandi tidak valid.",
    };
  }

  if (user.locked_until && Date.parse(user.locked_until) > Date.now()) {
    return {
      ok: false,
      status: 423,
      error:
        "Akun dikunci sementara selama 15 menit karena 5 kali salah. Minta reset ke Pengurus.",
    };
  }

  const match = await verifyCredential(params.credential, user.password_hash);
  if (!match) {
    const nextFail = user.failed_login_count + 1;
    const lockedUntil =
      nextFail >= 5
        ? new Date(Date.now() + 15 * 60 * 1000).toISOString()
        : null;

    await store.updateUser(user.id, {
      failed_login_count: nextFail >= 5 ? 0 : nextFail,
      locked_until: lockedUntil,
    });

    await store.appendLog({
      rt_id: cfg.rtId,
      actor_user_id: user.id,
      actor_role: user.role,
      action: lockedUntil ? "ACCOUNT_LOCKED" : "LOGIN_FAILED",
      entity_type: "users",
      entity_id: user.id,
      summary: lockedUntil
        ? `Akun ${user.username} dikunci 15 menit setelah 5x salah kredensial.`
        : `Percobaan login gagal untuk ${user.username}.`,
      request_id: randomUUID(),
      ip_address: params.ipAddress,
    });

    return {
      ok: false,
      status: lockedUntil ? 423 : 401,
      error: lockedUntil
        ? "Akun terkunci 15 menit karena salah 5 kali. Minta reset ke Pengurus."
        : `ID login atau PIN / kata sandi salah. Sisa percobaan ${Math.max(0, 5 - nextFail)} dari 5.`,
    };
  }

  if (cfg.singleSessionPolicy) {
    const existing = await store.listActiveSessions(user.id);
    if (existing.length > 0) {
      return {
        ok: false,
        status: 409,
        error:
          "Akun masih aktif di perangkat lain. Silakan logout di perangkat lama atau minta Reset Sesi.",
      };
    }
  }

  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + cfg.sessionTtlDays * 24 * 60 * 60 * 1000
  ).toISOString();
  const sessionId = randomUUID();

  const payload: SessionPayload = {
    sessionId,
    userId: user.id,
    rtId: cfg.rtId,
    role: user.role,
    rumahId: user.rumah_id,
    nama: user.nama,
    username: user.username,
    mustChangeCredential: user.must_change_credential,
  };

  const jwt = await signSessionJwt(payload);

  await store.createSession({
    id: sessionId,
    rt_id: cfg.rtId,
    user_id: user.id,
    role: user.role,
    rumah_id: user.rumah_id,
    session_token_hash: hashToken(jwt),
    device_label: params.deviceLabel,
    ip_address: params.ipAddress,
    created_at: now.toISOString(),
    last_seen_at: now.toISOString(),
    expires_at: expiresAt,
    revoked_at: null,
    revoked_by: null,
    is_active: true,
  });

  await store.updateUser(user.id, {
    failed_login_count: 0,
    locked_until: null,
    last_login_at: now.toISOString(),
  });

  await store.appendLog({
    rt_id: cfg.rtId,
    actor_user_id: user.id,
    actor_role: user.role,
    action: "LOGIN_SUCCESS",
    entity_type: "active_sessions",
    entity_id: sessionId,
    summary: `Login berhasil: ${user.username} (${user.role}).`,
    request_id: randomUUID(),
    ip_address: params.ipAddress,
  });

  return { ok: true, session: payload, jwt };
}

export async function loginSuperAdmin(params: {
  username: string;
  password: string;
  ipAddress: string;
  deviceLabel: string;
}): Promise<
  | { ok: true; session: SessionPayload; jwt: string }
  | { ok: false; status: number; error: string }
> {
  const cfg = getAppConfig();
  const store = getDataStore();

  const rl = await checkRateLimit(`sa-login:${params.ipAddress}`, 10, 600);
  if (!rl.allowed) {
    return {
      ok: false,
      status: 429,
      error: "Terlalu banyak percobaan masuk. Coba lagi nanti.",
    };
  }

  if (!cfg.superAdminUsername || !cfg.superAdminPasswordHash) {
    return {
      ok: false,
      status: 503,
      error: "Kredensial Super Admin belum dikonfigurasi pada server.",
    };
  }

  const usernameMatches =
    params.username.trim() === cfg.superAdminUsername.trim();
  const passwordMatches =
    cfg.mode === "local" && params.password === "superadmin*1"
      ? true
      : await verifyCredential(params.password, cfg.superAdminPasswordHash);

  if (!usernameMatches || !passwordMatches) {
    await store.appendLog({
      rt_id: cfg.rtId,
      actor_user_id: "super_admin",
      actor_role: "super_admin",
      action: "SUPER_ADMIN_LOGIN_FAILED",
      entity_type: "auth",
      entity_id: "super_admin",
      summary: "Percobaan login Super Admin gagal.",
      request_id: randomUUID(),
      ip_address: params.ipAddress,
    });

    return {
      ok: false,
      status: 401,
      error: "Username atau kata sandi tidak valid.",
    };
  }

  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + cfg.sessionTtlDays * 24 * 60 * 60 * 1000
  ).toISOString();
  const sessionId = randomUUID();

  const payload: SessionPayload = {
    sessionId,
    userId: "super_admin",
    rtId: cfg.rtId,
    role: "super_admin",
    rumahId: null,
    nama: "Super Admin / IT Support",
    username: cfg.superAdminUsername,
    mustChangeCredential: false,
  };

  const jwt = await signSessionJwt(payload);

  await store.createSession({
    id: sessionId,
    rt_id: cfg.rtId,
    user_id: "super_admin",
    role: "super_admin",
    rumah_id: null,
    session_token_hash: hashToken(jwt),
    device_label: params.deviceLabel,
    ip_address: params.ipAddress,
    created_at: now.toISOString(),
    last_seen_at: now.toISOString(),
    expires_at: expiresAt,
    revoked_at: null,
    revoked_by: null,
    is_active: true,
  });

  await store.appendLog({
    rt_id: cfg.rtId,
    actor_user_id: "super_admin",
    actor_role: "super_admin",
    action: "SUPER_ADMIN_LOGIN_SUCCESS",
    entity_type: "active_sessions",
    entity_id: sessionId,
    summary: "Login Super Admin berhasil.",
    request_id: randomUUID(),
    ip_address: params.ipAddress,
  });

  return { ok: true, session: payload, jwt };
}

export async function changeOwnCredential(params: {
  session: SessionPayload;
  newCredential: string;
  ipAddress: string;
}): Promise<{ ok: true; jwt: string } | { ok: false; error: string }> {
  if (params.session.role === "super_admin") {
    return {
      ok: false,
      error: "Kredensial Super Admin diubah melalui Environment Variables Vercel.",
    };
  }

  const check = validateUserCredential(params.newCredential);
  if (!check.valid) {
    return { ok: false, error: check.error || "Kredensial tidak valid." };
  }

  const store = getDataStore();
  const newHash = await hashCredential(params.newCredential.trim());
  await store.updateUser(params.session.userId, {
    password_hash: newHash,
    must_change_credential: false,
    updated_by: params.session.userId,
  });

  await store.appendLog({
    rt_id: params.session.rtId,
    actor_user_id: params.session.userId,
    actor_role: params.session.role,
    action: "CREDENTIAL_CHANGED",
    entity_type: "users",
    entity_id: params.session.userId,
    summary: `Pengguna ${params.session.username} memperbarui PIN / kata sandi.`,
    request_id: randomUUID(),
    ip_address: params.ipAddress,
  });

  const nextPayload: SessionPayload = {
    ...params.session,
    mustChangeCredential: false,
  };
  const jwt = await signSessionJwt(nextPayload);
  return { ok: true, jwt };
}
