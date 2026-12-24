---
name: "RukunWarga"
description: "Sistem manajemen RT terpadu dengan palet hijau emerald, dukungan mode terang, gelap, dan AMOLED, serta tipografi Outfit yang bersih."
---

## Overview

RukunWarga adalah aplikasi web manajemen **1 RT terpadu** (*single-RT*) yang dirancang untuk warga, pengurus RT, dan super admin. Alur masuk terbagi menjadi `/login` (Warga & Ketua/Pengurus RT, dengan ganti PIN/sandi pada login pertama) dan `/super_admin_only` (Super Admin dengan username, sandi, dan kode akses). Antarmukanya mengutamakan keterbacaan tinggi, hierarki informasi yang rapi, dan rasa percaya diri melalui kombinasi warna hijau hutan dalam (*deep forest teal*) dengan aksen hijau mint cerah (*emerald*), serta dukungan tiga mode tampilan: **Terang**, **Gelap**, dan **AMOLED**.

## Colors

Palet warna berpusat pada warna primer hijau hutan (`#03624C`), permukaan gelap *deep teal* (`#032221`), dan aksen mint cerah (`#00DF81`) untuk tombol aksi utama dan indikator status positif.

```yaml
colors:
  accent: "#00DF81"
  on-accent: "#032221"
  primary-deep: "#032221"
  light:
    primary: "#03624C"
    on-primary: "#FFFFFF"
    surface: "#F1F7F6"
    surface-container: "#FFFFFF"
    on-surface: "#021B1A"
    on-surface-variant: "#4F5E5E"
    outline: "#D5E5E1"
    outline-variant: "#E3EEEB"
    link: "#17876D"
    success-container: "#D9F7E9"
    on-success-container: "#095544"
    warning-container: "#FFF1CC"
    on-warning-container: "#7A5200"
    error-container: "#FFE0DC"
    on-error-container: "#9B2C1F"
  dark:
    primary: "#2CC295"
    on-primary: "#021B1A"
    surface: "#021B1A"
    surface-container: "#032221"
    on-surface: "#F1F7F6"
    on-surface-variant: "#AACBC4"
    outline: "#0B453A"
    outline-variant: "#0B3A33"
    link: "#2CC295"
    success-container: "#0B453A"
    on-success-container: "#7FE9BD"
    warning-container: "#3A2F0B"
    on-warning-container: "#FFD27A"
    error-container: "#3D1A16"
    on-error-container: "#FFB4A8"
```

## Typography

Seluruh antarmuka menggunakan keluarga huruf **Outfit** (400, 500, 600) untuk kesan modern, geometris, dan mudah dipindai pada angka iuran maupun tabel data.

Icons: Tabler Icons (inline SVG, stroke-width 2)

```yaml
typography:
  display-lg:
    fontFamily: "Outfit"
    fontSize: 54px
    fontWeight: 600
    lineHeight: 60px
  display-lg-mobile:
    fontFamily: "Outfit"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 36px
  headline-lg:
    fontFamily: "Outfit"
    fontSize: 34px
    fontWeight: 600
    lineHeight: 40px
  headline-lg-mobile:
    fontFamily: "Outfit"
    fontSize: 26px
    fontWeight: 600
    lineHeight: 32px
  headline-md:
    fontFamily: "Outfit"
    fontSize: 26px
    fontWeight: 600
    lineHeight: 32px
  title-lg:
    fontFamily: "Outfit"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
  title-md:
    fontFamily: "Outfit"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
  body-lg:
    fontFamily: "Outfit"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 24px
  body-md:
    fontFamily: "Outfit"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
  label-lg:
    fontFamily: "Outfit"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
  label-sm:
    fontFamily: "Outfit"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
```

## Layout & Spacing

Halaman publik menggunakan *container* maksimum `1280px` dengan padding responsif. Aplikasi dashboard menggunakan **sidebar lipat (*collapsible*)** pada desktop (`220px`, buka-tutup melalui tombol toggle) dan *drawer* lipat pada layar `<= 900px` dengan daftar menu penuh (*flat menu* tanpa sub-menu akordeon), bagian atas sidebar statis, serta area daftar menu (`.navlist`) yang dapat digulir secara independen (*scrollbar* terlihat `6px` pada desktop, `max-height: min(55vh, 420px)` pada mobile). Di area konten utama desktop, ringkasan 2 kolom (*hero* + panel kanan) berada di atas bagian **Pintasan** dan *grid* 3 kolom yang membentang penuh agar tidak menyisakan ruang kosong di bawah panel kanan.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 40px
  page-margin: 18px
```

## Elevation & Depth

Hierarki permukaan dibentuk melalui kontras warna latar belakang (`surface` vs `surface-container`) dan garis tepi tipis (`1px solid outline`). Modal login menggunakan efek *glassmorphism* gelap (`backdrop-filter: blur(10px)`).

## Shapes

Sudut membulat konsisten di seluruh komponen: kartu utama `14px–16px`, kartu ringkasan `20px`, tombol dan input `10px–12px`, serta pil status membulat penuh (`9999px`).

```yaml
rounded:
  sm: 8px
  DEFAULT: 10px
  md: 12px
  lg: 14px
  xl: 16px
  2xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Transisi cepat pada interaksi tombol (`150ms` hover naik `1px–2px`), buka-tutup sidebar/drawer dan ekspansi sub-menu akordeon berbasis transisi CSS mulus (`grid-template-rows: 0fr -> 1fr`), animasi masuk berurutan (*stagger*) untuk kartu dan baris tabel (`550ms`, ditekan via `.no-anim` saat interaksi di dalam halaman), serta transisi *circular reveal* (`View Transitions API`) saat mengganti tema.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease
  surface-enter:
    duration: 300ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.2, 1)
  stagger-item:
    duration: 550ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.2, 1)
```

## Voice & Content Strategy

Bahasa Indonesia yang lugas, sopan, dan operasional. Istilah konsisten: **Iuran**, **Kas RT**, **Aduan**, **Pengajuan Surat**, **Data Warga**, **Pengurus**, **Super Admin**. Label tombol berupa kata kerja tindakan (*Masuk*, *Buat Tagihan*, *Catat Pembayaran*, *Ekspor CSV*).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
