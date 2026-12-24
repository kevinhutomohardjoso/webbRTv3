"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "./ui/Icon";

interface LoginModalProps {
  open: boolean;
  onClose?: () => void;
  closable?: boolean;
  waAdminPhone?: string;
}

type Step = "form" | "change_credential" | "pick_area";

export function LoginModal({
  open,
  onClose,
  closable = true,
  waAdminPhone = "6281234567890",
}: LoginModalProps) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("form");
  const [identifier, setIdentifier] = useState("");
  const [credential, setCredential] = useState("");
  const [newCredential, setNewCredential] = useState("");
  const [confirmCredential, setConfirmCredential] = useState("");
  const [role, setRole] = useState<string>("warga");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  const waUrl = `https://wa.me/${waAdminPhone}?text=${encodeURIComponent(
    "Halo Pengurus, saya lupa PIN/kata sandi login RukunWarga. Mohon reset."
  )}`;

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, credential }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal masuk.");
        return;
      }

      setRole(data.user.role);
      if (data.user.mustChangeCredential) {
        setStep("change_credential");
        return;
      }

      if (data.user.role === "warga") {
        router.push("/portal");
        router.refresh();
      } else {
        setStep("pick_area");
      }
    } catch {
      setError("Gagal menghubungi server.");
    } finally {
      setBusy(false);
    }
  }

  async function handleChangeCredential(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/change-credential", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newCredential, confirmCredential }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal memperbarui PIN / kata sandi.");
        return;
      }
      if (role === "warga") {
        router.push("/portal");
        router.refresh();
      } else {
        setStep("pick_area");
      }
    } catch {
      setError("Gagal menghubungi server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="rw-login-overlay"
      onClick={() => {
        if (closable && onClose) onClose();
      }}
    >
      <div
        className="rw-login-card"
        role="dialog"
        aria-modal="true"
        aria-label="Masuk RukunWarga"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            fontWeight: 600,
            fontSize: 15,
            marginBottom: 18,
          }}
        >
          <span
            style={{
              width: 30,
              height: 30,
              borderRadius: 8,
              background: "#00DF81",
              color: "#032221",
              display: "grid",
              placeItems: "center",
            }}
          >
            <Icon name="building-community" size={18} />
          </span>
          <span>RukunWarga</span>
          {closable && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              style={{
                marginLeft: "auto",
                background: "none",
                border: "1.5px solid transparent",
                borderRadius: "9999px",
                color: "#AACBC4",
                width: 40,
                height: 40,
                display: "grid",
                placeItems: "center",
                cursor: "pointer",
              }}
            >
              <Icon name="x" size={20} />
            </button>
          )}
        </div>

        {step === "form" && (
          <form onSubmit={handleLogin}>
            <h2 style={{ fontSize: 22, fontWeight: 600 }}>
              Selamat datang kembali
            </h2>
            <p
              style={{
                color: "#AACBC4",
                fontSize: 13,
                marginTop: 6,
                marginBottom: 14,
                lineHeight: 1.5,
              }}
            >
              Masuk untuk melihat data rumah dan informasi RT.
            </p>

            <label
              htmlFor="login-id"
              style={{
                display: "block",
                fontSize: 12,
                color: "#AACBC4",
                marginBottom: 6,
              }}
            >
              Blok / Kode Rumah atau username
            </label>
            <input
              id="login-id"
              className="rw-login-input"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Contoh: A-12 atau ketuart05"
              autoComplete="username"
              required
            />

            <label
              htmlFor="login-cred"
              style={{
                display: "block",
                fontSize: 12,
                color: "#AACBC4",
                marginTop: 12,
                marginBottom: 6,
              }}
            >
              PIN / Kata sandi
            </label>
            <input
              id="login-cred"
              type="password"
              className="rw-login-input"
              value={credential}
              onChange={(e) => setCredential(e.target.value)}
              placeholder="Kombinasi huruf, angka, simbol"
              autoComplete="current-password"
              required
            />

            <a
              href={waUrl}
              target="_blank"
              rel="noreferrer"
              style={{
                display: "inline-block",
                marginTop: 10,
                color: "#2CC295",
                fontSize: 12,
              }}
            >
              Lupa PIN / kata sandi? Minta reset ke Pengurus
            </a>

            <p
              role="alert"
              style={{
                color: "#FFB4A8",
                fontSize: 12,
                minHeight: 18,
                marginTop: 10,
              }}
            >
              {error}
            </p>

            <button
              type="submit"
              disabled={busy}
              className="rw-btn rw-btn-accent"
              style={{ width: "100%", marginTop: 8, minHeight: 48 }}
            >
              {busy ? "Memeriksa..." : "Masuk"}
            </button>
          </form>
        )}

        {step === "change_credential" && (
          <form onSubmit={handleChangeCredential}>
            <h2 style={{ fontSize: 22, fontWeight: 600 }}>
              Ganti PIN / Kata Sandi
            </h2>
            <p
              style={{
                color: "#AACBC4",
                fontSize: 13,
                marginTop: 6,
                marginBottom: 14,
                lineHeight: 1.5,
              }}
            >
              Login pertama kali atau setelah reset. Buat kombinasi huruf,
              angka, dan karakter khusus (contoh: 2801ac*).
            </p>

            <label
              htmlFor="new-cred"
              style={{
                display: "block",
                fontSize: 12,
                color: "#AACBC4",
                marginBottom: 6,
              }}
            >
              PIN / Kata sandi baru
            </label>
            <input
              id="new-cred"
              type="password"
              className="rw-login-input"
              value={newCredential}
              onChange={(e) => setNewCredential(e.target.value)}
              placeholder="Minimal 6 karakter"
              required
            />

            <label
              htmlFor="confirm-cred"
              style={{
                display: "block",
                fontSize: 12,
                color: "#AACBC4",
                marginTop: 12,
                marginBottom: 6,
              }}
            >
              Ulangi PIN / kata sandi baru
            </label>
            <input
              id="confirm-cred"
              type="password"
              className="rw-login-input"
              value={confirmCredential}
              onChange={(e) => setConfirmCredential(e.target.value)}
              placeholder="Ketik ulang"
              required
            />

            <p
              role="alert"
              style={{
                color: "#FFB4A8",
                fontSize: 12,
                minHeight: 18,
                marginTop: 10,
              }}
            >
              {error}
            </p>

            <button
              type="submit"
              disabled={busy}
              className="rw-btn rw-btn-accent"
              style={{ width: "100%", marginTop: 8, minHeight: 48 }}
            >
              {busy ? "Menyimpan..." : "Simpan & Lanjutkan"}
            </button>
          </form>
        )}

        {step === "pick_area" && (
          <div>
            <h2 style={{ fontSize: 22, fontWeight: 600 }}>Pilih area kerja</h2>
            <p
              style={{
                color: "#AACBC4",
                fontSize: 13,
                marginTop: 6,
                marginBottom: 18,
              }}
            >
              Akun Pengurus dapat masuk ke Dashboard Pengelola atau Portal
              Warga.
            </p>
            <button
              type="button"
              className="rw-btn rw-btn-accent"
              style={{ width: "100%", minHeight: 48 }}
              onClick={() => {
                router.push("/admin");
                router.refresh();
              }}
            >
              Dashboard Pengelola
            </button>
            <button
              type="button"
              className="rw-btn"
              style={{
                width: "100%",
                minHeight: 48,
                marginTop: 10,
                background: "rgba(255,255,255,0.08)",
                color: "#FFFFFF",
                borderColor: "rgba(170,203,196,0.4)",
              }}
              onClick={() => {
                router.push("/portal");
                router.refresh();
              }}
            >
              Portal Warga
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
