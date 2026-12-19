import { barangayMicrositeBySlug, barangayMicrosites } from "../../src/barangayProfiles.js";
import { barangayRosterBySlug } from "../../src/barangayOfficials.js";
import {
  aggregateOfficePerformance,
  getFlaggedOffices,
  getLeaderboard,
} from "../../src/evaluation/aggregation.js";
import {
  hashIdentifier,
  screenEvaluationComment,
} from "../../src/evaluation/screening.js";
import {
  DATA_PRIVACY_ACT_NOTICE,
  getCurrentPeriodKey,
  getOfficeTypeForUnit,
  submitEvaluationSchema,
  type PublicEvaluationComment,
  type PublicRightOfReply,
  type StoredEvaluationRecord,
} from "../../src/evaluation/types.js";
import { isAutoApproveSafeEnabled, screenWithClaude } from "../_evaluation/aiModeration.js";
import { sendEvaluationToBetterMcInbox } from "../_evaluation/emailNotify.js";
import {
  BodyTooLargeError,
  FIFTEEN_MINUTES_MS,
  checkSharedRateLimit,
  deviceFingerprintLimiter,
  deviceSubmissionLimiter,
  formatRetryMinutes,
  getClientIp,
  getHashSalt,
  ipSubmissionLimiter,
  isAbusiveBotUserAgent,
  isAllowedEvaluationOrigin,
  isJsonContentType,
  jsonResponse,
  publicReadLimiter,
  readBoundedJson,
  resolveDeviceIdentity,
  userSubmissionLimiter,
  verifyResidentVerificationToken,
} from "../_evaluation/security.js";
import { evaluationStore } from "../_evaluation/store.js";
import { SupabaseHttpError } from "../_evaluation/supabaseClient.js";

export const config = {
  runtime: "edge",
};

function toPublicComment(record: StoredEvaluationRecord): PublicEvaluationComment {
  return {
    id: record.id,
    barangaySlug: record.barangaySlug,
    officeType: record.officeType,
    officeUnit: record.officeUnit,
    rating: record.rating,
    comment: record.comment,
    anonymousLabel: record.anonymousLabel,
    periodKey: record.periodKey,
    createdAt: record.createdAt,
  };
}

export async function GET(request: Request): Promise<Response> {
  if (isAbusiveBotUserAgent(request)) {
    return jsonResponse({ message: "Automated scanner requests are not permitted." }, 403);
  }
  const readCheck = await checkSharedRateLimit(
    publicReadLimiter,
    "read",
    getClientIp(request),
    FIFTEEN_MINUTES_MS,
    120,
  );
  if (!readCheck.allowed) {
    return jsonResponse(
      {
        message: `Too many requests. Please try again in ${formatRetryMinutes(readCheck.retryAfterSec)}.`,
        retryAfterSec: readCheck.retryAfterSec,
      },
      429,
      { "retry-after": String(readCheck.retryAfterSec) },
    );
  }

  const url = new URL(request.url);
  const barangayFilter = url.searchParams.get("barangay")?.trim().toLowerCase() || "";
  const officeTypeFilter = url.searchParams.get("officeType")?.trim().toLowerCase() || "";
  const sort = url.searchParams.get("sort")?.trim().toLowerCase() || "newest";

  const [allEvaluations, rawApprovedReplies] = await Promise.all([
    evaluationStore.listEvaluations(),
    evaluationStore.listReplies({ status: "approved", barangaySlug: barangayFilter || undefined }),
  ]);
  const directoryRefs = barangayMicrosites.map((b) => ({ slug: b.slug, name: b.name }));
  const summaries = aggregateOfficePerformance(directoryRefs, allEvaluations);

  const approvedComments = allEvaluations
    .filter((e) => {
      if (e.status !== "approved") return false;
      if (barangayFilter && e.barangaySlug !== barangayFilter) return false;
      if (
        (officeTypeFilter === "sk" || officeTypeFilter === "barangay_government") &&
        e.officeType !== officeTypeFilter
      ) {
        return false;
      }
      return true;
    })
    .map(toPublicComment)
    .sort((a, b) => {
      if (sort === "highest") return b.rating - a.rating;
      if (sort === "lowest") return a.rating - b.rating;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  const approvedReplies: PublicRightOfReply[] = rawApprovedReplies
    .filter(
      (r) =>
        !(officeTypeFilter === "sk" || officeTypeFilter === "barangay_government") ||
        r.officeType === officeTypeFilter,
    )
    .map((r) => ({
      id: r.id,
      barangaySlug: r.barangaySlug,
      officeType: r.officeType,
      periodKey: r.periodKey,
      explanation: r.explanation,
      improvementPlan: r.improvementPlan,
      createdAt: r.createdAt,
      moderatedAt: r.moderatedAt,
    }));

  const validOfficeType =
    officeTypeFilter === "sk" || officeTypeFilter === "barangay_government"
      ? officeTypeFilter
      : undefined;

  return jsonResponse({
    ok: true,
    periodKey: getCurrentPeriodKey(),
    privacyNotice: DATA_PRIVACY_ACT_NOTICE,
    summaries: barangayFilter
      ? summaries.filter((s) => s.barangaySlug === barangayFilter)
      : summaries,
    leaderboard: {
      barangay_government: getLeaderboard(summaries, "barangay_government", 6),
      sk: getLeaderboard(summaries, "sk", 6),
    },
    flaggedOffices: getFlaggedOffices(summaries, validOfficeType),
    comments: approvedComments,
    replies: approvedReplies,
  });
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

  const parsed = submitEvaluationSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse(
      {
        message: parsed.error.issues[0]?.message ?? "Check your rating and comment.",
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

  const claims = await verifyResidentVerificationToken(data.verificationToken);
  if (!claims || claims.barangaySlug !== barangay.slug) {
    return jsonResponse(
      { message: "Resident verification is missing, expired, or for a different barangay." },
      401,
    );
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

  // Enforce device/session binding when token was issued with device identity
  if (claims.deviceHash || claims.fingerprintHash) {
    const matchesDevice = Boolean(claims.deviceHash && claims.deviceHash === device.deviceHash);
    const matchesFingerprint = Boolean(
      !device.hasPersistedCookie &&
        claims.fingerprintHash &&
        claims.fingerprintHash === device.fingerprintHash,
    );
    if (!matchesDevice && !matchesFingerprint) {
      return jsonResponse(
        {
          message:
            "Resident verification session does not match this device. Please confirm residency again.",
        },
        401,
        cookieHeader,
      );
    }
  }

  const deviceCheck = await checkSharedRateLimit(
    deviceSubmissionLimiter,
    "submit-dev",
    device.deviceHash,
    FIFTEEN_MINUTES_MS,
    2,
  );
  if (!deviceCheck.allowed) {
    return jsonResponse(
      {
        message: `Device limit reached: maximum 2 reviews per 15 minutes. Please try again in ${formatRetryMinutes(deviceCheck.retryAfterSec)}.`,
        retryAfterSec: deviceCheck.retryAfterSec,
      },
      429,
      { ...cookieHeader, "retry-after": String(deviceCheck.retryAfterSec) },
    );
  }
  const fpCheck = await checkSharedRateLimit(
    deviceFingerprintLimiter,
    "submit-fp",
    device.fingerprintHash,
    FIFTEEN_MINUTES_MS,
    2,
  );
  if (!fpCheck.allowed) {
    return jsonResponse(
      {
        message: `Device limit reached: maximum 2 reviews per 15 minutes. Please try again in ${formatRetryMinutes(fpCheck.retryAfterSec)}.`,
        retryAfterSec: fpCheck.retryAfterSec,
      },
      429,
      { ...cookieHeader, "retry-after": String(fpCheck.retryAfterSec) },
    );
  }
  const ipCheck = await checkSharedRateLimit(
    ipSubmissionLimiter,
    "submit-ip",
    ipHash,
    FIFTEEN_MINUTES_MS,
    2,
  );
  if (!ipCheck.allowed) {
    return jsonResponse(
      {
        message: `Network limit reached: maximum 2 reviews per 15 minutes. Please try again in ${formatRetryMinutes(ipCheck.retryAfterSec)}.`,
        retryAfterSec: ipCheck.retryAfterSec,
      },
      429,
      { ...cookieHeader, "retry-after": String(ipCheck.retryAfterSec) },
    );
  }
  const userCheck = await checkSharedRateLimit(
    userSubmissionLimiter,
    "submit-user",
    claims.residentHash,
    FIFTEEN_MINUTES_MS,
    2,
  );
  if (!userCheck.allowed) {
    return jsonResponse(
      {
        message: `Rate limit reached: maximum 2 reviews per 15 minutes. Please try again in ${formatRetryMinutes(userCheck.retryAfterSec)}.`,
        retryAfterSec: userCheck.retryAfterSec,
      },
      429,
      { ...cookieHeader, "retry-after": String(userCheck.retryAfterSec) },
    );
  }

  const officeType = getOfficeTypeForUnit(data.officeUnit);
  const periodKey = getCurrentPeriodKey();

  if (
    await evaluationStore.hasResidentRatedInPeriod(
      claims.residentHash,
      barangay.slug,
      officeType,
      periodKey,
    )
  ) {
    return jsonResponse(
      {
        message: `You have already submitted an evaluation for ${barangay.name} (${officeType === "sk" ? "SK" : "Barangay Government"}) in ${periodKey}.`,
      },
      409,
    );
  }

  const roster = barangayRosterBySlug.get(barangay.slug);
  const knownOfficialNames = roster ? roster.officials.map((o) => o.name) : [];
  const recentComments = await evaluationStore.getRecentCommentsForBarangay(barangay.slug);

  const screening = screenEvaluationComment({
    comment: data.comment,
    knownOfficialNames,
    recentApprovedOrPendingComments: recentComments,
  });

  if (screening.blocked) {
    return jsonResponse(
      {
        message:
          screening.flags.find((f) => f.severity === "block")?.message ??
          "Your comment was blocked by automated safety and privacy screening.",
        flags: screening.flags,
      },
      422,
    );
  }

  const aiDecision = await screenWithClaude({
    barangayName: barangay.name,
    officeUnit: data.officeUnit,
    rating: data.rating,
    comment: screening.normalizedComment,
    automatedFlags: screening.flags,
  });

  const autoApprove =
    isAutoApproveSafeEnabled() &&
    aiDecision.label === "approve" &&
    screening.flags.length === 0;

  const status = autoApprove ? "approved" : "pending";
  const nowIso = new Date().toISOString();
  const id = `eval-${globalThis.crypto.randomUUID()}`;

  const record: StoredEvaluationRecord = {
    id,
    barangaySlug: barangay.slug,
    officeType,
    officeUnit: data.officeUnit,
    rating: data.rating,
    comment: screening.normalizedComment,
    status,
    anonymousLabel: "AUTO",
    residentHash: claims.residentHash,
    ipHash,
    periodKey,
    screeningFlags: screening.flags,
    aiLabel: aiDecision.label,
    aiReason: aiDecision.reason,
    moderatedBy: autoApprove ? "auto-screen" : null,
    moderatedAt: autoApprove ? nowIso : null,
    rejectionReason: null,
    emailDispatched: false,
    createdAt: nowIso,
  };

  let savedRecord: StoredEvaluationRecord;
  try {
    savedRecord = await evaluationStore.addEvaluation(record);
  } catch (error) {
    if (error instanceof SupabaseHttpError && (error.status === 409 || error.code === "23505")) {
      return jsonResponse(
        {
          message: `You have already submitted an evaluation for ${barangay.name} (${officeType === "sk" ? "SK" : "Barangay Government"}) in ${periodKey}.`,
        },
        409,
      );
    }
    throw error;
  }

  const shouldEmailInbox =
    savedRecord.status === "pending" || process.env.EVALUATION_EMAIL_ALL === "true";
  const emailResult = shouldEmailInbox
    ? await sendEvaluationToBetterMcInbox({
        record: savedRecord,
        barangayName: barangay.name,
        originUrl: new URL(request.url).origin,
      })
    : { dispatched: false, recipient: "", reason: "Auto-approved safe comment; email skipped to preserve quota" };
  if (emailResult.dispatched) {
    savedRecord.emailDispatched = true;
    await evaluationStore.updateEvaluation(savedRecord.id, { emailDispatched: true }).catch(() => {});
  }

  await evaluationStore.logAudit({
    id: `audit-${globalThis.crypto.randomUUID()}`,
    actorHash: claims.residentHash,
    actorRole: "resident",
    action: "submit_evaluation",
    targetType: "evaluation",
    targetId: savedRecord.id,
    detail: {
      barangaySlug: savedRecord.barangaySlug,
      officeType: savedRecord.officeType,
      aiLabel: savedRecord.aiLabel,
      status: savedRecord.status,
      emailDispatched: emailResult.dispatched,
    },
    createdAt: nowIso,
  });

  return jsonResponse(
    {
      ok: true,
      id: savedRecord.id,
      status: savedRecord.status,
      anonymousLabel: savedRecord.anonymousLabel,
      aiLabel: savedRecord.aiLabel,
      emailDispatched: emailResult.dispatched,
      message:
        savedRecord.status === "approved"
          ? "Thank you! Your anonymous evaluation has been published."
          : "Thank you! Your anonymous feedback was checked by the system and queued in the BetterMC Moderation Desk.",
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
