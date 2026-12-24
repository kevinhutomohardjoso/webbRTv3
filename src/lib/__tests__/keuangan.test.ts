import { describe, expect, it } from "vitest";
import {
  computeKasSummary,
  computeStatusIuran,
  formatRupiah,
  formatWaKasReport,
  metodeToSumberDana,
  parseRupiahInteger,
} from "../keuangan";
import type { KasRtRecord } from "../types";

describe("Aturan Integer Rupiah & Status Iuran", () => {
  it("hanya menerima integer Rupiah positif", () => {
    expect(parseRupiahInteger(50000)).toBe(50000);
    expect(parseRupiahInteger("75000")).toBe(75000);
    expect(parseRupiahInteger(50000.5)).toBeNull();
    expect(parseRupiahInteger("50000.5")).toBeNull();
    expect(parseRupiahInteger(0)).toBeNull();
    expect(parseRupiahInteger(-1000)).toBeNull();
    expect(parseRupiahInteger("abc")).toBeNull();
  });

  it("memformat Rupiah dengan pemisah ribuan titik", () => {
    expect(formatRupiah(2500000)).toBe("Rp 2.500.000");
    expect(formatRupiah(-50000)).toBe("-Rp 50.000");
  });

  it("menentukan status iuran dan sumber dana dengan benar", () => {
    expect(computeStatusIuran(50000, 0)).toBe("belum_bayar");
    expect(computeStatusIuran(50000, 25000)).toBe("sebagian");
    expect(computeStatusIuran(50000, 50000)).toBe("lunas");
    expect(computeStatusIuran(50000, 60000)).toBe("lunas");
    expect(metodeToSumberDana("tunai")).toBe("tunai");
    expect(metodeToSumberDana("qris")).toBe("rekening_qris");
    expect(metodeToSumberDana("transfer")).toBe("rekening_qris");
  });
});

describe("Rekonsiliasi Kas Append-Only & Laporan WA", () => {
  const sampleKas: KasRtRecord[] = [
    {
      id: "k1",
      rt_id: "rt-05",
      tanggal_transaksi: "2026-12-01",
      jenis_transaksi: "pemasukan",
      kategori: "Iuran",
      deskripsi: "Blok A-12",
      nominal: 100000,
      sumber_dana: "tunai",
      referensi_tipe: "pembayaran_iuran",
      referensi_id: "p1",
      related_transaction_id: null,
      request_id: "r1",
      status: "aktif",
      created_at: "2026-12-01T00:00:00Z",
      created_by: "u1",
    },
    {
      id: "k2",
      rt_id: "rt-05",
      tanggal_transaksi: "2026-12-02",
      jenis_transaksi: "pengeluaran",
      kategori: "Kebersihan",
      deskripsi: "Salah input nominal",
      nominal: 50000,
      sumber_dana: "rekening_qris",
      referensi_tipe: "manual",
      referensi_id: "m1",
      related_transaction_id: null,
      request_id: "r2",
      status: "aktif",
      created_at: "2026-12-02T00:00:00Z",
      created_by: "u1",
    },
    {
      id: "k3",
      rt_id: "rt-05",
      tanggal_transaksi: "2026-12-03",
      jenis_transaksi: "pembatalan",
      kategori: "Pembatalan: Kebersihan",
      deskripsi: "Reversal k2",
      nominal: 50000,
      sumber_dana: "rekening_qris",
      referensi_tipe: "pembatalan",
      referensi_id: "k2",
      related_transaction_id: "k2",
      request_id: "r3",
      status: "aktif",
      created_at: "2026-12-03T00:00:00Z",
      created_by: "u1",
    },
  ];

  it("menghitung saldo Tunai, Rekening/QRIS, dan pembatalan append-only secara akurat", () => {
    const sum = computeKasSummary(sampleKas, 200000, 500000);
    expect(sum.tunai.saldoAkhir).toBe(300000);
    expect(sum.rekening_qris.totalPengeluaran).toBe(0);
    expect(sum.rekening_qris.saldoAkhir).toBe(500000);
    expect(sum.total.saldoAkhir).toBe(800000);
  });

  it("membuat teks laporan WA tanpa emoji", () => {
    const sum = computeKasSummary(sampleKas, 200000, 500000);
    const text = formatWaKasReport({
      namaRt: "RT 05",
      periodeLabel: "Des 2026",
      summary: sum,
      iuranLunasCount: 8,
      iuranTotalCount: 10,
    });
    expect(text).toContain("LAPORAN KAS RT 05");
    expect(text).toContain("Saldo Akhir: Rp 800.000");
    expect(text).toContain("Tagihan Lunas: 8 dari 10");
    // Ensure no emoji symbols
    expect(/\p{Extended_Pictographic}/u.test(text)).toBe(false);
  });
});
