import type { NavItem } from "@/components/AppShell";

export function getPortalNavItems(canAccessAdmin: boolean): NavItem[] {
  const items: NavItem[] = [
    { href: "/portal", label: "Beranda", icon: "home" },
    { href: "/portal/rumah", label: "Rumah Saya", icon: "users" },
    { href: "/portal/iuran", label: "Iuran Saya", icon: "receipt" },
    { href: "/portal/layanan?tab=aduan", label: "Aduan Saya", icon: "message-report" },
    { href: "/portal/layanan?tab=surat", label: "Pengajuan Surat", icon: "mail" },
    { href: "/portal/layanan?tab=tamu", label: "Lapor Tamu", icon: "door-enter" },
    { href: "/portal/info?tab=pengumuman", label: "Pengumuman", icon: "speakerphone" },
    { href: "/portal/info?tab=jadwal", label: "Jadwal", icon: "calendar-event" },
    { href: "/portal/info?tab=kontak", label: "Kontak Penting", icon: "phone" },
    { href: "/portal/dokumen", label: "Tata Tertib & Notulensi", icon: "list-check" },
  ];
  if (canAccessAdmin) {
    items.push({ isGroup: true, href: "#", label: "Area Pengelola" });
    items.push({ href: "/admin", label: "Dashboard Pengelola", icon: "layout-dashboard" });
  }
  return items;
}

export function getAdminNavItems(isSuperAdmin: boolean): NavItem[] {
  const items: NavItem[] = [
    { href: "/admin", label: "Dasbor", icon: "layout-dashboard" },
    { href: "/admin/warga", label: "Data Warga", icon: "users" },
    { href: "/admin?tab=akun", label: "Akun & Sesi Login", icon: "user-cog" },
    { href: "/admin/keuangan?tab=iuran", label: "Iuran & Tarif", icon: "receipt" },
    { href: "/admin/keuangan?tab=kas", label: "Pembayaran & Kas RT", icon: "wallet" },
    { href: "/admin/aset?tab=aset", label: "Aset dan Stok", icon: "package" },
    { href: "/admin/layanan?tab=surat", label: "Pengajuan Surat", icon: "mail" },
    { href: "/admin/layanan?tab=aduan", label: "Aduan", icon: "message-report" },
    { href: "/admin/layanan?tab=tamu", label: "Tamu", icon: "door-enter" },
    { href: "/admin/info?tab=pengumuman", label: "Pengumuman", icon: "speakerphone" },
    { href: "/admin/info?tab=jadwal", label: "Jadwal dan Ronda", icon: "calendar-event" },
    { href: "/admin/info?tab=kontak", label: "Kontak Penting", icon: "phone" },
    { href: "/admin/info?tab=profil", label: "Profil & Footer RT", icon: "settings" },
    { href: "/admin/aset?tab=tata", label: "Tata Tertib", icon: "list-check" },
    { href: "/admin/aset?tab=notu", label: "Notulensi", icon: "notes" },
    { href: "/admin/keuangan?tab=laporan", label: "Laporan dan Ekspor", icon: "chart-bar" },
    { href: "/admin?tab=log", label: "Log Aktivitas", icon: "history" },
    { href: "/portal", label: "Portal Warga", icon: "home" },
  ];
  if (isSuperAdmin) {
    items.push({ isGroup: true, href: "#", label: "Platform" });
    items.push({ href: "/super-admin", label: "Panel Super Admin", icon: "user-shield" });
  }
  return items;
}

export function getSuperAdminNavItems(): NavItem[] {
  return [
    { isGroup: true, href: "#", label: "Sistem (1 RT)" },
    { href: "/super-admin", label: "Ringkasan Sistem", icon: "layout-dashboard" },
    { href: "/super-admin?tab=rt", label: "Profil RT & Pengurus", icon: "user-cog" },
    { href: "/super-admin?tab=lisensi", label: "Lisensi", icon: "license" },
    { href: "/super-admin?tab=google", label: "Koneksi Google", icon: "cloud-check" },
    { href: "/super-admin?tab=backup", label: "Backup dan Restore", icon: "database-export" },
    { href: "/super-admin?tab=reset", label: "Reset Data", icon: "restore" },
    { href: "/admin?tab=akun", label: "Sesi Login Aktif", icon: "devices" },
    { isGroup: true, href: "#", label: "Operasional RT" },
    { href: "/admin", label: "Dasbor RT", icon: "layout-dashboard" },
    { href: "/admin/warga", label: "Data Warga", icon: "users" },
    { href: "/admin?tab=akun", label: "Akun & Sesi Login", icon: "user-cog" },
    { href: "/admin/keuangan?tab=iuran", label: "Iuran & Tarif", icon: "receipt" },
    { href: "/admin/keuangan?tab=kas", label: "Pembayaran & Kas RT", icon: "wallet" },
    { href: "/admin/aset?tab=aset", label: "Aset dan Stok", icon: "package" },
    { href: "/admin/layanan?tab=surat", label: "Pengajuan Surat", icon: "mail" },
    { href: "/admin/layanan?tab=aduan", label: "Aduan", icon: "message-report" },
    { href: "/admin/layanan?tab=tamu", label: "Tamu", icon: "door-enter" },
    { href: "/admin/info?tab=pengumuman", label: "Pengumuman", icon: "speakerphone" },
    { href: "/admin/info?tab=jadwal", label: "Jadwal dan Ronda", icon: "calendar-event" },
    { href: "/admin/info?tab=kontak", label: "Kontak Penting", icon: "phone" },
    { href: "/admin/info?tab=profil", label: "Profil & Footer RT", icon: "settings" },
    { href: "/admin/aset?tab=tata", label: "Tata Tertib", icon: "list-check" },
    { href: "/admin/aset?tab=notu", label: "Notulensi", icon: "notes" },
    { href: "/admin/keuangan?tab=laporan", label: "Laporan dan Ekspor", icon: "chart-bar" },
    { href: "/admin?tab=log", label: "Log Aktivitas", icon: "history" },
    { href: "/portal", label: "Portal Warga", icon: "home" },
  ];
}
