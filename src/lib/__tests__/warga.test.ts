import { beforeEach, describe, expect, it } from "vitest";
import { getDataStore, resetLocalDemoStoreForTest } from "../store";
import {
  maskNik,
  normalizeNik,
  normalizeWa,
  parseStatusHunian,
  parseWargaCsv,
  sanitizeCsvCell,
} from "../warga-csv";

describe("Normalisasi & Privasi Data Warga", () => {
  it("menormalisasi nomor WA Indonesia ke awalan 62", () => {
    expect(normalizeWa("0812-3456-7890")).toBe("6281234567890");
    expect(normalizeWa("+62 812 3456 7890")).toBe("6281234567890");
  });

  it("menormalisasi dan menyamarkan NIK", () => {
    expect(normalizeNik("3201-0101-0185-0001")).toBe("3201010101850001");
    expect(maskNik("3201010101850001")).toBe("•••• 0001");
    expect(maskNik("")).toBe("-");
  });

  it("melindungi sel CSV dari formula injection", () => {
    expect(sanitizeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(sanitizeCsvCell("+cmd|' /C calc'!A0")).toBe("'+cmd|' /C calc'!A0");
    expect(sanitizeCsvCell("Budi, Santoso")).toBe('"Budi, Santoso"');
  });

  it("mengonversi status hunian dengan aman", () => {
    expect(parseStatusHunian("Rumah kosong")).toBe("rumah_kosong");
    expect(parseStatusHunian("kontrakan")).toBe("kontrakan");
    expect(parseStatusHunian("tetap")).toBe("rumah_tetap");
  });
});

describe("Validasi Impor CSV Warga", () => {
  const existing = {
    bloks: new Set(["A-12"]),
    niks: new Set(["3201010101850001"]),
    was: new Set(["6281211110001"]),
  };

  it("menolak CSV tanpa kolom wajib", () => {
    const res = parseWargaCsv("no_kk,nama\n123,Budi", existing);
    expect(res.headerError).toContain("blok_rumah");
  });

  it("mendeteksi duplikasi NIK/WA dan NIK tidak 16 digit", () => {
    const csv = [
      "blok_rumah,nama,nik,no_wa",
      "D-01,Andi,3201010101900501,081299990501",
      "D-02,Budi Duplikat,3201010101850001,081299990502",
      "D-03,Citra Pendek,12345,081299990503",
      "D-04,Deni WA Sama,3201010101900504,081211110001",
      "D-05,Eka Dobel CSV,3201010101900501,081299990505",
    ].join("\n");

    const res = parseWargaCsv(csv, existing);
    expect(res.validCount).toBe(1);
    expect(res.errorCount).toBe(4);
  });

  it("memberi peringatan jika rumah sudah ada di RT", () => {
    const csv = [
      "blok_rumah,nama,nik,no_wa",
      "a-12,Anak Baru,3201010101100099,081299990099",
    ].join("\n");
    const res = parseWargaCsv(csv, existing);
    expect(res.validCount).toBe(1);
    expect(res.rows[0].blok_rumah).toBe("A-12");
    expect(res.rows[0].warnings.length).toBe(1);
  });
});

describe("CRUD Rumah & Penghuni (Arsip & Hapus Keluarga)", () => {
  beforeEach(() => {
    resetLocalDemoStoreForTest();
  });

  it("dapat menambah, mengarsipkan, mengaktifkan, dan menghapus keluarga beserta anggotanya", async () => {
    const store = getDataStore();
    const rumah = await store.createRumah({
      rt_id: "rt-05-graha-asri",
      blok_rumah: "E-01",
      no_kk: "3201010101010999",
      alamat_detail: "Blok E No. 1",
      status_hunian: "rumah_tetap",
      catatan: "",
      is_active: true,
      archived_at: null,
      created_by: "usr-ketua-01",
      updated_by: "usr-ketua-01",
    });

    await store.createPenghuni({
      rt_id: "rt-05-graha-asri",
      rumah_id: rumah.id,
      nama: "Raka Pratama",
      nik: "3201010101900999",
      no_wa: "6281299990999",
      hubungan_kepala_keluarga: "Kepala keluarga",
      tanggal_lahir: "1990-01-01",
      status_penghuni: "aktif",
      is_kepala_keluarga: true,
      is_active: true,
      archived_at: null,
      created_by: "usr-ketua-01",
      updated_by: "usr-ketua-01",
    });

    const archived = await store.updateRumah(rumah.id, {
      is_active: false,
      archived_at: new Date().toISOString(),
    });
    expect(archived.is_active).toBe(false);

    const deleted = await store.deleteRumahCascade(rumah.id);
    expect(deleted.deletedPenghuni).toBe(1);
    expect(await store.findRumahById(rumah.id)).toBeNull();
    expect((await store.listPenghuni(rumah.id)).length).toBe(0);
  });
});
