import type { LicenseStatus } from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;
export const DEFAULT_GRACE_DAYS = 14;

/**
 * Menghitung expired_at & grace_until baru saat perpanjangan lisensi (PRD 9.5):
 * - Jika masih aktif atau dalam masa tenggang: dihitung dari expired_at lama.
 * - Jika sudah melewati masa tenggang: dihitung dari tanggal pembayaran (now).
 */
export function calculateExtendedLicenseDates(params: {
  currentExpiredAt?: string;
  currentGraceUntil?: string;
  durationMonths: number;
  graceDays?: number;
  now?: Date;
}): { expiredAt: string; graceUntil: string } {
  const now = params.now || new Date();
  const graceDays = params.graceDays ?? DEFAULT_GRACE_DAYS;
  const oldExp = params.currentExpiredAt ? Date.parse(params.currentExpiredAt) : NaN;
  const oldGrace = params.currentGraceUntil
    ? Date.parse(params.currentGraceUntil)
    : Number.isFinite(oldExp)
    ? oldExp + graceDays * DAY_MS
    : NaN;

  const baseMs =
    Number.isFinite(oldExp) && Number.isFinite(oldGrace) && now.getTime() <= oldGrace
      ? oldExp
      : now.getTime();

  const nextExp = new Date(baseMs);
  nextExp.setMonth(nextExp.getMonth() + Math.max(1, Math.trunc(params.durationMonths)));

  const nextGrace = new Date(nextExp.getTime() + graceDays * DAY_MS);
  return {
    expiredAt: nextExp.toISOString(),
    graceUntil: nextGrace.toISOString(),
  };
}

export function deriveLicenseStatus(params: {
  statusManual?: string;
  expiredAt?: string;
  graceUntil?: string;
  now?: Date;
}): LicenseStatus {
  if (params.statusManual === "nonaktif_manual") return "nonaktif_manual";
  const nowMs = (params.now || new Date()).getTime();
  const exp = params.expiredAt ? Date.parse(params.expiredAt) : Infinity;
  const grace = params.graceUntil ? Date.parse(params.graceUntil) : Infinity;
  if (nowMs <= exp) return "aktif";
  if (nowMs <= grace) return "tenggang";
  return "auto_nonaktif";
}

export function verifyConstantTimeSecret(
  provided: string,
  expected: string
): boolean {
  if (!expected || !provided) return false;
  if (provided.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < provided.length; i++) {
    diff |= provided.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}
