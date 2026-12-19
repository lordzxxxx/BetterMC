import { barangayMicrositeBySlug } from "../../src/barangayProfiles.js";
import { createCaptchaChallenge } from "../../src/evaluation/captcha.js";
import { hashIdentifier } from "../../src/evaluation/screening.js";
import { verificationRequestSchema } from "../../src/evaluation/types.js";
import {
  BodyTooLargeError,
  FIFTEEN_MINUTES_MS,
  captchaIssueLimiter,
  checkSharedRateLimit,
  formatRetryMinutes,
  getClientIp,
  getHashSalt,
  isAbusiveBotUserAgent,
  isAllowedEvaluationOrigin,
  isJsonContentType,
  issueHumanChallengeToken,
  issueResidentVerificationToken,
  jsonResponse,
  readBoundedJson,
  resolveDeviceIdentity,
  timingSafeEqual,
  verificationLimiter,
  verifyHumanChallengeToken,
} from "../_evaluation/security.js";
import { evaluationStore } from "../_evaluation/store.js";

export const config = {
  runtime: "edge",
};

export async function GET(request: Request): Promise<Response> {
  if (!isAllowedEvaluationOrigin(request)) {
    return jsonResponse({ message: "Origin not permitted." }, 403);
  }
  if (isAbusiveBotUserAgent(request)) {
    return jsonResponse({ message: "Automated scanner requests are not permitted." }, 403);
  }

  const url = new URL(request.url);
  const barangaySlug = (url.searchParams.get("barangay") || "").trim().toLowerCase();
  const barangay = barangayMicrositeBySlug.get(barangaySlug);
  if (!barangay) {
    return jsonResponse({ message: "Select a valid barangay first." }, 400);
  }

  const salt = getHashSalt();
  const [ipHash, device] = await Promise.all([
    hashIdentifier(getClientIp(request), salt),
    resolveDeviceIdentity(request, salt),
  ]);
  const cookieHeader = device.setCookieHeader
    ? { "set-cookie": device.setCookieHeader }
    : undefined;

  // Throttle CAPTCHA generation to prevent automated CPU/invocation floods
  const capIpCheck = await checkSharedRateLimit(
    captchaIssueLimiter,
    "cap-ip",
    ipHash,
    FIFTEEN_MINUTES_MS,
    20,
  );
  if (!capIpCheck.allowed) {
    return jsonResponse(
      {
        message: `Too many security code requests. Please try again in ${formatRetryMinutes(capIpCheck.retryAfterSec)}.`,
        retryAfterSec: capIpCheck.retryAfterSec,
      },
      429,
      { ...cookieHeader, "retry-after": String(capIpCheck.retryAfterSec) },
    );
  }
  const capDevCheck = await checkSharedRateLimit(
    captchaIssueLimiter,
    "cap-dev",
    `dev:${device.deviceHash}`,
    FIFTEEN_MINUTES_MS,
    20,
  );
  if (!capDevCheck.allowed) {
    return jsonResponse(
      {
        message: `Too many security code requests from this device. Please try again in ${formatRetryMinutes(capDevCheck.retryAfterSec)}.`,
        retryAfterSec: capDevCheck.retryAfterSec,
      },
      429,
      { ...cookieHeader, "retry-after": String(capDevCheck.retryAfterSec) },
    );
  }

  const { code, imageDataUri } = createCaptchaChallenge();
  const challengeId = `cap-${globalThis.crypto.randomUUID()}`;
  const answerHash = await hashIdentifier(`${challengeId}:${code.toUpperCase()}`, salt);
  const challengeToken = await issueHumanChallengeToken({
    id: challengeId,
    barangaySlug: barangay.slug,
    deviceHash: device.deviceHash,
    fingerprintHash: device.fingerprintHash,
    answerHash,
  });

  await evaluationStore.saveChallenge({
    id: challengeId,
    barangaySlug: barangay.slug,
    residentHash: device.deviceHash,
    codeHash: answerHash,
    method: "resident_check",
    expiresAt: Date.now() + 10 * 60 * 1000,
    usedAt: null,
    attempts: 0,
  });

  // Never expose plaintext CAPTCHA codes in production or preview deployments.
  const isLocalDevOrTest =
    process.env.VERCEL_ENV !== "production" && process.env.VERCEL_ENV !== "preview";

  return jsonResponse(
    {
      ok: true,
      challengeId,
      captchaImage: imageDataUri,
      challengeToken,
      ...(isLocalDevOrTest ? { devTestCode: code } : {}),
    },
    200,
    cookieHeader,
  );
}

export async function POST(request: Request): Promise<Response> {
  if (!isAllowedEvaluationOrigin(request, { requireBrowserOrigin: true })) {
    return jsonResponse({ message: "Origin not permitted." }, 403);
  }
  if (isAbusiveBotUserAgent(request)) {
    return jsonResponse({ message: "Automated scanner requests are not permitted." }, 403);
  }
  if (!isJsonContentType(request)) {
    return jsonResponse({ message: "Expected an application/json request." }, 415);
  }

  let body: unknown;
  try {
    body = await readBoundedJson(request);
  } catch (error) {
    if (error instanceof BodyTooLargeError) {
      return jsonResponse({ message: "Request body is too large." }, 413);
    }
    return jsonResponse({ message: "Invalid JSON payload." }, 400);
  }

  const ip = getClientIp(request);
  const salt = getHashSalt();
  const [ipHash, device] = await Promise.all([
    hashIdentifier(ip, salt),
    resolveDeviceIdentity(request, salt),
  ]);
  const cookieHeader = device.setCookieHeader
    ? { "set-cookie": device.setCookieHeader }
    : undefined;

  const parsedReq = verificationRequestSchema.safeParse(body);
  if (!parsedReq.success) {
    return jsonResponse(
      { message: parsedReq.error.issues[0]?.message ?? "Check your residency details." },
      400,
      cookieHeader,
    );
  }

  const { barangaySlug, purokArea, challengeToken, challengeAnswer, website } = parsedReq.data;
  if (website) {
    return jsonResponse({ message: "Invalid request." }, 400, cookieHeader);
  }

  const barangay = barangayMicrositeBySlug.get(barangaySlug);
  if (!barangay) {
    return jsonResponse({ message: "Unknown barangay selected." }, 404, cookieHeader);
  }

  const challengeClaims = await verifyHumanChallengeToken(challengeToken);
  if (!challengeClaims || challengeClaims.barangaySlug !== barangay.slug) {
    return jsonResponse(
      { message: "Security code expired or invalid. Refresh the code and try again." },
      400,
      cookieHeader,
    );
  }

  // Reject impossible future timestamps or sub-second bot submissions in deployed environments
  const elapsedMs = Date.now() - challengeClaims.iat;
  if (
    elapsedMs < -5_000 ||
    ((process.env.VERCEL_ENV === "production" || process.env.VERCEL_ENV === "preview") &&
      elapsedMs < 800)
  ) {
    return jsonResponse(
      { message: "Please take a moment to review the security code and try again." },
      400,
      cookieHeader,
    );
  }

  // Enforce device/session binding so CAPTCHAs cannot be harvested on one device and solved on another
  const sameCookieDevice = timingSafeEqual(challengeClaims.deviceHash, device.deviceHash);
  const sameFingerprintFallback =
    !device.hasPersistedCookie &&
    timingSafeEqual(challengeClaims.fingerprintHash, device.fingerprintHash);
  if (!sameCookieDevice && !sameFingerprintFallback) {
    return jsonResponse(
      { message: "Security code session changed. Refresh the code and try again." },
      400,
      cookieHeader,
    );
  }

  // Track single-use replay protection & 5-attempt lockout across isolates
  let challengeRecord = await evaluationStore.getChallenge(challengeClaims.id);
  if (!challengeRecord) {
    challengeRecord = {
      id: challengeClaims.id,
      barangaySlug: challengeClaims.barangaySlug,
      residentHash: challengeClaims.deviceHash,
      codeHash: challengeClaims.answerHash,
      method: "resident_check",
      expiresAt: challengeClaims.exp,
      usedAt: null,
      attempts: 0,
    };
    await evaluationStore.saveChallenge(challengeRecord);
  }

  if (challengeRecord.usedAt !== null) {
    return jsonResponse(
      { message: "This security code was already used. Refresh and try again." },
      400,
      cookieHeader,
    );
  }

  if (challengeRecord.attempts >= 5) {
    return jsonResponse(
      { message: "Too many incorrect attempts. Refresh for a new security code." },
      429,
      cookieHeader,
    );
  }

  const normalizedAnswer = challengeAnswer.trim().toUpperCase();
  const submittedAnswerHash = await hashIdentifier(
    `${challengeClaims.id}:${normalizedAnswer}`,
    salt,
  );
  if (!timingSafeEqual(submittedAnswerHash, challengeClaims.answerHash)) {
    const attempts = await evaluationStore.incrementChallengeAttempts(challengeClaims.id);
    if (attempts >= 5) {
      return jsonResponse(
        { message: "Too many incorrect attempts. Refresh for a new security code." },
        429,
        cookieHeader,
      );
    }
    return jsonResponse(
      { message: "Security code does not match. Check the letters and numbers and try again." },
      400,
      cookieHeader,
    );
  }

  // Enforce 15-minute verification throttle on successful verifications
  const ipCheck = await checkSharedRateLimit(
    verificationLimiter,
    "ver-ip",
    ipHash,
    FIFTEEN_MINUTES_MS,
    4,
  );
  if (!ipCheck.allowed) {
    return jsonResponse(
      {
        message: `Too many verification requests from this network. Try again in ${formatRetryMinutes(ipCheck.retryAfterSec)}.`,
        retryAfterSec: ipCheck.retryAfterSec,
      },
      429,
      { ...cookieHeader, "retry-after": String(ipCheck.retryAfterSec) },
    );
  }
  const devCheck = await checkSharedRateLimit(
    verificationLimiter,
    "ver-dev",
    `dev:${device.deviceHash}`,
    FIFTEEN_MINUTES_MS,
    4,
  );
  if (!devCheck.allowed) {
    return jsonResponse(
      {
        message: `Too many verification requests from this device. Try again in ${formatRetryMinutes(devCheck.retryAfterSec)}.`,
        retryAfterSec: devCheck.retryAfterSec,
      },
      429,
      { ...cookieHeader, "retry-after": String(devCheck.retryAfterSec) },
    );
  }

  await evaluationStore.markChallengeUsed(challengeClaims.id);

  // Derive a salted one-way resident hash from device cookie + fingerprint (zero PII collected)
  const residentSeed = device.hasPersistedCookie
    ? `${barangay.slug}:${device.deviceHash}:${device.fingerprintHash}`
    : `${barangay.slug}:${device.fingerprintHash}`;
  const residentHash = await hashIdentifier(residentSeed, salt);
  const verificationToken = await issueResidentVerificationToken(
    barangay.slug,
    residentHash,
    device.deviceHash,
    device.fingerprintHash,
    purokArea,
  );

  await evaluationStore.logAudit({
    id: `audit-${globalThis.crypto.randomUUID()}`,
    actorHash: residentHash,
    actorRole: "resident",
    action: "verify_residency_check",
    targetType: "verification",
    targetId: barangay.slug,
    detail: { method: "resident_check", purokArea },
    createdAt: new Date().toISOString(),
  });

  return jsonResponse(
    {
      ok: true,
      verified: true,
      verificationToken,
      message: `Residency confirmed for Barangay ${barangay.name} (${purokArea}).`,
    },
    200,
    cookieHeader,
  );
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method === "GET") return GET(request);
  if (request.method === "POST") return POST(request);
  return jsonResponse({ message: "Method not allowed." }, 405);
}
