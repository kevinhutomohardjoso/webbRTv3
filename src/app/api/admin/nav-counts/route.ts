import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { isStaffOrSuperAdmin } from "@/lib/rbac";
import { getDataStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getCurrentSession("staff");
  if (!session || !isStaffOrSuperAdmin(session.role)) {
    return NextResponse.json({ counts: {} }, { status: 403 });
  }

  const store = getDataStore();
  const [surat, aduan, tamu, pembayaran, users] = await Promise.all([
    store.listSurat().catch(() => []),
    store.listAduan().catch(() => []),
    store.listTamu().catch(() => []),
    store.listPembayaran().catch(() => []),
    store.listUsers().catch(() => []),
  ]);

  const now = Date.now();
  const suratPending = surat.filter(
    (s) => s.status === "diajukan" || s.status === "diproses"
  ).length;
  const aduanPending = aduan.filter((a) => a.status !== "selesai").length;
  const tamuPending = tamu.filter((t) => t.status === "dilaporkan").length;
  const pembayaranPending = pembayaran.filter(
    (p) => p.status === "menunggu"
  ).length;
  const lockedUsers = users.filter(
    (u) => u.locked_until && Date.parse(u.locked_until) > now
  ).length;

  const counts: Record<string, number> = {};
  if (suratPending > 0) counts["/admin/layanan?tab=surat"] = suratPending;
  if (aduanPending > 0) counts["/admin/layanan?tab=aduan"] = aduanPending;
  if (tamuPending > 0) counts["/admin/layanan?tab=tamu"] = tamuPending;
  if (pembayaranPending > 0)
    counts["/admin/keuangan?tab=kas"] = pembayaranPending;
  if (lockedUsers > 0) counts["/admin?tab=akun"] = lockedUsers;

  return NextResponse.json(
    { counts },
    { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
  );
}
