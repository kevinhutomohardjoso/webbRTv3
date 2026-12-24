import { beforeEach, describe, expect, it } from "vitest";
import { loginSuperAdmin, loginWargaOrPengurus } from "../auth";
import {
  normalizeBlokRumah,
  validateUserCredential,
} from "../credential-policy";
import {
  canAccessPlatformPanel,
  canManagePengurusAccounts,
  canManageWargaAccounts,
  canReadRumahData,
  isOperationalWriteAllowed,
} from "../rbac";
import {
  acquireLock,
  checkRateLimit,
  claimIdempotencyKey,
  releaseLock,
  resetLocalRedisForTest,
  withDistributedLock,
} from "../redis";
import { resetLocalDemoStoreForTest } from "../store";

describe("Credential Policy (Huruf + Angka + Karakter Khusus)", () => {
  it("menerima kombinasi huruf, angka, dan karakter khusus", () => {
    expect(validateUserCredential("2801ac*").valid).toBe(true);
    expect(validateUserCredential("Rt05#Jaya").valid).toBe(true);
  });

  it("menolak kredensial yang kurang dari 6 karakter atau tidak lengkap", () => {
    expect(validateUserCredential("12a*").valid).toBe(false);
    expect(validateUserCredential("123456").valid).toBe(false);
    expect(validateUserCredential("abcdef").valid).toBe(false);
    expect(validateUserCredential("abc123").valid).toBe(false);
  });

  it("menormalisasi blok rumah menjadi huruf besar dan spasi tunggal", () => {
    expect(normalizeBlokRumah("  blok   a-12 ")).toBe("BLOK A-12");
  });
});

describe("RBAC & Lisensi", () => {
  it("hanya Ketua RT dan Super Admin yang mengelola akun Pengurus", () => {
    expect(canManagePengurusAccounts("ketua_rt")).toBe(true);
    expect(canManagePengurusAccounts("super_admin")).toBe(true);
    expect(canManagePengurusAccounts("bendahara")).toBe(false);
    expect(canManagePengurusAccounts("sekretaris")).toBe(false);
    expect(canManagePengurusAccounts("warga")).toBe(false);
  });

  it("seluruh Pengurus dan Super Admin dapat mengelola akun Warga", () => {
    expect(canManageWargaAccounts("bendahara")).toBe(true);
    expect(canManageWargaAccounts("sekretaris")).toBe(true);
    expect(canManageWargaAccounts("pengurus")).toBe(true);
    expect(canManageWargaAccounts("warga")).toBe(false);
  });

  it("hanya Super Admin yang mengakses Panel Platform", () => {
    expect(canAccessPlatformPanel("super_admin")).toBe(true);
    expect(canAccessPlatformPanel("ketua_rt")).toBe(false);
  });

  it("warga hanya boleh membaca data rumahnya sendiri", () => {
    const wargaSession = {
      sessionId: "s1",
      userId: "u1",
      rtId: "rt-05",
      role: "warga" as const,
      rumahId: "rmh-a12",
      nama: "Warga A12",
      username: "A-12",
      mustChangeCredential: false,
    };
    expect(canReadRumahData(wargaSession, "rmh-a12")).toBe(true);
    expect(canReadRumahData(wargaSession, "rmh-b03")).toBe(false);
  });

  it("mode baca saja menolak operasi tulis", () => {
    expect(isOperationalWriteAllowed("aktif")).toBe(true);
    expect(isOperationalWriteAllowed("tenggang")).toBe(true);
    expect(isOperationalWriteAllowed("auto_nonaktif")).toBe(false);
    expect(isOperationalWriteAllowed("nonaktif_manual")).toBe(false);
  });
});

describe("Redis Lock, Idempotency & Rate Limit", () => {
  beforeEach(() => {
    resetLocalRedisForTest();
  });

  it("mencegah dua lock bersamaan pada key yang sama", async () => {
    const token1 = await acquireLock("surat-seq", 5000);
    expect(token1).not.toBeNull();
    const token2 = await acquireLock("surat-seq", 5000);
    expect(token2).toBeNull();
    await releaseLock("surat-seq", token1!);
    const token3 = await acquireLock("surat-seq", 5000);
    expect(token3).not.toBeNull();
  });

  it("withDistributedLock melempar error jika lock sedang dipegang", async () => {
    const token = await acquireLock("kas-tx", 5000);
    await expect(
      withDistributedLock("kas-tx", async () => "ok")
    ).rejects.toThrow();
    await releaseLock("kas-tx", token!);
  });

  it("idempotency key hanya dapat diklaim satu kali", async () => {
    expect(await claimIdempotencyKey("req-123", 60)).toBe(true);
    expect(await claimIdempotencyKey("req-123", 60)).toBe(false);
  });

  it("rate limit memblokir setelah melebihi batas", async () => {
    expect((await checkRateLimit("ip1", 2, 60)).allowed).toBe(true);
    expect((await checkRateLimit("ip1", 2, 60)).allowed).toBe(true);
    expect((await checkRateLimit("ip1", 2, 60)).allowed).toBe(false);
  });
});

describe("Auth & Session Policy", () => {
  beforeEach(() => {
    resetLocalRedisForTest();
    resetLocalDemoStoreForTest();
    process.env.DATA_ADAPTER_MODE = "local";
    process.env.SESSION_SECRET = "test-secret-32-chars-minimum-length";
    process.env.SUPER_ADMIN_USERNAME = "superadmin";
    process.env.SUPER_ADMIN_PASSWORD_HASH = "local-override";
  });

  it("menolak login ganda ketika sesi lama masih aktif", async () => {
    const first = await loginWargaOrPengurus({
      identifier: "A-12",
      credential: "2801ac*",
      ipAddress: "127.0.0.1",
      deviceLabel: "Test",
    });
    expect(first.ok).toBe(true);

    const second = await loginWargaOrPengurus({
      identifier: "A-12",
      credential: "2801ac*",
      ipAddress: "127.0.0.1",
      deviceLabel: "Test 2",
    });
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.status).toBe(409);
  });

  it("mengunci akun 15 menit setelah 5 kali salah kredensial", async () => {
    for (let i = 0; i < 4; i++) {
      const res = await loginWargaOrPengurus({
        identifier: "A-12",
        credential: "salah*1",
        ipAddress: "127.0.0.1",
        deviceLabel: "Test",
      });
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.status).toBe(401);
    }

    const fifth = await loginWargaOrPengurus({
      identifier: "A-12",
      credential: "salah*1",
      ipAddress: "127.0.0.1",
      deviceLabel: "Test",
    });
    expect(fifth.ok).toBe(false);
    if (!fifth.ok) expect(fifth.status).toBe(423);
  });

  it("super admin login berhasil dengan username & password valid", async () => {
    const res = await loginSuperAdmin({
      username: "superadmin",
      password: "superadmin*1",
      ipAddress: "127.0.0.1",
      deviceLabel: "Test",
    });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.session.role).toBe("super_admin");
  });
});
