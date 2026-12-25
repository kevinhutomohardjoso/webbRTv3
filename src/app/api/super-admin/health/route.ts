import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { getAppConfig } from "@/lib/config";
import { checkGoogleHealth } from "@/lib/google";
import { canAccessPlatformPanel } from "@/lib/rbac";
import { getDataStore } from "@/lib/store";

export async function GET() {
  const session = await getCurrentSession("super_admin");
  if (!session || !canAccessPlatformPanel(session.role)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const cfg = getAppConfig();
  const store = getDataStore();
  const [googleHealth, licenseStatus, pengaturan] = await Promise.all([
    checkGoogleHealth(),
    store.getLicenseStatus(),
    store.getPengaturan(),
  ]);

  return NextResponse.json({
    rtId: cfg.rtId,
    mode: cfg.mode,
    licenseStatus,
    redisConfigured: Boolean(cfg.upstashUrl && cfg.upstashToken),
    googleHealth,
    namaRt: pengaturan.nama_rt || cfg.rtId,
    schemaVersion: pengaturan.schema_version || "1.0.0",
  });
}
