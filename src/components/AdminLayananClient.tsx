"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import React, { useEffect, useState } from "react";
import type {
  AduanRecord,
  AduanStatusHistoryRecord,
  PengajuanSuratRecord,
  TamuRecord,
} from "@/lib/types";

interface LayananPayload {
  rumah: { id: string; blok_rumah: string }[];
  surat: PengajuanSuratRecord[];
  aduan: AduanRecord[];
  aduanHistory: AduanStatusHistoryRecord[];
  tamu: TamuRecord[];
}

type LayananTab = "surat" | "aduan" | "tamu";

export function AdminLayananClient({ initialData }: { initialData: LayananPayload }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const urlTab = searchParams.get("tab");
  const validTab = (v: string | null): LayananTab =>
    v === "aduan" || v === "tamu" ? v : "surat";

  const [data, setData] = useState<LayananPayload>(initialData);
  const [tab, setTab] = useState<LayananTab>(() => validTab(urlTab));

  useEffect(() => {
    setTab(validTab(urlTab));
  }, [urlTab]);

  function selectTab(next: LayananTab) {
    setTab(next);
    router.replace(`${pathname}?tab=${next}`, { scroll: false });
  }
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [noteModal, setNoteModal] = useState<{
    title: string;
    label: string;
    defaultVal: string;
    required: boolean;
    value: string;
    payload: Record<string, unknown>;
    okMsg: string;
    field: "catatan_pengurus" | "catatan_tindak_lanjut";
  } | null>(null);

  const blokById = new Map(data.rumah.map((r) => [r.id, r.blok_rumah]));

  async function callApi(payload: Record<string, unknown>, okMsg: string) {
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/api/admin/layanan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setErr(json.error || "Gagal memproses layanan.");
        return;
      }
      setMsg(okMsg);
      const reload = await fetch("/api/admin/layanan");
      if (reload.ok) setData(await reload.json());
      window.dispatchEvent(new Event("rw:counts-updated"));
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
          ["surat", `Pengajuan Surat (${data.surat.length})`],
          ["aduan", `Aduan Warga (${data.aduan.length})`],
          ["tamu", `Daftar Tamu (${data.tamu.length})`],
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
        <section className="rw-card">
          <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 4 }}>
            Antrean Pengajuan Surat
          </h2>
          <p style={{ fontSize: 12, color: "var(--mu)", marginBottom: 12 }}>
            Nomor surat otomatis dibuat saat disetujui/selesai dengan format: <code>nomor/singkatan/rt/tgl/bln/tahun</code>.
          </p>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--bd2)", color: "var(--mu)", fontSize: 12, textAlign: "left" }}>
                  <th style={{ padding: 8 }}>Rumah</th>
                  <th style={{ padding: 8 }}>Jenis &amp; Keperluan</th>
                  <th style={{ padding: 8 }}>Nomor Surat</th>
                  <th style={{ padding: 8 }}>Status</th>
                  <th style={{ padding: 8 }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {data.surat.map((s) => (
                  <tr key={s.id} style={{ borderBottom: "1px solid var(--bd2)" }}>
                    <td style={{ padding: 8, fontWeight: 600 }}>{blokById.get(s.rumah_id) || s.rumah_id}</td>
                    <td style={{ padding: 8 }}>
                      <div style={{ fontWeight: 500 }}>{s.jenis_surat}</div>
                      <div style={{ fontSize: 12, color: "var(--mu)" }}>{s.keperluan}</div>
                      {s.catatan_pengurus && (
                        <div style={{ fontSize: 11, color: "var(--okt)", marginTop: 2 }}>
                          Catatan: {s.catatan_pengurus}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: 8, fontFamily: "monospace", fontSize: 12 }}>{s.nomor_surat || "-"}</td>
                    <td style={{ padding: 8 }}>
                      <span className={`rw-pill ${s.status === "selesai" || s.status === "disetujui" ? "rw-pill-ok" : s.status === "ditolak" ? "rw-pill-er" : "rw-pill-wr"}`}>
                        {s.status}
                      </span>
                    </td>
                    <td style={{ padding: 8 }}>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {s.status === "diajukan" && (
                          <button
                            type="button"
                            disabled={busy}
                            className="rw-btn rw-btn-outline"
                            style={{ minHeight: 28, padding: "0 10px", fontSize: 12 }}
                            onClick={() =>
                              setNoteModal({
                                title: "Proses Pengajuan Surat",
                                label: "Catatan untuk warga (opsional)",
                                defaultVal: "Pengajuan sedang diproses pengurus.",
                                required: false,
                                value: s.catatan_pengurus || "Pengajuan sedang diproses pengurus.",
                                payload: { action: "process_surat", id: s.id, status: "diproses" },
                                okMsg: "Surat ditandai diproses.",
                                field: "catatan_pengurus",
                              })
                            }
                          >
                            Proses
                          </button>
                        )}
                        {s.status !== "disetujui" && s.status !== "selesai" && s.status !== "ditolak" && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              className="rw-btn rw-btn-primary"
                              style={{ minHeight: 28, padding: "0 10px", fontSize: 12 }}
                              onClick={() =>
                                setNoteModal({
                                  title: "Setujui Pengajuan Surat",
                                  label: "Catatan untuk warga (akan terbaca di portal warga)",
                                  defaultVal: "Disetujui pengurus. Silakan ambil surat di sekretariat RT.",
                                  required: false,
                                  value: s.catatan_pengurus || "Disetujui pengurus. Silakan ambil surat di sekretariat RT.",
                                  payload: { action: "process_surat", id: s.id, status: "disetujui" },
                                  okMsg: "Surat disetujui dan nomor surat diterbitkan.",
                                  field: "catatan_pengurus",
                                })
                              }
                            >
                              Setujui
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              className="rw-btn rw-btn-outline"
                              style={{ minHeight: 28, padding: "0 10px", fontSize: 12, color: "var(--ert)" }}
                              onClick={() =>
                                setNoteModal({
                                  title: "Tolak Pengajuan Surat",
                                  label: "Alasan penolakan surat (wajib diisi untuk warga)",
                                  defaultVal: "",
                                  required: true,
                                  value: "",
                                  payload: { action: "process_surat", id: s.id, status: "ditolak" },
                                  okMsg: "Surat ditolak.",
                                  field: "catatan_pengurus",
                                })
                              }
                            >
                              Tolak
                            </button>
                          </>
                        )}
                        {s.status === "disetujui" && (
                          <button
                            type="button"
                            disabled={busy}
                            className="rw-btn rw-btn-primary"
                            style={{ minHeight: 28, padding: "0 10px", fontSize: 12 }}
                            onClick={() =>
                              setNoteModal({
                                title: "Tandai Surat Selesai",
                                label: "Catatan penyelesaian untuk warga (opsional)",
                                defaultVal: "Surat sudah selesai dan diserahkan.",
                                required: false,
                                value: s.catatan_pengurus || "Surat sudah selesai dan diserahkan.",
                                payload: { action: "process_surat", id: s.id, status: "selesai" },
                                okMsg: "Surat selesai.",
                                field: "catatan_pengurus",
                              })
                            }
                          >
                            Tandai Selesai
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "aduan" && (
        <section className="rw-card">
          <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 12 }}>
            Daftar Aduan Warga (Privat)
          </h2>
          {data.aduan.map((a) => (
            <div key={a.id} style={{ padding: "12px 0", borderTop: "1px solid var(--bd2)", display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
              <div style={{ flex: "1 1 280px" }}>
                <div style={{ fontWeight: 600 }}>
                  [{blokById.get(a.rumah_id) || a.rumah_id}] {a.judul}{" "}
                  <span className={`rw-pill ${a.status === "selesai" ? "rw-pill-ok" : a.status === "diproses" ? "rw-pill-wr" : "rw-pill-er"}`} style={{ marginLeft: 6 }}>
                    {a.status}
                  </span>
                </div>
                <p style={{ fontSize: 13, color: "var(--tx)", marginTop: 4 }}>{a.isi}</p>
                {a.catatan_tindak_lanjut && (
                  <p style={{ fontSize: 12, color: "var(--mu)", marginTop: 4 }}>
                    Tindak lanjut: {a.catatan_tindak_lanjut}
                  </p>
                )}
              </div>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                {a.status === "diterima" && (
                  <button
                    type="button"
                    disabled={busy}
                    className="rw-btn rw-btn-outline"
                    style={{ minHeight: 30, padding: "0 12px", fontSize: 12 }}
                    onClick={() =>
                      setNoteModal({
                        title: "Proses Aduan Warga",
                        label: "Catatan tindak lanjut",
                        defaultVal: "Sedang diproses pengurus.",
                        required: false,
                        value: "Sedang diproses pengurus.",
                        payload: { action: "update_aduan", id: a.id, status: "diproses" },
                        okMsg: "Aduan diproses.",
                        field: "catatan_tindak_lanjut",
                      })
                    }
                  >
                    Proses
                  </button>
                )}
                {a.status !== "selesai" && (
                  <button
                    type="button"
                    disabled={busy}
                    className="rw-btn rw-btn-primary"
                    style={{ minHeight: 30, padding: "0 12px", fontSize: 12 }}
                    onClick={() =>
                      setNoteModal({
                        title: "Selesaikan Aduan Warga",
                        label: "Catatan penyelesaian",
                        defaultVal: "Aduan telah diselesaikan.",
                        required: false,
                        value: "Aduan telah diselesaikan.",
                        payload: { action: "update_aduan", id: a.id, status: "selesai" },
                        okMsg: "Aduan diselesaikan.",
                        field: "catatan_tindak_lanjut",
                      })
                    }
                  >
                    Selesai
                  </button>
                )}
              </div>
            </div>
          ))}
        </section>
      )}

      {tab === "tamu" && (
        <section className="rw-card">
          <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 12 }}>
            Daftar Tamu Wajib Lapor
          </h2>
          {data.tamu.map((t) => (
            <div key={t.id} style={{ padding: "12px 0", borderTop: "1px solid var(--bd2)", display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
              <div>
                <div style={{ fontWeight: 600 }}>
                  [{blokById.get(t.rumah_id) || t.rumah_id}] {t.nama_tamu}{" "}
                  <span className={`rw-pill ${t.status === "ditindaklanjuti" ? "rw-pill-ok" : "rw-pill-wr"}`} style={{ marginLeft: 6 }}>
                    {t.status}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: "var(--mu)", marginTop: 4 }}>
                  {t.keterangan_tamu || "-"} · {t.tanggal_kedatangan} s.d. {t.perkiraan_selesai}
                </div>
              </div>
              {t.status === "dilaporkan" && (
                <button
                  type="button"
                  disabled={busy}
                  className="rw-btn rw-btn-primary"
                  style={{ minHeight: 30, padding: "0 12px", fontSize: 12 }}
                  onClick={() => callApi({ action: "update_tamu", id: t.id, status: "ditindaklanjuti" }, "Laporan tamu ditindaklanjuti.")}
                >
                  Tandai Ditindaklanjuti
                </button>
              )}
            </div>
          ))}
        </section>
      )}

      {noteModal && (
        <div className="rw-login-overlay" onClick={() => setNoteModal(null)}>
          <form
            className="rw-card"
            style={{ width: "100%", maxWidth: 420 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              const val = noteModal.value.trim() || noteModal.defaultVal;
              if (noteModal.required && !val) return;
              const target = noteModal;
              setNoteModal(null);
              await callApi(
                { ...target.payload, [target.field]: val },
                target.okMsg
              );
            }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 600 }}>{noteModal.title}</h2>
            <label style={{ display: "block", fontSize: 12, marginTop: 12 }}>
              {noteModal.label}
              <input
                required={noteModal.required}
                value={noteModal.value}
                onChange={(e) => setNoteModal({ ...noteModal, value: e.target.value })}
                style={{
                  display: "block",
                  width: "100%",
                  minHeight: 40,
                  marginTop: 6,
                  padding: "0 12px",
                  borderRadius: 10,
                  border: "1px solid var(--bd)",
                  background: "var(--bg)",
                  color: "var(--tx)",
                }}
              />
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
              <button type="button" className="rw-btn rw-btn-outline" onClick={() => setNoteModal(null)}>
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
