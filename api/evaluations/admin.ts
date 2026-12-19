import {
  hashIdentifier,
  sanitizeCommentText,
  screenEvaluationComment,
} from "../../src/evaluation/screening.js";
import { adminModerationActionSchema } from "../../src/evaluation/types.js";
import { isAutoApproveSafeEnabled } from "../_evaluation/aiModeration.js";
import { sendModerationDecisionToBetterMcInbox } from "../_evaluation/emailNotify.js";
import {
  BodyTooLargeError,
  FIFTEEN_MINUTES_MS,
  adminAuthFailureLimiter,
  checkSharedRateLimit,
  formatRetryMinutes,
  getClientIp,
  getHashSalt,
  isAbusiveBotUserAgent,
  isAllowedEvaluationOrigin,
  isAuthorizedAdmin,
  isJsonContentType,
  jsonResponse,
  readBoundedJson,
} from "../_evaluation/security.js";
import { evaluationStore } from "../_evaluation/store.js";

export const config = {
  runtime: "edge",
};

async function checkAdminAccess(request: Request): Promise<Response | null> {
  if (!isAllowedEvaluationOrigin(request)) {
    return jsonResponse({ message: "Origin not permitted." }, 403);
  }
  if (isAbusiveBotUserAgent(request)) {
    return jsonResponse({ message: "Automated scanner requests are not permitted." }, 403);
  }
  const auth = isAuthorizedAdmin(request);
  if (auth.authorized && auth.role === "admin") {
    return null;
  }
  const ip = getClientIp(request);
  const ipKey = `admin-fail:${ip}`;
  const failCheck = await checkSharedRateLimit(
    adminAuthFailureLimiter,
    "admin-auth",
    ipKey,
    FIFTEEN_MINUTES_MS,
    5,
  );
  if (!failCheck.allowed) {
    return jsonResponse(
      {
        message: `Too many failed admin authentication attempts. Try again in ${formatRetryMinutes(failCheck.retryAfterSec)}.`,
        retryAfterSec: failCheck.retryAfterSec,
      },
      429,
      { "retry-after": String(failCheck.retryAfterSec) },
    );
  }
  return jsonResponse({ message: "Admin authentication required." }, 401);
}

export async function GET(request: Request): Promise<Response> {
  const denied = await checkAdminAccess(request);
  if (denied) return denied;

  const [evaluations, replies, auditLogs] = await Promise.all([
    evaluationStore.listEvaluations(),
    evaluationStore.listReplies(),
    evaluationStore.listAuditLogs(50),
  ]);

  return jsonResponse({
    ok: true,
    storageMode: evaluationStore.isPersistent() ? "supabase" : "memory",
    autoApproveSafeEnabled: isAutoApproveSafeEnabled(),
    evaluations,
    replies,
    auditLogs,
  });
}

export async function PATCH(request: Request): Promise<Response> {
  const denied = await checkAdminAccess(request);
  if (denied) return denied;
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

  const parsed = adminModerationActionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse(
      { message: parsed.error.issues[0]?.message ?? "Invalid moderation action." },
      400,
    );
  }

  const { targetType, id, action, editedComment, editedExplanation, editedImprovementPlan, reason } =
    parsed.data;
  const nowIso = new Date().toISOString();
  const actorHash = await hashIdentifier(getClientIp(request), getHashSalt());

  if (targetType === "evaluation") {
    let safeEditedComment: string | undefined;
    if (editedComment) {
      const screened = screenEvaluationComment({ comment: editedComment });
      if (screened.blocked) {
        return jsonResponse(
          {
            message:
              screened.flags.find((f) => f.severity === "block")?.message ??
              "Edited comment violates privacy or safety rules.",
          },
          422,
        );
      }
      safeEditedComment = screened.normalizedComment;
    }

    const nextStatus =
      action === "approve" ? "approved" : action === "reject" ? "rejected" : undefined;
    const sanitizedReason = reason ? sanitizeCommentText(reason) : undefined;
    const updated = await evaluationStore.updateEvaluation(id, {
      ...(nextStatus ? { status: nextStatus, moderatedBy: "admin", moderatedAt: nowIso } : {}),
      ...(action === "reject" && sanitizedReason ? { rejectionReason: sanitizedReason } : {}),
      ...(action === "approve" ? { rejectionReason: null } : {}),
      ...(safeEditedComment ? { comment: safeEditedComment } : {}),
      ...(sanitizedReason ? { aiReason: sanitizedReason } : {}),
    });
    if (!updated) {
      return jsonResponse({ message: "Evaluation record not found." }, 404);
    }

    await evaluationStore.logAudit({
      id: `audit-${globalThis.crypto.randomUUID()}`,
      actorHash,
      actorRole: "admin",
      action: `moderate_evaluation_${action}`,
      targetType: "evaluation",
      targetId: id,
      detail: { status: updated.status, reason: reason ?? null },
      createdAt: nowIso,
    });

    if (nextStatus === "approved" || nextStatus === "rejected") {
      await sendModerationDecisionToBetterMcInbox({
        targetType: "evaluation",
        id: updated.id,
        barangaySlug: updated.barangaySlug,
        decision: nextStatus,
        rejectionReason: updated.rejectionReason ?? null,
        summaryText: updated.comment,
      });
    }

    return jsonResponse({
      ok: true,
      record: updated,
      message: `Evaluation ${action === "edit" ? "updated" : updated.status}.`,
    });
  }

  const nextReplyStatus =
    action === "approve" ? "approved" : action === "reject" ? "rejected" : undefined;
  const sanitizedReplyReason = reason ? sanitizeCommentText(reason) : undefined;
  const updatedReply = await evaluationStore.updateReply(id, {
    ...(nextReplyStatus
      ? { status: nextReplyStatus, moderatedBy: "admin", moderatedAt: nowIso }
      : {}),
    ...(action === "reject" && sanitizedReplyReason
      ? { rejectionReason: sanitizedReplyReason }
      : {}),
    ...(action === "approve" ? { rejectionReason: null } : {}),
    ...(editedExplanation ? { explanation: sanitizeCommentText(editedExplanation) } : {}),
    ...(editedImprovementPlan
      ? { improvementPlan: sanitizeCommentText(editedImprovementPlan) }
      : {}),
  });
  if (!updatedReply) {
    return jsonResponse({ message: "Reply record not found." }, 404);
  }

  await evaluationStore.logAudit({
    id: `audit-${globalThis.crypto.randomUUID()}`,
    actorHash,
    actorRole: "admin",
    action: `moderate_reply_${action}`,
    targetType: "reply",
    targetId: id,
    detail: { status: updatedReply.status },
    createdAt: nowIso,
  });

  if (nextReplyStatus === "approved" || nextReplyStatus === "rejected") {
    await sendModerationDecisionToBetterMcInbox({
      targetType: "reply",
      id: updatedReply.id,
      barangaySlug: updatedReply.barangaySlug,
      decision: nextReplyStatus,
      rejectionReason: updatedReply.rejectionReason ?? null,
      summaryText: `${updatedReply.explanation} | Plan: ${updatedReply.improvementPlan}`,
    });
  }

  return jsonResponse({
    ok: true,
    reply: updatedReply,
    message: `Office reply ${action === "edit" ? "updated" : updatedReply.status}.`,
  });
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method === "GET") return GET(request);
  if (request.method === "PATCH") return PATCH(request);
  return jsonResponse({ message: "Method not allowed." }, 405);
}
