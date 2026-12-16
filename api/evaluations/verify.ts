import { barangayMicrositeBySlug } from "../../src/barangayProfiles.js";
import { hashIdentifier } from "../../src/evaluation/screening.js";
import { verificationRequestSchema } from "../../src/evaluation/types.js";
import {
  BodyTooLargeError,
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

function generateSecurityChallenge(): { prompt: string; answer: string } {
  const arr = new Uint32Array(2);
  globalThis.crypto.getRandomValues(arr);
  const a = 2 + (arr[0] % 8); // 2..9
  const b = 1 + (arr[1] % 9); // 1..9
  return {
    prompt: `What is ${a} + ${b}?`,
    answer: String(a + b),
  };
}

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
  const device = await resolveDeviceIdentity(request, salt);
  const cookieHeader = device.setCookieHeader
    ? { "set-cookie": device.setCookieHeader }
    : undefined;

  const { prompt, answer } = generateSecurityChallenge();
  const challengeId = `chk-${globalThis.crypto.randomUUID()}`;
  const answerHash = await hashIdentifier(`${challengeId}:${answer}`, salt);
  const challengeToken = await issueHumanChallengeToken({
    id: challengeId,
    barangaySlug: barangay.slug,
    deviceHash: device.deviceHash,
    fingerprintHash: device.fingerprintHash,
    answerHash,
  });

  evaluationStore.saveChallenge({
    id: challengeId,
    barangaySlug: barangay.slug,
    residentHash: device.deviceHash,
    codeHash: answerHash,
    method: "resident_check",
    expiresAt: Date.now() + 10 * 60 * 1000,
    usedAt: null,
    attempts: 0,
  });

  return jsonResponse(
    {
      ok: true,
      challengeId,
      prompt,
      challengeToken,
    },
    200,
    cookieHeader,
  );
}

export async function POST(request: Request): Promise<Response> {
  if (!isAllowedEvaluationOrigin(request)) {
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
      { message: "Security check expired or invalid. Refresh the security check and try again." },
      400,
      cookieHeader,
    );
  }

  // Enforce device/session binding so challenges cannot be harvested on one device and solved on another
  const sameCookieDevice = timingSafeEqual(challengeClaims.deviceHash, device.deviceHash);
  const sameFingerprintFallback =
    !device.hasPersistedCookie &&
    timingSafeEqual(challengeClaims.fingerprintHash, device.fingerprintHash);
  if (!sameCookieDevice && !sameFingerprintFallback) {
    return jsonResponse(
      { message: "Security check session changed. Refresh the security check and try again." },
      400,
      cookieHeader,
    );
  }

  // Track single-use replay protection & 5-attempt lockout on this isolate
  let challengeRecord = evaluationStore.getChallenge(challengeClaims.id);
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
    evaluationStore.saveChallenge(challengeRecord);
  }

  if (challengeRecord.usedAt !== null) {
    return jsonResponse(
      { message: "This security check was already used. Refresh and try again." },
      400,
      cookieHeader,
    );
  }

  if (challengeRecord.attempts >= 5) {
    return jsonResponse(
      { message: "Too many incorrect security check attempts. Refresh for a new check." },
      429,
      cookieHeader,
    );
  }

  const submittedAnswerHash = await hashIdentifier(
    `${challengeClaims.id}:${challengeAnswer.trim()}`,
    salt,
  );
  if (!timingSafeEqual(submittedAnswerHash, challengeClaims.answerHash)) {
    const attempts = evaluationStore.incrementChallengeAttempts(challengeClaims.id);
    if (attempts >= 5) {
      return jsonResponse(
        { message: "Too many incorrect security check attempts. Refresh for a new check." },
        429,
        cookieHeader,
      );
    }
    return jsonResponse(
      { message: "Incorrect security check answer. Please try again." },
      400,
      cookieHeader,
    );
  }

  // Enforce 15-minute verification throttle on successful verifications
  const ipCheck = verificationLimiter.check(ipHash);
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
  const devCheck = verificationLimiter.check(`dev:${device.deviceHash}`);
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

  evaluationStore.markChallengeUsed(challengeClaims.id);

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

  evaluationStore.logAudit({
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
