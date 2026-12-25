import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import {
  SESSION_COOKIE_NAME,
  SUPER_ADMIN_COOKIE_NAME,
  clearSessionCookie,
  getCurrentSession,
} from "@/lib/auth";
import { getClientMeta } from "@/lib/request";
import { getDataStore } from "@/lib/store";

export async function POST(req: NextRequest) {
  const referer = req.headers.get("referer") || "";
  const isSuperAdminOrigin = referer.includes("/super-admin");
  const scope = isSuperAdminOrigin ? "super_admin" : "user";
  const cookieName = isSuperAdminOrigin
    ? SUPER_ADMIN_COOKIE_NAME
    : SESSION_COOKIE_NAME;

  const session = await getCurrentSession(scope);
  if (session) {
    const store = getDataStore();
    const { ipAddress } = getClientMeta(req);
    await store.revokeSession(session.sessionId, session.userId);
    await store.appendLog({
      rt_id: session.rtId,
      actor_user_id: session.userId,
      actor_role: session.role,
      action: "LOGOUT",
      entity_type: "active_sessions",
      entity_id: session.sessionId,
      summary: `Logout: ${session.username}.`,
      request_id: randomUUID(),
      ip_address: ipAddress,
    });
  }
  await clearSessionCookie(cookieName);
  return NextResponse.json({ ok: true });
}
