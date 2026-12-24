import { describe, expect, it } from "vitest";
import {
  extractRtCode,
  formatNomorSurat,
  getJenisSuratSingkatan,
} from "../surat";

describe("Format Nomor Surat Otomatis (KEPUTUSAN.md)", () => {
  it("mengambil singkatan jenis surat dengan benar", () => {
    expect(getJenisSuratSingkatan("Surat Domisili")).toBe("SKD");
    expect(getJenisSuratSingkatan("Pengantar KTP")).toBe("SPKTP");
    expect(getJenisSuratSingkatan("Pengantar SKCK")).toBe("SKCK");
    expect(getJenisSuratSingkatan("Keterangan Usaha")).toBe("SKU");
    expect(getJenisSuratSingkatan("Izin Keramaian Lingkungan")).toBe("IKL");
  });

  it("mengekstrak kode RT dengan padding 2 digit", () => {
    expect(extractRtCode("RT 05 · Perumahan Graha Asri")).toBe("RT05");
    expect(extractRtCode("rt-5-graha")).toBe("RT05");
    expect(extractRtCode("RT 12")).toBe("RT12");
  });

  it("membentuk format nomor/singkatan/rt/tgl/bln/tahun", () => {
    const fixedDate = new Date("2026-12-23T10:00:00+07:00");
    expect(
      formatNomorSurat({
        counter: 1,
        jenisSurat: "Surat Domisili",
        namaRtOrId: "RT 05 · Perumahan Graha Asri",
        date: fixedDate,
      })
    ).toBe("001/SKD/RT05/23/12/2026");

    expect(
      formatNomorSurat({
        counter: 12,
        jenisSurat: "Pengantar KTP",
        namaRtOrId: "rt-05",
        date: fixedDate,
      })
    ).toBe("012/SPKTP/RT05/23/12/2026");
  });
});
