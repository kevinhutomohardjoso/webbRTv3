"use client";

import React, { useEffect, useState } from "react";
import { formatRupiah } from "@/lib/keuangan";
import {
  getPembayaranVersionKey,
  getSeenUpdates,
  markUpdateSeen,
} from "@/lib/portal-updates";
import type {
  IuranRecord,
  MetodePembayaran,
  PembayaranIuranRecord,
} from "@/lib/types";

export function PortalIuranClient({
  initialIuran,
  initialPembayaran,
}: {
  initialIuran: IuranRecord[];
  initialPembayaran: PembayaranIuranRecord[];
}) {
  const [iuran, setIuran] = useState(initialIuran);
  const [pembayaran, setPembayaran] = useState(initialPembayaran);
  const [selected, setSelected] = useState<IuranRecord | null>(null);
  const [nominal, setNominal] = useState("");
  const [metode, setMetode] = useState<MetodePembayaran>("tunai");
  const [catatan, setCatatan] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [seenMap, setSeenMap] = useState<Record<string, string>>({});

  useEffect(() => {
    setSeenMap(getSeenUpdates());
  }, []);

  async function refresh() {
    const res = await fetch("/api/portal/iuran");
    if (res.ok) {
      const json = await res.json();
      setIuran(json.iuran);
      setPembayaran(json.pembayaran);
    }
  }

  async function submitBayar(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const res = await fetch("/api/portal/iuran", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          iuran_id: selected.id,
          nominal_bayar: nominal,
          metode_pembayaran: metode,
          catatan,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal mengirim laporan pembayaran.");
        return;
      }
      setSelected(null);
      setCatatan("");
      setMessage(
        "Laporan pembayaran dikirim (status: menunggu verifikasi pengurus)."
      );
      await refresh();
    } finally {
      setBusy(false);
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
          }}
        >
          {error || message}
        </div>
      )}

      <section className="rw-card">
        <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 12 }}>
          Tagihan Rumah Saya
        </h2>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--bd2)", color: "var(--mu)", fontSize: 12, textAlign: "left" }}>
                <th style={{ padding: 8 }}>Periode</th>
                <th style={{ padding: 8 }}>Keterangan</th>
                <th style={{ padding: 8 }}>Tagihan</th>
                <th style={{ padding: 8 }}>Terbayar</th>
                <th style={{ padding: 8 }}>Status</th>
                <th style={{ padding: 8 }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {iuran.map((i) => {
                const sisa = Math.max(0, i.nominal_tagihan - i.nominal_terbayar);
                return (
                  <tr key={i.id} style={{ borderBottom: "1px solid var(--bd2)" }}>
                    <td style={{ padding: 8 }}>{i.periode}</td>
                    <td style={{ padding: 8 }}>{i.deskripsi}</td>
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
                          className="rw-btn rw-btn-primary"
                          style={{ minHeight: 30, padding: "0 12px", fontSize: 12 }}
                          onClick={() => {
                            setSelected(i);
                            setNominal(String(sisa));
                          }}
                        >
                          Lapor Bayar
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {iuran.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ padding: 14, textAlign: "center", color: "var(--mu)" }}>
                    Belum ada tagihan untuk rumah Anda.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rw-card">
        <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 12 }}>
          Riwayat Laporan Pembayaran
        </h2>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--bd2)", color: "var(--mu)", fontSize: 12, textAlign: "left" }}>
                <th style={{ padding: 8 }}>Tanggal</th>
                <th style={{ padding: 8 }}>Nominal</th>
                <th style={{ padding: 8 }}>Metode</th>
                <th style={{ padding: 8 }}>Catatan</th>
                <th style={{ padding: 8 }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {pembayaran.map((p) => {
                const hasUpdate = p.status !== "menunggu" || Boolean(p.alasan_ditolak);
                const vKey = getPembayaranVersionKey(p);
                const isUnread = hasUpdate && seenMap[`bayar:${p.id}`] !== vKey;
                return (
                <tr
                  key={p.id}
                  onClick={() => {
                    if (isUnread) {
                      setSeenMap(markUpdateSeen(`bayar:${p.id}`, vKey));
                    }
                  }}
                  style={{
                    borderBottom: "1px solid var(--bd2)",
                    background: isUnread ? "var(--okb)" : undefined,
                    cursor: isUnread ? "pointer" : undefined,
                  }}
                >
                  <td style={{ padding: 8 }}>
                    {p.tanggal_bayar}
                    {isUnread && (
                      <div>
                        <span className="rw-pill" style={{ background: "#00DF81", color: "#032221", fontSize: 10, marginTop: 2 }}>
                          Baru Diperbarui
                        </span>
                      </div>
                    )}
                  </td>
                  <td style={{ padding: 8 }}>{formatRupiah(p.nominal_bayar)}</td>
                  <td style={{ padding: 8 }}>{p.metode_pembayaran}</td>
                  <td style={{ padding: 8 }}>
                    {p.catatan || "-"}
                    {p.alasan_ditolak && (
                      <div style={{ color: "var(--ert)", fontSize: 12 }}>
                        Alasan ditolak: {p.alasan_ditolak}
                      </div>
                    )}
                  </td>
                  <td style={{ padding: 8 }}>
                    <span className={`rw-pill ${p.status === "disetujui" ? "rw-pill-ok" : p.status === "menunggu" ? "rw-pill-wr" : "rw-pill-er"}`}>
                      {p.status}
                    </span>
                  </td>
                </tr>
                );
              })}
              {pembayaran.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ padding: 14, textAlign: "center", color: "var(--mu)" }}>
                    Belum ada riwayat pembayaran.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selected && (
        <div className="rw-login-overlay" onClick={() => setSelected(null)}>
          <form
            className="rw-card"
            style={{ width: "100%", maxWidth: 440 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={submitBayar}
          >
            <h2 style={{ fontSize: 18, fontWeight: 600 }}>Lapor Pembayaran</h2>
            <p style={{ fontSize: 13, color: "var(--mu)", marginTop: 4, marginBottom: 12 }}>
              {selected.deskripsi} · Bukti bayar opsional (untuk tunai/cash cukup tulis keterangan).
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <label style={{ fontSize: 12 }}>
                Nominal (Rp bulat)
                <input
                  required
                  type="number"
                  min={1}
                  step={1}
                  value={nominal}
                  onChange={(e) => setNominal(e.target.value)}
                  style={{ width: "100%", minHeight: 40, marginTop: 4, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                />
              </label>
              <label style={{ fontSize: 12 }}>
                Metode
                <select
                  value={metode}
                  onChange={(e) => setMetode(e.target.value as MetodePembayaran)}
                  style={{ width: "100%", minHeight: 40, marginTop: 4, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                >
                  <option value="tunai">Tunai / Cash</option>
                  <option value="transfer">Transfer Bank</option>
                  <option value="qris">QRIS</option>
                </select>
              </label>
              <label style={{ fontSize: 12 }}>
                Catatan / Referensi Bukti (opsional)
                <input
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Contoh: Bayar tunai ke bendahara / link bukti"
                  style={{ width: "100%", minHeight: 40, marginTop: 4, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                />
              </label>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
              <button type="button" className="rw-btn rw-btn-outline" onClick={() => setSelected(null)}>
                Batal
              </button>
              <button type="submit" disabled={busy} className="rw-btn rw-btn-primary">
                Kirim Laporan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
