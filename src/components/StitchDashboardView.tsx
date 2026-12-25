"use client";

import Link from "next/link";
import React, { useState } from "react";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export interface DashboardKpi {
  label: string;
  value: string;
  sub: string;
  href: string;
}

export interface DashboardListCard {
  title: string;
  href: string;
  rows: { primary: string; secondary: string; pill: string; pillTone: "ok" | "wr" | "er" }[];
}

export interface DashboardTask {
  title: string;
  sub: string;
  priority: "Tinggi" | "Sedang" | "Rendah";
  href?: string;
  details?: string[];
}

export interface DashboardNotification {
  text: string;
  time: string;
}

export interface KasPreviewRow {
  tanggal: string;
  keterangan: string;
  sumber: "Tunai" | "Rekening";
  jenis: "Pemasukan" | "Pengeluaran";
  nominal: string;
}

export function StitchDashboardView({
  greetingName,
  subtitle,
  dateBadge = "Data langsung · WIB",
  ringTitle,
  ringPercent,
  ringLabel,
  kpis,
  donutTitle,
  donutCenterLabel,
  donutLegend,
  trendTitle,
  trendLegendA,
  trendLegendB,
  seriesA,
  seriesB,
  barTitle,
  bars,
  kasPreview,
  agendaByDay,
  tasks,
  notifications,
  sideList,
  sideCtaTitle,
  sideCtaDesc,
  sideCtaLabel,
  sideCtaHref,
  quickLinks,
  bottomLists,
}: {
  greetingName: string;
  subtitle: string;
  dateBadge?: string;
  ringTitle: string;
  ringPercent: number;
  ringLabel: string;
  kpis: DashboardKpi[];
  donutTitle: string;
  donutCenterLabel: string;
  donutLegend: { label: string; value: number; color: string }[];
  trendTitle: string;
  trendLegendA: string;
  trendLegendB: string;
  seriesA: number[];
  seriesB: number[];
  barTitle: string;
  bars: { label: string; percent: number; color: string }[];
  kasPreview?: {
    title: string;
    saldoAwal: string;
    pemasukan: string;
    pengeluaran: string;
    saldoAkhir: string;
    inPct: number;
    rows: KasPreviewRow[];
    href: string;
  };
  agendaByDay: Record<number, string>;
  tasks: DashboardTask[];
  notifications: DashboardNotification[];
  sideList?: DashboardListCard;
  sideCtaTitle: string;
  sideCtaDesc: string;
  sideCtaLabel: string;
  sideCtaHref: string;
  quickLinks: { label: string; href: string }[];
  bottomLists: DashboardListCard[];
}) {
  const [period, setPeriod] = useState<6 | 12>(6);
  const [kasFilter, setKasFilter] = useState<"Semua" | "Tunai" | "Rekening">("Semua");
  const [day, setDay] = useState(23);
  const [expandedTask, setExpandedTask] = useState<number | null>(null);
  const [gone, setGone] = useState<Record<number, boolean>>({});

  const totalDonut = Math.max(
    1,
    donutLegend.reduce((acc, g) => acc + g.value, 0)
  );
  const dA = Math.round(((donutLegend[0]?.value || 0) / totalDonut) * 100);
  const dB = Math.round(
    (((donutLegend[0]?.value || 0) + (donutLegend[1]?.value || 0)) / totalDonut) * 100
  );

  const sliceA = seriesA.slice(-period);
  const sliceB = seriesB.slice(-period);
  const toPoints = (arr: number[]) =>
    arr
      .map((v, i) => `${10 + (i * 315) / Math.max(1, arr.length - 1)},${120 - v * 1.05}`)
      .join(" ");

  const calCells: [number, boolean][] = [
    [29, true], [30, true],
    ...Array.from({ length: 31 }, (_, i): [number, boolean] => [i + 1, false]),
    [1, true], [2, true],
  ];

  const visibleNotifs = notifications
    .map((n, i) => ({ ...n, i }))
    .filter((n) => !gone[n.i]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "stretch" }}>
        {/* Left main column */}
        <div className="stg" style={{ flex: "999 1 640px", minWidth: 0, display: "flex", flexDirection: "column", gap: 12 }}>
          {/* Hero card with conic ring */}
          <div
            className="hero-card"
            style={{
              borderRadius: 16,
              background: "linear-gradient(110deg, var(--soft), var(--okb))",
              border: "1px solid var(--bd)",
              padding: 24,
              display: "flex",
              alignItems: "center",
              gap: 16,
              flexWrap: "wrap",
              minHeight: 164,
            }}
          >
            <div style={{ flex: 1, minWidth: 240 }}>
              <h1 style={{ fontSize: 26, fontWeight: 600, lineHeight: 1.2 }}>
                Selamat datang, {greetingName}
              </h1>
              <p className="mu" style={{ fontSize: 13, margin: "8px 0 14px", lineHeight: 1.5 }}>
                {subtitle}
              </p>
              <span className="pill ok">{dateBadge}</span>
            </div>
            <div className="card ins">
              <b style={{ fontSize: 13 }}>{ringTitle}</b>
              <div style={{ display: "flex", gap: 12, alignItems: "center", marginTop: 10 }}>
                <div
                  style={{
                    width: 70,
                    height: 70,
                    borderRadius: "50%",
                    background: `conic-gradient(#03624C ${ringPercent}%, var(--bd2) 0)`,
                    display: "grid",
                    placeItems: "center",
                    flex: "none",
                  }}
                >
                  <div
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: "50%",
                      background: "var(--card)",
                      display: "grid",
                      placeItems: "center",
                      fontWeight: 600,
                      fontSize: 18,
                    }}
                  >
                    {ringPercent}
                  </div>
                </div>
                <p className="mu">{ringLabel}</p>
              </div>
            </div>
          </div>

          {/* 8-card KPI grid */}
          <div className="kg">
            {kpis.map((k) => (
              <Link key={k.label} href={k.href} className="card kp">
                <div style={{ minWidth: 0 }}>
                  <p className="mu">{k.label}</p>
                  <b style={{ fontSize: 22, display: "block", margin: "2px 0" }}>{k.value}</b>
                  <p style={{ fontSize: 12, color: "var(--lk)" }}>{k.sub}</p>
                </div>
              </Link>
            ))}
          </div>

          {/* 3-column Insights grid */}
          <div className="cg">
            <div className="card" style={{ minWidth: 0 }}>
              <b>{donutTitle}</b>
              <div style={{ display: "flex", gap: 12, alignItems: "center", marginTop: 14 }}>
                <div
                  style={{
                    width: 96,
                    height: 96,
                    borderRadius: "50%",
                    background: `conic-gradient(#03624C 0 ${dA}%, #00DF81 0 ${dB}%, #AACBC4 0)`,
                    display: "grid",
                    placeItems: "center",
                    flex: "none",
                  }}
                >
                  <div
                    style={{
                      width: 66,
                      height: 66,
                      borderRadius: "50%",
                      background: "var(--card)",
                      textAlign: "center",
                      paddingTop: 16,
                    }}
                  >
                    <b style={{ fontSize: 17 }}>{dA}%</b>
                    <p className="mu" style={{ fontSize: 11 }}>{donutCenterLabel}</p>
                  </div>
                </div>
                <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 8 }}>
                  {donutLegend.map((g) => (
                    <div key={g.label} style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                      <span>
                        <i style={{ display: "inline-block", width: 8, height: 8, borderRadius: 2, background: g.color, marginRight: 8 }} />
                        {g.label}
                      </span>
                      <b>{g.value}</b>
                    </div>
                  ))}
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, borderTop: "1px solid var(--bd2)", paddingTop: 4 }}>
                    <span>Total</span>
                    <b>{totalDonut}</b>
                  </div>
                </div>
              </div>
            </div>

            <div className="card" style={{ minWidth: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                <b>{trendTitle}</b>
                <div style={{ display: "flex", gap: 4 }}>
                  {([6, 12] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`seg ${n === period ? "on" : ""}`}
                      style={{ minHeight: 28, padding: "0 10px", fontSize: 11 }}
                      onClick={() => setPeriod(n)}
                    >
                      {n} bln
                    </button>
                  ))}
                </div>
              </div>
              <svg viewBox="0 0 330 140" style={{ width: "100%", height: "auto", display: "block", marginTop: 6 }} role="img" aria-label={trendTitle}>
                <g style={{ stroke: "var(--bd2)" }}>
                  <path d="M10 15h315M10 50h315M10 85h315M10 120h315" />
                </g>
                <polyline fill="none" style={{ stroke: "var(--ln2)" }} strokeWidth="2.5" points={toPoints(sliceB)} />
                <polyline fill="none" stroke="#00DF81" strokeWidth="2.5" points={toPoints(sliceA)} />
              </svg>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "0 4px" }}>
                {MONTHS.slice(-period).map((m) => (
                  <span key={m} className="mu" style={{ fontSize: 11 }}>{m}</span>
                ))}
              </div>
              <p className="mu" style={{ marginTop: 6, fontSize: 11 }}>
                <span style={{ color: "var(--lk)" }}>hijau terang: {trendLegendA} · hijau tua: {trendLegendB}</span>
              </p>
            </div>

            <div className="card" style={{ minWidth: 0 }}>
              <b>{barTitle}</b>
              <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 10 }}>
                {bars.map((b) => (
                  <div key={b.label}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                      <b>{b.label}</b>
                      <b>{b.percent}%</b>
                    </div>
                    <div style={{ height: 5, background: "var(--bd2)", borderRadius: 9, marginTop: 5 }}>
                      <div style={{ width: `${Math.min(100, Math.max(0, b.percent))}%`, height: 5, borderRadius: 9, background: b.color }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Optional Rincian Kas RT */}
          {kasPreview && (
            <div className="card" style={{ flex: 1, display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <div>
                  <b>{kasPreview.title}</b>
                  <p className="mu">Ringkasan langsung buku kas append-only</p>
                </div>
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" }}>
                  {(["Semua", "Tunai", "Rekening"] as const).map((l) => (
                    <button
                      key={l}
                      type="button"
                      className={`seg ${l === kasFilter ? "on" : ""}`}
                      style={{ minHeight: 30, padding: "0 12px" }}
                      onClick={() => setKasFilter(l)}
                    >
                      {l}
                    </button>
                  ))}
                  <Link href={kasPreview.href} className="lk">Lihat Kas RT</Link>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10, margin: "14px 0" }}>
                <div style={{ background: "var(--soft)", borderRadius: 12, padding: 12 }}>
                  <p className="mu">Saldo awal</p>
                  <b style={{ fontSize: 17 }}>{kasPreview.saldoAwal}</b>
                </div>
                <div style={{ background: "var(--soft)", borderRadius: 12, padding: 12 }}>
                  <p className="mu">Pemasukan</p>
                  <b style={{ fontSize: 17, color: "var(--okt)" }}>{kasPreview.pemasukan}</b>
                </div>
                <div style={{ background: "var(--soft)", borderRadius: 12, padding: 12 }}>
                  <p className="mu">Pengeluaran</p>
                  <b style={{ fontSize: 17, color: "var(--ert)" }}>{kasPreview.pengeluaran}</b>
                </div>
                <div style={{ background: "var(--soft)", borderRadius: 12, padding: 12 }}>
                  <p className="mu">Saldo akhir</p>
                  <b style={{ fontSize: 17 }}>{kasPreview.saldoAkhir}</b>
                </div>
              </div>

              <div style={{ display: "flex", height: 10, borderRadius: 9, overflow: "hidden", background: "var(--bd2)" }}>
                <span style={{ width: `${kasPreview.inPct}%`, background: "#00DF81" }} />
                <span style={{ width: `${100 - kasPreview.inPct}%`, background: "#03624C" }} />
              </div>
              <p className="mu" style={{ margin: "6px 0 10px" }}>
                Pemasukan {kasPreview.inPct}% · Pengeluaran {100 - kasPreview.inPct}% dari total arus
              </p>

              <div className="tr th" style={{ gridTemplateColumns: "95px 2fr 90px 100px 120px" }}>
                <div>Tanggal</div><div>Keterangan</div><div>Sumber</div><div>Jenis</div><div>Nominal</div>
              </div>
              {kasPreview.rows
                .filter((r) => kasFilter === "Semua" || r.sumber === kasFilter)
                .map((r, i) => (
                  <div key={i} className="tr" style={{ gridTemplateColumns: "95px 2fr 90px 100px 120px" }}>
                    <div><span className="lb">Tanggal</span>{r.tanggal}</div>
                    <div><span className="lb">Keterangan</span>{r.keterangan}</div>
                    <div><span className="lb">Sumber</span>{r.sumber}</div>
                    <div><span className="lb">Jenis</span>{r.jenis}</div>
                    <div style={{ fontWeight: 600 }}><span className="lb">Nominal</span>{r.nominal}</div>
                  </div>
                ))}
              {kasPreview.rows.filter((r) => kasFilter === "Semua" || r.sumber === kasFilter).length === 0 && (
                <div
                  className="mu"
                  style={{
                    flex: 1,
                    display: "grid",
                    placeItems: "center",
                    padding: "28px 12px",
                    textAlign: "center",
                    fontSize: 13,
                  }}
                >
                  Belum ada transaksi kas RT tercatat.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right column (.rc) */}
        <div className="rc">
          <div className="card">
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <b>Kalender</b>
              <span className="mu">Desember 2026</span>
            </div>
            <div className="cal">
              {["M", "S", "S", "R", "K", "J", "S"].map((h, i) => (
                <span key={i} className="mu">{h}</span>
              ))}
              {calCells.map(([d, outside], idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={outside}
                  onClick={() => setDay(d)}
                  className={`d ${!outside && d === day ? "t " : ""}${!outside && d === 23 ? "td" : ""}`}
                  style={{ color: outside ? "var(--mu2)" : d === day ? "#FFFFFF" : "var(--tx)" }}
                >
                  {d}
                </button>
              ))}
            </div>
            <p className="mu" style={{ marginTop: 10, lineHeight: 1.5 }}>
              <b>{day} Des:</b> {agendaByDay[day] || "Tidak ada agenda."}
            </p>
          </div>

          <div className="card">
            <b>Tugas Saya ({tasks.length})</b>
            {tasks.map((t, i) => {
              const isOpen = expandedTask === i;
              const cls = t.priority === "Tinggi" ? "er" : t.priority === "Sedang" ? "wr" : "ok";
              return (
                <div key={i} style={{ borderTop: i === 0 ? undefined : "1px solid var(--bd2)", padding: "8px 0" }}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setExpandedTask(isOpen ? null : i)}
                    style={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      background: "none",
                      border: 0,
                      padding: 0,
                      cursor: "pointer",
                      textAlign: "left",
                    }}
                  >
                    <div style={{ flex: 1, fontSize: 12, minWidth: 0 }}>
                      <b>{t.title}</b>
                      <p className="mu">{t.sub}</p>
                    </div>
                    <span className={`pill ${cls}`}>{t.priority}</span>
                    <span className="mu" style={{ fontSize: 11 }}>{isOpen ? "▲" : "▼"}</span>
                  </button>
                  {isOpen && (
                    <div
                      style={{
                        marginTop: 8,
                        padding: "8px 10px",
                        borderRadius: 10,
                        background: "var(--soft)",
                        fontSize: 12,
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                      }}
                    >
                      {t.details && t.details.length > 0 ? (
                        t.details.map((d, di) => (
                          <div key={di} className="mu" style={{ lineHeight: 1.4 }}>
                            • {d}
                          </div>
                        ))
                      ) : (
                        <div className="mu">Tidak ada item tertunda saat ini ({t.sub}).</div>
                      )}
                      {t.href && (
                        <div style={{ marginTop: 4 }}>
                          <Link href={t.href} className="lk" style={{ fontSize: 12 }}>
                            Buka menu →
                          </Link>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <b>Notifikasi ({visibleNotifs.length})</b>
              <button
                type="button"
                className="lk"
                onClick={() => {
                  const next: Record<number, boolean> = {};
                  notifications.forEach((_, i) => { next[i] = true; });
                  setGone(next);
                }}
              >
                Tandai dibaca
              </button>
            </div>
            {visibleNotifs.map((n) => (
              <button
                key={n.i}
                type="button"
                className="lk"
                style={{ display: "flex", width: "100%", gap: 8, textAlign: "left", color: "var(--tx)", fontWeight: 400, padding: "6px 0" }}
                onClick={() => setGone((p) => ({ ...p, [n.i]: true }))}
              >
                <span style={{ flex: 1, fontSize: 12 }}>{n.text}</span>
                <span className="mu" style={{ fontSize: 11 }}>{n.time}</span>
              </button>
            ))}
          </div>

          {sideList && (
            <div className="card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                <b>{sideList.title}</b>
                <Link href={sideList.href} className="lk">Lihat semua</Link>
              </div>
              {sideList.rows.map((r, i) => (
                <div key={i} className="row">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <b style={{ fontSize: 12 }}>{r.primary}</b>
                    <p className="mu">{r.secondary}</p>
                  </div>
                  <span className={`pill ${r.pillTone}`}>{r.pill}</span>
                </div>
              ))}
            </div>
          )}

          <div className="card" style={{ background: "#032221", color: "#FFFFFF", border: 0 }}>
            <b>{sideCtaTitle}</b>
            <p style={{ fontSize: 12, color: "#AACBC4", margin: "6px 0 12px", lineHeight: 1.5 }}>
              {sideCtaDesc}
            </p>
            <Link
              href={sideCtaHref}
              className="btn"
              style={{ background: "#00DF81", color: "#032221", width: "100%" }}
            >
              {sideCtaLabel}
            </Link>
          </div>
        </div>
      </div>

      {/* Pintasan bar */}
      <div className="card" style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", padding: "10px 14px" }}>
        <b style={{ marginRight: 8 }}>Pintasan</b>
        {quickLinks.map((q) => (
          <Link key={q.label} href={q.href} className="ql">
            {q.label}
          </Link>
        ))}
      </div>

      {/* 3-col Bottom Summary Lists */}
      <div className="lg">
        {bottomLists.map((list) => (
          <div key={list.title} className="card" style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
              <b>{list.title}</b>
              <Link href={list.href} className="lk">Lihat semua</Link>
            </div>
            {list.rows.map((r, i) => (
              <div key={i} className="row">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ fontSize: 12 }}>{r.primary}</b>
                  <p className="mu">{r.secondary}</p>
                </div>
                <span className={`pill ${r.pillTone}`}>{r.pill}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
