import type {
  KasRtRecord,
  MetodePembayaran,
  StatusIuran,
  SumberDana,
} from "./types";

export function parseRupiahInteger(input: unknown): number | null {
  if (typeof input === "number") {
    if (!Number.isSafeInteger(input) || input <= 0) return null;
    return input;
  }
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!/^\d+$/.test(trimmed)) return null;
    const n = Number(trimmed);
    if (!Number.isSafeInteger(n) || n <= 0) return null;
    return n;
  }
  return null;
}

export function formatRupiah(amount: number): string {
  const safe = Math.trunc(Number.isFinite(amount) ? amount : 0);
  const abs = Math.abs(safe).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return safe < 0 ? `-Rp ${abs}` : `Rp ${abs}`;
}

export function metodeToSumberDana(metode: MetodePembayaran): SumberDana {
  return metode === "tunai" ? "tunai" : "rekening_qris";
}

export function computeStatusIuran(
  nominalTagihan: number,
  nominalTerbayar: number
): StatusIuran {
  if (nominalTerbayar <= 0) return "belum_bayar";
  if (nominalTerbayar >= nominalTagihan) return "lunas";
  return "sebagian";
}

export interface SaldoBucket {
  saldoAwal: number;
  totalPemasukan: number;
  totalPengeluaran: number;
  saldoAkhir: number;
}

export interface KasSummary {
  tunai: SaldoBucket;
  rekening_qris: SaldoBucket;
  total: SaldoBucket;
}

/**
 * Menghitung ringkasan saldo dengan aturan append-only:
 * - pemasukan menambah saldo
 * - pengeluaran mengurangi saldo
 * - pembatalan membalik efek transaksi yang ditunjuk oleh related_transaction_id
 * - koreksi dicatat sebagai penyesuaian bertanda pada deskripsi/referensi (atau dihitung melalui transaksi asal)
 */
export function computeKasSummary(
  transactions: KasRtRecord[],
  saldoAwalTunai: number,
  saldoAwalRekening: number
): KasSummary {
  const byId = new Map<string, KasRtRecord>();
  for (const tx of transactions) byId.set(tx.id, tx);

  const tunai: SaldoBucket = {
    saldoAwal: Math.trunc(saldoAwalTunai),
    totalPemasukan: 0,
    totalPengeluaran: 0,
    saldoAkhir: Math.trunc(saldoAwalTunai),
  };
  const rekening: SaldoBucket = {
    saldoAwal: Math.trunc(saldoAwalRekening),
    totalPemasukan: 0,
    totalPengeluaran: 0,
    saldoAkhir: Math.trunc(saldoAwalRekening),
  };

  for (const tx of transactions) {
    const bucket = tx.sumber_dana === "tunai" ? tunai : rekening;
    if (tx.jenis_transaksi === "pemasukan") {
      bucket.totalPemasukan += tx.nominal;
    } else if (tx.jenis_transaksi === "pengeluaran") {
      bucket.totalPengeluaran += tx.nominal;
    } else if (tx.jenis_transaksi === "pembatalan" && tx.related_transaction_id) {
      const orig = byId.get(tx.related_transaction_id);
      if (orig?.jenis_transaksi === "pemasukan") {
        bucket.totalPemasukan -= tx.nominal;
      } else if (orig?.jenis_transaksi === "pengeluaran") {
        bucket.totalPengeluaran -= tx.nominal;
      }
    } else if (tx.jenis_transaksi === "koreksi") {
      // Koreksi positif dianggap pemasukan penyesuaian; koreksi keluar memakai referensi_tipe "koreksi_keluar"
      if (tx.referensi_tipe === "koreksi_keluar") {
        bucket.totalPengeluaran += tx.nominal;
      } else {
        bucket.totalPemasukan += tx.nominal;
      }
    }
  }

  tunai.saldoAkhir = tunai.saldoAwal + tunai.totalPemasukan - tunai.totalPengeluaran;
  rekening.saldoAkhir =
    rekening.saldoAwal + rekening.totalPemasukan - rekening.totalPengeluaran;

  return {
    tunai,
    rekening_qris: rekening,
    total: {
      saldoAwal: tunai.saldoAwal + rekening.saldoAwal,
      totalPemasukan: tunai.totalPemasukan + rekening.totalPemasukan,
      totalPengeluaran: tunai.totalPengeluaran + rekening.totalPengeluaran,
      saldoAkhir: tunai.saldoAkhir + rekening.saldoAkhir,
    },
  };
}

/**
 * Format teks laporan WhatsApp tanpa emoji dan tanpa basa-basi (PRD 5.B).
 */
export function formatWaKasReport(params: {
  namaRt: string;
  periodeLabel: string;
  summary: KasSummary;
  iuranLunasCount: number;
  iuranTotalCount: number;
}): string {
  const { namaRt, periodeLabel, summary, iuranLunasCount, iuranTotalCount } = params;
  return [
    `LAPORAN KAS ${namaRt.toUpperCase()}`,
    `Periode: ${periodeLabel}`,
    ``,
    `RINGKASAN TOTAL`,
    `Saldo Awal: ${formatRupiah(summary.total.saldoAwal)}`,
    `Total Pemasukan: ${formatRupiah(summary.total.totalPemasukan)}`,
    `Total Pengeluaran: ${formatRupiah(summary.total.totalPengeluaran)}`,
    `Saldo Akhir: ${formatRupiah(summary.total.saldoAkhir)}`,
    ``,
    `RINCIAN SUMBER DANA`,
    `Tunai: ${formatRupiah(summary.tunai.saldoAkhir)} (Awal ${formatRupiah(summary.tunai.saldoAwal)}, Masuk ${formatRupiah(summary.tunai.totalPemasukan)}, Keluar ${formatRupiah(summary.tunai.totalPengeluaran)})`,
    `Rekening/QRIS: ${formatRupiah(summary.rekening_qris.saldoAkhir)} (Awal ${formatRupiah(summary.rekening_qris.saldoAwal)}, Masuk ${formatRupiah(summary.rekening_qris.totalPemasukan)}, Keluar ${formatRupiah(summary.rekening_qris.totalPengeluaran)})`,
    ``,
    `REKAP IURAN`,
    `Tagihan Lunas: ${iuranLunasCount} dari ${iuranTotalCount}`,
  ].join("\n");
}
