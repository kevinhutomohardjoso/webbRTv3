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
  section = "all",
}: {
  currentRole: Role;
  initialUsers: SafeUser[];
  initialLogs: LogAktivitasRecord[];
  section?: "all" | "akun" | "log";
}) {
  const [users, setUsers] = useState<SafeUser[]>(initialUsers);
  const [logs, setLogs] = useState<LogAktivitasRecord[]>(initialLogs);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [credModal, setCredModal] = useState<{
    userId: string;
    nama: string;
    tempCredential: string;
  } | null>(null);

  async function refreshData() {
    const res = await fetch("/api/admin/sessions");
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users);
      setLogs(data.logs);
    }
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
              const target = credModal;
              setCredModal(null);
              await handleAction(
                target.userId,
                "reset_credential",
                target.tempCredential.trim()
              );
            }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 600 }}>
              Reset PIN / Kata Sandi ({credModal.nama})
            </h2>
            <p className="mu" style={{ fontSize: 12, marginTop: 6 }}>
              Masukkan PIN / kata sandi sementara (kombinasi huruf, angka, karakter khusus, contoh: 2801ac*).
            </p>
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
    </div>
  );
}
