import { NextResponse } from "next/server";
import { getSessionDiagnostic } from "@/lib/auth";

export async function GET() {
  const { session, reason } = await getSessionDiagnostic();
  if (!session) {
    return NextResponse.json({ user: null, reason }, { status: 401 });
  }
  return NextResponse.json({ user: session });
}
