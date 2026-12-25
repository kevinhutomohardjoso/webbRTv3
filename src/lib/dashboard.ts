import type { IuranRecord, JadwalKegiatanRecord, KasRtRecord, RumahRecord } from "./types";

/** Build day-of-month agenda map for the current month (or target YYYY-MM) from jadwal records. */
export function buildAgendaByDay(
  jadwal: JadwalKegiatanRecord[],
  yearMonth = new Date().toISOString().slice(0, 7)
): Record<number, string> {
  const map: Record<number, string> = {};
  for (const j of jadwal) {
    if (j.status === "dibatalkan") continue;
    const tgl = j.tanggal_mulai || "";
    if (!tgl.startsWith(yearMonth)) continue;
    const day = Number(tgl.slice(8, 10));
    if (!Number.isFinite(day) || day < 1 || day > 31) continue;
    const entry = `${j.judul} (${j.lokasi})`;
    map[day] = map[day] ? `${map[day]} · ${entry}` : entry;
  }
  return map;
}

/** Build 12-month normalized (0..100) pemasukan & pengeluaran series from kas records. */
export function buildMonthlyKasSeries(kas: KasRtRecord[]): {
  seriesA: number[];
  seriesB: number[];
} {
  const now = new Date();
  const keys: string[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  const inByMonth = new Map<string, number>();
  const outByMonth = new Map<string, number>();
  for (const tx of kas) {
    const ym = (tx.tanggal_transaksi || "").slice(0, 7);
    if (tx.jenis_transaksi === "pemasukan") {
      inByMonth.set(ym, (inByMonth.get(ym) || 0) + tx.nominal);
    } else {
      outByMonth.set(ym, (outByMonth.get(ym) || 0) + tx.nominal);
    }
  }
  const rawA = keys.map((k) => inByMonth.get(k) || 0);
  const rawB = keys.map((k) => outByMonth.get(k) || 0);
  const maxVal = Math.max(1, ...rawA, ...rawB);
  return {
    seriesA: rawA.map((v) => Math.round((v / maxVal) * 100)),
    seriesB: rawB.map((v) => Math.round((v / maxVal) * 100)),
  };
}

/** Build 12-month payment compliance (0..100) series from iuran records. */
export function buildMonthlyIuranSeries(iuran: IuranRecord[]): {
  seriesA: number[];
  seriesB: number[];
} {
  const now = new Date();
  const keys: string[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  const paidByMonth = new Map<string, number>();
  const dueByMonth = new Map<string, number>();
  for (const item of iuran) {
    if (item.status === "dibatalkan") continue;
    const ym = (item.periode || "").slice(0, 7);
    paidByMonth.set(ym, (paidByMonth.get(ym) || 0) + item.nominal_terbayar);
    dueByMonth.set(ym, (dueByMonth.get(ym) || 0) + item.nominal_tagihan);
  }
  return {
    seriesA: keys.map((k) => {
      const due = dueByMonth.get(k) || 0;
      if (due <= 0) return 0;
      return Math.min(100, Math.round(((paidByMonth.get(k) || 0) / due) * 100));
    }),
    seriesB: keys.map((k) => ((dueByMonth.get(k) || 0) > 0 ? 100 : 0)),
  };
}

/** Build per-block iuran collection percentage bars from rumah & iuran records. */
export function buildBlockActivityBars(
  rumah: RumahRecord[],
  iuran: IuranRecord[]
): { label: string; percent: number; color: string }[] {
  const blockByRumah = new Map<string, string>();
  for (const r of rumah) {
    const prefix = (r.blok_rumah || "").trim().charAt(0).toUpperCase() || "?";
    blockByRumah.set(r.id, `Blok ${prefix}`);
  }

  const stats = new Map<string, { total: number; lunas: number }>();
  for (const item of iuran) {
    if (item.status === "dibatalkan") continue;
    const block = blockByRumah.get(item.rumah_id) || "Lainnya";
    const cur = stats.get(block) || { total: 0, lunas: 0 };
    cur.total += 1;
    if (item.status === "lunas") cur.lunas += 1;
    stats.set(block, cur);
  }

  if (stats.size === 0) {
    return [{ label: "Belum ada tagihan", percent: 0, color: "#AACBC4" }];
  }

  return Array.from(stats.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(0, 5)
    .map(([label, s]) => {
      const percent = Math.round((s.lunas / Math.max(1, s.total)) * 100);
      const color = percent >= 80 ? "#00DF81" : percent >= 50 ? "#2FA98C" : "#F5B73B";
      return { label, percent, color };
    });
}
