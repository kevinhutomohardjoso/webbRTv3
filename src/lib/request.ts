import type { NextRequest } from "next/server";

export function getClientMeta(req: NextRequest) {
  const forwarded = req.headers.get("x-forwarded-for");
  const ipAddress = forwarded ? forwarded.split(",")[0].trim() : "127.0.0.1";
  const ua = req.headers.get("user-agent") || "Browser";
  const deviceLabel = ua.slice(0, 80);
  return { ipAddress, deviceLabel };
}
