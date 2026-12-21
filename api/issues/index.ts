import { barangayMicrositeBySlug } from "../../src/barangayProfiles.js";
import { barangayRosterBySlug } from "../../src/barangayOfficials.js";
import {
  CIVIC_ISSUE_CATEGORIES,
  submitCivicIssueSchema,
  type CivicIssueCategory,
  type PublicCivicIssue,
  type StoredCivicIssue,
} from "../../src/civicMap/types.js";
import { createCaptchaChallenge } from "../../src/evaluation/captcha.js";
import { SlidingWindowRateLimiter } from "../../src/evaluation/rateLimiter.js";
import {
  hashIdentifier,
  sanitizeCommentText,
  screenEvaluationComment,
} from "../../src/evaluation/screening.js";
import {
  BodyTooLargeError,
  FIFTEEN_MINUTES_MS,
  checkSharedRateLimit,
  formatRetryMinutes,
  getClientIp,
  getHashSalt,
  isAbusiveBotUserAgent,
  isAllowedEvaluationOrigin,
  isJsonContentType,
  issueHumanChallengeToken,
  jsonResponse,
  publicReadLimiter,
  readBoundedJson,
  resolveDeviceIdentity,
  verifyHumanChallengeToken,
} from "../_evaluation/security.js";
import { civicMapStore } from "../_civicMap/store.js";

export const config = {
  runtime: "edge",
};

export const issueDeviceLimiter = new SlidingWindowRateLimiter(2, FIFTEEN_MINUTES_MS);
export const issueFingerprintLimiter = new SlidingWindowRateLimiter(3, FIFTEEN_MINUTES_MS);
export const issueIpLimiter = new SlidingWindowRateLimiter(5, FIFTEEN_MINUTES_MS);

function toPublicIssue(issue: StoredCivicIssue): PublicCivicIssue {
  return {
    id: issue.id,
    issueLabel: issue.issueLabel,
    barangaySlug: issue.barangaySlug,
    purokArea: issue.purokArea,
    category: issue.category,
    title: issue.title,
    description: issue.description,
    status: issue.status,
    upvoteCount: issue.upvoteCount,
    createdAt: issue.createdAt,
  };
}

export async function GET(request: Request): Promise<Response> {
  if (isAbusiveBotUserAgent(request)) {
    return jsonResponse({ message: "Automated scanner requests are not permitted." }, 403);
  }
  const readCheck = await checkSharedRateLimit(
    publicReadLimiter,
    "issues-read",
    getClientIp(request),
    FIFTEEN_MINUTES_MS,
    120,
  );
  if (!readCheck.allowed) {
    return jsonResponse(
      {
        message: `Too many requests. Please try again in ${formatRetryMinutes(readCheck.retryAfterSec)}.`,
      },
      429,
      { "retry-after": String(readCheck.retryAfterSec) },
    );
  }

  const url = new URL(request.url);
  const salt = getHashSalt();
  const device = await resolveDeviceIdentity(request, salt);
  const cookieHeader = device.setCookieHeader
    ? { "set-cookie": device.setCookieHeader }
    : undefined;

  if (url.searchParams.get("mode") === "challenge") {
    const barangaySlug = url.searchParams.get("barangay")?.trim().toLowerCase() || "citywide";
    const { code, imageDataUri } = createCaptchaChallenge();
    const challengeId = `ichal-${globalThis.crypto.randomUUID()}`;
    const answerHash = await hashIdentifier(
      `issue-chal:${challengeId}:${code.toUpperCase()}`,
      salt,
    );
    const challengeToken = await issueHumanChallengeToken({
      id: challengeId,
      barangaySlug,
      deviceHash: device.deviceHash,
      fingerprintHash: device.fingerprintHash,
      answerHash,
    });
    // Never expose plaintext CAPTCHA codes in production or preview deployments.
    const isLocalDevOrTest =
      process.env.VERCEL_ENV !== "production" && process.env.VERCEL_ENV !== "preview";
    return jsonResponse(
      {
        ok: true,
        challengeToken,
        captchaImage: imageDataUri,
        ...(isLocalDevOrTest ? { devAnswer: code } : {}),
      },
      200,
      cookieHeader,
    );
  }

  const barangayFilter = url.searchParams.get("barangay")?.trim().toLowerCase() || undefined;
  const rawCategory = url.searchParams.get("category")?.trim().toLowerCase() || "";
  const categoryFilter = (CIVIC_ISSUE_CATEGORIES as readonly string[]).includes(rawCategory)
    ? (rawCategory as CivicIssueCategory)
    : undefined;
  const sort = url.searchParams.get("sort")?.trim().toLowerCase() || "upvotes";

  const [allApproved, myUpvotedIds] = await Promise.all([
    civicMapStore.listApprovedIssues(),
    civicMapStore.listDeviceUpvotedIssueIds(device.deviceHash),
  ]);

  const countsByBarangay: Record<string, number> = {};
  for (const item of allApproved) {
    countsByBarangay[item.barangaySlug] = (countsByBarangay[item.barangaySlug] ?? 0) + 1;
  }

  const filtered = allApproved
    .filter((i) => {
      if (barangayFilter && i.barangaySlug !== barangayFilter) return false;
      if (categoryFilter && i.category !== categoryFilter) return false;
      return true;
    })
    .sort((a, b) => {
      if (sort === "newest") {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (b.upvoteCount !== a.upvoteCount) return b.upvoteCount - a.upvoteCount;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    })
    .map(toPublicIssue);

  return jsonResponse(
    {
      ok: true,
      issues: filtered,
      totalApproved: allApproved.length,
      countsByBarangay,
      myUpvotedIds,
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

  const parsed = submitCivicIssueSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse(
      {
        message: parsed.error.issues[0]?.message ?? "Check your concern details and security code.",
        issues: parsed.error.issues,
      },
      400,
    );
  }

  const data = parsed.data;
  if (data.website) {
    return jsonResponse({ message: "Submission rejected." }, 400);
  }

  const barangay = barangayMicrositeBySlug.get(data.barangaySlug);
  if (!barangay) {
    return jsonResponse({ message: "Unknown barangay selected." }, 404);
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

  // Verify signed CAPTCHA challenge
  const claims = await verifyHumanChallengeToken(data.challengeToken);
  if (!claims) {
    return jsonResponse(
      { message: "Security code expired. Please refresh and try again." },
      400,
      cookieHeader,
    );
  }
  const matchesDevice =
    claims.deviceHash === device.deviceHash ||
    (!device.hasPersistedCookie && claims.fingerprintHash === device.fingerprintHash);
  if (!matchesDevice) {
    return jsonResponse(
      { message: "Security session changed. Please refresh the security code." },
      400,
      cookieHeader,
    );
  }

  const expectedHash = await hashIdentifier(
    `issue-chal:${claims.id}:${data.challengeAnswer.trim().toUpperCase()}`,
    salt,
  );
  if (expectedHash !== claims.answerHash) {
    return jsonResponse(
      { message: "Incorrect security code. Please check the 6 characters and try again." },
      400,
      cookieHeader,
    );
  }
  if (!civicMapStore.consumeChallengeId(claims.id, claims.exp)) {
    return jsonResponse(
      { message: "Security code already used. Please refresh for a new code." },
      400,
      cookieHeader,
    );
  }

  // Enforce per-device, fingerprint, and IP rate limits (max 2 reports per 15 minutes)
  const [devCheck, fpCheck, ipCheck] = await Promise.all([
    checkSharedRateLimit(issueDeviceLimiter, "issue-dev", device.deviceHash, FIFTEEN_MINUTES_MS, 2),
    checkSharedRateLimit(
      issueFingerprintLimiter,
      "issue-fp",
      device.fingerprintHash,
      FIFTEEN_MINUTES_MS,
      3,
    ),
    checkSharedRateLimit(issueIpLimiter, "issue-ip", ipHash, FIFTEEN_MINUTES_MS, 5),
  ]);
  if (!devCheck.allowed || !fpCheck.allowed || !ipCheck.allowed) {
    const retryAfter = Math.max(devCheck.retryAfterSec, fpCheck.retryAfterSec, ipCheck.retryAfterSec);
    return jsonResponse(
      {
        message: `Device limit reached: maximum 2 concern reports per 15 minutes. Please try again in ${formatRetryMinutes(retryAfter)}.`,
        retryAfterSec: retryAfter,
      },
      429,
      { ...cookieHeader, "retry-after": String(retryAfter) },
    );
  }

  const cleanTitle = sanitizeCommentText(data.title);
  const cleanPurok = sanitizeCommentText(data.purokArea);
  const roster = barangayRosterBySlug.get(barangay.slug);
  const knownOfficialNames = roster ? roster.officials.map((o) => o.name) : [];
  const recentDescriptions = await civicMapStore.getRecentIssueDescriptionsForBarangay(barangay.slug);

  const screening = screenEvaluationComment({
    comment: `${cleanTitle}. ${data.description}`,
    knownOfficialNames,
    recentApprovedOrPendingComments: recentDescriptions,
    allowPublicLocationLandmarks: true,
  });

  if (screening.blocked) {
    return jsonResponse(
      {
        message:
          screening.flags.find((f) => f.severity === "block")?.message ??
          "Your report was blocked by automated safety and privacy screening.",
        flags: screening.flags,
      },
      422,
      cookieHeader,
    );
  }

  const cleanDescription = sanitizeCommentText(data.description);
  const moderationStatus: "approved" | "pending" =
    screening.flags.length === 0 ? "approved" : "pending";
  const nowIso = new Date().toISOString();

  const saved = await civicMapStore.addCivicIssue({
    id: `issue-${globalThis.crypto.randomUUID()}`,
    issueLabel: "AUTO",
    barangaySlug: barangay.slug,
    purokArea: cleanPurok,
    category: data.category,
    title: cleanTitle,
    description: cleanDescription,
    status: "reported",
    moderationStatus,
    screeningFlags: screening.flags,
    deviceHash: device.deviceHash,
    ipHash,
    upvoteCount: 1,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  return jsonResponse(
    {
      ok: true,
      issue: toPublicIssue(saved),
      moderationStatus: saved.moderationStatus,
      message:
        saved.moderationStatus === "approved"
          ? `Concern published (${saved.issueLabel}) on the Malaybalay Civic Issue Map.`
          : `Concern received (${saved.issueLabel}) and queued for moderator review.`,
    },
    201,
    cookieHeader,
  );
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method === "GET") return GET(request);
  if (request.method === "POST") return POST(request);
  return jsonResponse({ message: "Method not allowed." }, 405);
}
