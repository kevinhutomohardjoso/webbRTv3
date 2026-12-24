import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { clearSessionCookie, getCurrentSession } from "@/lib/auth";
import { getClientMeta } from "@/lib/request";
import { getDataStore } from "@/lib/store";

export async function POST(req: NextRequest) {
  const session = await getCurrentSession();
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
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
