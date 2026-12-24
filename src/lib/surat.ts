/**
 * Helper penomoran surat otomatis sesuai KEPUTUSAN.md:
 * Format: nomor/singkatan_jenis_surat/rt/tgl/bln/tahun
 * Contoh: 001/SKD/RT05/23/12/2026
 */

const JENIS_SURAT_CODE: Record<string, string> = {
  "pengantar ktp": "SPKTP",
  "pengantar kk": "SPKK",
  "surat domisili": "SKD",
  domisili: "SKD",
  "pengantar skck": "SKCK",
  skck: "SKCK",
  "keterangan usaha": "SKU",
  "keterangan tidak mampu": "SKTM",
  "surat kematian": "SKM",
  "surat kelahiran": "SKL",
  "pengantar nikah": "SPN",
};

export function getJenisSuratSingkatan(jenisSurat: string): string {
  const clean = jenisSurat.trim().toLowerCase();
  if (JENIS_SURAT_CODE[clean]) return JENIS_SURAT_CODE[clean];
  for (const [key, code] of Object.entries(JENIS_SURAT_CODE)) {
    if (clean.includes(key)) return code;
  }
  const initials = jenisSurat
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase())
    .join("")
    .slice(0, 6);
  return initials || "SRT";
}

export function extractRtCode(namaRtOrId: string): string {
  const m = namaRtOrId.match(/rt\s*[-_]?\s*(\d+)/i);
  if (m) {
    return `RT${m[1].padStart(2, "0")}`;
  }
  return namaRtOrId.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 6) || "RT00";
}

export function formatNomorSurat(params: {
  counter: number;
  jenisSurat: string;
  namaRtOrId: string;
  date?: Date;
}): string {
  const d = params.date || new Date();
  const num = String(Math.max(1, Math.trunc(params.counter))).padStart(3, "0");
  const code = getJenisSuratSingkatan(params.jenisSurat);
  const rt = extractRtCode(params.namaRtOrId);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = String(d.getFullYear());
  return `${num}/${code}/${rt}/${dd}/${mm}/${yyyy}`;
}
