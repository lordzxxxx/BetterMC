const MAX_BODY_BYTES = 24_576;
const DEFAULT_DEV_SALT = "bettermc-local-eval-salt-change-in-production";

export function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: {
      "cache-control": "no-store",
      "content-type": "application/json; charset=utf-8",
      "cross-origin-resource-policy": "same-origin",
      "x-content-type-options": "nosniff",
    },
  });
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

export function isAllowedEvaluationOrigin(request: Request): boolean {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") return false;
  const origin = request.headers.get("origin");
  if (!origin) return true;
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
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "127.0.0.1"
  );
}

import { SlidingWindowRateLimiter } from "../../src/evaluation/rateLimiter.js";

export { SlidingWindowRateLimiter };

export const ipSubmissionLimiter = new SlidingWindowRateLimiter(60_000, 30);
export const userSubmissionLimiter = new SlidingWindowRateLimiter(600_000, 4);
export const verificationLimiter = new SlidingWindowRateLimiter(60_000, 8);
export const replySubmissionLimiter = new SlidingWindowRateLimiter(60_000, 6);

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
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export type VerifiedResidentClaims = {
  barangaySlug: string;
  residentHash: string;
  exp: number;
};

export async function issueResidentVerificationToken(
  barangaySlug: string,
  residentHash: string,
  ttlMs = 30 * 60 * 1000,
): Promise<string> {
  const claims: VerifiedResidentClaims = {
    barangaySlug,
    residentHash,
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
