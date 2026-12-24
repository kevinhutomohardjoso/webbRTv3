import { beforeEach, describe, expect, it } from "vitest";
import {
  calculateExtendedLicenseDates,
  deriveLicenseStatus,
  verifyConstantTimeSecret,
} from "../license";
import { getDataStore, resetLocalDemoStoreForTest } from "../store";

describe("Aturan Lisensi & Sinkronisasi", () => {
  it("memperpanjang dari expired_at lama jika masih aktif atau masa tenggang", () => {
    const res = calculateExtendedLicenseDates({
      currentExpiredAt: "2026-12-31T00:00:00.000Z",
      currentGraceUntil: "2027-01-14T00:00:00.000Z",
      durationMonths: 12,
      now: new Date("2027-01-05T00:00:00.000Z"),
    });
    expect(res.expiredAt.slice(0, 10)).toBe("2027-12-31");
  });

  it("memperpanjang dari tanggal pembayaran jika sudah melewati masa tenggang", () => {
    const res = calculateExtendedLicenseDates({
      currentExpiredAt: "2026-01-01T00:00:00.000Z",
      currentGraceUntil: "2026-01-15T00:00:00.000Z",
      durationMonths: 12,
      now: new Date("2026-06-10T00:00:00.000Z"),
    });
    expect(res.expiredAt.slice(0, 10)).toBe("2027-06-10");
  });

  it("menentukan status aktif, tenggang, auto_nonaktif, dan nonaktif_manual", () => {
    expect(
      deriveLicenseStatus({
        statusManual: "nonaktif_manual",
        expiredAt: "2030-01-01T00:00:00Z",
      })
    ).toBe("nonaktif_manual");

    expect(
      deriveLicenseStatus({
        expiredAt: "2027-01-01T00:00:00Z",
        graceUntil: "2027-01-15T00:00:00Z",
        now: new Date("2026-12-23T00:00:00Z"),
      })
    ).toBe("aktif");

    expect(
      deriveLicenseStatus({
        expiredAt: "2026-12-01T00:00:00Z",
        graceUntil: "2026-12-15T00:00:00Z",
        now: new Date("2026-12-10T00:00:00Z"),
      })
    ).toBe("tenggang");

    expect(
      deriveLicenseStatus({
        expiredAt: "2026-12-01T00:00:00Z",
        graceUntil: "2026-12-15T00:00:00Z",
        now: new Date("2026-12-20T00:00:00Z"),
      })
    ).toBe("auto_nonaktif");
  });

  it("verifikasi secret constant-time menolak mismatch", () => {
    expect(verifyConstantTimeSecret("abc123", "abc123")).toBe(true);
    expect(verifyConstantTimeSecret("abc124", "abc123")).toBe(false);
    expect(verifyConstantTimeSecret("", "abc123")).toBe(false);
  });
});

describe("Backup, Restore & Factory Reset", () => {
  beforeEach(() => {
    resetLocalDemoStoreForTest();
  });

  it("membuat backup valid, melakukan Factory Reset dengan backup pra-reset, dan memulihkan data", async () => {
    const store = getDataStore();
    const initialRumahCount = (await store.listRumah()).length;
    expect(initialRumahCount).toBeGreaterThan(0);

    const backup = await store.createBackup({
      actorUserId: "super_admin",
      jenis: "manual",
      catatan: "Test backup",
    });
    expect(backup.status).toBe("valid");
    expect(backup.total_rows).toBeGreaterThan(0);

    const resetRes = await store.factoryReset({
      actorUserId: "super_admin",
      verifiedBackupId: backup.id,
      permintaanResmi: "Surat RT 001/2026",
    });
    expect(resetRes.preResetBackup.jenis).toBe("pra_reset");
    expect((await store.listRumah()).length).toBe(0);

    const restoreRes = await store.restoreFromBackup({
      backupId: backup.id,
      actorUserId: "super_admin",
    });
    expect(restoreRes.preRestoreBackup.jenis).toBe("pra_restore");
    expect((await store.listRumah()).length).toBe(initialRumahCount);
  });
});
