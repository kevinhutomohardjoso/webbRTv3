"use client";

import React from "react";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: 24,
        background: "var(--bg)",
        color: "var(--tx)",
      }}
    >
      <div className="rw-card" style={{ maxWidth: 440, width: "100%", textAlign: "center", padding: 28 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8 }}>
          Terjadi Kendala Sementara
        </h2>
        <p className="mu" style={{ fontSize: 13, lineHeight: 1.6, marginBottom: 18 }}>
          Koneksi ke server data sedang sibuk atau terputus sesaat. Silakan muat ulang halaman untuk mencoba lagi.
        </p>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
          <button type="button" onClick={() => reset()} className="rw-btn rw-btn-primary">
            Coba Lagi
          </button>
          <button
            type="button"
            onClick={() => window.location.assign("/")}
            className="rw-btn rw-btn-outline"
          >
            Ke Halaman Utama
          </button>
        </div>
      </div>
    </div>
  );
}
