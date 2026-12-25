"use client";

import Link from "next/link";
import React, { useState } from "react";
import type { Role } from "@/lib/types";
import { LoginModal } from "./LoginModal";
import { ThemeToggleButton } from "./ThemeToggleButton";
import { Icon } from "./ui/Icon";

export function LandingClient({
  namaRt,
  alamat,
  jamLayanan,
  kataSambutan,
  waAdminPhone,
  loggedInRole,
  pengumuman = [],
  jadwal = [],
  kontak = [],
}: {
  namaRt: string;
  alamat: string;
  jamLayanan: string;
  kataSambutan: string;
  waAdminPhone: string;
  loggedInRole: Role | null;
  pengumuman?: { id: string; judul: string; isi: string; tanggal_terbit: string }[];
  jadwal?: { id: string; judul: string; jenis: string; tanggal_mulai: string; lokasi: string }[];
  kontak?: { id: string; nama: string; kategori: string; nomor_telepon: string; nomor_whatsapp: string }[];
}) {
  const [loginOpen, setLoginOpen] = useState(false);

  const dashboardHref =
    loggedInRole === "super_admin"
      ? "/super-admin"
      : loggedInRole === "warga"
      ? "/portal"
      : "/admin";

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "var(--bg)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Top Navbar */}
      <div
        className="pad"
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          paddingTop: 14,
          paddingBottom: 14,
          background: "#032221",
          color: "#FFFFFF",
        }}
      >
        <div style={{ display: "flex", gap: 10, alignItems: "center", fontWeight: 600, fontSize: 20 }}>
          <span style={{ color: "#00DF81", display: "inline-flex", alignItems: "center" }}>
            <Icon name="building-community" size={26} />
          </span>
          RukunTetangga
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <ThemeToggleButton variant="hero" />
          {loggedInRole && loggedInRole !== "super_admin" ? (
            <Link href={dashboardHref} className="b g">
              Buka Aplikasi
            </Link>
          ) : (
            <button type="button" onClick={() => setLoginOpen(true)} className="b g">
              Masuk
            </button>
          )}
        </div>
      </div>

      {/* Hero Section matching landing_page/screen.png */}
      <section
        className="pad"
        style={{
          background: "linear-gradient(135deg, #032221 55%, #03624C)",
          color: "#FFFFFF",
          paddingTop: "clamp(28px, 4vw, 48px)",
          paddingBottom: "clamp(28px, 4vw, 48px)",
          display: "flex",
          flexWrap: "wrap",
          gap: 40,
          alignItems: "center",
        }}
      >
        <div style={{ flex: "1 1 320px", maxWidth: 720 }}>
          <div
            className="pill"
            style={{ background: "#0B453A", color: "#00DF81", display: "inline-block" }}
          >
            Portal Warga dan Dashboard Pengurus · {namaRt}
          </div>
          <h1
            style={{
              fontSize: "clamp(32px, 6vw, 54px)",
              lineHeight: 1.1,
              margin: "20px 0",
              fontWeight: 600,
            }}
          >
            Lingkungan <span style={{ color: "#00DF81" }}>tertib, transparan,</span> dan terhubung
          </h1>
          <p
            style={{
              fontSize: "clamp(16px, 2.4vw, 18px)",
              lineHeight: 1.6,
              color: "#AACBC4",
              maxWidth: 560,
            }}
          >
            {kataSambutan}
          </p>
          <div style={{ display: "flex", gap: 12, marginTop: 28, flexWrap: "wrap" }}>
            <a className="b o" href="#pengumuman">
              Lihat Pengumuman
            </a>
          </div>
        </div>
      </section>

      {/* LAYANAN WARGA */}
      <section className="pad" style={{ paddingTop: 44, paddingBottom: 32 }}>
        <p style={{ color: "var(--lk)", fontWeight: 600, fontSize: 14 }}>LAYANAN WARGA</p>
        <h2 style={{ fontSize: "clamp(26px, 4vw, 34px)", margin: "8px 0 28px", fontWeight: 600 }}>
          Semua urusan RT dalam satu tempat
        </h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 18,
          }}
        >
          {[
            { icon: "receipt" as const, title: "Iuran Saya", desc: "Lihat tagihan dan riwayat pembayaran rumah sendiri." },
            { icon: "mail" as const, title: "Pengajuan Surat", desc: "Ajukan surat pengantar dan pantau statusnya." },
            { icon: "message-report" as const, title: "Aduan", desc: "Sampaikan keluhan lingkungan dengan lampiran foto." },
            { icon: "calendar-event" as const, title: "Jadwal dan Kontak", desc: "Kerja bakti, ronda, rapat, dan nomor darurat." },
          ].map((item) => (
            <div key={item.title} className="card" style={{ padding: 22, borderRadius: 16 }}>
              <div className="ic">
                <Icon name={item.icon} size={22} />
              </div>
              <h3 style={{ margin: "16px 0 6px", fontSize: 18 }}>{item.title}</h3>
              <p style={{ color: "var(--mu)", fontSize: 14, lineHeight: 1.5 }}>{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pengumuman Terbaru + solid #00DF81 Kontak Penting */}
      <section
        id="pengumuman"
        className="pad"
        style={{ paddingBottom: 44, display: "flex", flexWrap: "wrap", gap: 24 }}
      >
        <div className="card" style={{ flex: "2 1 320px", minWidth: 0, padding: 22, borderRadius: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h3 style={{ fontSize: 22 }}>Pengumuman Terbaru</h3>
            <span style={{ color: "var(--lk)", fontWeight: 600, fontSize: 13 }}>Info Publik</span>
          </div>
          {pengumuman.length > 0 ? (
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <tbody>
                {pengumuman.map((p) => (
                  <tr key={p.id}>
                    <td style={{ padding: "12px 8px", borderBottom: "1px solid var(--bd2)" }}>
                      <b>{p.judul}</b>
                      <br />
                      <span style={{ color: "var(--mu)", fontSize: 13 }}>{p.isi}</span>
                    </td>
                    <td style={{ padding: "12px 8px", borderBottom: "1px solid var(--bd2)", textAlign: "right", color: "var(--mu)", whiteSpace: "nowrap" }}>
                      {p.tanggal_terbit}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p style={{ color: "var(--mu)", fontSize: 14 }}>Belum ada pengumuman terbaru.</p>
          )}
          {jadwal.length > 0 && (
            <div id="jadwal" style={{ marginTop: 16, display: "flex", gap: 8, flexWrap: "wrap" }}>
              {jadwal.map((j) => (
                <span key={j.id} className="pill ok">
                  {j.judul} · {j.tanggal_mulai}
                </span>
              ))}
            </div>
          )}
        </div>

        <div
          id="kontak"
          className="card"
          style={{
            flex: "1 1 280px",
            background: "#00DF81",
            border: 0,
            padding: 22,
            borderRadius: 16,
          }}
        >
          <h3 style={{ fontSize: 22, color: "#032221", marginBottom: 12 }}>Kontak Penting</h3>
          {kontak.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {kontak.map((k) => (
                <div
                  key={k.id}
                  style={{
                    background: "rgba(3, 34, 33, 0.08)",
                    borderRadius: 12,
                    padding: "10px 12px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                    flexWrap: "wrap",
                    color: "#032221",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{k.nama}</div>
                    <div style={{ fontSize: 12, opacity: 0.8 }}>
                      {k.kategori}{k.nomor_telepon ? ` · ${k.nomor_telepon}` : ""}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    {k.nomor_telepon && (
                      <a
                        href={`tel:${k.nomor_telepon}`}
                        className="b"
                        style={{ minHeight: 32, padding: "0 12px", fontSize: 12, background: "#FFFFFF", color: "#032221" }}
                      >
                        Telp
                      </a>
                    )}
                    {k.nomor_whatsapp && (
                      <a
                        href={`https://wa.me/${k.nomor_whatsapp}`}
                        target="_blank"
                        rel="noreferrer"
                        className="b"
                        style={{ minHeight: 32, padding: "0 12px", fontSize: 12, background: "#032221", color: "#FFFFFF" }}
                      >
                        WhatsApp
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ color: "#032221", fontSize: 14 }}>
              <p style={{ marginBottom: 14, lineHeight: 1.5 }}>
                Hubungi Admin RT melalui WhatsApp resmi untuk bantuan lingkungan atau lupa PIN.
              </p>
              <a
                className="b"
                href={`https://wa.me/${waAdminPhone}`}
                target="_blank"
                rel="noreferrer"
                style={{ background: "#032221", color: "#FFFFFF" }}
              >
                WhatsApp Admin ({waAdminPhone})
              </a>
            </div>
          )}
        </div>
      </section>

      <footer
        className="pad"
        style={{
          background: "#032221",
          color: "#AACBC4",
          paddingTop: 28,
          paddingBottom: 28,
          fontSize: 14,
          marginTop: "auto",
          display: "flex",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <b style={{ color: "#FFFFFF" }}>RukunTetangga · {namaRt}</b>
        <span>{alamat}</span>
        <span>Jam layanan: {jamLayanan}</span>
      </footer>

      <LoginModal
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        waAdminPhone={waAdminPhone}
      />
    </div>
  );
}
