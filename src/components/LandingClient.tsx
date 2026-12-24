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
  waAdminPhone,
  loggedInRole,
  pengumuman = [],
  jadwal = [],
  kontak = [],
}: {
  namaRt: string;
  alamat: string;
  jamLayanan: string;
  waAdminPhone: string;
  loggedInRole: Role | null;
  pengumuman?: { id: string; judul: string; isi: string; tanggal_terbit: string }[];
  jadwal?: { id: string; judul: string; jenis: string; tanggal_mulai: string; lokasi: string }[];
  kontak?: { id: string; nama: string; kategori: string; nomor_whatsapp: string }[];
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
          <div className="ic" style={{ background: "#00DF81", color: "#032221" }}>
            <Icon name="building-community" size={24} />
          </div>
          RukunWarga
        </div>

        <nav
          aria-label="Navigasi publik"
          style={{ display: "flex", gap: 28, fontSize: 15, color: "#AACBC4", flexWrap: "wrap" }}
        >
          <a href="#">Beranda</a>
          <a href="#pengumuman">Pengumuman</a>
          <a href="#jadwal">Jadwal</a>
          <a href="#kontak">Kontak Penting</a>
        </nav>

        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <ThemeToggleButton variant="hero" />
          {loggedInRole ? (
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
              maxWidth: 520,
            }}
          >
            Satu aplikasi untuk iuran, kas, surat, aduan, dan informasi RT.
            Warga memantau data rumahnya, pengurus bekerja lebih rapi.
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
            flex: "1 1 260px",
            background: "#00DF81",
            border: 0,
            padding: 22,
            borderRadius: 16,
          }}
        >
          <h3 style={{ fontSize: 22, color: "#032221" }}>Kontak Penting</h3>
          <p style={{ margin: "12px 0 16px", color: "#032221", lineHeight: 1.5, fontSize: 14 }}>
            Ketua RT, keamanan, dan layanan darurat tersedia di satu halaman.
          </p>
          {kontak.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 18, fontSize: 13, color: "#032221" }}>
              {kontak.map((k) => (
                <div key={k.id}>
                  <b>{k.nama}</b> · {k.kategori}
                </div>
              ))}
            </div>
          )}
          <a
            className="b"
            href={`https://wa.me/${waAdminPhone}`}
            target="_blank"
            rel="noreferrer"
            style={{ background: "#032221", color: "#FFFFFF" }}
          >
            Buka kontak
          </a>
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
        <b style={{ color: "#FFFFFF" }}>RukunWarga · {namaRt}</b>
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
