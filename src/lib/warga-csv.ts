import { normalizeBlokRumah } from "./credential-policy";
import type { StatusHunian } from "./types";

export function normalizeWa(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) return "62" + digits.slice(1);
  return digits;
}

export function normalizeNik(raw: string): string {
  return raw.replace(/\D/g, "");
}

export function maskNik(nik: string): string {
  const clean = normalizeNik(nik);
  if (!clean) return "-";
  if (clean.length <= 4) return "••••";
  return `•••• ${clean.slice(-4)}`;
}

export function sanitizeCsvCell(value: string): string {
  const s = String(value ?? "");
  // Protect against CSV formula injection in Excel/Sheets
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function formatStatusHunian(status: StatusHunian): string {
  switch (status) {
    case "rumah_tetap":
      return "Rumah tetap";
    case "rumah_kosong":
      return "Rumah kosong";
    case "kontrakan":
      return "Kontrakan";
  }
}

export function parseStatusHunian(raw: string): StatusHunian {
  const v = raw.trim().toLowerCase();
  if (v === "rumah_kosong" || v === "kosong" || v === "rumah kosong") {
    return "rumah_kosong";
  }
  if (v === "kontrakan" || v === "sewa" || v === "ngontrak") {
    return "kontrakan";
  }
  return "rumah_tetap";
}

export interface CsvImportRow {
  rowNumber: number;
  blok_rumah: string;
  no_kk: string;
  alamat_detail: string;
  status_hunian: StatusHunian;
  nama: string;
  nik: string;
  no_wa: string;
  hubungan_kepala_keluarga: string;
  is_kepala_keluarga: boolean;
  errors: string[];
  warnings: string[];
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseWargaCsv(
  csvText: string,
  existing: {
    bloks: Set<string>;
    niks: Set<string>;
    was: Set<string>;
  }
): {
  headerError?: string;
  rows: CsvImportRow[];
  validCount: number;
  errorCount: number;
} {
  const lines = csvText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return {
      headerError: "CSV harus berisi baris header dan minimal 1 baris data.",
      rows: [],
      validCount: 0,
      errorCount: 0,
    };
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const required = ["blok_rumah", "nama"];
  const missing = required.filter((col) => !headers.includes(col));
  if (missing.length > 0) {
    return {
      headerError: `Kolom wajib tidak ditemukan: ${missing.join(", ")}`,
      rows: [],
      validCount: 0,
      errorCount: 0,
    };
  }

  const idx = (col: string) => headers.indexOf(col);
  const seenNiks = new Set<string>();
  const seenWas = new Set<string>();
  const rows: CsvImportRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const get = (col: string) => {
      const pos = idx(col);
      return pos >= 0 ? (cols[pos] || "").trim() : "";
    };

    const blok_rumah = normalizeBlokRumah(get("blok_rumah"));
    const no_kk = get("no_kk");
    const alamat_detail = get("alamat_detail");
    const status_hunian = parseStatusHunian(get("status_hunian"));
    const nama = get("nama");
    const nik = normalizeNik(get("nik"));
    const no_wa = normalizeWa(get("no_wa"));
    const hubungan = get("hubungan_kepala_keluarga") || "Kepala keluarga";
    const isKkRaw = get("is_kepala_keluarga").toLowerCase();
    const is_kepala_keluarga =
      isKkRaw === "true" ||
      isKkRaw === "1" ||
      isKkRaw === "ya" ||
      hubungan.toLowerCase() === "kepala keluarga";

    const errors: string[] = [];
    const warnings: string[] = [];

    if (!blok_rumah) errors.push("blok_rumah wajib diisi");
    if (!nama) errors.push("nama wajib diisi");

    if (nik && nik.length !== 16) {
      errors.push("NIK harus 16 digit jika diisi");
    }
    if (nik) {
      if (existing.niks.has(nik)) errors.push("NIK sudah terdaftar di RT");
      if (seenNiks.has(nik)) errors.push("NIK ganda di dalam file CSV");
      seenNiks.add(nik);
    }
    if (no_wa) {
      if (existing.was.has(no_wa)) errors.push("No. WA sudah terdaftar di RT");
      if (seenWas.has(no_wa)) errors.push("No. WA ganda di dalam file CSV");
      seenWas.add(no_wa);
    }
    if (blok_rumah && existing.bloks.has(blok_rumah)) {
      warnings.push("Rumah sudah ada; penghuni akan ditambahkan ke rumah ini");
    }

    rows.push({
      rowNumber: i + 1,
      blok_rumah,
      no_kk,
      alamat_detail,
      status_hunian,
      nama,
      nik,
      no_wa,
      hubungan_kepala_keluarga: hubungan,
      is_kepala_keluarga,
      errors,
      warnings,
    });
  }

  const errorCount = rows.filter((r) => r.errors.length > 0).length;
  return {
    rows,
    validCount: rows.length - errorCount,
    errorCount,
  };
}
