"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import React, { useEffect, useState } from "react";
import { formatRupiah, type KasSummary } from "@/lib/keuangan";
import type {
  IuranRecord,
  KasRtRecord,
  MetodePembayaran,
  PembayaranIuranRecord,
  StatusHunian,
  SumberDana,
  TarifIuranRecord,
} from "@/lib/types";
import { formatStatusHunian } from "@/lib/warga-csv";

interface KeuanganOverview {
  rumah: { id: string; blok_rumah: string; status_hunian: StatusHunian; is_active: boolean }[];
  tarif: TarifIuranRecord[];
  iuran: IuranRecord[];
  pembayaran: PembayaranIuranRecord[];
  kas: KasRtRecord[];
  summary: KasSummary;
  waReport: string;
}

type TabKey = "kas" | "iuran" | "verifikasi" | "tarif" | "laporan";

export function AdminKeuanganClient({
  initialData,
}: {
  initialData: KeuanganOverview;
}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const urlTab = searchParams.get("tab");
  const validTab = (v: string | null): TabKey =>
    v === "iuran" || v === "verifikasi" || v === "tarif" || v === "laporan" ? v : "kas";

  const [data, setData] = useState<KeuanganOverview>(initialData);
  const [tab, setTab] = useState<TabKey>(() => validTab(urlTab));

  useEffect(() => {
    setTab(validTab(urlTab));
  }, [urlTab]);

  function selectTab(next: TabKey) {
    setTab(next);
    router.replace(`${pathname}?tab=${next}`, { scroll: false });
  }
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Forms
  const [kasJenis, setKasJenis] = useState<"pemasukan" | "pengeluaran">("pemasukan");
  const [kasSumber, setKasSumber] = useState<SumberDana>("tunai");
  const [kasKategori, setKasKategori] = useState("Iuran rutin");
  const [kasNominal, setKasNominal] = useState("");
  const [kasDeskripsi, setKasDeskripsi] = useState("");

  const [genPeriode, setGenPeriode] = useState("2027-01");

  const [tarifKategori, setTarifKategori] = useState<StatusHunian>("rumah_tetap");
  const [tarifNominal, setTarifNominal] = useState("50000");
  const [tarifTgl, setTarifTgl] = useState("1");
  const [tarifMulai, setTarifMulai] = useState("2027-01");
  const [tarifAuto, setTarifAuto] = useState(true);

  const [cancelKasModal, setCancelKasModal] = useState<{ id: string; alasan: string } | null>(null);
  const [payModal, setPayModal] = useState<{
    iuranId: string;
    nominal: string;
    metode: MetodePembayaran;
  } | null>(null);
  const [rejectPayModal, setRejectPayModal] = useState<{ id: string; alasan: string } | null>(null);

  const blokById = new Map(data.rumah.map((r) => [r.id, r.blok_rumah]));
  const waitingCount = data.pembayaran.filter((p) => p.status === "menunggu").length;

  async function refresh() {
    const res = await fetch("/api/admin/keuangan");
    if (res.ok) {
      setData((await res.json()) as KeuanganOverview);
    }
  }

  async function callApi(payload: Record<string, unknown>, okMsg: string) {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const res = await fetch("/api/admin/keuangan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal memproses operasi.");
        return false;
      }
      setMessage(okMsg);
      await refresh();
      window.dispatchEvent(new Event("rw:counts-updated"));
      return true;
    } finally {
      setBusy(false);
    }
  }

  async function copyWaReport() {
    try {
      await navigator.clipboard.writeText(data.waReport);
      setMessage("Teks laporan WhatsApp berhasil disalin (tanpa emoji).");
    } catch {
      setError("Gagal menyalin otomatis. Silakan salin manual dari kotak teks.");
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {(message || error) && (
        <div
          className="rw-card"
          role="status"
          style={{
            background: error ? "var(--erb)" : "var(--okb)",
            color: error ? "var(--ert)" : "var(--okt)",
            borderColor: error ? "var(--erbd)" : "var(--bd)",
          }}
        >
          {error || message}
        </div>
      )}

      {/* Summary KPI Cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
          gap: 12,
        }}
      >
        <div className="rw-card">
          <div style={{ fontSize: 12, color: "var(--mu)" }}>Saldo Akhir Total</div>
          <div style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>
            {formatRupiah(data.summary.total.saldoAkhir)}
          </div>
          <div style={{ fontSize: 11, color: "var(--mu)", marginTop: 4 }}>
            Awal {formatRupiah(data.summary.total.saldoAwal)}
          </div>
        </div>
        <div className="rw-card">
          <div style={{ fontSize: 12, color: "var(--mu)" }}>Saldo Tunai</div>
          <div style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>
            {formatRupiah(data.summary.tunai.saldoAkhir)}
          </div>
          <div style={{ fontSize: 11, color: "var(--okt)", marginTop: 4 }}>
            +{formatRupiah(data.summary.tunai.totalPemasukan)} / -{formatRupiah(data.summary.tunai.totalPengeluaran)}
          </div>
        </div>
        <div className="rw-card">
          <div style={{ fontSize: 12, color: "var(--mu)" }}>Saldo Rekening / QRIS</div>
          <div style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>
            {formatRupiah(data.summary.rekening_qris.saldoAkhir)}
          </div>
          <div style={{ fontSize: 11, color: "var(--okt)", marginTop: 4 }}>
            +{formatRupiah(data.summary.rekening_qris.totalPemasukan)} / -{formatRupiah(data.summary.rekening_qris.totalPengeluaran)}
          </div>
        </div>
        <div className="rw-card">
          <div style={{ fontSize: 12, color: "var(--mu)" }}>Menunggu Verifikasi</div>
          <div style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>
            {waitingCount} pembayaran
          </div>
          <div style={{ fontSize: 11, color: "var(--wrt)", marginTop: 4 }}>
            Kas bertambah setelah disetujui
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {([
          ["kas", "Kas RT"],
          ["iuran", "Tagihan Iuran"],
          ["verifikasi", `Verifikasi Bayar (${waitingCount})`],
          ["tarif", "Tarif Iuran"],
          ["laporan", "Laporan & Ekspor"],
        ] as [TabKey, string][]).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`rw-btn ${tab === key ? "rw-btn-primary" : "rw-btn-outline"}`}
            style={{ minHeight: 36, padding: "0 16px", fontSize: 13 }}
            onClick={() => selectTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB: KAS RT & LAPORAN */}
      {tab === "kas" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <section className="rw-card">
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 10 }}>
              Catat Transaksi Kas (Append-Only)
            </h2>
            <form
              style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "flex-end" }}
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await callApi(
                  {
                    action: "create_kas",
                    jenis_transaksi: kasJenis,
                    sumber_dana: kasSumber,
                    kategori: kasKategori,
                    nominal: kasNominal,
                    deskripsi: kasDeskripsi,
                  },
                  "Transaksi kas berhasil dicatat."
                );
                if (ok) {
                  setKasNominal("");
                  setKasDeskripsi("");
                }
              }}
            >
              <label style={{ fontSize: 12 }}>
                Jenis
                <select
                  value={kasJenis}
                  onChange={(e) => setKasJenis(e.target.value as "pemasukan" | "pengeluaran")}
                  style={{ display: "block", minHeight: 38, marginTop: 4, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                >
                  <option value="pemasukan">Pemasukan</option>
                  <option value="pengeluaran">Pengeluaran</option>
                </select>
              </label>
              <label style={{ fontSize: 12 }}>
                Sumber Dana
                <select
                  value={kasSumber}
                  onChange={(e) => setKasSumber(e.target.value as SumberDana)}
                  style={{ display: "block", minHeight: 38, marginTop: 4, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                >
                  <option value="tunai">Tunai</option>
                  <option value="rekening_qris">Rekening / QRIS</option>
                </select>
              </label>
              <label style={{ fontSize: 12 }}>
                Kategori
                <input
                  required
                  value={kasKategori}
                  onChange={(e) => setKasKategori(e.target.value)}
                  style={{ display: "block", minHeight: 38, marginTop: 4, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                />
              </label>
              <label style={{ fontSize: 12 }}>
                Nominal (Rp bulat)
                <input
                  required
                  type="number"
                  min={1}
                  step={1}
                  value={kasNominal}
                  onChange={(e) => setKasNominal(e.target.value)}
                  placeholder="50000"
                  style={{ display: "block", minHeight: 38, marginTop: 4, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)", width: 130 }}
                />
              </label>
              <label style={{ fontSize: 12, flex: "1 1 180px" }}>
                Keterangan
                <input
                  value={kasDeskripsi}
                  onChange={(e) => setKasDeskripsi(e.target.value)}
                  style={{ display: "block", width: "100%", minHeight: 38, marginTop: 4, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                />
              </label>
              <button type="submit" disabled={busy} className="rw-btn rw-btn-primary" style={{ minHeight: 38, padding: "0 18px" }}>
                Simpan
              </button>
            </form>
          </section>

          <section id="laporan" className="rw-card">
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
              <h2 style={{ fontSize: 18, fontWeight: 600 }}>Buku Kas RT</h2>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" onClick={copyWaReport} className="rw-btn rw-btn-outline" style={{ minHeight: 34, padding: "0 14px", fontSize: 12 }}>
                  Salin Teks Laporan WA
                </button>
                <a href="/api/admin/keuangan/export?type=kas" className="rw-btn rw-btn-outline" style={{ minHeight: 34, padding: "0 14px", fontSize: 12 }}>
                  Ekspor CSV Kas
                </a>
              </div>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--bd2)", color: "var(--mu)", fontSize: 12, textAlign: "left" }}>
                    <th style={{ padding: 8 }}>Tanggal</th>
                    <th style={{ padding: 8 }}>Jenis</th>
                    <th style={{ padding: 8 }}>Sumber</th>
                    <th style={{ padding: 8 }}>Keterangan</th>
                    <th style={{ padding: 8 }}>Nominal</th>
                    <th style={{ padding: 8 }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {data.kas.map((tx) => (
                    <tr key={tx.id} style={{ borderBottom: "1px solid var(--bd2)" }}>
                      <td style={{ padding: 8, whiteSpace: "nowrap" }}>{tx.tanggal_transaksi}</td>
                      <td style={{ padding: 8 }}>
                        <span className={`rw-pill ${tx.jenis_transaksi === "pemasukan" ? "rw-pill-ok" : tx.jenis_transaksi === "pembatalan" ? "rw-pill-er" : "rw-pill-wr"}`}>
                          {tx.jenis_transaksi}
                        </span>
                      </td>
                      <td style={{ padding: 8 }}>{tx.sumber_dana === "tunai" ? "Tunai" : "Rekening/QRIS"}</td>
                      <td style={{ padding: 8 }}>{tx.kategori} — {tx.deskripsi}</td>
                      <td style={{ padding: 8, fontWeight: 600, whiteSpace: "nowrap" }}>{formatRupiah(tx.nominal)}</td>
                      <td style={{ padding: 8 }}>
                        {tx.jenis_transaksi !== "pembatalan" && (
                          <button
                            type="button"
                            disabled={busy}
                            className="rw-btn rw-btn-outline"
                            style={{ minHeight: 28, padding: "0 10px", fontSize: 11, color: "var(--ert)" }}
                            onClick={() => setCancelKasModal({ id: tx.id, alasan: "" })}
                          >
                            Batalkan
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB: TAGIHAN IURAN */}
      {tab === "iuran" && (
        <section className="rw-card">
          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 600 }}>Daftar Tagihan Iuran</h2>
              <p style={{ fontSize: 12, color: "var(--mu)" }}>Tagihan rutin dibuat otomatis tanpa duplikasi.</p>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <input
                value={genPeriode}
                onChange={(e) => setGenPeriode(e.target.value)}
                placeholder="YYYY-MM"
                style={{ minHeight: 36, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)", width: 110 }}
              />
              <button
                type="button"
                disabled={busy}
                className="rw-btn rw-btn-primary"
                style={{ minHeight: 36, padding: "0 16px", fontSize: 12 }}
                onClick={() => callApi({ action: "generate_rutin", periode: genPeriode }, `Tagihan rutin periode ${genPeriode} diproses.`)}
              >
                Buat Tagihan Otomatis
              </button>
              <a href="/api/admin/keuangan/export?type=iuran" className="rw-btn rw-btn-outline" style={{ minHeight: 36, padding: "0 14px", fontSize: 12 }}>
                Ekspor CSV
              </a>
            </div>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--bd2)", color: "var(--mu)", fontSize: 12, textAlign: "left" }}>
                  <th style={{ padding: 8 }}>Rumah</th>
                  <th style={{ padding: 8 }}>Periode</th>
                  <th style={{ padding: 8 }}>Tagihan</th>
                  <th style={{ padding: 8 }}>Terbayar</th>
                  <th style={{ padding: 8 }}>Status</th>
                  <th style={{ padding: 8 }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {data.iuran.map((i) => (
                  <tr key={i.id} style={{ borderBottom: "1px solid var(--bd2)" }}>
                    <td style={{ padding: 8, fontWeight: 600 }}>{blokById.get(i.rumah_id) || i.rumah_id}</td>
                    <td style={{ padding: 8 }}>{i.periode} ({i.jenis_iuran})</td>
                    <td style={{ padding: 8 }}>{formatRupiah(i.nominal_tagihan)}</td>
                    <td style={{ padding: 8 }}>{formatRupiah(i.nominal_terbayar)}</td>
                    <td style={{ padding: 8 }}>
                      <span className={`rw-pill ${i.status === "lunas" ? "rw-pill-ok" : i.status === "sebagian" ? "rw-pill-wr" : "rw-pill-er"}`}>
                        {i.status}
                      </span>
                    </td>
                    <td style={{ padding: 8 }}>
                      {i.status !== "lunas" && i.status !== "dibatalkan" && (
                        <button
                          type="button"
                          disabled={busy}
                          className="rw-btn rw-btn-outline"
                          style={{ minHeight: 28, padding: "0 10px", fontSize: 12 }}
                          onClick={() => {
                            const sisa = Math.max(0, i.nominal_tagihan - i.nominal_terbayar);
                            setPayModal({ iuranId: i.id, nominal: String(sisa), metode: "tunai" });
                          }}
                        >
                          Catat Bayar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB: VERIFIKASI BAYAR */}
      {tab === "verifikasi" && (
        <section className="rw-card">
          <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 12 }}>
            Verifikasi Pembayaran Warga
          </h2>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--bd2)", color: "var(--mu)", fontSize: 12, textAlign: "left" }}>
                  <th style={{ padding: 8 }}>Rumah</th>
                  <th style={{ padding: 8 }}>Tanggal</th>
                  <th style={{ padding: 8 }}>Nominal</th>
                  <th style={{ padding: 8 }}>Metode</th>
                  <th style={{ padding: 8 }}>Catatan / Bukti</th>
                  <th style={{ padding: 8 }}>Status</th>
                  <th style={{ padding: 8 }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {data.pembayaran.map((p) => (
                  <tr key={p.id} style={{ borderBottom: "1px solid var(--bd2)" }}>
                    <td style={{ padding: 8, fontWeight: 600 }}>{blokById.get(p.rumah_id) || p.rumah_id}</td>
                    <td style={{ padding: 8 }}>{p.tanggal_bayar}</td>
                    <td style={{ padding: 8 }}>{formatRupiah(p.nominal_bayar)}</td>
                    <td style={{ padding: 8 }}>{p.metode_pembayaran}</td>
                    <td style={{ padding: 8 }}>{p.catatan || "-"}</td>
                    <td style={{ padding: 8 }}>
                      <span className={`rw-pill ${p.status === "disetujui" ? "rw-pill-ok" : p.status === "menunggu" ? "rw-pill-wr" : "rw-pill-er"}`}>
                        {p.status}
                      </span>
                    </td>
                    <td style={{ padding: 8 }}>
                      {p.status === "menunggu" && (
                        <div style={{ display: "flex", gap: 6 }}>
                          <button
                            type="button"
                            disabled={busy}
                            className="rw-btn rw-btn-primary"
                            style={{ minHeight: 28, padding: "0 10px", fontSize: 12 }}
                            onClick={() => callApi({ action: "approve_pembayaran", pembayaran_id: p.id }, "Pembayaran disetujui dan masuk Kas RT.")}
                          >
                            Setujui
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            className="rw-btn rw-btn-outline"
                            style={{ minHeight: 28, padding: "0 10px", fontSize: 12, color: "var(--ert)" }}
                            onClick={() => setRejectPayModal({ id: p.id, alasan: "" })}
                          >
                            Tolak
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB: TARIF IURAN */}
      {tab === "tarif" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <section className="rw-card">
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 10 }}>
              Tambah Tarif Baru (Tidak Menimpa Tarif Lama)
            </h2>
            <form
              style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "flex-end" }}
              onSubmit={(e) => {
                e.preventDefault();
                callApi(
                  {
                    action: "create_tarif",
                    kategori_rumah: tarifKategori,
                    nominal: tarifNominal,
                    tanggal_tagih: Number(tarifTgl),
                    berlaku_mulai: tarifMulai,
                    otomatis_aktif: tarifAuto,
                  },
                  "Tarif iuran baru berhasil ditambahkan."
                );
              }}
            >
              <label style={{ fontSize: 12 }}>
                Kategori Rumah
                <select
                  value={tarifKategori}
                  onChange={(e) => setTarifKategori(e.target.value as StatusHunian)}
                  style={{ display: "block", minHeight: 38, marginTop: 4, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                >
                  <option value="rumah_tetap">Rumah tetap</option>
                  <option value="rumah_kosong">Rumah kosong</option>
                  <option value="kontrakan">Kontrakan</option>
                </select>
              </label>
              <label style={{ fontSize: 12 }}>
                Nominal (Rp)
                <input type="number" min={1} step={1} value={tarifNominal} onChange={(e) => setTarifNominal(e.target.value)} style={{ display: "block", minHeight: 38, marginTop: 4, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)", width: 120 }} />
              </label>
              <label style={{ fontSize: 12 }}>
                Tgl Tagih (1-28)
                <input type="number" min={1} max={28} value={tarifTgl} onChange={(e) => setTarifTgl(e.target.value)} style={{ display: "block", minHeight: 38, marginTop: 4, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)", width: 80 }} />
              </label>
              <label style={{ fontSize: 12 }}>
                Berlaku Mulai
                <input value={tarifMulai} onChange={(e) => setTarifMulai(e.target.value)} placeholder="YYYY-MM" style={{ display: "block", minHeight: 38, marginTop: 4, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)", width: 100 }} />
              </label>
              <label style={{ fontSize: 12, display: "flex", alignItems: "center", gap: 6, minHeight: 38 }}>
                <input type="checkbox" checked={tarifAuto} onChange={(e) => setTarifAuto(e.target.checked)} />
                Otomatis Aktif
              </label>
              <button type="submit" disabled={busy} className="rw-btn rw-btn-primary" style={{ minHeight: 38, padding: "0 18px" }}>
                Simpan Tarif
              </button>
            </form>
          </section>

          <section className="rw-card">
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 10 }}>Riwayat Tarif Iuran</h2>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--bd2)", color: "var(--mu)", fontSize: 12, textAlign: "left" }}>
                  <th style={{ padding: 8 }}>Kategori</th>
                  <th style={{ padding: 8 }}>Nominal</th>
                  <th style={{ padding: 8 }}>Tgl Tagih</th>
                  <th style={{ padding: 8 }}>Berlaku Mulai</th>
                  <th style={{ padding: 8 }}>Otomatis</th>
                </tr>
              </thead>
              <tbody>
                {data.tarif.map((t) => (
                  <tr key={t.id} style={{ borderBottom: "1px solid var(--bd2)" }}>
                    <td style={{ padding: 8 }}>{formatStatusHunian(t.kategori_rumah)}</td>
                    <td style={{ padding: 8, fontWeight: 600 }}>{formatRupiah(t.nominal)}</td>
                    <td style={{ padding: 8 }}>Tgl {t.tanggal_tagih}</td>
                    <td style={{ padding: 8 }}>{t.berlaku_mulai}</td>
                    <td style={{ padding: 8 }}>
                      <span className={`rw-pill ${t.otomatis_aktif ? "rw-pill-ok" : "rw-pill-wr"}`}>
                        {t.otomatis_aktif ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}

      {/* TAB: LAPORAN & EKSPOR */}
      {tab === "laporan" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <section id="laporan" className="rw-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 600 }}>Ekspor CSV &amp; Laporan WhatsApp</h2>
                <p className="mu" style={{ fontSize: 12, marginTop: 2 }}>
                  Unduh rekap buku kas atau tagihan iuran dalam format CSV, atau salin ringkasan teks siap kirim ke grup WhatsApp RT.
                </p>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" onClick={copyWaReport} className="rw-btn rw-btn-primary" style={{ minHeight: 36, padding: "0 14px", fontSize: 12 }}>
                  Salin Teks Laporan WA
                </button>
                <a href="/api/admin/keuangan/export?type=kas" className="rw-btn rw-btn-outline" style={{ minHeight: 36, padding: "0 14px", fontSize: 12 }}>
                  Ekspor CSV Kas
                </a>
                <a href="/api/admin/keuangan/export?type=iuran" className="rw-btn rw-btn-outline" style={{ minHeight: 36, padding: "0 14px", fontSize: 12 }}>
                  Ekspor CSV Iuran
                </a>
              </div>
            </div>
            <pre
              style={{
                background: "var(--soft)",
                border: "1px solid var(--bd2)",
                borderRadius: 12,
                padding: 14,
                fontSize: 12,
                lineHeight: 1.6,
                whiteSpace: "pre-wrap",
                fontFamily: "inherit",
              }}
            >
              {data.waReport}
            </pre>
          </section>
        </div>
      )}

      {cancelKasModal && (
        <div className="rw-login-overlay" onClick={() => setCancelKasModal(null)}>
          <form
            className="rw-card"
            style={{ width: "100%", maxWidth: 420, display: "flex", flexDirection: "column", gap: 12 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!cancelKasModal.alasan.trim()) return;
              const target = cancelKasModal;
              setCancelKasModal(null);
              await callApi(
                { action: "cancel_kas", related_transaction_id: target.id, alasan: target.alasan.trim() },
                "Transaksi dibatalkan lewat record pembalik."
              );
            }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 600 }}>Batalkan Transaksi Kas</h2>
            <p className="mu" style={{ fontSize: 12 }}>
              Membuat record pembalik (append-only) tanpa menghapus transaksi lama.
            </p>
            <input
              required
              value={cancelKasModal.alasan}
              onChange={(e) => setCancelKasModal({ ...cancelKasModal, alasan: e.target.value })}
              placeholder="Alasan pembatalan"
              style={{ minHeight: 38, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
            />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="rw-btn rw-btn-outline" onClick={() => setCancelKasModal(null)}>Batal</button>
              <button type="submit" disabled={busy} className="rw-btn" style={{ background: "var(--erb)", color: "var(--ert)" }}>Batalkan Transaksi</button>
            </div>
          </form>
        </div>
      )}

      {payModal && (
        <div className="rw-login-overlay" onClick={() => setPayModal(null)}>
          <form
            className="rw-card"
            style={{ width: "100%", maxWidth: 420, display: "flex", flexDirection: "column", gap: 12 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              const target = payModal;
              setPayModal(null);
              await callApi(
                { action: "record_pembayaran", iuran_id: target.iuranId, nominal_bayar: target.nominal, metode_pembayaran: target.metode },
                "Pembayaran dicatat dan masuk ke Kas RT."
              );
            }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 600 }}>Catat Pembayaran Iuran</h2>
            <label style={{ fontSize: 12 }}>
              Nominal (Rupiah bulat)
              <input
                required
                type="number"
                min={1}
                step={1}
                value={payModal.nominal}
                onChange={(e) => setPayModal({ ...payModal, nominal: e.target.value })}
                style={{ display: "block", width: "100%", minHeight: 38, marginTop: 4, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
              />
            </label>
            <label style={{ fontSize: 12 }}>
              Metode Pembayaran
              <select
                value={payModal.metode}
                onChange={(e) => setPayModal({ ...payModal, metode: e.target.value as MetodePembayaran })}
                style={{ display: "block", width: "100%", minHeight: 38, marginTop: 4, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
              >
                <option value="tunai">Tunai</option>
                <option value="transfer">Transfer</option>
                <option value="qris">QRIS</option>
              </select>
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="rw-btn rw-btn-outline" onClick={() => setPayModal(null)}>Batal</button>
              <button type="submit" disabled={busy} className="rw-btn rw-btn-primary">Simpan Pembayaran</button>
            </div>
          </form>
        </div>
      )}

      {rejectPayModal && (
        <div className="rw-login-overlay" onClick={() => setRejectPayModal(null)}>
          <form
            className="rw-card"
            style={{ width: "100%", maxWidth: 420, display: "flex", flexDirection: "column", gap: 12 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!rejectPayModal.alasan.trim()) return;
              const target = rejectPayModal;
              setRejectPayModal(null);
              await callApi(
                { action: "reject_pembayaran", pembayaran_id: target.id, alasan_ditolak: target.alasan.trim() },
                "Pembayaran ditolak."
              );
            }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 600 }}>Tolak Laporan Pembayaran</h2>
            <input
              required
              value={rejectPayModal.alasan}
              onChange={(e) => setRejectPayModal({ ...rejectPayModal, alasan: e.target.value })}
              placeholder="Alasan penolakan"
              style={{ minHeight: 38, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
            />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="rw-btn rw-btn-outline" onClick={() => setRejectPayModal(null)}>Batal</button>
              <button type="submit" disabled={busy} className="rw-btn" style={{ background: "var(--erb)", color: "var(--ert)" }}>Tolak Pembayaran</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
