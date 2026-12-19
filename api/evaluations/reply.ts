import { barangayMicrositeBySlug, barangayMicrosites } from "../../src/barangayProfiles.js";
import { aggregateOfficePerformance } from "../../src/evaluation/aggregation.js";
import {
  hashIdentifier,
  sanitizeCommentText,
  screenEvaluationComment,
} from "../../src/evaluation/screening.js";
import {
  getCurrentPeriodKey,
  submitRightOfReplySchema,
  type StoredRightOfReply,
} from "../../src/evaluation/types.js";
import {
  BodyTooLargeError,
  FIFTEEN_MINUTES_MS,
  checkSharedRateLimit,
  formatRetryMinutes,
  getClientIp,
  getExpectedOfficeToken,
  getHashSalt,
  isAbusiveBotUserAgent,
  isAllowedEvaluationOrigin,
  isAuthorizedOfficeReply,
  isJsonContentType,
  jsonResponse,
  officeAuthFailureLimiter,
  readBoundedJson,
  replySubmissionLimiter,
  resolveDeviceIdentity,
} from "../_evaluation/security.js";
import { sendReplyToBetterMcInbox } from "../_evaluation/emailNotify.js";
import { evaluationStore } from "../_evaluation/store.js";

export const config = {
  runtime: "edge",
};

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

  if (!getExpectedOfficeToken()) {
    return jsonResponse({ message: "Office reply service is not configured." }, 503);
  }

  if (!isAuthorizedOfficeReply(request)) {
    const failCheck = await checkSharedRateLimit(
      officeAuthFailureLimiter,
      "office-auth",
      `office-fail:${getClientIp(request)}`,
      FIFTEEN_MINUTES_MS,
      5,
    );
    if (!failCheck.allowed) {
      return jsonResponse(
        {
          message: `Too many failed office authorization attempts. Try again in ${formatRetryMinutes(failCheck.retryAfterSec)}.`,
          retryAfterSec: failCheck.retryAfterSec,
        },
        429,
        { "retry-after": String(failCheck.retryAfterSec) },
      );
    }
    return jsonResponse(
      { message: "Office reply authorization token is required." },
      401,
    );
  }

  const salt = getHashSalt();
  const [ipHash, device] = await Promise.all([
    hashIdentifier(getClientIp(request), salt),
    resolveDeviceIdentity(request, salt),
  ]);
  const cookieHeader = device.setCookieHeader
    ? { "set-cookie": device.setCookieHeader }
    : undefined;

  const ipCheck = await checkSharedRateLimit(
    replySubmissionLimiter,
    "reply-ip",
    ipHash,
    FIFTEEN_MINUTES_MS,
    2,
  );
  if (!ipCheck.allowed) {
    return jsonResponse(
      {
        message: `Too many reply submissions. Please wait ${formatRetryMinutes(ipCheck.retryAfterSec)}.`,
        retryAfterSec: ipCheck.retryAfterSec,
      },
      429,
      { ...cookieHeader, "retry-after": String(ipCheck.retryAfterSec) },
    );
  }
  const devCheck = await checkSharedRateLimit(
    replySubmissionLimiter,
    "reply-dev",
    `dev:${device.deviceHash}`,
    FIFTEEN_MINUTES_MS,
    2,
  );
  if (!devCheck.allowed) {
    return jsonResponse(
      {
        message: `Device limit reached for office replies. Please wait ${formatRetryMinutes(devCheck.retryAfterSec)}.`,
        retryAfterSec: devCheck.retryAfterSec,
      },
      429,
      { ...cookieHeader, "retry-after": String(devCheck.retryAfterSec) },
    );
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

  const parsed = submitRightOfReplySchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse(
      { message: parsed.error.issues[0]?.message ?? "Invalid reply submission." },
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

  const allEvals = await evaluationStore.listEvaluations();
  const summaries = aggregateOfficePerformance(
    barangayMicrosites.map((b) => ({ slug: b.slug, name: b.name })),
    allEvals,
  );
  const officeSummary = summaries.find(
    (s) => s.barangaySlug === barangay.slug && s.officeType === data.officeType,
  );
  if (!officeSummary?.canSubmitReply) {
    return jsonResponse(
      {
        message:
          "Right of reply is available to offices flagged as low-rated or needing attention.",
      },
      403,
    );
  }

  const explanationScreen = screenEvaluationComment({ comment: data.explanation });
  const planScreen = screenEvaluationComment({ comment: data.improvementPlan });
  if (explanationScreen.blocked || planScreen.blocked) {
    const flag =
      explanationScreen.flags.find((f) => f.severity === "block") ??
      planScreen.flags.find((f) => f.severity === "block");
    return jsonResponse(
      { message: flag?.message ?? "Official reply violates safety or privacy guidelines." },
      422,
    );
  }

  const nowIso = new Date().toISOString();
  const reply: StoredRightOfReply = {
    id: `reply-${globalThis.crypto.randomUUID()}`,
    barangaySlug: barangay.slug,
    officeType: data.officeType,
    periodKey: getCurrentPeriodKey(),
    explanation: sanitizeCommentText(data.explanation),
    improvementPlan: sanitizeCommentText(data.improvementPlan),
    status: "pending",
    submittedByRole: data.officeType,
    moderatedBy: null,
    moderatedAt: null,
    createdAt: nowIso,
  };

  const emailResult = await sendReplyToBetterMcInbox({
    reply,
    barangayName: barangay.name,
    originUrl: new URL(request.url).origin,
  });

  await evaluationStore.addReply(reply);
  await evaluationStore.logAudit({
    id: `audit-${globalThis.crypto.randomUUID()}`,
    actorHash: ipHash,
    actorRole: data.officeType,
    action: "submit_right_of_reply",
    targetType: "reply",
    targetId: reply.id,
    detail: {
      barangaySlug: reply.barangaySlug,
      officeType: reply.officeType,
      emailDispatched: emailResult.dispatched,
    },
    createdAt: nowIso,
  });

  return jsonResponse(
    {
      ok: true,
      id: reply.id,
      status: reply.status,
      emailDispatched: emailResult.dispatched,
      message: "Official explanation and improvement plan queued for BetterMC admin approval.",
    },
    201,
  );
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method === "POST") return POST(request);
  return jsonResponse({ message: "Method not allowed." }, 405);
}
