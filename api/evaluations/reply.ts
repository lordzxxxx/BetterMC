import { barangayMicrositeBySlug, barangayMicrosites } from "../../src/barangayProfiles.js";
import { aggregateOfficePerformance } from "../../src/evaluation/aggregation.js";
import { hashIdentifier, sanitizeCommentText } from "../../src/evaluation/screening.js";
import {
  getCurrentPeriodKey,
  submitRightOfReplySchema,
  type StoredRightOfReply,
} from "../../src/evaluation/types.js";
import {
  BodyTooLargeError,
  getClientIp,
  getExpectedOfficeToken,
  getHashSalt,
  isAllowedEvaluationOrigin,
  isAuthorizedOfficeReply,
  jsonResponse,
  readBoundedJson,
  replySubmissionLimiter,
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

  if (!getExpectedOfficeToken()) {
    return jsonResponse({ message: "Office reply service is not configured." }, 503);
  }

  if (!isAuthorizedOfficeReply(request)) {
    return jsonResponse(
      { message: "Office reply authorization token is required." },
      401,
    );
  }

  const ipHash = await hashIdentifier(getClientIp(request), getHashSalt());
  if (!replySubmissionLimiter.allow(ipHash)) {
    return jsonResponse(
      { message: "Too many reply submissions. Please wait a minute." },
      429,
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

  const summaries = aggregateOfficePerformance(
    barangayMicrosites.map((b) => ({ slug: b.slug, name: b.name })),
    evaluationStore.listEvaluations(),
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

  evaluationStore.addReply(reply);
  evaluationStore.logAudit({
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
      message: "Official explanation and improvement plan sent to BetterMC for admin approval.",
    },
    201,
  );
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method === "POST") return POST(request);
  return jsonResponse({ message: "Method not allowed." }, 405);
}
