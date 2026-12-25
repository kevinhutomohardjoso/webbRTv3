"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import React, { useEffect, useState } from "react";
import {
  getAduanVersionKey,
  getSeenUpdates,
  getSuratVersionKey,
  markUpdateSeen,
} from "@/lib/portal-updates";
import type {
  AduanRecord,
  PengajuanSuratRecord,
  TamuRecord,
} from "@/lib/types";

type PortalLayananTab = "surat" | "aduan" | "tamu";

export function PortalLayananClient({
  initialSurat,
  initialAduan,
  initialTamu,
}: {
  initialSurat: PengajuanSuratRecord[];
  initialAduan: AduanRecord[];
  initialTamu: TamuRecord[];
}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const urlTab = searchParams.get("tab");
  const validTab = (v: string | null): PortalLayananTab =>
    v === "aduan" || v === "tamu" ? v : "surat";

  const [surat, setSurat] = useState(initialSurat);
  const [aduan, setAduan] = useState(initialAduan);
  const [tamu, setTamu] = useState(initialTamu);
  const [tab, setTab] = useState<PortalLayananTab>(() => validTab(urlTab));

  useEffect(() => {
    setTab(validTab(urlTab));
  }, [urlTab]);

  function selectTab(next: PortalLayananTab) {
    setTab(next);
    router.replace(`${pathname}?tab=${next}`, { scroll: false });
  }
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const [jenisSurat, setJenisSurat] = useState("Surat Domisili");
  const [keperluan, setKeperluan] = useState("");

  const [aJudul, setAJudul] = useState("");
  const [aIsi, setAIsi] = useState("");

  const [tNama, setTNama] = useState("");
  const [tKet, setTKet] = useState("");
  const [tMulai, setTMulai] = useState("2026-12-24");
  const [tSelesai, setTSelesai] = useState("2026-12-26");
  const [seenMap, setSeenMap] = useState<Record<string, string>>({});

  useEffect(() => {
    setSeenMap(getSeenUpdates());
  }, []);

  async function callApi(payload: Record<string, unknown>, okMsg: string) {
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/api/portal/layanan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setErr(json.error || "Gagal mengirim permintaan.");
        return false;
      }
      setMsg(okMsg);
      const reload = await fetch("/api/portal/layanan");
      if (reload.ok) {
        const d = await reload.json();
        setSurat(d.surat);
        setAduan(d.aduan);
        setTamu(d.tamu);
      }
      return true;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {(msg || err) && (
        <div
          className="rw-card"
          role="status"
          style={{
            background: err ? "var(--erb)" : "var(--okb)",
            color: err ? "var(--ert)" : "var(--okt)",
          }}
        >
          {err || msg}
        </div>
      )}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {([
          ["surat", "Pengajuan Surat"],
          ["aduan", "Aduan Saya"],
          ["tamu", "Lapor Tamu"],
        ] as const).map(([key, label]) => (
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

      {tab === "surat" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <form
            className="rw-card"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await callApi(
                { action: "create_surat", jenis_surat: jenisSurat, keperluan },
                "Pengajuan surat berhasil dikirim."
              );
              if (ok) setKeperluan("");
            }}
            style={{ display: "flex", flexDirection: "column", gap: 10 }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 600 }}>Ajukan Surat Baru</h2>
            <select value={jenisSurat} onChange={(e) => setJenisSurat(e.target.value)} style={{ minHeight: 40, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}>
              <option value="Surat Domisili">Surat Domisili</option>
              <option value="Pengantar KTP">Pengantar KTP</option>
              <option value="Pengantar KK">Pengantar KK</option>
              <option value="Pengantar SKCK">Pengantar SKCK</option>
              <option value="Keterangan Usaha">Keterangan Usaha</option>
              <option value="Keterangan Tidak Mampu">Keterangan Tidak Mampu</option>
            </select>
            <input required value={keperluan} onChange={(e) => setKeperluan(e.target.value)} placeholder="Keperluan surat" style={{ minHeight: 40, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }} />
            <div>
              <button type="submit" disabled={busy} className="rw-btn rw-btn-primary">Kirim Pengajuan</button>
            </div>
          </form>

          <section className="rw-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, gap: 8, flexWrap: "wrap" }}>
              <h2 style={{ fontSize: 18, fontWeight: 600 }}>Riwayat Surat Saya</h2>
              <span className="mu" style={{ fontSize: 12 }}>Klik baris yang bertanda pembaruan untuk menandai sudah dibaca.</span>
            </div>
            {surat.map((s) => {
              const hasUpdate = s.status !== "diajukan" || Boolean(s.catatan_pengurus);
              const vKey = getSuratVersionKey(s);
              const isUnread = hasUpdate && seenMap[`surat:${s.id}`] !== vKey;
              return (
                <div
                  key={s.id}
                  onClick={() => {
                    if (isUnread) {
                      setSeenMap(markUpdateSeen(`surat:${s.id}`, vKey));
                    }
                  }}
                  style={{
                    padding: isUnread ? "12px" : "10px 0",
                    marginTop: isUnread ? 6 : 0,
                    borderTop: isUnread ? "1px solid #00DF81" : "1px solid var(--bd2)",
                    borderRadius: isUnread ? 10 : 0,
                    border: isUnread ? "1px solid #00DF81" : undefined,
                    background: isUnread ? "var(--okb)" : undefined,
                    cursor: isUnread ? "pointer" : undefined,
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <span>{s.jenis_surat}</span>
                      {isUnread && (
                        <span className="rw-pill" style={{ background: "#00DF81", color: "#032221", fontSize: 11 }}>
                          Pembaruan Baru
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--mu)" }}>{s.keperluan}</div>
                    {s.nomor_surat && <div style={{ fontSize: 12, fontFamily: "monospace", marginTop: 4 }}>No: {s.nomor_surat}</div>}
                    {s.catatan_pengurus && <div style={{ fontSize: 12, color: "var(--okt)", marginTop: 4, fontWeight: 500 }}>Catatan Pengurus: {s.catatan_pengurus}</div>}
                  </div>
                  <span className={`rw-pill ${s.status === "selesai" || s.status === "disetujui" ? "rw-pill-ok" : s.status === "ditolak" ? "rw-pill-er" : "rw-pill-wr"}`}>{s.status}</span>
                </div>
              );
            })}
          </section>
        </div>
      )}

      {tab === "aduan" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <form
            className="rw-card"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await callApi(
                { action: "create_aduan", judul: aJudul, isi: aIsi },
                "Aduan berhasil dikirim."
              );
              if (ok) { setAJudul(""); setAIsi(""); }
            }}
            style={{ display: "flex", flexDirection: "column", gap: 10 }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 600 }}>Kirim Aduan Lingkungan</h2>
            <input required value={aJudul} onChange={(e) => setAJudul(e.target.value)} placeholder="Judul aduan" style={{ minHeight: 40, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }} />
            <textarea required value={aIsi} onChange={(e) => setAIsi(e.target.value)} rows={3} placeholder="Uraikan keluhan secara singkat" style={{ padding: 12, borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }} />
            <div>
              <button type="submit" disabled={busy} className="rw-btn rw-btn-primary">Kirim Aduan</button>
            </div>
          </form>

          <section className="rw-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, gap: 8, flexWrap: "wrap" }}>
              <h2 style={{ fontSize: 18, fontWeight: 600 }}>Aduan Rumah Saya</h2>
              <span className="mu" style={{ fontSize: 12 }}>Klik aduan yang bertanda pembaruan untuk menandai sudah dibaca.</span>
            </div>
            {aduan.map((a) => {
              const hasUpdate = a.status !== "diterima" || Boolean(a.catatan_tindak_lanjut);
              const vKey = getAduanVersionKey(a);
              const isUnread = hasUpdate && seenMap[`aduan:${a.id}`] !== vKey;
              return (
                <div
                  key={a.id}
                  onClick={() => {
                    if (isUnread) {
                      setSeenMap(markUpdateSeen(`aduan:${a.id}`, vKey));
                    }
                  }}
                  style={{
                    padding: isUnread ? "12px" : "10px 0",
                    marginTop: isUnread ? 6 : 0,
                    borderTop: isUnread ? "1px solid #00DF81" : "1px solid var(--bd2)",
                    borderRadius: isUnread ? 10 : 0,
                    border: isUnread ? "1px solid #00DF81" : undefined,
                    background: isUnread ? "var(--okb)" : undefined,
                    cursor: isUnread ? "pointer" : undefined,
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <span>{a.judul}</span>
                      {isUnread && (
                        <span className="rw-pill" style={{ background: "#00DF81", color: "#032221", fontSize: 11 }}>
                          Pembaruan Baru
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 13, color: "var(--mu)", marginTop: 2 }}>{a.isi}</div>
                    {a.catatan_tindak_lanjut && <div style={{ fontSize: 12, color: "var(--okt)", marginTop: 4, fontWeight: 500 }}>Catatan Pengurus: {a.catatan_tindak_lanjut}</div>}
                  </div>
                  <span className={`rw-pill ${a.status === "selesai" ? "rw-pill-ok" : a.status === "diproses" ? "rw-pill-wr" : "rw-pill-er"}`}>{a.status}</span>
                </div>
              );
            })}
          </section>
        </div>
      )}

      {tab === "tamu" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <form
            className="rw-card"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await callApi(
                { action: "create_tamu", nama_tamu: tNama, keterangan_tamu: tKet, tanggal_kedatangan: tMulai, perkiraan_selesai: tSelesai },
                "Laporan tamu berhasil dikirim."
              );
              if (ok) { setTNama(""); setTKet(""); }
            }}
            style={{ display: "flex", flexDirection: "column", gap: 10 }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 600 }}>Lapor Tamu Menginap</h2>
            <input required value={tNama} onChange={(e) => setTNama(e.target.value)} placeholder="Nama tamu" style={{ minHeight: 40, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }} />
            <input value={tKet} onChange={(e) => setTKet(e.target.value)} placeholder="Hubungan / keterangan" style={{ minHeight: 40, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }} />
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <label style={{ fontSize: 12 }}>Tgl Datang<input type="date" required value={tMulai} onChange={(e) => setTMulai(e.target.value)} style={{ display: "block", minHeight: 38, marginTop: 4, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }} /></label>
              <label style={{ fontSize: 12 }}>Perkiraan Selesai<input type="date" value={tSelesai} onChange={(e) => setTSelesai(e.target.value)} style={{ display: "block", minHeight: 38, marginTop: 4, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }} /></label>
            </div>
            <div>
              <button type="submit" disabled={busy} className="rw-btn rw-btn-primary">Kirim Laporan</button>
            </div>
          </form>

          <section className="rw-card">
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 10 }}>Riwayat Laporan Tamu</h2>
            {tamu.map((t) => (
              <div key={t.id} style={{ padding: "10px 0", borderTop: "1px solid var(--bd2)", display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{t.nama_tamu}</div>
                  <div style={{ fontSize: 12, color: "var(--mu)" }}>{t.keterangan_tamu || "-"} · {t.tanggal_kedatangan} s.d. {t.perkiraan_selesai}</div>
                </div>
                <span className={`rw-pill ${t.status === "ditindaklanjuti" ? "rw-pill-ok" : "rw-pill-wr"}`}>{t.status}</span>
              </div>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
