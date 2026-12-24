import type { LicenseStatus, Role, SessionPayload } from "./types";

const PENGURUS_ROLES: ReadonlySet<Role> = new Set([
  "ketua_rt",
  "bendahara",
  "sekretaris",
  "pengurus",
]);

export function isPengurusRole(role: Role): boolean {
  return PENGURUS_ROLES.has(role);
}

export function isStaffOrSuperAdmin(role: Role): boolean {
  return role === "super_admin" || isPengurusRole(role);
}

export function canManagePengurusAccounts(role: Role): boolean {
  return role === "ketua_rt" || role === "super_admin";
}

export function canManageWargaAccounts(role: Role): boolean {
  return isStaffOrSuperAdmin(role);
}

export function canAccessPlatformPanel(role: Role): boolean {
  return role === "super_admin";
}

export function canReadRumahData(
  session: SessionPayload,
  targetRumahId: string
): boolean {
  if (isStaffOrSuperAdmin(session.role)) return true;
  return session.rumahId !== null && session.rumahId === targetRumahId;
}

export function isOperationalWriteAllowed(status: LicenseStatus): boolean {
  return status === "aktif" || status === "tenggang";
}

export function formatRoleLabel(role: Role): string {
  switch (role) {
    case "super_admin":
      return "Super Admin";
    case "ketua_rt":
      return "Ketua RT";
    case "bendahara":
      return "Bendahara";
    case "sekretaris":
      return "Sekretaris";
    case "pengurus":
      return "Pengurus RT";
    case "warga":
      return "Warga";
  }
}
