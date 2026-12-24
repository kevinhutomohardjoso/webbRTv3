"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import React, { useEffect, useState } from "react";
import type {
  JadwalKegiatanRecord,
  JenisJadwal,
  KontakPentingRecord,
  PengumumanRecord,
  StatusPengumuman,
} from "@/lib/types";

interface InfoPayload {
  pengumuman: PengumumanRecord[];
  jadwal: JadwalKegiatanRecord[];
  kontak: KontakPentingRecord[];
  profil?: {
    nama_rt: string;
    alamat_lingkungan: string;
    jam_layanan: string;
    kata_sambutan: string;
    wa_admin_lupa_pin: string;
  };
}

type InfoTab = "pengumuman" | "jadwal" | "kontak" | "profil";

export function AdminInfoClient({ initialData }: { initialData: InfoPayload }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const urlTab = searchParams.get("tab");
  const validTab = (v: string | null): InfoTab =>
    v === "jadwal" || v === "kontak" || v === "profil" ? v : "pengumuman";

  const [data, setData] = useState<InfoPayload>(initialData);
  const [tab, setTab] = useState<InfoTab>(() => validTab(urlTab));

  useEffect(() => {
    setTab(validTab(urlTab));
  }, [urlTab]);

  function selectTab(next: InfoTab) {
    setTab(next);
    router.replace(`${pathname}?tab=${next}`, { scroll: false });
  }
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  // Forms
  const [pJudul, setPJudul] = useState("");
  const [pIsi, setPIsi] = useState("");
  const [pStatus, setPStatus] = useState<StatusPengumuman>("terbit");

  const [jJudul, setJJudul] = useState("");
  const [jJenis, setJJenis] = useState<JenisJadwal>("kerja_bakti");
  const [jTanggal, setJTanggal] = useState("2026-12-30");
  const [jLokasi, setJLokasi] = useState("Balai RT");

  const [kNama, setKNama] = useState("");
  const [kKat, setKKat] = useState("Darurat");
  const [kTel, setKTel] = useState("");
  const [kKet, setKKet] = useState("");

  const [profNama, setProfNama] = useState(initialData.profil?.nama_rt || "");
  const [profAlamat, setProfAlamat] = useState(initialData.profil?.alamat_lingkungan || "");
  const [profJam, setProfJam] = useState(initialData.profil?.jam_layanan || "");
  const [profSambutan, setProfSambutan] = useState(initialData.profil?.kata_sambutan || "");
  const [profWa, setProfWa] = useState(initialData.profil?.wa_admin_lupa_pin || "");

  async function callApi(payload: Record<string, unknown>, okMsg: string) {
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/api/admin/info", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setErr(json.error || "Gagal menyimpan data.");
        return false;
      }
      setMsg(okMsg);
      const reload = await fetch("/api/admin/info");
      if (reload.ok) setData(await reload.json());
      return true;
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
          ["pengumuman", "Pengumuman"],
          ["jadwal", "Jadwal & Ronda"],
          ["kontak", "Kontak Penting"],
          ["profil", "Profil & Footer RT"],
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

      {tab === "pengumuman" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <form
            className="rw-card"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await callApi(
                { action: "create_pengumuman", judul: pJudul, isi: pIsi, status: pStatus },
                "Pengumuman berhasil disimpan."
              );
              if (ok) { setPJudul(""); setPIsi(""); }
            }}
            style={{ display: "flex", flexDirection: "column", gap: 10 }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 600 }}>Buat Pengumuman</h2>
            <input required value={pJudul} onChange={(e) => setPJudul(e.target.value)} placeholder="Judul pengumuman" style={{ minHeight: 40, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }} />
            <textarea required value={pIsi} onChange={(e) => setPIsi(e.target.value)} rows={3} placeholder="Isi pengumuman" style={{ padding: 12, borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }} />
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <select value={pStatus} onChange={(e) => setPStatus(e.target.value as StatusPengumuman)} style={{ minHeight: 38, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}>
                <option value="terbit">Terbit (Tampil Publik)</option>
                <option value="draft">Draft</option>
                <option value="arsip">Arsip</option>
              </select>
              <button type="submit" disabled={busy} className="rw-btn rw-btn-primary" style={{ minHeight: 38, padding: "0 18px" }}>Simpan</button>
            </div>
          </form>

          <section className="rw-card">
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 10 }}>Daftar Pengumuman</h2>
            {data.pengumuman.map((p) => (
              <div key={p.id} style={{ padding: "12px 0", borderTop: "1px solid var(--bd2)", display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                <div style={{ flex: "1 1 280px" }}>
                  <div style={{ fontWeight: 600 }}>{p.judul} <span className={`rw-pill ${p.status === "terbit" ? "rw-pill-ok" : "rw-pill-wr"}`} style={{ marginLeft: 6 }}>{p.status}</span></div>
                  <div style={{ fontSize: 13, color: "var(--mu)", marginTop: 4 }}>{p.isi}</div>
                </div>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  {p.status !== "terbit" && (
                    <button type="button" disabled={busy} className="rw-btn rw-btn-primary" style={{ minHeight: 30, padding: "0 12px", fontSize: 12 }} onClick={() => callApi({ action: "set_pengumuman_status", id: p.id, status: "terbit" }, "Pengumuman diterbitkan.")}>Terbitkan</button>
                  )}
                  {p.status !== "arsip" && (
                    <button type="button" disabled={busy} className="rw-btn rw-btn-outline" style={{ minHeight: 30, padding: "0 12px", fontSize: 12 }} onClick={() => callApi({ action: "set_pengumuman_status", id: p.id, status: "arsip" }, "Pengumuman diarsipkan.")}>Arsipkan</button>
                  )}
                </div>
              </div>
            ))}
          </section>
        </div>
      )}

      {tab === "jadwal" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <form
            className="rw-card"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await callApi(
                { action: "create_jadwal", judul: jJudul, jenis: jJenis, tanggal_mulai: jTanggal, lokasi: jLokasi },
                "Jadwal berhasil ditambahkan."
              );
              if (ok) setJJudul("");
            }}
            style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "flex-end" }}
          >
            <input required value={jJudul} onChange={(e) => setJJudul(e.target.value)} placeholder="Nama kegiatan / ronda" style={{ flex: "1 1 200px", minHeight: 38, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }} />
            <select value={jJenis} onChange={(e) => setJJenis(e.target.value as JenisJadwal)} style={{ minHeight: 38, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}>
              <option value="kerja_bakti">Kerja Bakti</option>
              <option value="rapat">Rapat</option>
              <option value="kegiatan">Kegiatan</option>
              <option value="ronda">Ronda</option>
            </select>
            <input required type="date" value={jTanggal} onChange={(e) => setJTanggal(e.target.value)} style={{ minHeight: 38, padding: "0 10px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }} />
            <input value={jLokasi} onChange={(e) => setJLokasi(e.target.value)} placeholder="Lokasi" style={{ minHeight: 38, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }} />
            <button type="submit" disabled={busy} className="rw-btn rw-btn-primary" style={{ minHeight: 38, padding: "0 18px" }}>Tambah Jadwal</button>
          </form>

          <section className="rw-card">
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 10 }}>Daftar Jadwal &amp; Ronda</h2>
            {data.jadwal.map((j) => (
              <div key={j.id} style={{ padding: "12px 0", borderTop: "1px solid var(--bd2)", display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{j.judul} <span className={`rw-pill ${j.status === "terjadwal" ? "rw-pill-ok" : j.status === "dibatalkan" ? "rw-pill-er" : "rw-pill-wr"}`} style={{ marginLeft: 6 }}>{j.status}</span></div>
                  <div style={{ fontSize: 12, color: "var(--mu)", marginTop: 4 }}>{j.jenis} · {j.tanggal_mulai} · {j.lokasi}</div>
                </div>
                {j.status === "terjadwal" && (
                  <div style={{ display: "flex", gap: 6 }}>
                    <button type="button" disabled={busy} className="rw-btn rw-btn-outline" style={{ minHeight: 30, padding: "0 12px", fontSize: 12 }} onClick={() => callApi({ action: "set_jadwal_status", id: j.id, status: "selesai" }, "Jadwal ditandai selesai.")}>Selesai</button>
                    <button type="button" disabled={busy} className="rw-btn rw-btn-outline" style={{ minHeight: 30, padding: "0 12px", fontSize: 12, color: "var(--ert)" }} onClick={() => callApi({ action: "set_jadwal_status", id: j.id, status: "dibatalkan" }, "Jadwal dibatalkan (tidak dihapus).")}>Batalkan</button>
                  </div>
                )}
              </div>
            ))}
          </section>
        </div>
      )}

      {tab === "kontak" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <form
            className="rw-card"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await callApi(
                { action: "create_kontak", nama: kNama, kategori: kKat, nomor_telepon: kTel, keterangan: kKet },
                "Kontak penting berhasil ditambahkan."
              );
              if (ok) { setKNama(""); setKTel(""); setKKet(""); }
            }}
            style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "flex-end" }}
          >
            <input required value={kNama} onChange={(e) => setKNama(e.target.value)} placeholder="Nama kontak" style={{ flex: "1 1 180px", minHeight: 38, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }} />
            <input value={kKat} onChange={(e) => setKKat(e.target.value)} placeholder="Kategori" style={{ minHeight: 38, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)", width: 120 }} />
            <input required value={kTel} onChange={(e) => setKTel(e.target.value)} placeholder="0812..." style={{ minHeight: 38, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)", width: 150 }} />
            <input value={kKet} onChange={(e) => setKKet(e.target.value)} placeholder="Keterangan" style={{ flex: "1 1 160px", minHeight: 38, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }} />
            <button type="submit" disabled={busy} className="rw-btn rw-btn-primary" style={{ minHeight: 38, padding: "0 18px" }}>Tambah Kontak</button>
          </form>

          <section className="rw-card">
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 10 }}>Direktori Kontak Penting</h2>
            {data.kontak.map((k) => (
              <div key={k.id} style={{ padding: "12px 0", borderTop: "1px solid var(--bd2)", display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{k.nama} <span className={`rw-pill ${k.is_active ? "rw-pill-ok" : "rw-pill-wr"}`} style={{ marginLeft: 6 }}>{k.is_active ? "Aktif" : "Nonaktif"}</span></div>
                  <div style={{ fontSize: 12, color: "var(--mu)", marginTop: 4 }}>{k.kategori} · {k.nomor_telepon} · {k.keterangan || "-"}</div>
                </div>
                <button type="button" disabled={busy} className="rw-btn rw-btn-outline" style={{ minHeight: 30, padding: "0 12px", fontSize: 12 }} onClick={() => callApi({ action: "toggle_kontak", id: k.id, is_active: !k.is_active }, "Status kontak diperbarui.")}>
                  {k.is_active ? "Nonaktifkan" : "Aktifkan"}
                </button>
              </div>
            ))}
          </section>
        </div>
      )}

      {tab === "profil" && (
        <form
          className="rw-card"
          style={{ display: "flex", flexDirection: "column", gap: 12 }}
          onSubmit={async (e) => {
            e.preventDefault();
            await callApi(
              {
                action: "update_profil",
                nama_rt: profNama,
                alamat_lingkungan: profAlamat,
                jam_layanan: profJam,
                kata_sambutan: profSambutan,
                wa_admin_lupa_pin: profWa,
              },
              "Profil & footer halaman depan berhasil diperbarui."
            );
          }}
        >
          <h2 style={{ fontSize: 18, fontWeight: 600 }}>
            Pengaturan Profil, Sambutan &amp; Footer RT
          </h2>
          <p className="mu" style={{ fontSize: 13 }}>
            Data ini tampil pada halaman depan (Landing Page) dan footer website.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
            <label style={{ fontSize: 12 }}>
              Nama RT
              <input
                value={profNama}
                onChange={(e) => setProfNama(e.target.value)}
                placeholder="Contoh: RT 05 · Perumahan Graha Asri"
                style={{ display: "block", width: "100%", minHeight: 38, marginTop: 4, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
              />
            </label>
            <label style={{ fontSize: 12 }}>
              Alamat / Wilayah (Footer)
              <input
                value={profAlamat}
                onChange={(e) => setProfAlamat(e.target.value)}
                placeholder="Contoh: Jl. Graha Asri Raya"
                style={{ display: "block", width: "100%", minHeight: 38, marginTop: 4, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
              />
            </label>
            <label style={{ fontSize: 12 }}>
              Jam Layanan (Footer)
              <input
                value={profJam}
                onChange={(e) => setProfJam(e.target.value)}
                placeholder="Senin–Sabtu, 08.00–20.00 WIB"
                style={{ display: "block", width: "100%", minHeight: 38, marginTop: 4, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
              />
            </label>
            <label style={{ fontSize: 12 }}>
              WhatsApp Admin (Lupa PIN)
              <input
                value={profWa}
                onChange={(e) => setProfWa(e.target.value)}
                placeholder="6281234567890"
                style={{ display: "block", width: "100%", minHeight: 38, marginTop: 4, padding: "0 12px", borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
              />
            </label>
          </div>
          <label style={{ fontSize: 12 }}>
            Kata Sambutan (Halaman Depan)
            <textarea
              rows={3}
              value={profSambutan}
              onChange={(e) => setProfSambutan(e.target.value)}
              placeholder="Selamat datang di portal digital lingkungan kita..."
              style={{ display: "block", width: "100%", marginTop: 4, padding: 10, borderRadius: 10, border: "1px solid var(--bd)", background: "var(--bg)", color: "var(--tx)" }}
            />
          </label>
          <div>
            <button type="submit" disabled={busy} className="rw-btn rw-btn-primary">
              Simpan Perubahan
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
