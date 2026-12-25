"use client";

import React, { useState } from "react";
import { canManagePengurusAccounts, formatRoleLabel, isPengurusRole } from "@/lib/rbac";
import type { LogAktivitasRecord, Role } from "@/lib/types";

interface SafeUser {
  id: string;
  username: string;
  nama: string;
  role: Role;
  rumah_id: string | null;
  is_active: boolean;
  locked_until: string | null;
  has_active_session: boolean;
}

export function AdminDashboardClient({
  currentRole,
  initialUsers,
  initialLogs,
  initialRumah = [],
  section = "all",
}: {
  currentRole: Role;
  initialUsers: SafeUser[];
  initialLogs: LogAktivitasRecord[];
  initialRumah?: { id: string; blok_rumah: string }[];
  section?: "all" | "akun" | "log";
}) {
  const [users, setUsers] = useState<SafeUser[]>(initialUsers);
  const [logs, setLogs] = useState<LogAktivitasRecord[]>(initialLogs);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [wRumahId, setWRumahId] = useState(initialRumah[0]?.id || "");
  const [wUsername, setWUsername] = useState("");
  const [wNama, setWNama] = useState("");
  const [wPass, setWPass] = useState("");
  const [editModal, setEditModal] = useState<{
    userId: string;
    username: string;
    nama: string;
    rumah_id: string;
    tempCredential: string;
    err?: string;
  } | null>(null);
  const [credModal, setCredModal] = useState<{
    userId: string;
    nama: string;
    tempCredential: string;
    err?: string;
  } | null>(null);

  async function refreshData() {
    const res = await fetch("/api/admin/sessions", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users);
      setLogs(data.logs);
    }
    window.dispatchEvent(new Event("rw:counts-updated"));
  }

  async function handleAction(
    targetUserId: string,
    action: "reset_session" | "unlock_user" | "reset_credential",
    tempCredential?: string
  ) {
    setMessage("");
    setError("");
    if (action === "reset_credential" && !tempCredential) {
      return;
    }

    setBusyId(targetUserId);
    try {
      const res = await fetch("/api/admin/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, targetUserId, tempCredential }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal memproses aksi.");
      } else {
        setMessage(data.message || "Berhasil.");
        await refreshData();
      }
    } catch {
      setError("Gagal menghubungi server.");
    } finally {
      setBusyId(null);
    }
  }

  const canEditPengurus = canManagePengurusAccounts(currentRole);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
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

      {/* Akun & Sesi Login */}
      {(section === "all" || section === "akun") && (
      <section id="akun" className="rw-card">
        <form
          style={{
            marginBottom: 18,
            padding: 14,
            borderRadius: 12,
            border: "1px solid var(--bd2)",
            background: "var(--soft)",
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
          onSubmit={async (e) => {
            e.preventDefault();
            setMessage("");
            setError("");
            setBusyId("create-warga");
            try {
              const res = await fetch("/api/admin/sessions", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "create_warga_account",
                  rumah_id: wRumahId,
                  username: wUsername,
                  nama: wNama,
                  tempCredential: wPass,
                }),
              });
              const data = await res.json().catch(() => ({}));
              if (!res.ok) {
                setError(data.error || "Gagal membuat akun warga.");
              } else {
                setMessage(data.message || "Akun warga berhasil dibuat.");
                if (data.user) {
                  setUsers((prev) => [data.user as SafeUser, ...prev]);
                } else {
                  await refreshData();
                }
                setWUsername("");
                setWNama("");
                setWPass("");
              }
            } catch {
              setError("Gagal menghubungi server.");
            } finally {
              setBusyId(null);
            }
          }}
        >
          <strong style={{ fontSize: 14 }}>Buat Akun Login Warga</strong>
          {initialRumah.length === 0 ? (
            <p className="mu" style={{ fontSize: 12 }}>
              Tambahkan data rumah terlebih dahulu di menu <b>Data Warga</b> sebelum membuat akun login warga.
            </p>
          ) : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "flex-end" }}>
              <label style={{ fontSize: 12 }}>
                Rumah / Blok
                <select
                  value={wRumahId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setWRumahId(id);
                    const r = initialRumah.find((x) => x.id === id);
                    if (r && !wUsername) setWUsername(r.blok_rumah);
                  }}
                  style={{ display: "block", minHeight: 36, marginTop: 4, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                >
                  {initialRumah.map((r) => (
                    <option key={r.id} value={r.id}>
                      Blok {r.blok_rumah}
                    </option>
                  ))}
                </select>
              </label>
              <label style={{ fontSize: 12 }}>
                ID Login (Username / No. WA)
                <input
                  required
                  value={wUsername}
                  onChange={(e) => setWUsername(e.target.value)}
                  placeholder="Contoh: A-12"
                  style={{ display: "block", minHeight: 36, marginTop: 4, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                />
              </label>
              <label style={{ fontSize: 12, flex: "1 1 160px" }}>
                Nama Akun
                <input
                  required
                  value={wNama}
                  onChange={(e) => setWNama(e.target.value)}
                  placeholder="Contoh: Keluarga Blok A-12"
                  style={{ display: "block", width: "100%", minHeight: 36, marginTop: 4, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                />
              </label>
              <label style={{ fontSize: 12 }}>
                PIN / Sandi Awal
                <input
                  required
                  value={wPass}
                  onChange={(e) => setWPass(e.target.value)}
                  placeholder="Contoh: 2801ac*"
                  style={{ display: "block", minHeight: 36, marginTop: 4, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                />
              </label>
              <button
                type="submit"
                disabled={busyId === "create-warga"}
                className="rw-btn rw-btn-primary"
                style={{ minHeight: 36, padding: "0 16px", fontSize: 13 }}
              >
                Buat Akun Warga
              </button>
            </div>
          )}
          <p className="mu" style={{ fontSize: 11 }}>
            PIN / Sandi minimal 6 karakter dan wajib kombinasi huruf, angka, dan simbol (contoh: <code>2801ac*</code>).
          </p>
        </form>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
            marginBottom: 14,
          }}
        >
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 600 }}>
              Akun &amp; Sesi Login RT
            </h2>
            <p style={{ color: "var(--mu)", fontSize: 13, marginTop: 2 }}>
              {canEditPengurus
                ? "Anda dapat mengelola sesi/reset akun Warga dan Pengurus."
                : "Anda dapat mengelola akun Warga. Akun Pengurus hanya dikelola Ketua RT atau Super Admin."}
            </p>
          </div>
          <button
            type="button"
            onClick={refreshData}
            className="rw-btn rw-btn-outline"
            style={{ minHeight: 36, padding: "0 16px", fontSize: 13 }}
          >
            Muat Ulang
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
                <th style={{ padding: "10px 8px" }}>Nama</th>
                <th style={{ padding: "10px 8px" }}>ID Login</th>
                <th style={{ padding: "10px 8px" }}>Jabatan</th>
                <th style={{ padding: "10px 8px" }}>Sesi</th>
                <th style={{ padding: "10px 8px" }}>Status</th>
                <th style={{ padding: "10px 8px" }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const isTargetPengurus = isPengurusRole(u.role);
                const allowed = !isTargetPengurus || canEditPengurus;
                const isLocked =
                  u.locked_until && Date.parse(u.locked_until) > Date.now();

                return (
                  <tr
                    key={u.id}
                    style={{
                      borderBottom: "1px solid var(--bd2)",
                      fontSize: 13,
                    }}
                  >
                    <td style={{ padding: "10px 8px", fontWeight: 500 }}>
                      {u.nama}
                    </td>
                    <td style={{ padding: "10px 8px" }}>{u.username}</td>
                    <td style={{ padding: "10px 8px" }}>
                      {formatRoleLabel(u.role)}
                    </td>
                    <td style={{ padding: "10px 8px" }}>
                      <span
                        className={`rw-pill ${
                          u.has_active_session ? "rw-pill-ok" : "rw-pill-wr"
                        }`}
                      >
                        {u.has_active_session ? "Aktif" : "Tidak ada"}
                      </span>
                    </td>
                    <td style={{ padding: "10px 8px" }}>
                      <span
                        className={`rw-pill ${
                          isLocked
                            ? "rw-pill-er"
                            : u.is_active
                            ? "rw-pill-ok"
                            : "rw-pill-wr"
                        }`}
                      >
                        {isLocked
                          ? "Terkunci"
                          : u.is_active
                          ? "Aktif"
                          : "Nonaktif"}
                      </span>
                    </td>
                    <td style={{ padding: "10px 8px" }}>
                      {allowed ? (
                        <div
                          style={{
                            display: "flex",
                            gap: 6,
                            flexWrap: "wrap",
                          }}
                        >
                          <button
                            type="button"
                            disabled={busyId === u.id}
                            onClick={() =>
                              setEditModal({
                                userId: u.id,
                                username: u.username,
                                nama: u.nama,
                                rumah_id: u.rumah_id || "",
                                tempCredential: "",
                              })
                            }
                            className="rw-btn rw-btn-outline"
                            style={{
                              minHeight: 32,
                              padding: "0 12px",
                              fontSize: 12,
                            }}
                          >
                            Edit ID/Sandi
                          </button>
                          <button
                            type="button"
                            disabled={busyId === u.id}
                            onClick={() => handleAction(u.id, "reset_session")}
                            className="rw-btn rw-btn-outline"
                            style={{
                              minHeight: 32,
                              padding: "0 12px",
                              fontSize: 12,
                            }}
                          >
                            Reset Sesi
                          </button>
                          <button
                            type="button"
                            disabled={busyId === u.id}
                            onClick={() =>
                              setCredModal({
                                userId: u.id,
                                nama: u.nama,
                                tempCredential: "",
                              })
                            }
                            className="rw-btn rw-btn-outline"
                            style={{
                              minHeight: 32,
                              padding: "0 12px",
                              fontSize: 12,
                            }}
                          >
                            Reset PIN
                          </button>
                          {isLocked && (
                            <button
                              type="button"
                              disabled={busyId === u.id}
                              onClick={() => handleAction(u.id, "unlock_user")}
                              className="rw-btn rw-btn-primary"
                              style={{
                                minHeight: 32,
                                padding: "0 12px",
                                fontSize: 12,
                              }}
                            >
                              Buka Kunci
                            </button>
                          )}
                        </div>
                      ) : (
                        <span style={{ color: "var(--mu)", fontSize: 12 }}>
                          Hanya Ketua RT
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      )}

      {/* Log Aktivitas (Read-only) */}
      {(section === "all" || section === "log") && (
      <section id="log" className="rw-card">
        <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 4 }}>
          Log Aktivitas RT (Read-Only)
        </h2>
        <p style={{ color: "var(--mu)", fontSize: 13, marginBottom: 14 }}>
          Catatan audit aktivitas penting; tidak dapat diubah atau dihapus.
        </p>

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
                <th style={{ padding: "8px" }}>Waktu</th>
                <th style={{ padding: "8px" }}>Peran</th>
                <th style={{ padding: "8px" }}>Aksi</th>
                <th style={{ padding: "8px" }}>Ringkasan</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr
                  key={log.id}
                  style={{
                    borderBottom: "1px solid var(--bd2)",
                    fontSize: 13,
                  }}
                >
                  <td style={{ padding: "8px", whiteSpace: "nowrap" }}>
                    {new Date(log.created_at).toLocaleString("id-ID", {
                      timeZone: "Asia/Jakarta",
                    })}
                  </td>
                  <td style={{ padding: "8px" }}>{log.actor_role}</td>
                  <td style={{ padding: "8px", fontWeight: 500 }}>
                    {log.action}
                  </td>
                  <td style={{ padding: "8px", color: "var(--mu)" }}>
                    {log.summary}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      )}

      {credModal && (
        <div className="rw-login-overlay" onClick={() => setCredModal(null)}>
          <form
            className="rw-card"
            style={{ width: "100%", maxWidth: 420 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!credModal.tempCredential.trim()) return;
              setBusyId(credModal.userId);
              setCredModal((prev) => (prev ? { ...prev, err: "" } : null));
              try {
                const res = await fetch("/api/admin/sessions", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    action: "reset_credential",
                    targetUserId: credModal.userId,
                    tempCredential: credModal.tempCredential.trim(),
                  }),
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                  setCredModal((prev) => (prev ? { ...prev, err: data.error || "Gagal menyimpan PIN." } : null));
                } else {
                  setCredModal(null);
                  setMessage(data.message || "PIN sementara disimpan.");
                }
              } catch {
                setCredModal((prev) => (prev ? { ...prev, err: "Gagal menghubungi server." } : null));
              } finally {
                setBusyId(null);
              }
            }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 600 }}>
              Reset PIN / Kata Sandi ({credModal.nama})
            </h2>
            <p className="mu" style={{ fontSize: 12, marginTop: 6 }}>
              Masukkan PIN / kata sandi sementara (kombinasi huruf, angka, karakter khusus, contoh: 2801ac*).
            </p>
            {credModal.err && (
              <div style={{ marginTop: 10, padding: "8px 10px", borderRadius: 8, background: "var(--erb)", color: "var(--ert)", fontSize: 12 }}>
                {credModal.err}
              </div>
            )}
            <input
              required
              value={credModal.tempCredential}
              onChange={(e) =>
                setCredModal({ ...credModal, tempCredential: e.target.value })
              }
              placeholder="Contoh: 2801ac*"
              style={{
                width: "100%",
                minHeight: 40,
                marginTop: 12,
                padding: "0 12px",
                borderRadius: 10,
                border: "1px solid var(--bd)",
                background: "var(--bg)",
                color: "var(--tx)",
              }}
            />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
              <button type="button" className="rw-btn rw-btn-outline" onClick={() => setCredModal(null)}>
                Batal
              </button>
              <button type="submit" className="rw-btn rw-btn-primary">
                Simpan PIN Sementara
              </button>
            </div>
          </form>
        </div>
      )}

      {editModal && (
        <div className="rw-login-overlay" onClick={() => setEditModal(null)}>
          <form
            className="rw-card"
            style={{ width: "100%", maxWidth: 440, display: "flex", flexDirection: "column", gap: 10 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              const target = editModal;
              setBusyId(target.userId);
              setMessage("");
              setError("");
              setEditModal((prev) => (prev ? { ...prev, err: "" } : null));
              try {
                const res = await fetch("/api/admin/sessions", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    action: "edit_account",
                    targetUserId: target.userId,
                    username: target.username,
                    nama: target.nama,
                    rumah_id: target.rumah_id || undefined,
                    tempCredential: target.tempCredential.trim() || undefined,
                  }),
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                  setEditModal((prev) => (prev ? { ...prev, err: data.error || "Gagal memperbarui akun." } : null));
                } else {
                  setEditModal(null);
                  setMessage(data.message || "Akun diperbarui.");
                  setUsers((prev) =>
                    prev.map((u) =>
                      u.id === target.userId
                        ? { ...u, username: target.username.trim(), nama: target.nama.trim() }
                        : u
                    )
                  );
                }
              } catch {
                setEditModal((prev) => (prev ? { ...prev, err: "Gagal menghubungi server." } : null));
              } finally {
                setBusyId(null);
              }
            }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 600 }}>Edit ID Login &amp; Sandi</h2>
            {editModal.err && (
              <div style={{ padding: "8px 10px", borderRadius: 8, background: "var(--erb)", color: "var(--ert)", fontSize: 12 }}>
                {editModal.err}
              </div>
            )}
            <label style={{ fontSize: 12 }}>
              ID Login (Username / No. WA)
              <input
                required
                value={editModal.username}
                onChange={(e) => setEditModal({ ...editModal, username: e.target.value })}
                style={{ display: "block", width: "100%", minHeight: 38, marginTop: 4, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
              />
            </label>
            <label style={{ fontSize: 12 }}>
              Nama Akun
              <input
                required
                value={editModal.nama}
                onChange={(e) => setEditModal({ ...editModal, nama: e.target.value })}
                style={{ display: "block", width: "100%", minHeight: 38, marginTop: 4, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
              />
            </label>
            <label style={{ fontSize: 12 }}>
              PIN / Sandi Baru (kosongkan jika tidak diubah)
              <input
                value={editModal.tempCredential}
                onChange={(e) => setEditModal({ ...editModal, tempCredential: e.target.value })}
                placeholder="Contoh: 2801ac*"
                style={{ display: "block", width: "100%", minHeight: 38, marginTop: 4, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
              />
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
              <button type="button" className="rw-btn rw-btn-outline" onClick={() => setEditModal(null)}>Batal</button>
              <button type="submit" className="rw-btn rw-btn-primary">Simpan Perubahan</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
