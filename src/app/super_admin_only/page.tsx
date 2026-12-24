"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/Icon";

export default function SuperAdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/super-admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Username atau kata sandi tidak valid.");
        return;
      }
      router.push("/super-admin");
      router.refresh();
    } catch {
      setError("Gagal menghubungi server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          "radial-gradient(circle at 20% 20%, #03624C 0, #032221 45%, #021B1A 100%)",
        position: "relative",
      }}
    >
      <p
        style={{
          position: "absolute",
          left: 24,
          top: 20,
          color: "#2FA98C",
          fontSize: 13,
        }}
      >
        /super_admin_only
      </p>

      <div className="rw-login-overlay">
        <div
          className="rw-login-card"
          role="dialog"
          aria-modal="true"
          aria-label="Masuk Super Admin"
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
          </div>

          <form onSubmit={handleSubmit}>
            <h2 style={{ fontSize: 22, fontWeight: 600 }}>Masuk Super Admin</h2>
            <p
              style={{
                color: "#AACBC4",
                fontSize: 13,
                marginTop: 6,
                marginBottom: 14,
              }}
            >
              Masuk dengan username dan kata sandi.
            </p>

            <label
              htmlFor="sa-user"
              style={{
                display: "block",
                fontSize: 12,
                color: "#AACBC4",
                marginBottom: 6,
              }}
            >
              Username
            </label>
            <input
              id="sa-user"
              className="rw-login-input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
            />

            <label
              htmlFor="sa-pass"
              style={{
                display: "block",
                fontSize: 12,
                color: "#AACBC4",
                marginTop: 12,
                marginBottom: 6,
              }}
            >
              Kata sandi
            </label>
            <input
              id="sa-pass"
              type="password"
              className="rw-login-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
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
              {busy ? "Memeriksa..." : "Masuk"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
