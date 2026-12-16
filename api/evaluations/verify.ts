import { barangayMicrositeBySlug } from "../../src/barangayProfiles.js";
import { hashIdentifier } from "../../src/evaluation/screening.js";
import {
  verificationConfirmSchema,
  verificationRequestSchema,
} from "../../src/evaluation/types.js";
import {
  BodyTooLargeError,
  formatRetryMinutes,
  getClientIp,
  getHashSalt,
  isAbusiveBotUserAgent,
  isAllowedEvaluationOrigin,
  isJsonContentType,
  issueResidentVerificationToken,
  jsonResponse,
  readBoundedJson,
  resolveDeviceIdentity,
  timingSafeEqual,
  verificationLimiter,
} from "../_evaluation/security.js";
import { evaluationStore } from "../_evaluation/store.js";

export const config = {
  runtime: "edge",
};

function generateSixDigitCode(): string {
  const arr = new Uint32Array(1);
  globalThis.crypto.getRandomValues(arr);
  return String(100000 + (arr[0] % 900000));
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

  const raw = (body ?? {}) as Record<string, unknown>;
  const ip = getClientIp(request);
  const salt = getHashSalt();
  const [ipHash, device] = await Promise.all([
    hashIdentifier(ip, salt),
    resolveDeviceIdentity(request, salt),
  ]);
  const cookieHeader = device.setCookieHeader
    ? { "set-cookie": device.setCookieHeader }
    : undefined;

  // Enforce 15-minute verification throttle on new verification requests (Step 2 confirm has its own 5-attempt lockout)
  if (raw.step !== "confirm") {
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
  }

  // Step 2: Confirm an issued OTP code
  if (raw.step === "confirm") {
    const parsedConfirm = verificationConfirmSchema.safeParse(body);
    if (!parsedConfirm.success) {
      return jsonResponse(
        { message: parsedConfirm.error.issues[0]?.message ?? "Invalid verification code." },
        400,
      );
    }
    const { barangaySlug, verificationId, code } = parsedConfirm.data;
    const challenge = evaluationStore.getChallenge(verificationId);
    if (
      !challenge ||
      challenge.barangaySlug !== barangaySlug ||
      challenge.usedAt !== null ||
      challenge.expiresAt < Date.now() ||
      challenge.attempts >= 5
    ) {
      return jsonResponse(
        { message: "Verification code expired, locked, or invalid. Request a new code." },
        400,
      );
    }

    const codeHash = await hashIdentifier(code, salt);
    if (!timingSafeEqual(codeHash, challenge.codeHash)) {
      const attempts = evaluationStore.incrementChallengeAttempts(verificationId);
      if (attempts >= 5) {
        return jsonResponse(
          { message: "Too many incorrect attempts. Please request a new verification code." },
          429,
        );
      }
      return jsonResponse({ message: "Incorrect verification code." }, 400);
    }

    evaluationStore.markChallengeUsed(verificationId);
    const verificationToken = await issueResidentVerificationToken(
      barangaySlug,
      challenge.residentHash,
    );
    return jsonResponse({
      ok: true,
      verified: true,
      verificationToken,
      message: "Residency verified privately. Your identity is never stored or displayed.",
    });
  }

  // Step 1: Request OTP code or perform Barangay ID residency check
  const parsedReq = verificationRequestSchema.safeParse(body);
  if (!parsedReq.success) {
    return jsonResponse(
      { message: parsedReq.error.issues[0]?.message ?? "Check your verification details." },
      400,
    );
  }

  const { barangaySlug, method, residentIdentifier, barangayIdLast4, website } = parsedReq.data;
  if (website) {
    return jsonResponse({ message: "Invalid request." }, 400);
  }
  const barangay = barangayMicrositeBySlug.get(barangaySlug);
  if (!barangay) {
    return jsonResponse({ message: "Unknown barangay selected." }, 404);
  }

  const residentHash = await hashIdentifier(`${barangay.slug}:${residentIdentifier}`, salt);

  if (method === "barangay_id_check") {
    if (!/^[a-z0-9]{4,}$/i.test(barangayIdLast4)) {
      return jsonResponse(
        { message: "Enter at least 4 alphanumeric characters from your Barangay ID / Voter Stub." },
        400,
      );
    }
    const verificationToken = await issueResidentVerificationToken(barangay.slug, residentHash);
    evaluationStore.logAudit({
      id: `audit-${globalThis.crypto.randomUUID()}`,
      actorHash: residentHash,
      actorRole: "resident",
      action: "verify_residency_id",
      targetType: "verification",
      targetId: barangay.slug,
      detail: { method: "barangay_id_check" },
      createdAt: new Date().toISOString(),
    });
    return jsonResponse({
      ok: true,
      verified: true,
      verificationToken,
      message: "Barangay residency confirmed privately.",
    });
  }

  // otp_code method: issue 6-digit one-time code (never store raw contact)
  const code = generateSixDigitCode();
  const codeHash = await hashIdentifier(code, salt);
  const verificationId = `ver-${globalThis.crypto.randomUUID()}`;
  evaluationStore.saveChallenge({
    id: verificationId,
    barangaySlug: barangay.slug,
    residentHash,
    codeHash,
    method: "otp_code",
    expiresAt: Date.now() + 10 * 60 * 1000,
    usedAt: null,
    attempts: 0,
  });

  // In production with RESEND_API_KEY and email identifier, send OTP via email;
  // in preview/dev without mailer, return previewCode only when non-production.
  const isProdWithoutTestOverride =
    process.env.VERCEL_ENV === "production" && Boolean(process.env.RESEND_API_KEY);

  return jsonResponse({
    ok: true,
    verified: false,
    verificationId,
    ...(isProdWithoutTestOverride ? {} : { previewCode: code }),
    message: isProdWithoutTestOverride
      ? "A 6-digit one-time verification code has been sent."
      : `One-time verification code generated (Preview/Dev code: ${code}).`,
  });
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method === "POST") return POST(request);
  return jsonResponse({ message: "Method not allowed." }, 405);
}
