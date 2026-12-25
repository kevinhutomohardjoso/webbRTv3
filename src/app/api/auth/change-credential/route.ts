import { NextRequest, NextResponse } from "next/server";
import {
  changeOwnCredential,
  getCurrentSession,
  setSessionCookie,
} from "@/lib/auth";
import { getClientMeta } from "@/lib/request";

export async function POST(req: NextRequest) {
  const session = await getCurrentSession("user");
  if (!session) {
    return NextResponse.json({ error: "Sesi tidak valid." }, { status: 401 });
  }

  let body: { newCredential?: string; confirmCredential?: string };
  try {
    body = (await req.json()) as {
      newCredential?: string;
      confirmCredential?: string;
    };
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  if (!body.newCredential || body.newCredential !== body.confirmCredential) {
    return NextResponse.json(
      { error: "Konfirmasi PIN / kata sandi tidak cocok." },
      { status: 400 }
    );
  }

  const { ipAddress } = getClientMeta(req);
  const res = await changeOwnCredential({
    session,
    newCredential: body.newCredential,
    ipAddress,
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: 400 });
  }

  await setSessionCookie(res.jwt);
  return NextResponse.json({ ok: true });
}
