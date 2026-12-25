"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import React, { useEffect, useState } from "react";
import type { GoogleHealthReport } from "@/lib/google";
import { formatRoleLabel } from "@/lib/rbac";
import type { BackupManifestRecord, LicenseStatus, Role } from "@/lib/types";

export interface PengaturanProfile {
  nama_rt: string;
  alamat_lingkungan: string;
  jam_layanan: string;
  kata_sambutan: string;
  wa_admin_lupa_pin: string;
}

export interface PengurusSummary {
  id: string;
  username: string;
  nama: string;
  role: Role;
  is_active: boolean;
  must_change_credential: boolean;
}

export interface HealthPayload {
  rtId: string;
  mode: "local" | "google";
  licenseStatus: LicenseStatus;
  redisConfigured: boolean;
  googleHealth: GoogleHealthReport;
  namaRt: string;
  schemaVersion: string;
  expiredAt?: string;
  graceUntil?: string;
  initialBackups?: BackupManifestRecord[];
  initialPengaturan?: PengaturanProfile;
  initialPengurus?: PengurusSummary[];
}

type SuperTab = "rt" | "lisensi" | "google" | "backup" | "reset";

export function SuperAdminClient({
  initialHealth,
}: {
  initialHealth: HealthPayload;
}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const urlTab = searchParams.get("tab");
  const validTab = (v: string | null): SuperTab =>
    v === "rt" || v === "google" || v === "backup" || v === "reset" ? v : "lisensi";

  const [tab, setTab] = useState<SuperTab>(() => validTab(urlTab));
  const [health, setHealth] = useState<HealthPayload>(initialHealth);
  const [backups, setBackups] = useState<BackupManifestRecord[]>(
    initialHealth.initialBackups || []
  );
  const [pengurus, setPengurus] = useState<PengurusSummary[]>(
    initialHealth.initialPengurus || []
  );

  // Form Profil RT
  const [namaRt, setNamaRt] = useState(
    initialHealth.initialPengaturan?.nama_rt || initialHealth.namaRt || initialHealth.rtId
  );
  const [alamatRt, setAlamatRt] = useState(
    initialHealth.initialPengaturan?.alamat_lingkungan || ""
  );
  const [jamLayanan, setJamLayanan] = useState(
    initialHealth.initialPengaturan?.jam_layanan || "Senin–Sabtu, 08.00–20.00 WIB"
  );
  const [kataSambutan, setKataSambutan] = useState(
    initialHealth.initialPengaturan?.kata_sambutan || ""
  );
  const [waAdmin, setWaAdmin] = useState(
    initialHealth.initialPengaturan?.wa_admin_lupa_pin || ""
  );

  // Form Tambah Pengurus
  const [pNama, setPNama] = useState("");
  const [pUser, setPUser] = useState("");
  const [pRole, setPRole] = useState<"ketua_rt" | "bendahara" | "sekretaris" | "pengurus">("ketua_rt");
  const [pPass, setPPass] = useState("");
  const [issuedCreds, setIssuedCreds] = useState<Record<string, string>>({});
  const [editModal, setEditModal] = useState<{
    id: string;
    nama: string;
    username: string;
    role: "ketua_rt" | "bendahara" | "sekretaris" | "pengurus";
    password: string;
  } | null>(null);
  const [deletePengurusTarget, setDeletePengurusTarget] = useState<PengurusSummary | null>(null);
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Restore / Reset form state
  const [restoreTargetId, setRestoreTargetId] = useState<string | null>(null);
  const [restorePhrase, setRestorePhrase] = useState("");

  const validBackups = backups.filter((b) => b.status === "valid");
  const [resetBackupId, setResetBackupId] = useState<string>(
    validBackups[0]?.id || ""
  );
  const [resetPermintaan, setResetPermintaan] = useState("");
  const [resetPhrase, setResetPhrase] = useState("");

  useEffect(() => {
    setTab(validTab(urlTab));
  }, [urlTab]);

  useEffect(() => {
    if (!resetBackupId && validBackups[0]?.id) {
      setResetBackupId(validBackups[0].id);
    }
  }, [backups, resetBackupId, validBackups]);

  function selectTab(next: SuperTab) {
    setTab(next);
    setMsg("");
    setErr("");
    router.replace(`${pathname}?tab=${next}`, { scroll: false });
  }

  async function recheckHealth() {
    setChecking(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/api/super-admin/health");
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Gagal memeriksa koneksi.");
        return;
      }
      setHealth((prev) => ({ ...prev, ...(data as HealthPayload) }));
      setMsg("Pemeriksaan koneksi Google selesai.");
      // Client state already refreshed via API
    } catch {
      setErr("Gagal menghubungi server.");
    } finally {
      setChecking(false);
    }
  }

  async function callPlatform(payload: Record<string, unknown>, okMsg: string) {
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/api/super-admin/platform", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setErr(json.error || "Gagal memproses operasi platform.");
        return false;
      }
      setMsg(okMsg);
      const reload = await fetch("/api/super-admin/platform");
      if (reload.ok) {
        const d = await reload.json();
        const nextBackups: BackupManifestRecord[] = d.backups || [];
        setBackups(nextBackups);
        if (d.pengurus) setPengurus(d.pengurus);
        if (d.pengaturan) {
          setHealth((prev) => ({
            ...prev,
            namaRt: d.pengaturan.nama_rt || prev.namaRt,
          }));
        }
        if (d.license) {
          setHealth((prev) => ({
            ...prev,
            licenseStatus: d.license.status,
            expiredAt: d.license.expiredAt,
            graceUntil: d.license.graceUntil,
          }));
        }
        const firstValid = nextBackups.find((b) => b.status === "valid");
        if (firstValid) setResetBackupId(firstValid.id);
      }
      // Client state already refreshed via API
      return true;
    } catch {
      setErr("Gagal menghubungi server.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {/* Header + Tab Navigation */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
        }}
      >
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link
            href="/super-admin"
            className="rw-btn rw-btn-outline"
            style={{ minHeight: 36, padding: "0 14px", fontSize: 13 }}
          >
            Ringkasan Sistem
          </Link>
          {(
            [
              ["rt", "Profil RT & Pengurus"],
              ["lisensi", "Lisensi"],
              ["google", "Koneksi Google"],
              ["backup", `Backup & Restore (${backups.length})`],
              ["reset", "Reset Data"],
            ] as [SuperTab, string][]
          ).map(([key, label]) => (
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
      </div>

      {/* Prominent Status Banner */}
      {(msg || err) && (
        <div
          className="rw-card"
          role="status"
          style={{
            background: err ? "var(--erb)" : "var(--okb)",
            color: err ? "var(--ert)" : "var(--okt)",
            borderColor: err ? "var(--erbd)" : "var(--bd)",
          }}
        >
          {err || msg}
        </div>
      )}

      {/* Summary Strip */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
          gap: 12,
        }}
      >
        <div className="rw-card">
          <div style={{ fontSize: 12, color: "var(--mu)" }}>Instalasi RT</div>
          <div style={{ fontSize: 17, fontWeight: 600, marginTop: 4 }}>
            {health.namaRt}
          </div>
          <div style={{ fontSize: 12, color: "var(--mu)", marginTop: 4 }}>
            ID: {health.rtId} · Skema v{health.schemaVersion}
          </div>
        </div>

        <div className="rw-card">
          <div style={{ fontSize: 12, color: "var(--mu)" }}>Mode Penyimpanan</div>
          <div style={{ fontSize: 17, fontWeight: 600, marginTop: 4 }}>
            {health.mode === "google" ? "Google OAuth + Redis" : "Lokal (Simulasi)"}
          </div>
          <div style={{ marginTop: 6 }}>
            <span
              className={`rw-pill ${health.redisConfigured ? "rw-pill-ok" : "rw-pill-wr"}`}
            >
              {health.redisConfigured ? "Upstash Redis Siap" : "Redis Lokal (In-Memory)"}
            </span>
          </div>
        </div>

        <div className="rw-card">
          <div style={{ fontSize: 12, color: "var(--mu)" }}>Status Lisensi</div>
          <div style={{ fontSize: 17, fontWeight: 600, marginTop: 4, textTransform: "capitalize" }}>
            {health.licenseStatus === "nonaktif_manual" ? "Baca Saja (Nonaktif)" : health.licenseStatus}
          </div>
          <div style={{ fontSize: 12, color: "var(--mu)", marginTop: 4 }}>
            Berakhir: {health.expiredAt ? health.expiredAt.slice(0, 10) : "-"}
          </div>
        </div>
      </div>

      {/* TAB: PROFIL RT & PENGURUS */}
      {tab === "rt" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <form
            className="rw-card"
            style={{ display: "flex", flexDirection: "column", gap: 12 }}
            onSubmit={async (e) => {
              e.preventDefault();
              await callPlatform(
                {
                  action: "update_rt_profile",
                  nama_rt: namaRt,
                  alamat_lingkungan: alamatRt,
                  jam_layanan: jamLayanan,
                  kata_sambutan: kataSambutan,
                  wa_admin_lupa_pin: waAdmin,
                },
                "Profil & pengaturan RT berhasil disimpan."
              );
            }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 600 }}>
              Pengaturan Identitas &amp; Sambutan RT
            </h2>
            <p className="mu" style={{ fontSize: 13 }}>
              Mengatur nama RT, kata sambutan, alamat, dan jam layanan yang tampil di halaman depan serta footer.
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
              <label style={{ fontSize: 12 }}>
                Nama RT
                <input
                  required
                  value={namaRt}
                  onChange={(e) => setNamaRt(e.target.value)}
                  placeholder="Contoh: RT 05 · Perumahan Graha Asri"
                  style={{ display: "block", width: "100%", minHeight: 38, marginTop: 4, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                />
              </label>
              <label style={{ fontSize: 12 }}>
                Alamat / Wilayah (Footer)
                <input
                  value={alamatRt}
                  onChange={(e) => setAlamatRt(e.target.value)}
                  placeholder="Contoh: Jl. Graha Asri Raya, Kel. Sukamaju"
                  style={{ display: "block", width: "100%", minHeight: 38, marginTop: 4, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                />
              </label>
              <label style={{ fontSize: 12 }}>
                Jam Layanan (Footer)
                <input
                  value={jamLayanan}
                  onChange={(e) => setJamLayanan(e.target.value)}
                  placeholder="Senin–Sabtu, 08.00–20.00 WIB"
                  style={{ display: "block", width: "100%", minHeight: 38, marginTop: 4, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                />
              </label>
              <label style={{ fontSize: 12 }}>
                WhatsApp Admin (Lupa PIN)
                <input
                  value={waAdmin}
                  onChange={(e) => setWaAdmin(e.target.value)}
                  placeholder="6281234567890"
                  style={{ display: "block", width: "100%", minHeight: 38, marginTop: 4, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                />
              </label>
            </div>
            <label style={{ fontSize: 12 }}>
              Kata Sambutan (Halaman Depan)
              <textarea
                rows={2}
                value={kataSambutan}
                onChange={(e) => setKataSambutan(e.target.value)}
                placeholder="Selamat datang di portal digital lingkungan kita..."
                style={{ display: "block", width: "100%", marginTop: 4, padding: 10, borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
              />
            </label>
            <div>
              <button type="submit" disabled={busy} className="rw-btn rw-btn-primary">
                Simpan Profil RT
              </button>
            </div>
          </form>

          <form
            className="rw-card"
            style={{ display: "flex", flexDirection: "column", gap: 12 }}
            onSubmit={async (e) => {
              e.preventDefault();
              const createdUsername = pUser.trim();
              const createdPass = pPass.trim();
              const ok = await callPlatform(
                {
                  action: "create_pengurus",
                  nama: pNama,
                  username: createdUsername,
                  role: pRole,
                  password: createdPass,
                },
                `Akun pengurus ${pNama} (${createdUsername}) berhasil dibuat. Sandi aktif sementara: ${createdPass}`
              );
              if (ok) {
                setIssuedCreds((prev) => ({ ...prev, [createdUsername]: createdPass }));
                setPNama("");
                setPUser("");
                setPPass("");
              }
            }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 600 }}>
              Tambah Akun Pengurus / Ketua RT
            </h2>
            <p className="mu" style={{ fontSize: 13 }}>
              Saat sistem baru pertama kali live, hanya ada akun Super Admin. Buat akun Ketua RT / Pengurus di sini agar pengurus bisa login di <code>/login</code>.
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
              <label style={{ fontSize: 12 }}>
                Nama Lengkap
                <input
                  required
                  value={pNama}
                  onChange={(e) => setPNama(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  style={{ display: "block", width: "100%", minHeight: 38, marginTop: 4, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                />
              </label>
              <label style={{ fontSize: 12 }}>
                Username Login
                <input
                  required
                  value={pUser}
                  onChange={(e) => setPUser(e.target.value)}
                  placeholder="Contoh: ketuart05"
                  style={{ display: "block", width: "100%", minHeight: 38, marginTop: 4, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                />
              </label>
              <label style={{ fontSize: 12 }}>
                Jabatan
                <select
                  value={pRole}
                  onChange={(e) => setPRole(e.target.value as typeof pRole)}
                  style={{ display: "block", width: "100%", minHeight: 38, marginTop: 4, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                >
                  <option value="ketua_rt">Ketua RT</option>
                  <option value="bendahara">Bendahara</option>
                  <option value="sekretaris">Sekretaris</option>
                  <option value="pengurus">Pengurus RT</option>
                </select>
              </label>
              <label style={{ fontSize: 12 }}>
                PIN / Sandi Sementara
                <input
                  required
                  value={pPass}
                  onChange={(e) => setPPass(e.target.value)}
                  placeholder="Contoh: 2801ac*"
                  style={{ display: "block", width: "100%", minHeight: 38, marginTop: 4, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                />
              </label>
            </div>
            <div>
              <button type="submit" disabled={busy} className="rw-btn rw-btn-primary">
                Tambah Akun Pengurus
              </button>
            </div>
          </form>

          <section className="rw-card">
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 10 }}>
              Daftar Akun Pengurus ({pengurus.length})
            </h2>
            {pengurus.length === 0 ? (
              <p className="mu" style={{ fontSize: 13 }}>
                Belum ada akun pengurus. Gunakan form di atas untuk menambahkan Ketua RT atau Pengurus pertama.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column" }}>
                {pengurus.map((u) => (
                  <div
                    key={u.id}
                    style={{
                      padding: "10px 0",
                      borderTop: "1px solid var(--bd2)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>
                        {u.nama}{" "}
                        <span className="rw-pill rw-pill-ok" style={{ marginLeft: 6 }}>
                          {formatRoleLabel(u.role)}
                        </span>
                        <span className={`rw-pill ${u.is_active ? "rw-pill-ok" : "rw-pill-er"}`} style={{ marginLeft: 6 }}>
                          {u.is_active ? "Aktif" : "Nonaktif"}
                        </span>
                      </div>
                      <div className="mu" style={{ fontSize: 12 }}>
                        Username: <code>{u.username}</code> · Sandi:{" "}
                        {issuedCreds[u.username] ? (
                          <code style={{ color: "var(--okt)", fontWeight: 600 }}>
                            {issuedCreds[u.username]}
                          </code>
                        ) : (
                          <span>
                            {u.must_change_credential
                              ? "Sandi sementara (terenkripsi — klik Edit untuk atur ulang)"
                              : "Sudah diganti pengguna (terenkripsi)"}
                          </span>
                        )}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        disabled={busy}
                        className="rw-btn rw-btn-outline"
                        style={{ minHeight: 30, padding: "0 12px", fontSize: 12 }}
                        onClick={() =>
                          setEditModal({
                            id: u.id,
                            nama: u.nama,
                            username: u.username,
                            role: (u.role as "ketua_rt" | "bendahara" | "sekretaris" | "pengurus") || "pengurus",
                            password: "",
                          })
                        }
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        className="rw-btn rw-btn-outline"
                        style={{ minHeight: 30, padding: "0 12px", fontSize: 12 }}
                        onClick={() =>
                          callPlatform(
                            { action: "toggle_user_active", user_id: u.id },
                            `Status akun ${u.username} diperbarui.`
                          )
                        }
                      >
                        {u.is_active ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        className="rw-btn rw-btn-outline"
                        style={{ minHeight: 30, padding: "0 12px", fontSize: 12, color: "var(--ert)", borderColor: "var(--erbd)" }}
                        onClick={() => setDeletePengurusTarget(u)}
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {editModal && (
            <div className="rw-login-overlay" onClick={() => setEditModal(null)}>
              <form
                className="rw-card"
                style={{ width: "100%", maxWidth: 440, display: "flex", flexDirection: "column", gap: 12 }}
                onClick={(e) => e.stopPropagation()}
                onSubmit={async (e) => {
                  e.preventDefault();
                  const target = editModal;
                  setEditModal(null);
                  const ok = await callPlatform(
                    {
                      action: "edit_pengurus",
                      user_id: target.id,
                      nama: target.nama,
                      username: target.username,
                      role: target.role,
                      password: target.password.trim() || undefined,
                    },
                    target.password.trim()
                      ? `Akun ${target.username} diperbarui. Sandi baru: ${target.password.trim()}`
                      : `Akun ${target.username} diperbarui.`
                  );
                  if (ok && target.password.trim()) {
                    setIssuedCreds((prev) => ({
                      ...prev,
                      [target.username.trim()]: target.password.trim(),
                    }));
                  }
                }}
              >
                <h2 style={{ fontSize: 18, fontWeight: 600 }}>Edit Akun Pengurus</h2>
                <label style={{ fontSize: 12 }}>
                  Nama Lengkap
                  <input
                    required
                    value={editModal.nama}
                    onChange={(e) => setEditModal({ ...editModal, nama: e.target.value })}
                    style={{ display: "block", width: "100%", minHeight: 38, marginTop: 4, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                  />
                </label>
                <label style={{ fontSize: 12 }}>
                  Username
                  <input
                    required
                    value={editModal.username}
                    onChange={(e) => setEditModal({ ...editModal, username: e.target.value })}
                    style={{ display: "block", width: "100%", minHeight: 38, marginTop: 4, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                  />
                </label>
                <label style={{ fontSize: 12 }}>
                  Jabatan
                  <select
                    value={editModal.role}
                    onChange={(e) => setEditModal({ ...editModal, role: e.target.value as typeof editModal.role })}
                    style={{ display: "block", width: "100%", minHeight: 38, marginTop: 4, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                  >
                    <option value="ketua_rt">Ketua RT</option>
                    <option value="bendahara">Bendahara</option>
                    <option value="sekretaris">Sekretaris</option>
                    <option value="pengurus">Pengurus RT</option>
                  </select>
                </label>
                <label style={{ fontSize: 12 }}>
                  Ganti PIN / Sandi Baru (kosongkan jika tidak diubah)
                  <input
                    value={editModal.password}
                    onChange={(e) => setEditModal({ ...editModal, password: e.target.value })}
                    placeholder="Contoh: 2801ac*"
                    style={{ display: "block", width: "100%", minHeight: 38, marginTop: 4, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
                  />
                </label>
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                  <button type="button" className="rw-btn rw-btn-outline" onClick={() => setEditModal(null)}>
                    Batal
                  </button>
                  <button type="submit" disabled={busy} className="rw-btn rw-btn-primary">
                    Simpan Perubahan
                  </button>
                </div>
              </form>
            </div>
          )}

          {deletePengurusTarget && (
            <div className="rw-login-overlay" onClick={() => setDeletePengurusTarget(null)}>
              <div
                className="rw-card"
                role="alertdialog"
                style={{ width: "100%", maxWidth: 400 }}
                onClick={(e) => e.stopPropagation()}
              >
                <h2 style={{ fontSize: 18, fontWeight: 600 }}>
                  Hapus akun {deletePengurusTarget.nama}?
                </h2>
                <p className="mu" style={{ fontSize: 13, marginTop: 8 }}>
                  Akun <code>{deletePengurusTarget.username}</code> dan seluruh sesi loginnya akan dihapus permanen.
                </p>
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
                  <button type="button" className="rw-btn rw-btn-outline" onClick={() => setDeletePengurusTarget(null)}>
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    className="rw-btn"
                    style={{ background: "var(--erb)", color: "var(--ert)" }}
                    onClick={async () => {
                      const target = deletePengurusTarget;
                      setDeletePengurusTarget(null);
                      await callPlatform(
                        { action: "delete_pengurus", user_id: target.id },
                        `Akun pengurus ${target.username} dihapus.`
                      );
                    }}
                  >
                    Ya, Hapus Akun
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: LISENSI */}
      {tab === "lisensi" && (
        <section id="lisensi" className="rw-card">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
            }}
          >
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 600 }}>
                Lisensi &amp; Mode Baca Saja
              </h2>
              <p style={{ color: "var(--mu)", fontSize: 13, marginTop: 4 }}>
                Status saat ini: <strong>{health.licenseStatus}</strong>
                {health.expiredAt ? ` · Berakhir: ${health.expiredAt.slice(0, 10)}` : ""}
                {health.graceUntil ? ` · Masa tenggang s.d. ${health.graceUntil.slice(0, 10)}` : ""}
              </p>
              <p style={{ color: "var(--mu)", fontSize: 12, marginTop: 6 }}>
                Saat nonaktif/baca saja, pengurus dan warga hanya bisa melihat data — semua aksi tambah/ubah/hapus ditolak otomatis.
              </p>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                disabled={busy}
                className="rw-btn rw-btn-primary"
                style={{ minHeight: 36, padding: "0 16px", fontSize: 13 }}
                onClick={() =>
                  callPlatform(
                    { action: "update_license", mode: "extend", duration_months: 12 },
                    "Lisensi berhasil diperpanjang 12 bulan."
                  )
                }
              >
                Perpanjang 1 Tahun
              </button>
              {health.licenseStatus === "nonaktif_manual" ? (
                <button
                  type="button"
                  disabled={busy}
                  className="rw-btn rw-btn-outline"
                  style={{ minHeight: 36, padding: "0 16px", fontSize: 13 }}
                  onClick={() =>
                    callPlatform(
                      { action: "update_license", mode: "activate" },
                      "Lisensi diaktifkan kembali."
                    )
                  }
                >
                  Aktifkan Kembali
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  className="rw-btn rw-btn-outline"
                  style={{ minHeight: 36, padding: "0 16px", fontSize: 13, color: "var(--ert)" }}
                  onClick={() =>
                    callPlatform(
                      { action: "update_license", mode: "deactivate" },
                      "Aplikasi masuk mode baca saja (nonaktif manual)."
                    )
                  }
                >
                  Nonaktifkan (Baca Saja)
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* TAB: KONEKSI GOOGLE */}
      {tab === "google" && (
        <section id="google" className="rw-card">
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
                Pemeriksaan Koneksi Google
              </h2>
              <p style={{ color: "var(--mu)", fontSize: 13, marginTop: 2 }}>
                Terakhir diperiksa:{" "}
                {health.googleHealth.checkedAt.slice(0, 19).replace("T", " ")}
              </p>
            </div>
            <button
              type="button"
              onClick={recheckHealth}
              disabled={checking}
              className="rw-btn rw-btn-outline"
              style={{ minHeight: 36, padding: "0 16px", fontSize: 13 }}
            >
              {checking ? "Memeriksa..." : "Periksa Koneksi"}
            </button>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: 14,
            }}
          >
            <div
              style={{
                border: "1px solid var(--bd2)",
                borderRadius: 12,
                padding: 14,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong>Google Sheets</strong>
                <span
                  className={`rw-pill ${health.googleHealth.sheets.status === "gagal"
                      ? "rw-pill-er"
                      : health.googleHealth.sheets.status === "terhubung"
                        ? "rw-pill-ok"
                        : "rw-pill-wr"
                    }`}
                >
                  {health.googleHealth.sheets.status}
                </span>
              </div>
              <p style={{ color: "var(--mu)", fontSize: 13, marginTop: 8 }}>
                {health.googleHealth.sheets.spreadsheetTitle ||
                  health.googleHealth.sheets.error ||
                  "-"}
              </p>
              {health.googleHealth.sheets.missingSheets.length > 0 && (
                <p style={{ color: "var(--ert)", fontSize: 12, marginTop: 6 }}>
                  Sheet kurang: {health.googleHealth.sheets.missingSheets.join(", ")}
                </p>
              )}
            </div>

            <div
              style={{
                border: "1px solid var(--bd2)",
                borderRadius: 12,
                padding: 14,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong>Google Drive</strong>
                <span
                  className={`rw-pill ${health.googleHealth.drive.status === "gagal"
                      ? "rw-pill-er"
                      : health.googleHealth.drive.status === "terhubung"
                        ? "rw-pill-ok"
                        : "rw-pill-wr"
                    }`}
                >
                  {health.googleHealth.drive.status}
                </span>
              </div>
              <p style={{ color: "var(--mu)", fontSize: 13, marginTop: 8 }}>
                {health.googleHealth.drive.rootFolderName ||
                  health.googleHealth.drive.error ||
                  "-"}
              </p>
              {health.googleHealth.drive.missingSubfolders.length > 0 && (
                <p style={{ color: "var(--ert)", fontSize: 12, marginTop: 6 }}>
                  Subfolder kurang: {health.googleHealth.drive.missingSubfolders.join(", ")}
                </p>
              )}
            </div>
          </div>
        </section>
      )}

      {/* TAB: BACKUP & RESTORE */}
      {tab === "backup" && (
        <section id="backup" className="rw-card">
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
                Backup &amp; Restore Data RT
              </h2>
              <p style={{ color: "var(--mu)", fontSize: 13, marginTop: 2 }}>
                Cadangan tidak pernah berisi PIN/password asli atau secret. Restore otomatis membuat backup kondisi saat ini lebih dulu.
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              className="rw-btn rw-btn-primary"
              style={{ minHeight: 36, padding: "0 16px", fontSize: 13 }}
              onClick={() =>
                callPlatform(
                  { action: "create_backup", catatan: "Backup manual Super Admin" },
                  "Backup berhasil dibuat dan terverifikasi."
                )
              }
            >
              {busy ? "Memproses..." : "Jalankan Backup"}
            </button>
          </div>

          {backups.length === 0 ? (
            <p style={{ color: "var(--mu)", fontSize: 13 }}>
              Belum ada cadangan tercatat. Klik &ldquo;Jalankan Backup&rdquo; untuk membuat cadangan pertama.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column" }}>
              {backups.map((b) => (
                <div
                  key={b.id}
                  style={{
                    padding: "12px 0",
                    borderTop: "1px solid var(--bd2)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 10,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>
                      {b.jenis} · {b.total_rows} baris{" "}
                      <span
                        className={`rw-pill ${b.status === "valid" ? "rw-pill-ok" : "rw-pill-er"}`}
                        style={{ marginLeft: 6 }}
                      >
                        {b.status}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: "var(--mu)" }}>
                      {b.created_at.slice(0, 19).replace("T", " ")} · {b.catatan || b.id.slice(0, 8)}
                    </div>
                  </div>
                  {b.status === "valid" && (
                    <button
                      type="button"
                      disabled={busy}
                      className="rw-btn rw-btn-outline"
                      style={{ minHeight: 32, padding: "0 14px", fontSize: 12 }}
                      onClick={() => {
                        setRestoreTargetId(b.id);
                        setRestorePhrase("");
                      }}
                    >
                      Pulihkan
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {restoreTargetId && (
            <form
              style={{
                marginTop: 14,
                padding: 14,
                borderRadius: 12,
                border: "1px solid var(--bd)",
                background: "var(--soft)",
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await callPlatform(
                  {
                    action: "restore_backup",
                    backup_id: restoreTargetId,
                    confirm_phrase: restorePhrase.trim(),
                  },
                  "Restore berhasil dijalankan (backup pra-restore telah dibuat)."
                );
                if (ok) {
                  setRestoreTargetId(null);
                  setRestorePhrase("");
                }
              }}
            >
              <strong style={{ fontSize: 13 }}>
                Konfirmasi Restore Backup ({restoreTargetId.slice(0, 8)})
              </strong>
              <input
                required
                value={restorePhrase}
                onChange={(e) => setRestorePhrase(e.target.value)}
                placeholder='Ketik "PULIHKAN" untuk konfirmasi'
                style={{
                  minHeight: 38,
                  padding: "0 12px",
                  borderRadius: 10,
                  border: "1px solid var(--bd)",
                  background: "var(--bg)",
                  color: "var(--tx)",
                }}
              />
              <div style={{ display: "flex", gap: 8 }}>
                <button type="submit" disabled={busy} className="rw-btn rw-btn-primary" style={{ minHeight: 34, padding: "0 14px", fontSize: 12 }}>
                  Jalankan Restore
                </button>
                <button
                  type="button"
                  onClick={() => setRestoreTargetId(null)}
                  className="rw-btn rw-btn-outline"
                  style={{ minHeight: 34, padding: "0 14px", fontSize: 12 }}
                >
                  Batal
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* TAB: RESET DATA (FACTORY RESET) */}
      {tab === "reset" && (
        <section id="reset" className="rw-card">
          <h2 style={{ fontSize: 18, fontWeight: 600, color: "var(--ert)" }}>
            Reset Data Operasional (Factory Reset)
          </h2>
          <p style={{ color: "var(--mu)", fontSize: 13, marginTop: 4, lineHeight: 1.5 }}>
            Menghapus seluruh data operasional RT (rumah, penghuni, iuran, kas, aset, layanan, info, dan akun warga) sambil membuat cadangan pra-reset otomatis. Wajib memilih backup terverifikasi dan menyertakan nomor surat permintaan resmi Pengurus RT.
          </p>

          {validBackups.length === 0 ? (
            <div style={{ marginTop: 14, padding: 14, borderRadius: 12, background: "var(--wrb)", color: "var(--wrt)", fontSize: 13 }}>
              <p style={{ marginBottom: 10 }}>
                Belum ada backup terverifikasi. Buat backup terlebih dahulu sebelum Factory Reset dapat dijalankan.
              </p>
              <button
                type="button"
                disabled={busy}
                className="rw-btn rw-btn-primary"
                style={{ minHeight: 34, padding: "0 14px", fontSize: 12 }}
                onClick={() =>
                  callPlatform(
                    { action: "create_backup", catatan: "Backup pra-Factory Reset" },
                    "Backup terverifikasi berhasil dibuat."
                  )
                }
              >
                Buat Backup Terverifikasi Sekarang
              </button>
            </div>
          ) : (
            <form
              style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 14, maxWidth: 480 }}
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await callPlatform(
                  {
                    action: "factory_reset",
                    backup_id: resetBackupId,
                    permintaan_resmi: resetPermintaan.trim(),
                    confirm_phrase: resetPhrase.trim(),
                  },
                  "Factory Reset selesai dijalankan dan tercatat."
                );
                if (ok) {
                  setResetPermintaan("");
                  setResetPhrase("");
                }
              }}
            >
              <label style={{ fontSize: 12 }}>
                Backup Terverifikasi
                <select
                  value={resetBackupId}
                  onChange={(e) => setResetBackupId(e.target.value)}
                  style={{
                    display: "block",
                    width: "100%",
                    minHeight: 38,
                    marginTop: 4,
                    padding: "0 10px",
                    borderRadius: 10,
                    border: "1px solid var(--bd)",
                    background: "var(--bg)",
                    color: "var(--tx)",
                  }}
                >
                  {validBackups.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.jenis} · {b.created_at.slice(0, 19).replace("T", " ")} ({b.total_rows} baris)
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ fontSize: 12 }}>
                Nomor / Tanggal Surat Permintaan Resmi Pengurus RT
                <input
                  required
                  value={resetPermintaan}
                  onChange={(e) => setResetPermintaan(e.target.value)}
                  placeholder="Contoh: Surat Pengurus No. 012/RT05/XII/2026"
                  style={{
                    display: "block",
                    width: "100%",
                    minHeight: 38,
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
                Konfirmasi (ketik <code>HAPUS SEMUA DATA</code>)
                <input
                  required
                  value={resetPhrase}
                  onChange={(e) => setResetPhrase(e.target.value)}
                  placeholder="HAPUS SEMUA DATA"
                  style={{
                    display: "block",
                    width: "100%",
                    minHeight: 38,
                    marginTop: 4,
                    padding: "0 12px",
                    borderRadius: 10,
                    border: "1px solid var(--bd)",
                    background: "var(--bg)",
                    color: "var(--tx)",
                  }}
                />
              </label>

              <div>
                <button
                  type="submit"
                  disabled={busy}
                  className="rw-btn"
                  style={{ background: "var(--erb)", color: "var(--ert)" }}
                >
                  {busy ? "Memproses..." : "Jalankan Factory Reset"}
                </button>
              </div>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
