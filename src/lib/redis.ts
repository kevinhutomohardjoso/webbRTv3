import { Redis } from "@upstash/redis";
import { randomUUID } from "node:crypto";
import { getAppConfig } from "./config";

const localLocks = new Map<string, { token: string; expiresAt: number }>();
const localRateLimits = new Map<string, { count: number; expiresAt: number }>();
const localIdempotency = new Map<string, number>();

let redisClient: Redis | null = null;

function getRedisClient(): Redis | null {
  const cfg = getAppConfig();
  if (!cfg.upstashUrl || !cfg.upstashToken) return null;
  if (!redisClient) {
    redisClient = new Redis({
      url: cfg.upstashUrl,
      token: cfg.upstashToken,
    });
  }
  return redisClient;
}

function assertRedisAvailableInGoogleMode(): Redis | null {
  const cfg = getAppConfig();
  const client = getRedisClient();
  if (cfg.mode === "google" && !client) {
    throw new Error(
      "Upstash Redis wajib aktif pada mode produksi (operasi tulis ditolak)."
    );
  }
  return client;
}

export async function acquireLock(
  key: string,
  ttlMs = 10000
): Promise<string | null> {
  const token = randomUUID();
  const client = assertRedisAvailableInGoogleMode();

  if (client) {
    const ok = await client.set(`lock:${key}`, token, {
      nx: true,
      px: ttlMs,
    });
    return ok ? token : null;
  }

  const now = Date.now();
  const existing = localLocks.get(key);
  if (existing && existing.expiresAt > now) {
    return null;
  }
  localLocks.set(key, { token, expiresAt: now + ttlMs });
  return token;
}

export async function releaseLock(key: string, token: string): Promise<void> {
  const client = getRedisClient();
  if (client) {
    const current = await client.get<string>(`lock:${key}`);
    if (current === token) {
      await client.del(`lock:${key}`);
    }
    return;
  }

  const existing = localLocks.get(key);
  if (existing && existing.token === token) {
    localLocks.delete(key);
  }
}

export async function withDistributedLock<T>(
  key: string,
  fn: () => Promise<T>,
  ttlMs = 10000
): Promise<T> {
  const token = await acquireLock(key, ttlMs);
  if (!token) {
    throw new Error("Operasi sedang diproses oleh permintaan lain. Coba lagi.");
  }
  try {
    return await fn();
  } finally {
    await releaseLock(key, token);
  }
}

export async function checkRateLimit(
  key: string,
  maxAttempts: number,
  windowSeconds: number
): Promise<{ allowed: boolean; remaining: number }> {
  const client = getRedisClient();
  const cfg = getAppConfig();
  if (cfg.mode === "google" && !client) {
    throw new Error("Rate limit membutuhkan Upstash Redis pada mode produksi.");
  }

  if (client) {
    const rKey = `rl:${key}`;
    const count = await client.incr(rKey);
    if (count === 1) {
      await client.expire(rKey, windowSeconds);
    }
    return {
      allowed: count <= maxAttempts,
      remaining: Math.max(0, maxAttempts - count),
    };
  }

  const now = Date.now();
  const current = localRateLimits.get(key);
  if (!current || current.expiresAt <= now) {
    localRateLimits.set(key, {
      count: 1,
      expiresAt: now + windowSeconds * 1000,
    });
    return { allowed: true, remaining: maxAttempts - 1 };
  }

  current.count += 1;
  return {
    allowed: current.count <= maxAttempts,
    remaining: Math.max(0, maxAttempts - current.count),
  };
}

export async function claimIdempotencyKey(
  key: string,
  ttlSeconds = 300
): Promise<boolean> {
  const client = assertRedisAvailableInGoogleMode();
  if (client) {
    const ok = await client.set(`idem:${key}`, "1", {
      nx: true,
      ex: ttlSeconds,
    });
    return Boolean(ok);
  }

  const now = Date.now();
  const exp = localIdempotency.get(key);
  if (exp && exp > now) return false;
  localIdempotency.set(key, now + ttlSeconds * 1000);
  return true;
}

export function resetLocalRedisForTest() {
  localLocks.clear();
  localRateLimits.clear();
  localIdempotency.clear();
}

export async function cacheSessionRecord(
  sessionId: string,
  recordJson: string,
  ttlSeconds: number
): Promise<void> {
  const client = getRedisClient();
  if (!client) return;
  try {
    await client.set(`sess:${sessionId}`, recordJson, { ex: Math.max(60, ttlSeconds) });
  } catch {
    // Non-fatal: Google Sheets remains source of truth
  }
}

export async function getCachedSessionRecord(
  sessionId: string
): Promise<string | null> {
  const client = getRedisClient();
  if (!client) return null;
  try {
    const val = await client.get<string>(`sess:${sessionId}`);
    if (!val) return null;
    return typeof val === "string" ? val : JSON.stringify(val);
  } catch {
    return null;
  }
}

export async function deleteCachedSessionRecord(
  sessionId: string
): Promise<void> {
  const client = getRedisClient();
  if (!client) return;
  try {
    await client.del(`sess:${sessionId}`);
  } catch {
    // Non-fatal
  }
}
