/**
 * Aturan kredensial (KEPUTUSAN.md):
 * Warga, Ketua RT, dan Pengurus semuanya memakai kombinasi huruf, angka,
 * dan karakter khusus (contoh: 2801ac*).
 */
export function validateUserCredential(value: string): {
  valid: boolean;
  error?: string;
} {
  const trimmed = value.trim();
  if (trimmed.length < 6) {
    return {
      valid: false,
      error: "PIN / kata sandi minimal 6 karakter.",
    };
  }
  const hasLetter = /[a-zA-Z]/.test(trimmed);
  const hasDigit = /[0-9]/.test(trimmed);
  const hasSpecial = /[^a-zA-Z0-9\s]/.test(trimmed);

  if (!hasLetter || !hasDigit || !hasSpecial) {
    return {
      valid: false,
      error:
        "Harus kombinasi huruf, angka, dan karakter khusus (contoh: 2801ac*).",
    };
  }

  return { valid: true };
}

export function normalizeBlokRumah(blok: string): string {
  return blok.trim().replace(/\s+/g, " ").toUpperCase();
}
