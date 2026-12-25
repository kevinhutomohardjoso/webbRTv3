const STORAGE_KEY = "rw-seen-updates-v1";

export interface PortalUpdateItem {
  id: string;
  href: string;
  versionKey: string;
}

export function getSuratVersionKey(s: {
  status: string;
  processed_at?: string | null;
  catatan_pengurus?: string | null;
  nomor_surat?: string | null;
}): string {
  return `${s.status}|${s.processed_at || ""}|${s.catatan_pengurus || ""}|${s.nomor_surat || ""}`;
}

export function getAduanVersionKey(a: {
  status: string;
  updated_at?: string | null;
  catatan_tindak_lanjut?: string | null;
}): string {
  return `${a.status}|${a.updated_at || ""}|${a.catatan_tindak_lanjut || ""}`;
}

export function getPembayaranVersionKey(p: {
  status: string;
  verified_at?: string | null;
  alasan_ditolak?: string | null;
}): string {
  return `${p.status}|${p.verified_at || ""}|${p.alasan_ditolak || ""}`;
}

export function getSeenUpdates(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function markUpdateSeen(id: string, versionKey: string): Record<string, string> {
  const current = getSeenUpdates();
  const next = { ...current, [id]: versionKey };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("rw:counts-updated"));
  }
  return next;
}
