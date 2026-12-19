import { hashIdentifier } from "../../src/evaluation/screening.js";
import {
  SlidingWindowRateLimiter,
  type RateLimitCheckResult,
} from "../../src/evaluation/rateLimiter.js";
import { getSupabaseConfig, supabaseRest } from "./supabaseClient.js";

const MAX_BODY_BYTES = 24_576;
const DEFAULT_DEV_SALT = "bettermc-local-eval-salt-change-in-production";
export const DEVICE_COOKIE_NAME = "bmc_device_id";
export const FIFTEEN_MINUTES_MS = 15 * 60 * 1_000;
const DEVICE_ID_REGEX = /^[a-f0-9-]{16,64}$/i;
const ABUSIVE_BOT_UA_REGEX =
  /\b(sqlmap|nikto|masscan|nmap|scrapy|zgrab|dirbuster|gobuster|wpscan|acunetix|hydra|nuclei|burpsuite|ffuf|feroxbuster|wfuzz|commix|whatweb|nessus|openvas|metasploit)\b/i;

export function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  return Response.json(body, {
    status,
    headers: {
      "cache-control": "no-store",
      "content-type": "application/json; charset=utf-8",
      "cross-origin-resource-policy": "same-origin",
      "vary": "Origin",
      "x-content-type-options": "nosniff",
      "x-robots-tag": "noindex, nofollow",
      ...extraHeaders,
    },
  });
}

export function isJsonContentType(request: Request): boolean {
  const ct = request.headers.get("content-type")?.toLowerCase() ?? "";
  return ct.includes("application/json");
}

export function isAbusiveBotUserAgent(request: Request): boolean {
  const ua = request.headers.get("user-agent") ?? "";
  return ABUSIVE_BOT_UA_REGEX.test(ua);
}

function parseCookieHeader(cookieHeader: string | null): Map<string, string> {
  const map = new Map<string, string>();
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) map.set(key, val);
  }
  return map;
}

export type ResolvedDeviceIdentity = {
  deviceHash: string;
  fingerprintHash: string;
  hasPersistedCookie: boolean;
  setCookieHeader?: string;
};

/**
 * Resolves a privacy-preserving per-device hash from an HttpOnly device cookie
 * (`bmc_device_id`) plus a salted browser/IP fingerprint fallback so cookie-dropping
 * bots cannot bypass the 2-per-15-minute device limit.
 */
export async function resolveDeviceIdentity(
  request: Request,
  salt: string,
): Promise<ResolvedDeviceIdentity> {
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const existing = cookies.get(DEVICE_COOKIE_NAME);
  const isValidExisting = Boolean(existing && DEVICE_ID_REGEX.test(existing));
  const rawDeviceId = isValidExisting
    ? existing!
    : globalThis.crypto.randomUUID();

  const ip = getClientIp(request);
  const ua = (request.headers.get("user-agent") ?? "").slice(0, 180);
  const lang = (request.headers.get("accept-language") ?? "").slice(0, 64);
  const secChUa = (request.headers.get("sec-ch-ua") ?? "").slice(0, 120);

  const [deviceHash, fingerprintHash] = await Promise.all([
    hashIdentifier(`device:${rawDeviceId}`, salt),
    hashIdentifier(`fp:${ip}|${ua}|${lang}|${secChUa}`, salt),
  ]);

  let setCookieHeader: string | undefined;
  if (!isValidExisting) {
    const isHttps = request.url.startsWith("https://");
    const attrs = [
      `${DEVICE_COOKIE_NAME}=${rawDeviceId}`,
      "Path=/",
      "HttpOnly",
      "SameSite=Lax",
      "Max-Age=2592000",
      ...(isHttps ? ["Secure"] : []),
    ];
    setCookieHeader = attrs.join("; ");
  }

  return {
    deviceHash,
    fingerprintHash,
    hasPersistedCookie: isValidExisting,
    setCookieHeader,
  };
}

export function formatRetryMinutes(retryAfterSec: number): string {
  const mins = Math.max(1, Math.ceil(retryAfterSec / 60));
  return mins === 1 ? "1 minute" : `${mins} minutes`;
}

export class BodyTooLargeError extends Error {}

export async function readBoundedJson(request: Request): Promise<unknown> {
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    throw new BodyTooLargeError();
  }
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let total = 0;
  let raw = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY_BYTES) {
      await reader.cancel();
      throw new BodyTooLargeError();
    }
    raw += decoder.decode(value, { stream: true });
  }
  raw += decoder.decode();
  return JSON.parse(raw);
}

export function isAllowedEvaluationOrigin(
  request: Request,
  options: { requireBrowserOrigin?: boolean } = {},
): boolean {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") return false;
  const origin = request.headers.get("origin");
  if (!origin) {
    if (options.requireBrowserOrigin && process.env.VERCEL_ENV === "production") {
      // Allow same-origin browser requests even if a proxy strips Origin, and explicit Bearer auth tools
      return fetchSite === "same-origin" || Boolean(request.headers.get("authorization"));
    }
    return true;
  }
  try {
    const originUrl = new URL(origin);
    const requestUrl = new URL(request.url);
    if (originUrl.origin === requestUrl.origin) return true;
    const host = originUrl.hostname.toLowerCase();
    return (
      host === "bettermalaybalay.cloud" ||
      host.endsWith(".bettermalaybalay.cloud") ||
      host === "bettermc.ph" ||
      host.endsWith(".bettermc.ph") ||
      host === "localhost" ||
      host.endsWith(".localhost") ||
      host === "127.0.0.1" ||
      /^(bettermc|bettermalaybalay|better-mc)(-[a-z0-9-]+)?\.vercel\.app$/.test(host)
    );
  } catch {
    return false;
  }
}

export function getHashSalt(): string {
  if (process.env.EVALUATION_HASH_SALT) return process.env.EVALUATION_HASH_SALT;
  if (process.env.VERCEL_ENV === "production") {
    throw new Error("EVALUATION_HASH_SALT must be configured in production.");
  }
  return DEFAULT_DEV_SALT;
}

export function getClientIp(request: Request): string {
  // Prefer trusted platform-injected edge headers that cannot be spoofed by clients
  return (
    request.headers.get("cf-connecting-ip")?.trim() ||
    request.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    "127.0.0.1"
  );
}

export { SlidingWindowRateLimiter };

/**
 * Checks a sliding-window rate limit using Supabase's atomic Postgres RPC when configured,
 * falling back to the local SlidingWindowRateLimiter in tests or on transient network errors.
 */
export async function checkSharedRateLimit(
  localLimiter: SlidingWindowRateLimiter,
  bucketPrefix: string,
  key: string,
  windowMs: number,
  maxRequests: number,
): Promise<RateLimitCheckResult> {
  if (getSupabaseConfig()) {
    try {
      const rows = await supabaseRest<
        Array<{ allowed: boolean; retry_after_sec: number; remaining: number }>
      >("rpc/check_evaluation_rate_limit", {
        method: "POST",
        body: {
          p_bucket_key: `${bucketPrefix}:${key}`,
          p_window_ms: windowMs,
          p_max_requests: maxRequests,
        },
      });
      if (rows && rows[0]) {
        return {
          allowed: Boolean(rows[0].allowed),
          retryAfterSec: Number(rows[0].retry_after_sec ?? 0),
          remaining: Number(rows[0].remaining ?? 0),
        };
      }
    } catch {
      // Fall through to local limiter so rate limiting never fails open
    }
  }
  return localLimiter.check(key);
}

// Strict anti-spam / anti-bot rate limits: max 2 reviews per 15 minutes per device, IP, and resident
export const deviceSubmissionLimiter = new SlidingWindowRateLimiter(FIFTEEN_MINUTES_MS, 2);
export const deviceFingerprintLimiter = new SlidingWindowRateLimiter(FIFTEEN_MINUTES_MS, 2);
export const ipSubmissionLimiter = new SlidingWindowRateLimiter(FIFTEEN_MINUTES_MS, 2);
export const userSubmissionLimiter = new SlidingWindowRateLimiter(FIFTEEN_MINUTES_MS, 2);
export const verificationLimiter = new SlidingWindowRateLimiter(FIFTEEN_MINUTES_MS, 4);
export const captchaIssueLimiter = new SlidingWindowRateLimiter(FIFTEEN_MINUTES_MS, 20);
export const replySubmissionLimiter = new SlidingWindowRateLimiter(FIFTEEN_MINUTES_MS, 2);
export const adminAuthFailureLimiter = new SlidingWindowRateLimiter(FIFTEEN_MINUTES_MS, 5);
export const officeAuthFailureLimiter = new SlidingWindowRateLimiter(FIFTEEN_MINUTES_MS, 5);
export const publicReadLimiter = new SlidingWindowRateLimiter(FIFTEEN_MINUTES_MS, 120);

export function clearAllEvaluationLimiters(): void {
  deviceSubmissionLimiter.clear();
  deviceFingerprintLimiter.clear();
  ipSubmissionLimiter.clear();
  userSubmissionLimiter.clear();
  verificationLimiter.clear();
  captchaIssueLimiter.clear();
  replySubmissionLimiter.clear();
  adminAuthFailureLimiter.clear();
  officeAuthFailureLimiter.clear();
  publicReadLimiter.clear();
}

async function hmacSign(payload: string, secret: string): Promise<string> {
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await globalThis.crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payload),
  );
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function timingSafeEqual(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    const ca = i < a.length ? a.charCodeAt(i) : 0;
    const cb = i < b.length ? b.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

export type HumanChallengeClaims = {
  id: string;
  barangaySlug: string;
  deviceHash: string;
  fingerprintHash: string;
  answerHash: string;
  iat: number;
  exp: number;
};

export async function issueHumanChallengeToken(
  claims: Omit<HumanChallengeClaims, "iat" | "exp">,
  ttlMs = 10 * 60 * 1000,
): Promise<string> {
  const now = Date.now();
  const fullClaims: HumanChallengeClaims = {
    ...claims,
    iat: now,
    exp: now + ttlMs,
  };
  const encoded = btoa(JSON.stringify(fullClaims))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const sig = await hmacSign(`challenge:${encoded}`, getHashSalt());
  return `${encoded}.${sig}`;
}

export async function verifyHumanChallengeToken(
  token: string,
): Promise<HumanChallengeClaims | null> {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = await hmacSign(`challenge:${encoded}`, getHashSalt());
  if (!timingSafeEqual(sig, expectedSig)) return null;
  try {
    const padded = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(padded)) as HumanChallengeClaims;
    if (
      !claims ||
      typeof claims.id !== "string" ||
      typeof claims.barangaySlug !== "string" ||
      typeof claims.deviceHash !== "string" ||
      typeof claims.fingerprintHash !== "string" ||
      typeof claims.answerHash !== "string" ||
      typeof claims.iat !== "number" ||
      typeof claims.exp !== "number" ||
      claims.exp < Date.now()
    ) {
      return null;
    }
    return claims;
  } catch {
    return null;
  }
}

export type VerifiedResidentClaims = {
  barangaySlug: string;
  residentHash: string;
  deviceHash?: string;
  fingerprintHash?: string;
  purokArea?: string;
  exp: number;
};

export async function issueResidentVerificationToken(
  barangaySlug: string,
  residentHash: string,
  deviceHash?: string,
  fingerprintHash?: string,
  purokArea?: string,
  ttlMs = 30 * 60 * 1000,
): Promise<string> {
  const claims: VerifiedResidentClaims = {
    barangaySlug,
    residentHash,
    ...(deviceHash ? { deviceHash } : {}),
    ...(fingerprintHash ? { fingerprintHash } : {}),
    ...(purokArea ? { purokArea } : {}),
    exp: Date.now() + ttlMs,
  };
  const encoded = btoa(JSON.stringify(claims))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const sig = await hmacSign(encoded, getHashSalt());
  return `${encoded}.${sig}`;
}

export async function verifyResidentVerificationToken(
  token: string,
): Promise<VerifiedResidentClaims | null> {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = await hmacSign(encoded, getHashSalt());
  if (!timingSafeEqual(sig, expectedSig)) return null;
  try {
    const padded = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(padded)) as VerifiedResidentClaims;
    if (
      !claims ||
      typeof claims.barangaySlug !== "string" ||
      typeof claims.residentHash !== "string" ||
      typeof claims.exp !== "number" ||
      claims.exp < Date.now()
    ) {
      return null;
    }
    return claims;
  } catch {
    return null;
  }
}

export function getExpectedAdminToken(): string | null {
  if (process.env.EVALUATION_ADMIN_TOKEN) return process.env.EVALUATION_ADMIN_TOKEN;
  if (process.env.VERCEL_ENV === "production") return null;
  return "dev-admin-token";
}

export function isAuthorizedAdmin(request: Request): {
  authorized: boolean;
  role: "admin" | null;
} {
  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice("Bearer ".length).trim()
    : "";
  const expected = getExpectedAdminToken();
  if (!token || !expected || !timingSafeEqual(token, expected)) {
    return { authorized: false, role: null };
  }
  return { authorized: true, role: "admin" };
}

export function getExpectedOfficeToken(): string | null {
  if (process.env.EVALUATION_OFFICE_TOKEN) return process.env.EVALUATION_OFFICE_TOKEN;
  if (process.env.VERCEL_ENV === "production") return null;
  return "dev-office-token";
}

export function isAuthorizedOfficeReply(request: Request): boolean {
  const expected = getExpectedOfficeToken();
  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice("Bearer ".length).trim()
    : "";
  return Boolean(token && expected && timingSafeEqual(token, expected));
}
