"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { formatRoleLabel } from "@/lib/rbac";
import { getSeenUpdates, type PortalUpdateItem } from "@/lib/portal-updates";
import type { Role } from "@/lib/types";
import { ThemeToggleButton } from "./ThemeToggleButton";
import { Icon, type IconName } from "./ui/Icon";

export interface NavItem {
  href: string;
  label: string;
  icon?: IconName;
  badge?: string;
  isGroup?: boolean;
}

const DEFAULT_TAB_BY_PATH: Record<string, string> = {
  "/admin/keuangan": "kas",
  "/admin/aset": "aset",
  "/admin/layanan": "surat",
  "/admin/info": "pengumuman",
  "/portal/layanan": "surat",
  "/portal/info": "pengumuman",
};

function isNavItemActive(
  itemHref: string,
  pathname: string,
  currentTab: string | null,
  currentHash: string
): boolean {
  const [pathAndQuery, rawHash = ""] = itemHref.split("#");
  const [itemPath, rawQuery = ""] = pathAndQuery.split("?");
  if (pathname !== itemPath) return false;

  const itemHash = rawHash ? `#${rawHash}` : "";
  const itemParams = new URLSearchParams(rawQuery);
  const itemTab = itemParams.get("tab");

  if (itemTab) {
    const effectiveTab = currentTab || DEFAULT_TAB_BY_PATH[pathname] || "";
    if (effectiveTab !== itemTab) return false;
    if (itemHash) return currentHash === itemHash;
    // Avoid highlighting base ?tab=kas when user specifically clicked ?tab=kas#laporan
    return currentHash !== "#laporan";
  }

  if (itemHash) {
    return currentHash === itemHash;
  }

  return !currentTab && !currentHash;
}

function AppShellInner({
  title,
  subtitle,
  scopeLabel,
  userName,
  userRole,
  navItems,
  topbarBadgeLabel = "Data rumah",
  topbarBadgeValue,
  topbarActionHref,
  topbarActionLabel,
  children,
}: {
  title?: string;
  subtitle?: string;
  scopeLabel: string;
  userName: string;
  userRole: Role;
  navItems: NavItem[];
  topbarBadgeLabel?: string;
  topbarBadgeValue?: string;
  topbarActionHref?: string;
  topbarActionLabel?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [hash, setHash] = useState("");
  const [liveCounts, setLiveCounts] = useState<Record<string, number>>({});
  const navListRef = useRef<HTMLElement | null>(null);
  const pillRef = useRef<HTMLDivElement | null>(null);

  const currentTab = searchParams.get("tab");

  useEffect(() => {
    let cancelled = false;
    const loadCounts = async () => {
      try {
        if (userRole === "warga") {
          const res = await fetch("/api/portal/nav-counts", { cache: "no-store" });
          if (!res.ok || cancelled) return;
          const data = (await res.json()) as { items?: PortalUpdateItem[] };
          if (cancelled || !data.items) return;
          const seen = getSeenUpdates();
          const nextCounts: Record<string, number> = {};
          for (const item of data.items) {
            if (seen[item.id] !== item.versionKey) {
              nextCounts[item.href] = (nextCounts[item.href] || 0) + 1;
            }
          }
          setLiveCounts(nextCounts);
          return;
        }
        const res = await fetch("/api/admin/nav-counts", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { counts?: Record<string, number> };
        if (!cancelled && data.counts) {
          setLiveCounts(data.counts);
        }
      } catch {
        // Ignore transient network errors
      }
    };
    loadCounts();
    const onFocus = () => loadCounts();
    window.addEventListener("focus", onFocus);
    window.addEventListener("rw:counts-updated", onFocus);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("rw:counts-updated", onFocus);
    };
  }, [userRole, pathname, currentTab]);

  useEffect(() => {
    const syncHash = () => setHash(window.location.hash || "");
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [pathname, currentTab]);

  useLayoutEffect(() => {
    const list = navListRef.current;
    const pill = pillRef.current;
    if (!list || !pill) return;
    const activeEl = list.querySelector<HTMLElement>(".nav.on");
    if (!activeEl) {
      pill.style.opacity = "0";
      list.classList.remove("has-pill");
      return;
    }
    list.classList.add("has-pill");
    pill.style.height = `${activeEl.offsetHeight}px`;
    pill.style.transform = `translateY(${activeEl.offsetTop}px)`;
    pill.style.opacity = "1";
  }, [pathname, currentTab, hash, collapsed, mobileOpen]);

  const searchQuery = search.trim().toLowerCase();
  const matchingNavs = searchQuery
    ? navItems.filter((item) => !item.isGroup && item.label.toLowerCase().includes(searchQuery))
    : [];

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <div className={`app ${collapsed ? "side-col" : ""}`}>
      <aside className="side">
        <div
          className="brand-row"
          style={{
            display: "flex",
            gap: 10,
            alignItems: "center",
            fontWeight: 600,
            fontSize: 17,
            padding: "0 6px 10px",
          }}
        >
          <div style={{ color: "#00DF81", display: "inline-flex", alignItems: "center", flexShrink: 0 }} title="RukunTetangga">
            <Icon name="building-community" size={22} />
          </div>
          <span className="brand-tx">RukunTetangga</span>
          <button
            type="button"
            className="side-tog"
            onClick={() => setCollapsed((v) => !v)}
            aria-expanded={!collapsed}
            title={collapsed ? "Buka sidebar" : "Tutup sidebar"}
            aria-label={collapsed ? "Buka sidebar" : "Tutup sidebar"}
          >
            <Icon name={collapsed ? "chevrons-right" : "chevrons-left"} size={15} />
          </button>
          <button
            type="button"
            className="seg mbtn"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
          >
            <Icon name={mobileOpen ? "x" : "menu-2"} size={18} />
            {mobileOpen ? "Tutup" : "Menu"}
          </button>
        </div>

        <div className={`navs-drawer ${mobileOpen ? "open" : ""}`} style={{ display: mobileOpen ? "flex" : undefined, flexDirection: "column", flex: 1, minHeight: 0 }}>
          <div className="foot">
            <div className="foot-full" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div className="card" style={{ padding: "8px 12px", borderRadius: 10 }}>
                <b style={{ fontSize: 13 }}>{scopeLabel}</b>
              </div>
              <div className="card" style={{ padding: "8px 12px", borderRadius: 10 }}>
                <b style={{ fontSize: 13 }}>{userName}</b>
                <p className="mu" style={{ fontSize: 12 }}>{formatRoleLabel(userRole)}</p>
              </div>
            </div>
          </div>

          <nav ref={navListRef} className="navlist" aria-label="Menu utama">
            <div ref={pillRef} className="nav-pill" aria-hidden="true" />
            {navItems.map((item, idx) => {
              if (item.isGroup) {
                return (
                  <div key={`grp-${idx}`} className="grp">
                    {item.label}
                  </div>
                );
              }
              const active = isNavItemActive(item.href, pathname, currentTab, hash);
              const targetHash = item.href.includes("#") ? `#${item.href.split("#")[1]}` : "";
              const badgeCount = liveCounts[item.href];
              const badgeText = item.badge || (badgeCount && badgeCount > 0 ? String(badgeCount) : undefined);
              return (
                <Link
                  key={`${item.href}-${item.label}`}
                  href={item.href}
                  onClick={() => {
                    setMobileOpen(false);
                    setHash(targetHash);
                  }}
                  className={`nav ${active ? "on" : ""}`}
                  title={collapsed ? item.label : undefined}
                >
                  <Icon name={item.icon || "layout-dashboard"} size={18} />
                  <span className="nav-tx" style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {item.label}
                  </span>
                  {badgeText && (
                    <span
                      className="nav-tx"
                      style={{
                        minWidth: 20,
                        height: 20,
                        padding: "0 6px",
                        borderRadius: 9999,
                        background: active ? "rgba(255,255,255,0.22)" : "#00DF81",
                        color: active ? "#FFFFFF" : "#032221",
                        fontSize: 11,
                        fontWeight: 600,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      {badgeText}
                    </span>
                  )}
                </Link>
              );
            })}

            <button
              type="button"
              onClick={handleLogout}
              className="nav"
              style={{ marginTop: 8, color: "var(--ert)" }}
              title="Keluar"
            >
              <Icon name="logout" size={18} />
              <span className="nav-tx">Keluar</span>
            </button>
          </nav>
        </div>
      </aside>

      <main className="main-area">
        <div className="topbar">
          <div style={{ position: "relative", flex: 1, minWidth: 200 }}>
            <form
              className="card"
              onSubmit={(e) => {
                e.preventDefault();
                if (matchingNavs[0]) {
                  const first = matchingNavs[0];
                  setSearch("");
                  setHash(first.href.includes("#") ? `#${first.href.split("#")[1]}` : "");
                  router.push(first.href);
                }
              }}
              style={{
                padding: "0 14px",
                display: "flex",
                alignItems: "center",
                gap: 10,
                minHeight: 44,
                borderRadius: 10,
              }}
            >
              <Icon name="search" size={16} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari menu, iuran, aduan, surat..."
                aria-label="Pencarian fitur"
                style={{ border: 0, outline: 0, flex: 1, background: "none", fontSize: 13 }}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Hapus pencarian"
                  style={{ border: 0, background: "none", cursor: "pointer", color: "var(--mu)", padding: 2 }}
                >
                  <Icon name="x" size={14} />
                </button>
              )}
            </form>
            {searchQuery && (
              <div
                className="card"
                style={{
                  position: "absolute",
                  top: "calc(100% + 6px)",
                  left: 0,
                  right: 0,
                  zIndex: 50,
                  padding: 6,
                  boxShadow: "0 12px 30px rgba(2,27,26,0.16)",
                  maxHeight: 280,
                  overflowY: "auto",
                }}
              >
                {matchingNavs.length === 0 ? (
                  <div className="mu" style={{ padding: "8px 10px", fontSize: 12 }}>
                    Tidak ada menu yang cocok dengan &ldquo;{search}&rdquo;.
                  </div>
                ) : (
                  matchingNavs.map((m) => (
                    <Link
                      key={`search-${m.href}-${m.label}`}
                      href={m.href}
                      onClick={() => {
                        setSearch("");
                        setHash(m.href.includes("#") ? `#${m.href.split("#")[1]}` : "");
                      }}
                      className="nav"
                      style={{ minHeight: 36 }}
                    >
                      <Icon name={m.icon || "layout-dashboard"} size={16} />
                      <span>{m.label}</span>
                    </Link>
                  ))
                )}
              </div>
            )}
          </div>

          <ThemeToggleButton />

          <div className="tb-stack">
            <span className="tb-lbl">{topbarBadgeLabel}</span>
            <span
              className="pill ok"
              style={{ minHeight: 44, padding: "0 16px", display: "inline-flex", alignItems: "center" }}
            >
              {topbarBadgeValue || scopeLabel}
            </span>
          </div>

          {topbarActionHref && topbarActionLabel && (
            <Link href={topbarActionHref} className="btn btn-out" style={{ minHeight: 44 }}>
              {topbarActionLabel}
            </Link>
          )}
        </div>

        <div key={`${pathname}?${currentTab || ""}`} className="page-in">
          {title && (
            <div style={{ marginBottom: 16 }}>
              <h1 style={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.02em" }}>{title}</h1>
              {subtitle && <p className="mu" style={{ marginTop: 4 }}>{subtitle}</p>}
            </div>
          )}
          {children}
        </div>
      </main>
    </div>
  );
}

export function AppShell(props: React.ComponentProps<typeof AppShellInner>) {
  return (
    <Suspense fallback={<div className="page-in">{props.children}</div>}>
      <AppShellInner {...props} />
    </Suspense>
  );
}
