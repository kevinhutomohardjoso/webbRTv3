"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import React, { useEffect, useState } from "react";
import { formatRupiah } from "@/lib/keuangan";
import type {
  AsetRecord,
  JenisAset,
  NotulensiRecord,
  StatusPengumuman,
  StokMutasiRecord,
  SumberDana,
  TataTertibRecord,
} from "@/lib/types";

interface AsetDokumenPayload {
  aset: AsetRecord[];
  mutasi: StokMutasiRecord[];
  tataTertib: TataTertibRecord[];
  notulensi: NotulensiRecord[];
}

type AsetTab = "aset" | "mutasi" | "tata" | "notu";

export function AdminAsetClient({
  initialData,
}: {
  initialData: AsetDokumenPayload;
}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const urlTab = searchParams.get("tab");
  const validTab = (v: string | null): AsetTab =>
    v === "mutasi" || v === "tata" || v === "notu" ? v : "aset";

  const [data, setData] = useState(initialData);
  const [tab, setTab] = useState<AsetTab>(() => validTab(urlTab));

  useEffect(() => {
    setTab(validTab(urlTab));
  }, [urlTab]);

  function selectTab(next: AsetTab) {
    setTab(next);
    router.replace(`${pathname}?tab=${next}`, { scroll: false });
  }
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  // Forms
  const [nama, setNama] = useState("");
  const [jenis, setJenis] = useState<JenisAset>("inventaris_pinjaman");
  const [satuan, setSatuan] = useState("unit");
  const [jumlah, setJumlah] = useState("1");
  const [isBeli, setIsBeli] = useState(false);
  const [harga, setHarga] = useState("");
  const [sumber, setSumber] = useState<SumberDana>("tunai");

  const [ttJudul, setTtJudul] = useState("");
  const [ttIsi, setTtIsi] = useState("");
  const [ntJudul, setNtJudul] = useState("");
  const [ntTgl, setNtTgl] = useState("2026-12-23");
  const [ntIsi, setNtIsi] = useState("");
  const [mutasiModal, setMutasiModal] = useState<{
    asetId: string;
    nama: string;
    jenisMutasi: "peminjaman" | "pemakaian" | "pengembalian" | "pembelian";
    jumlah: string;
    totalHarga: string;
    sumberDana: SumberDana;
  } | null>(null);

  const asetById = new Map(data.aset.map((a) => [a.id, a.nama_aset]));

  async function callApi(payload: Record<string, unknown>, okMsg: string) {
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/api/admin/aset-dokumen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setErr(json.error || "Gagal menyimpan data.");
        return false;
      }
      setMsg(okMsg);
      const reload = await fetch("/api/admin/aset-dokumen");
      if (reload.ok) setData(await reload.json());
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
          ["aset", `Aset & Stok (${data.aset.length})`],
          ["mutasi", `Riwayat Mutasi (${data.mutasi.length})`],
          ["tata", `Tata Tertib (${data.tataTertib.length})`],
          ["notu", `Notulensi (${data.notulensi.length})`],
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

      {tab === "aset" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <form
            className="rw-card"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await callApi(
                {
                  action: "create_aset",
                  nama_aset: nama,
                  jenis_aset: jenis,
                  satuan,
                  jumlah_awal: Number(jumlah),
                  catat_pembelian_kas: isBeli,
                  total_harga: isBeli ? harga : 0,
                  sumber_dana: sumber,
                },
                isBeli
                  ? "Aset/stok baru dicatat & pengeluaran masuk ke Kas RT."
                  : "Stok awal dicatat tanpa mengurangi saldo kas."
              );
              if (ok) { setNama(""); setHarga(""); }
            }}
            style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "flex-end" }}
          >
            <input required value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Nama aset / barang" style={{ flex: "1 1 200px", minHeight: 38, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }} />
            <select value={jenis} onChange={(e) => setJenis(e.target.value as JenisAset)} style={{ minHeight: 38, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}>
              <option value="inventaris_pinjaman">Inventaris Pinjaman</option>
              <option value="habis_pakai">Habis Pakai / Stok</option>
            </select>
            <input required type="number" min={0} step={1} value={jumlah} onChange={(e) => setJumlah(e.target.value)} style={{ minHeight: 38, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)", width: 80 }} />
            <input value={satuan} onChange={(e) => setSatuan(e.target.value)} placeholder="Satuan" style={{ minHeight: 38, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)", width: 90 }} />
            <label style={{ fontSize: 12, display: "flex", alignItems: "center", gap: 6, minHeight: 38 }}>
              <input type="checkbox" checked={isBeli} onChange={(e) => setIsBeli(e.target.checked)} />
              Catat ke Kas
            </label>
            {isBeli && (
              <>
                <input required type="number" min={1} step={1} value={harga} onChange={(e) => setHarga(e.target.value)} placeholder="Total Rp" style={{ minHeight: 38, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)", width: 120 }} />
                <select value={sumber} onChange={(e) => setSumber(e.target.value as SumberDana)} style={{ minHeight: 38, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}>
                  <option value="tunai">Tunai</option>
                  <option value="rekening_qris">Rekening/QRIS</option>
                </select>
              </>
            )}
            <button type="submit" disabled={busy} className="rw-btn rw-btn-primary" style={{ minHeight: 38, padding: "0 18px" }}>Tambah</button>
          </form>

          <section className="rw-card">
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 10 }}>Daftar Aset &amp; Stok</h2>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--bd2)", color: "var(--mu)", fontSize: 12, textAlign: "left" }}>
                    <th style={{ padding: 8 }}>Nama</th>
                    <th style={{ padding: 8 }}>Jenis</th>
                    <th style={{ padding: 8 }}>Stok</th>
                    <th style={{ padding: 8 }}>Kas Ref</th>
                    <th style={{ padding: 8 }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {data.aset.map((a) => (
                    <tr key={a.id} style={{ borderBottom: "1px solid var(--bd2)" }}>
                      <td style={{ padding: 8, fontWeight: 600 }}>{a.nama_aset}</td>
                      <td style={{ padding: 8 }}>
                        <span className={`rw-pill ${a.jenis_aset === "inventaris_pinjaman" ? "rw-pill-ok" : "rw-pill-wr"}`}>
                          {a.jenis_aset === "inventaris_pinjaman" ? "Pinjaman" : "Habis Pakai"}
                        </span>
                      </td>
                      <td style={{ padding: 8 }}>{a.jumlah_tersedia} {a.satuan}</td>
                      <td style={{ padding: 8, fontSize: 12, fontFamily: "monospace" }}>
                        {a.kas_transaction_id ? a.kas_transaction_id.slice(0, 8) : "Stok awal"}
                      </td>
                      <td style={{ padding: 8 }}>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <button type="button" disabled={busy} className="rw-btn rw-btn-outline" style={{ minHeight: 28, padding: "0 10px", fontSize: 12 }} onClick={() => setMutasiModal({
                            asetId: a.id,
                            nama: a.nama_aset,
                            jenisMutasi: a.jenis_aset === "inventaris_pinjaman" ? "peminjaman" : "pemakaian",
                            jumlah: "1",
                            totalHarga: "",
                            sumberDana: "tunai",
                          })}>
                            {a.jenis_aset === "inventaris_pinjaman" ? "Pinjam" : "Pakai"}
                          </button>
                          {a.jenis_aset === "inventaris_pinjaman" && (
                            <button type="button" disabled={busy} className="rw-btn rw-btn-outline" style={{ minHeight: 28, padding: "0 10px", fontSize: 12 }} onClick={() => setMutasiModal({
                              asetId: a.id,
                              nama: a.nama_aset,
                              jenisMutasi: "pengembalian",
                              jumlah: "1",
                              totalHarga: "",
                              sumberDana: "tunai",
                            })}>
                              Kembali
                            </button>
                          )}
                          <button type="button" disabled={busy} className="rw-btn rw-btn-primary" style={{ minHeight: 28, padding: "0 10px", fontSize: 12 }} onClick={() => setMutasiModal({
                            asetId: a.id,
                            nama: a.nama_aset,
                            jenisMutasi: "pembelian",
                            jumlah: "1",
                            totalHarga: "50000",
                            sumberDana: "tunai",
                          })}>
                            Beli
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === "mutasi" && (
        <section className="rw-card">
          <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 10 }}>Riwayat Mutasi Stok</h2>
          {data.mutasi.map((m) => (
            <div key={m.id} style={{ padding: "10px 0", borderTop: "1px solid var(--bd2)", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
              <div>
                <div style={{ fontWeight: 600 }}>{asetById.get(m.aset_id) || m.aset_id} · {m.jenis_mutasi}</div>
                <div style={{ fontSize: 12, color: "var(--mu)" }}>{m.catatan || "-"} {m.kas_transaction_id ? `(Kas: ${m.kas_transaction_id.slice(0, 8)})` : ""}</div>
              </div>
              <span className={`rw-pill ${m.arah === "masuk" ? "rw-pill-ok" : "rw-pill-wr"}`}>
                {m.arah === "masuk" ? "+" : "-"}{m.jumlah}
              </span>
            </div>
          ))}
        </section>
      )}

      {tab === "tata" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <form className="rw-card" onSubmit={async (e) => {
            e.preventDefault();
            const ok = await callApi({ action: "create_tata_tertib", judul: ttJudul, isi: ttIsi, status: "terbit" }, "Tata tertib ditambahkan.");
            if (ok) { setTtJudul(""); setTtIsi(""); }
          }} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <h2 style={{ fontSize: 18, fontWeight: 600 }}>Tambah Tata Tertib</h2>
            <input required value={ttJudul} onChange={(e) => setTtJudul(e.target.value)} placeholder="Judul aturan" style={{ minHeight: 40, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }} />
            <textarea required value={ttIsi} onChange={(e) => setTtIsi(e.target.value)} rows={3} placeholder="Isi tata tertib" style={{ padding: 12, borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }} />
            <div><button type="submit" disabled={busy} className="rw-btn rw-btn-primary">Simpan Tata Tertib</button></div>
          </form>

          <section className="rw-card">
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 10 }}>Daftar Tata Tertib</h2>
            {data.tataTertib.map((t) => (
              <div key={t.id} style={{ padding: "10px 0", borderTop: "1px solid var(--bd2)", display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                <div style={{ flex: "1 1 280px" }}>
                  <div style={{ fontWeight: 600 }}>{t.judul} <span className={`rw-pill ${t.status === "terbit" ? "rw-pill-ok" : "rw-pill-wr"}`} style={{ marginLeft: 6 }}>{t.status}</span></div>
                  <div style={{ fontSize: 13, color: "var(--mu)", marginTop: 4 }}>{t.isi}</div>
                </div>
                <button type="button" disabled={busy} className="rw-btn rw-btn-outline" style={{ minHeight: 30, padding: "0 12px", fontSize: 12 }} onClick={() => {
                  const next: StatusPengumuman = t.status === "terbit" ? "arsip" : "terbit";
                  callApi({ action: "set_tata_tertib_status", id: t.id, status: next }, `Status diubah ke ${next}.`);
                }}>
                  {t.status === "terbit" ? "Arsipkan" : "Terbitkan"}
                </button>
              </div>
            ))}
          </section>
        </div>
      )}

      {tab === "notu" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <form className="rw-card" onSubmit={async (e) => {
            e.preventDefault();
            const ok = await callApi({ action: "create_notulensi", judul_rapat: ntJudul, tanggal_rapat: ntTgl, ringkasan: ntIsi }, "Notulensi rapat disimpan.");
            if (ok) { setNtJudul(""); setNtIsi(""); }
          }} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <h2 style={{ fontSize: 18, fontWeight: 600 }}>Tambah Notulensi Rapat</h2>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <input required value={ntJudul} onChange={(e) => setNtJudul(e.target.value)} placeholder="Judul rapat" style={{ flex: "1 1 220px", minHeight: 40, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }} />
              <input required type="date" value={ntTgl} onChange={(e) => setNtTgl(e.target.value)} style={{ minHeight: 40, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }} />
            </div>
            <textarea required value={ntIsi} onChange={(e) => setNtIsi(e.target.value)} rows={3} placeholder="Ringkasan hasil rapat" style={{ padding: 12, borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }} />
            <div><button type="submit" disabled={busy} className="rw-btn rw-btn-primary">Simpan Notulensi</button></div>
          </form>

          <section className="rw-card">
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 10 }}>Arsip Notulensi Rapat</h2>
            {data.notulensi.length === 0 ? (
              <p style={{ fontSize: 13, color: "var(--mu)" }}>Belum ada notulensi rapat tersimpan.</p>
            ) : (
              data.notulensi.map((n) => (
                <div key={n.id} style={{ padding: "10px 0", borderTop: "1px solid var(--bd2)" }}>
                  <div style={{ fontWeight: 600 }}>{n.judul_rapat} <span className="rw-pill rw-pill-ok" style={{ marginLeft: 6 }}>{n.tanggal_rapat}</span></div>
                  <div style={{ fontSize: 13, color: "var(--mu)", marginTop: 4 }}>{n.ringkasan}</div>
                </div>
              ))
            )}
          </section>
        </div>
      )}
      <div style={{ fontSize: 12, color: "var(--mu)" }}>
        Catatan: Pembelian baru terhubung otomatis ke buku kas RT ({formatRupiah(0)} jika dicatat sebagai stok awal).
      </div>

      {mutasiModal && (
        <div className="rw-login-overlay" onClick={() => setMutasiModal(null)}>
          <form
            className="rw-card"
            style={{ width: "100%", maxWidth: 420, display: "flex", flexDirection: "column", gap: 12 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              const j = Number(mutasiModal.jumlah);
              if (!j || j <= 0) return;
              const target = mutasiModal;
              setMutasiModal(null);
              if (target.jenisMutasi === "pembelian") {
                await callApi(
                  {
                    action: "mutate_stok",
                    aset_id: target.asetId,
                    jenis_mutasi: "pembelian",
                    jumlah: j,
                    total_harga: target.totalHarga,
                    sumber_dana: target.sumberDana,
                  },
                  "Pembelian stok dicatat & terhubung ke Kas RT."
                );
              } else {
                await callApi(
                  {
                    action: "mutate_stok",
                    aset_id: target.asetId,
                    jenis_mutasi: target.jenisMutasi,
                    jumlah: j,
                  },
                  target.jenisMutasi === "pengembalian"
                    ? "Pengembalian aset tercatat."
                    : "Mutasi stok keluar tercatat."
                );
              }
            }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 600, textTransform: "capitalize" }}>
              {mutasiModal.jenisMutasi}: {mutasiModal.nama}
            </h2>
            <label style={{ fontSize: 12 }}>
              Jumlah
              <input
                required
                type="number"
                min={1}
                step={1}
                value={mutasiModal.jumlah}
                onChange={(e) => setMutasiModal({ ...mutasiModal, jumlah: e.target.value })}
                style={{ display: "block", width: "100%", minHeight: 38, marginTop: 4, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
              />
            </label>
            {mutasiModal.jenisMutasi === "pembelian" && (
              <>
                <label style={{ fontSize: 12 }}>
                  Total Harga (Rupiah bulat)
                  <input
                    required
                    type="number"
                    min={1}
                    step={1}
                    value={mutasiModal.totalHarga}
                    onChange={(e) => setMutasiModal({ ...mutasiModal, totalHarga: e.target.value })}
                    style={{ display: "block", width: "100%", minHeight: 38, marginTop: 4, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                  />
                </label>
                <label style={{ fontSize: 12 }}>
                  Sumber Dana
                  <select
                    value={mutasiModal.sumberDana}
                    onChange={(e) => setMutasiModal({ ...mutasiModal, sumberDana: e.target.value as SumberDana })}
                    style={{ display: "block", width: "100%", minHeight: 38, marginTop: 4, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                  >
                    <option value="tunai">Tunai</option>
                    <option value="rekening_qris">Rekening / QRIS</option>
                  </select>
                </label>
              </>
            )}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="rw-btn rw-btn-outline" onClick={() => setMutasiModal(null)}>
                Batal
              </button>
              <button type="submit" disabled={busy} className="rw-btn rw-btn-primary">
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
