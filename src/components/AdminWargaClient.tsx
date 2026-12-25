"use client";

import { useRouter } from "next/navigation";
import React, { useState } from "react";
import type { RumahWithPenghuni, StatusHunian } from "@/lib/types";
import { formatStatusHunian, type CsvImportRow } from "@/lib/warga-csv";

export function AdminWargaClient({
  initialRumah,
}: {
  initialRumah: RumahWithPenghuni[];
}) {
  const router = useRouter();
  const [list, setList] = useState<RumahWithPenghuni[]>(initialRumah);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<"semua" | "aktif" | "diarsipkan">("semua");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Add/Edit Rumah Modal
  const [rumahModal, setRumahModal] = useState<{
    mode: "create" | "edit";
    id?: string;
    blok_rumah: string;
    no_kk: string;
    alamat_detail: string;
    status_hunian: StatusHunian;
    catatan: string;
    err: string;
  } | null>(null);

  // Add Penghuni Modal
  const [penghuniModal, setPenghuniModal] = useState<{
    rumah_id: string;
    blok_rumah: string;
    nama: string;
    nik: string;
    no_wa: string;
    hubungan_kepala_keluarga: string;
    is_kepala_keluarga: boolean;
    needsConfirmation: boolean;
    err: string;
  } | null>(null);

  // Import CSV Modal
  const [csvModal, setCsvModal] = useState<{
    csvText: string;
    rows: CsvImportRow[] | null;
    validCount: number;
    errorCount: number;
    err: string;
  } | null>(null);

  // Delete Keluarga Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState<RumahWithPenghuni | null>(null);
  const [deletePenghuniTarget, setDeletePenghuniTarget] = useState<{ id: string; nama: string } | null>(null);

  async function refresh(nextQ = q, nextStatus = statusFilter) {
    const params = new URLSearchParams();
    if (nextQ.trim()) params.set("q", nextQ.trim());
    if (nextStatus !== "semua") params.set("status", nextStatus);
    const res = await fetch(`/api/admin/warga?${params.toString()}`);
    if (res.ok) {
      const data = (await res.json()) as { rumah: RumahWithPenghuni[] };
      setList(data.rumah);
    }
  }

  const selectedRumah = list.find((r) => r.id === selectedId) || null;

  async function saveRumah(e: React.FormEvent) {
    e.preventDefault();
    if (!rumahModal) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/admin/warga", {
        method: rumahModal.mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          rumahModal.mode === "create"
            ? {
                blok_rumah: rumahModal.blok_rumah,
                no_kk: rumahModal.no_kk,
                alamat_detail: rumahModal.alamat_detail,
                status_hunian: rumahModal.status_hunian,
                catatan: rumahModal.catatan,
              }
            : {
                id: rumahModal.id,
                action: "update",
                blok_rumah: rumahModal.blok_rumah,
                no_kk: rumahModal.no_kk,
                alamat_detail: rumahModal.alamat_detail,
                status_hunian: rumahModal.status_hunian,
                catatan: rumahModal.catatan,
              }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setRumahModal({ ...rumahModal, err: data.error || "Gagal menyimpan." });
        return;
      }
      setRumahModal(null);
      setMessage("Data rumah berhasil disimpan.");
      await refresh();
      router.refresh();
    } catch {
      setRumahModal({ ...rumahModal, err: "Gagal menghubungi server." });
    } finally {
      setBusy(false);
    }
  }

  async function toggleArchive(r: RumahWithPenghuni) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/admin/warga", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: r.id,
          action: r.is_active ? "archive" : "unarchive",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal mengubah status rumah.");
      } else {
        setMessage(
          r.is_active
            ? `Rumah ${r.blok_rumah} diarsipkan.`
            : `Rumah ${r.blok_rumah} diaktifkan kembali.`
        );
        await refresh();
        // Client state already refreshed via API
      }
    } catch {
      setError("Gagal menghubungi server.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmDeleteKeluarga() {
    if (!deleteTarget) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch(
        `/api/admin/warga?id=${encodeURIComponent(deleteTarget.id)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menghapus keluarga.");
      } else {
        setMessage(
          `Keluarga ${deleteTarget.blok_rumah} dihapus (${data.deletedPenghuni} anggota).`
        );
        if (selectedId === deleteTarget.id) setSelectedId(null);
        await refresh();
        // Client state already refreshed via API
      }
    } catch {
      setError("Gagal menghubungi server.");
    } finally {
      setDeleteTarget(null);
      setBusy(false);
    }
  }

  async function savePenghuni(confirmDuplicate = false) {
    if (!penghuniModal) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/admin/warga/penghuni", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rumah_id: penghuniModal.rumah_id,
          nama: penghuniModal.nama,
          nik: penghuniModal.nik,
          no_wa: penghuniModal.no_wa,
          hubungan_kepala_keluarga: penghuniModal.hubungan_kepala_keluarga,
          is_kepala_keluarga: penghuniModal.is_kepala_keluarga,
          confirmDuplicateName: confirmDuplicate,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPenghuniModal({
          ...penghuniModal,
          needsConfirmation: Boolean(data.needsConfirmation),
          err: data.error || "Gagal menambah penghuni.",
        });
        return;
      }
      setPenghuniModal(null);
      setMessage("Anggota keluarga berhasil ditambahkan.");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function confirmDeletePenghuni() {
    if (!deletePenghuniTarget) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch(
        `/api/admin/warga/penghuni?id=${encodeURIComponent(deletePenghuniTarget.id)}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Gagal menghapus penghuni.");
      } else {
        setMessage(`Penghuni ${deletePenghuniTarget.nama} dihapus.`);
        await refresh();
        // Client state already refreshed via API
      }
    } catch {
      setError("Gagal menghubungi server.");
    } finally {
      setDeletePenghuniTarget(null);
      setBusy(false);
    }
  }

  async function previewCsv() {
    if (!csvModal) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/warga/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvText: csvModal.csvText, confirm: false }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCsvModal({ ...csvModal, err: data.error || "Gagal membaca CSV." });
        return;
      }
      setCsvModal({
        ...csvModal,
        rows: data.rows,
        validCount: data.validCount,
        errorCount: data.errorCount,
        err: "",
      });
    } finally {
      setBusy(false);
    }
  }

  async function confirmCsvImport() {
    if (!csvModal) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/warga/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvText: csvModal.csvText, confirm: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCsvModal({ ...csvModal, err: data.error || "Gagal mengimpor CSV." });
        return;
      }
      setCsvModal(null);
      setMessage(
        `Impor CSV selesai: ${data.createdRumah} rumah baru, ${data.createdPenghuni} penghuni ditambahkan.`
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
            borderColor: error ? "var(--erbd)" : "var(--bd)",
          }}
        >
          {error || message}
        </div>
      )}

      {/* Toolbar */}
      <section className="rw-card">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 12,
            marginBottom: 14,
          }}
        >
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", flex: 1 }}>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") refresh(e.currentTarget.value, statusFilter);
              }}
              placeholder="Cari blok, nama, NIK, No. KK, atau WA..."
              style={{
                minHeight: 40,
                padding: "0 14px",
                borderRadius: 10,
                border: "1px solid var(--bd)",
                background: "var(--bg)",
                color: "var(--tx)",
                minWidth: 240,
                flex: "1 1 240px",
              }}
            />
            <button
              type="button"
              className="rw-btn rw-btn-outline"
              style={{ minHeight: 40, padding: "0 16px" }}
              onClick={() => refresh(q, statusFilter)}
            >
              Cari
            </button>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="rw-btn rw-btn-primary"
              style={{ minHeight: 40, padding: "0 18px" }}
              onClick={() =>
                setRumahModal({
                  mode: "create",
                  blok_rumah: "",
                  no_kk: "",
                  alamat_detail: "",
                  status_hunian: "rumah_tetap",
                  catatan: "",
                  err: "",
                })
              }
            >
              Tambah Rumah
            </button>
            <button
              type="button"
              className="rw-btn rw-btn-outline"
              style={{ minHeight: 40, padding: "0 16px" }}
              onClick={() =>
                setCsvModal({
                  csvText:
                    "blok_rumah,no_kk,status_hunian,nama,nik,no_wa,hubungan_kepala_keluarga\nD-05,3201010101010505,rumah_tetap,Andi Wijaya,3201010101900505,081299990505,Kepala keluarga",
                  rows: null,
                  validCount: 0,
                  errorCount: 0,
                  err: "",
                })
              }
            >
              Impor CSV
            </button>
            <a
              href="/api/admin/warga/export"
              className="rw-btn rw-btn-outline"
              style={{ minHeight: 40, padding: "0 16px" }}
            >
              Ekspor CSV
            </a>
          </div>
        </div>

        {/* Filter chips */}
        <div style={{ display: "flex", gap: 6, marginBottom: 14, flexWrap: "wrap" }}>
          {(["semua", "aktif", "diarsipkan"] as const).map((st) => (
            <button
              key={st}
              type="button"
              className={`rw-btn ${
                statusFilter === st ? "rw-btn-primary" : "rw-btn-outline"
              }`}
              style={{ minHeight: 32, padding: "0 14px", fontSize: 12 }}
              onClick={() => {
                setStatusFilter(st);
                refresh(q, st);
              }}
            >
              {st === "semua" ? "Semua" : st === "aktif" ? "Aktif" : "Diarsipkan"}
            </button>
          ))}
        </div>

        {/* Table */}
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr
                style={{
                  borderBottom: "1px solid var(--bd2)",
                  color: "var(--mu)",
                  fontSize: 12,
                  textAlign: "left",
                }}
              >
                <th style={{ padding: "10px 8px" }}>Rumah</th>
                <th style={{ padding: "10px 8px" }}>No. KK</th>
                <th style={{ padding: "10px 8px" }}>Kepala Keluarga</th>
                <th style={{ padding: "10px 8px" }}>Hunian</th>
                <th style={{ padding: "10px 8px" }}>Anggota</th>
                <th style={{ padding: "10px 8px" }}>Status</th>
                <th style={{ padding: "10px 8px" }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => {
                const kk =
                  r.penghuni.find((p) => p.is_kepala_keluarga) || r.penghuni[0];
                return (
                  <tr
                    key={r.id}
                    style={{
                      borderBottom: "1px solid var(--bd2)",
                      fontSize: 13,
                    }}
                  >
                    <td style={{ padding: "10px 8px", fontWeight: 600 }}>
                      {r.blok_rumah}
                    </td>
                    <td style={{ padding: "10px 8px" }}>{r.no_kk || "-"}</td>
                    <td style={{ padding: "10px 8px" }}>{kk?.nama || "-"}</td>
                    <td style={{ padding: "10px 8px" }}>
                      {formatStatusHunian(r.status_hunian)}
                    </td>
                    <td style={{ padding: "10px 8px" }}>
                      {r.penghuni.length} orang
                    </td>
                    <td style={{ padding: "10px 8px" }}>
                      <span
                        className={`rw-pill ${
                          r.is_active ? "rw-pill-ok" : "rw-pill-wr"
                        }`}
                      >
                        {r.is_active ? "Aktif" : "Diarsipkan"}
                      </span>
                    </td>
                    <td style={{ padding: "10px 8px" }}>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <button
                          type="button"
                          className="rw-btn rw-btn-outline"
                          style={{ minHeight: 30, padding: "0 10px", fontSize: 12 }}
                          onClick={() =>
                            setSelectedId(selectedId === r.id ? null : r.id)
                          }
                        >
                          Detail
                        </button>
                        <button
                          type="button"
                          className="rw-btn rw-btn-outline"
                          style={{ minHeight: 30, padding: "0 10px", fontSize: 12 }}
                          onClick={() =>
                            setRumahModal({
                              mode: "edit",
                              id: r.id,
                              blok_rumah: r.blok_rumah,
                              no_kk: r.no_kk,
                              alamat_detail: r.alamat_detail,
                              status_hunian: r.status_hunian,
                              catatan: r.catatan,
                              err: "",
                            })
                          }
                        >
                          Ubah Data
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          className="rw-btn rw-btn-outline"
                          style={{ minHeight: 30, padding: "0 10px", fontSize: 12 }}
                          onClick={() => toggleArchive(r)}
                        >
                          {r.is_active ? "Arsipkan" : "Aktifkan"}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          className="rw-btn rw-btn-outline"
                          style={{
                            minHeight: 30,
                            padding: "0 10px",
                            fontSize: 12,
                            color: "var(--ert)",
                            borderColor: "var(--erbd)",
                          }}
                          onClick={() => setDeleteTarget(r)}
                        >
                          Hapus Keluarga
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {list.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    style={{
                      padding: 20,
                      textAlign: "center",
                      color: "var(--mu)",
                    }}
                  >
                    Belum ada data rumah yang cocok.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Detail Anggota Keluarga */}
      {selectedRumah && (
        <section className="rw-card">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 10,
              marginBottom: 12,
            }}
          >
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 600 }}>
                Anggota Keluarga · {selectedRumah.blok_rumah}
              </h2>
              <p style={{ color: "var(--mu)", fontSize: 13 }}>
                No. KK: {selectedRumah.no_kk || "-"} ·{" "}
                {selectedRumah.alamat_detail || "-"}
              </p>
            </div>
            <button
              type="button"
              className="rw-btn rw-btn-primary"
              style={{ minHeight: 36, padding: "0 16px", fontSize: 13 }}
              onClick={() =>
                setPenghuniModal({
                  rumah_id: selectedRumah.id,
                  blok_rumah: selectedRumah.blok_rumah,
                  nama: "",
                  nik: "",
                  no_wa: "",
                  hubungan_kepala_keluarga: "Anak",
                  is_kepala_keluarga: false,
                  needsConfirmation: false,
                  err: "",
                })
              }
            >
              Tambah Anggota
            </button>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr
                  style={{
                    borderBottom: "1px solid var(--bd2)",
                    color: "var(--mu)",
                    fontSize: 12,
                    textAlign: "left",
                  }}
                >
                  <th style={{ padding: "8px" }}>Nama</th>
                  <th style={{ padding: "8px" }}>Hubungan</th>
                  <th style={{ padding: "8px" }}>NIK</th>
                  <th style={{ padding: "8px" }}>No. WA</th>
                  <th style={{ padding: "8px" }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {selectedRumah.penghuni.map((p) => (
                  <tr
                    key={p.id}
                    style={{
                      borderBottom: "1px solid var(--bd2)",
                      fontSize: 13,
                    }}
                  >
                    <td style={{ padding: "8px", fontWeight: 500 }}>{p.nama}</td>
                    <td style={{ padding: "8px" }}>
                      {p.hubungan_kepala_keluarga}
                    </td>
                    <td style={{ padding: "8px" }}>{p.nik || "-"}</td>
                    <td style={{ padding: "8px" }}>{p.no_wa || "-"}</td>
                    <td style={{ padding: "8px" }}>
                      <button
                        type="button"
                        className="rw-btn rw-btn-outline"
                        style={{
                          minHeight: 28,
                          padding: "0 10px",
                          fontSize: 12,
                          color: "var(--ert)",
                        }}
                        onClick={() => setDeletePenghuniTarget({ id: p.id, nama: p.nama })}
                      >
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))}
                {selectedRumah.penghuni.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      style={{
                        padding: 14,
                        textAlign: "center",
                        color: "var(--mu)",
                      }}
                    >
                      Belum ada anggota keluarga tercatat.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Modal Tambah / Ubah Rumah */}
      {rumahModal && (
        <div
          className="rw-login-overlay"
          onClick={() => setRumahModal(null)}
        >
          <form
            className="rw-card"
            style={{ width: "100%", maxWidth: 460 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={saveRumah}
          >
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 12 }}>
              {rumahModal.mode === "create" ? "Tambah Rumah" : "Ubah Data Rumah"}
            </h2>
            {rumahModal.err && (
              <div
                style={{
                  padding: "8px 12px",
                  borderRadius: 10,
                  background: "var(--erb)",
                  color: "var(--ert)",
                  fontSize: 13,
                  marginBottom: 10,
                }}
              >
                {rumahModal.err}
              </div>
            )}
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <label style={{ fontSize: 12 }}>
                Blok Rumah *
                <input
                  required
                  value={rumahModal.blok_rumah}
                  onChange={(e) =>
                    setRumahModal({ ...rumahModal, blok_rumah: e.target.value })
                  }
                  placeholder="Contoh: D-01"
                  style={{
                    width: "100%",
                    minHeight: 40,
                    marginTop: 4,
                    padding: "0 12px",
                    borderRadius: 10,
                    border: "1px solid var(--bd)",
                    background: "var(--bg)",
                    color: "var(--tx)",
                  }}
                />
              </label>
              <label style={{ fontSize: 12 }}>
                No. KK
                <input
                  value={rumahModal.no_kk}
                  onChange={(e) =>
                    setRumahModal({ ...rumahModal, no_kk: e.target.value })
                  }
                  style={{
                    width: "100%",
                    minHeight: 40,
                    marginTop: 4,
                    padding: "0 12px",
                    borderRadius: 10,
                    border: "1px solid var(--bd)",
                    background: "var(--bg)",
                    color: "var(--tx)",
                  }}
                />
              </label>
              <label style={{ fontSize: 12 }}>
                Status Hunian
                <select
                  value={rumahModal.status_hunian}
                  onChange={(e) =>
                    setRumahModal({
                      ...rumahModal,
                      status_hunian: e.target.value as StatusHunian,
                    })
                  }
                  style={{
                    width: "100%",
                    minHeight: 40,
                    marginTop: 4,
                    padding: "0 12px",
                    borderRadius: 10,
                    border: "1px solid var(--bd)",
                    background: "var(--bg)",
                    color: "var(--tx)",
                  }}
                >
                  <option value="rumah_tetap">Rumah tetap</option>
                  <option value="rumah_kosong">Rumah kosong</option>
                  <option value="kontrakan">Kontrakan</option>
                </select>
              </label>
              <label style={{ fontSize: 12 }}>
                Alamat Detail
                <input
                  value={rumahModal.alamat_detail}
                  onChange={(e) =>
                    setRumahModal({
                      ...rumahModal,
                      alamat_detail: e.target.value,
                    })
                  }
                  style={{
                    width: "100%",
                    minHeight: 40,
                    marginTop: 4,
                    padding: "0 12px",
                    borderRadius: 10,
                    border: "1px solid var(--bd)",
                    background: "var(--bg)",
                    color: "var(--tx)",
                  }}
                />
              </label>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 8,
                marginTop: 16,
              }}
            >
              <button
                type="button"
                className="rw-btn rw-btn-outline"
                onClick={() => setRumahModal(null)}
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rw-btn rw-btn-primary"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Tambah Anggota */}
      {penghuniModal && (
        <div
          className="rw-login-overlay"
          onClick={() => setPenghuniModal(null)}
        >
          <div
            className="rw-card"
            style={{ width: "100%", maxWidth: 460 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 12 }}>
              Tambah Anggota · {penghuniModal.blok_rumah}
            </h2>
            {penghuniModal.err && (
              <div
                style={{
                  padding: "8px 12px",
                  borderRadius: 10,
                  background: penghuniModal.needsConfirmation
                    ? "var(--wrb)"
                    : "var(--erb)",
                  color: penghuniModal.needsConfirmation
                    ? "var(--wrt)"
                    : "var(--ert)",
                  fontSize: 13,
                  marginBottom: 10,
                }}
              >
                {penghuniModal.err}
              </div>
            )}
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <label style={{ fontSize: 12 }}>
                Nama Lengkap *
                <input
                  value={penghuniModal.nama}
                  onChange={(e) =>
                    setPenghuniModal({ ...penghuniModal, nama: e.target.value })
                  }
                  style={{
                    width: "100%",
                    minHeight: 40,
                    marginTop: 4,
                    padding: "0 12px",
                    borderRadius: 10,
                    border: "1px solid var(--bd)",
                    background: "var(--bg)",
                    color: "var(--tx)",
                  }}
                />
              </label>
              <label style={{ fontSize: 12 }}>
                NIK (opsional, 16 digit)
                <input
                  value={penghuniModal.nik}
                  onChange={(e) =>
                    setPenghuniModal({ ...penghuniModal, nik: e.target.value })
                  }
                  style={{
                    width: "100%",
                    minHeight: 40,
                    marginTop: 4,
                    padding: "0 12px",
                    borderRadius: 10,
                    border: "1px solid var(--bd)",
                    background: "var(--bg)",
                    color: "var(--tx)",
                  }}
                />
              </label>
              <label style={{ fontSize: 12 }}>
                No. WhatsApp (opsional)
                <input
                  value={penghuniModal.no_wa}
                  onChange={(e) =>
                    setPenghuniModal({
                      ...penghuniModal,
                      no_wa: e.target.value,
                    })
                  }
                  style={{
                    width: "100%",
                    minHeight: 40,
                    marginTop: 4,
                    padding: "0 12px",
                    borderRadius: 10,
                    border: "1px solid var(--bd)",
                    background: "var(--bg)",
                    color: "var(--tx)",
                  }}
                />
              </label>
              <label style={{ fontSize: 12 }}>
                Hubungan Keluarga
                <input
                  value={penghuniModal.hubungan_kepala_keluarga}
                  onChange={(e) =>
                    setPenghuniModal({
                      ...penghuniModal,
                      hubungan_kepala_keluarga: e.target.value,
                    })
                  }
                  style={{
                    width: "100%",
                    minHeight: 40,
                    marginTop: 4,
                    padding: "0 12px",
                    borderRadius: 10,
                    border: "1px solid var(--bd)",
                    background: "var(--bg)",
                    color: "var(--tx)",
                  }}
                />
              </label>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 8,
                marginTop: 16,
              }}
            >
              <button
                type="button"
                className="rw-btn rw-btn-outline"
                onClick={() => setPenghuniModal(null)}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busy}
                className="rw-btn rw-btn-primary"
                onClick={() =>
                  savePenghuni(penghuniModal.needsConfirmation)
                }
              >
                {penghuniModal.needsConfirmation
                  ? "Ya, Tetap Tambahkan"
                  : "Simpan"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Impor CSV */}
      {csvModal && (
        <div className="rw-login-overlay" onClick={() => setCsvModal(null)}>
          <div
            className="rw-card"
            style={{ width: "100%", maxWidth: 680, maxHeight: "90vh", overflowY: "auto" }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 6 }}>
              Impor Data Warga (CSV)
            </h2>
            <p style={{ color: "var(--mu)", fontSize: 13, marginBottom: 10 }}>
              Kolom wajib: <code>blok_rumah</code>, <code>nama</code>. Opsional:{" "}
              <code>no_kk</code>, <code>status_hunian</code>, <code>nik</code>,{" "}
              <code>no_wa</code>, <code>hubungan_kepala_keluarga</code>.
            </p>
            {csvModal.err && (
              <div
                style={{
                  padding: "8px 12px",
                  borderRadius: 10,
                  background: "var(--erb)",
                  color: "var(--ert)",
                  fontSize: 13,
                  marginBottom: 10,
                }}
              >
                {csvModal.err}
              </div>
            )}
            <textarea
              value={csvModal.csvText}
              onChange={(e) =>
                setCsvModal({ ...csvModal, csvText: e.target.value, rows: null })
              }
              rows={6}
              style={{
                width: "100%",
                padding: 12,
                borderRadius: 10,
                border: "1px solid var(--bd)",
                background: "var(--bg)",
                color: "var(--tx)",
                fontFamily: "monospace",
                fontSize: 12,
              }}
            />

            {csvModal.rows && (
              <div style={{ marginTop: 12 }}>
                <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                  <span className="rw-pill rw-pill-ok">
                    Valid: {csvModal.validCount}
                  </span>
                  <span className="rw-pill rw-pill-er">
                    Bermasalah: {csvModal.errorCount}
                  </span>
                </div>
                <div style={{ maxHeight: 200, overflowY: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                    <thead>
                      <tr style={{ borderBottom: "1px solid var(--bd2)", textAlign: "left" }}>
                        <th style={{ padding: 6 }}>Baris</th>
                        <th style={{ padding: 6 }}>Blok</th>
                        <th style={{ padding: 6 }}>Nama</th>
                        <th style={{ padding: 6 }}>Validasi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {csvModal.rows.map((row) => (
                        <tr key={row.rowNumber} style={{ borderBottom: "1px solid var(--bd2)" }}>
                          <td style={{ padding: 6 }}>{row.rowNumber}</td>
                          <td style={{ padding: 6 }}>{row.blok_rumah}</td>
                          <td style={{ padding: 6 }}>{row.nama}</td>
                          <td style={{ padding: 6 }}>
                            {row.errors.length > 0 ? (
                              <span style={{ color: "var(--ert)" }}>
                                {row.errors.join("; ")}
                              </span>
                            ) : row.warnings.length > 0 ? (
                              <span style={{ color: "var(--wrt)" }}>
                                {row.warnings.join("; ")}
                              </span>
                            ) : (
                              <span style={{ color: "var(--okt)" }}>OK</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 8,
                marginTop: 14,
              }}
            >
              <button
                type="button"
                className="rw-btn rw-btn-outline"
                onClick={() => setCsvModal(null)}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busy}
                className="rw-btn rw-btn-outline"
                onClick={previewCsv}
              >
                Pratinjau &amp; Validasi
              </button>
              {csvModal.rows && csvModal.validCount > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  className="rw-btn rw-btn-primary"
                  onClick={confirmCsvImport}
                >
                  Impor {csvModal.validCount} Baris Valid
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Keluarga */}
      {deleteTarget && (
        <div
          className="rw-login-overlay"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="rw-card"
            role="alertdialog"
            style={{ width: "100%", maxWidth: 420 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ fontSize: 18, fontWeight: 600 }}>
              Hapus keluarga {deleteTarget.blok_rumah}?
            </h2>
            <p style={{ color: "var(--mu)", fontSize: 13, marginTop: 8, lineHeight: 1.5 }}>
              Data rumah dan {deleteTarget.penghuni.length} anggota keluarga
              akan dihapus. Tindakan ini dicatat di Log Aktivitas. Jika hanya
              pindah sementara, gunakan tombol Arsipkan.
            </p>
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 8,
                marginTop: 16,
              }}
            >
              <button
                type="button"
                className="rw-btn rw-btn-outline"
                onClick={() => setDeleteTarget(null)}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busy}
                className="rw-btn"
                style={{ background: "var(--erb)", color: "var(--ert)" }}
                onClick={confirmDeleteKeluarga}
              >
                Ya, Hapus Keluarga
              </button>
            </div>
          </div>
        </div>
      )}

      {deletePenghuniTarget && (
        <div
          className="rw-login-overlay"
          onClick={() => setDeletePenghuniTarget(null)}
        >
          <div
            className="rw-card"
            role="alertdialog"
            style={{ width: "100%", maxWidth: 400 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ fontSize: 18, fontWeight: 600 }}>
              Hapus penghuni {deletePenghuniTarget.nama}?
            </h2>
            <p style={{ color: "var(--mu)", fontSize: 13, marginTop: 8 }}>
              Data anggota keluarga ini akan dihapus dan dicatat di Log Aktivitas.
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
              <button
                type="button"
                className="rw-btn rw-btn-outline"
                onClick={() => setDeletePenghuniTarget(null)}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busy}
                className="rw-btn"
                style={{ background: "var(--erb)", color: "var(--ert)" }}
                onClick={confirmDeletePenghuni}
              >
                Ya, Hapus Penghuni
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
