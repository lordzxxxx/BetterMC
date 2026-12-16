import type {
  StoredEvaluationRecord,
  StoredRightOfReply,
} from "../../src/evaluation/types.js";
import { OFFICE_TYPE_LABELS, OFFICE_UNIT_META } from "../../src/evaluation/types.js";

import { SlidingWindowRateLimiter } from "../../src/evaluation/rateLimiter.js";

export const DEFAULT_BETTERMC_EMAIL = "bettermc.org@gmail.com";
const DEFAULT_RESEND_FROM = "BetterMC Evaluation Desk <onboarding@resend.dev>";
const RESEND_TIMEOUT_MS = 8_000;
const DAILY_EMAIL_SAFETY_CAP = 80;
const dailyEmailQuotaLimiter = new SlidingWindowRateLimiter(24 * 60 * 60 * 1_000, DAILY_EMAIL_SAFETY_CAP);

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderStarsText(rating: number): string {
  const filled = Math.max(0, Math.min(5, Math.round(rating)));
  return `${"★".repeat(filled)}${"☆".repeat(5 - filled)} (${rating}/5)`;
}

function badgeColors(label: string): { bg: string; fg: string } {
  if (label === "approve" || label === "approved") return { bg: "#dcfce7", fg: "#14532d" };
  if (label === "reject" || label === "rejected") return { bg: "#fee2e2", fg: "#991b1b" };
  return { bg: "#fef3c7", fg: "#92400e" };
}

export type EmailDispatchResult = {
  dispatched: boolean;
  recipient: string;
  reason?: string;
};

/**
 * Outgoing evaluation email alerts are skipped by default to avoid exhausting
 * Resend quota. Moderators review directly in the BetterMC Moderation Queue
 * (/evaluations/admin). Set EVALUATION_EMAIL_NOTIFICATIONS_ENABLED=true to opt in.
 */
export function isEvaluationEmailEnabled(): boolean {
  return process.env.EVALUATION_EMAIL_NOTIFICATIONS_ENABLED === "true";
}

async function dispatchResend(params: {
  subject: string;
  html: string;
  text: string;
}): Promise<EmailDispatchResult> {
  const recipient = process.env.CONTACT_EMAIL || DEFAULT_BETTERMC_EMAIL;
  if (!isEvaluationEmailEnabled()) {
    return {
      dispatched: false,
      recipient,
      reason: "Email notifications skipped (EVALUATION_EMAIL_NOTIFICATIONS_ENABLED is off)",
    };
  }
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return {
      dispatched: false,
      recipient,
      reason: "RESEND_API_KEY not configured",
    };
  }
  if (!dailyEmailQuotaLimiter.allow("global-daily-email")) {
    return {
      dispatched: false,
      recipient,
      reason: `Daily email safety cap (${DAILY_EMAIL_SAFETY_CAP}/24h) reached`,
    };
  }

  const from = process.env.RESEND_FROM || DEFAULT_RESEND_FROM;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [recipient],
        subject: params.subject,
        html: params.html,
        text: params.text,
      }),
      signal: AbortSignal.timeout(RESEND_TIMEOUT_MS),
    });

    if (!res.ok) {
      return {
        dispatched: false,
        recipient,
        reason: `Resend HTTP ${res.status}`,
      };
    }
    return { dispatched: true, recipient };
  } catch (err) {
    return {
      dispatched: false,
      recipient,
      reason: err instanceof Error ? err.message : "Email dispatch failed",
    };
  }
}

function buildQueueUrl(originUrl: string | undefined, highlightId: string): string {
  const base = originUrl
    ? `${originUrl.replace(/\/$/, "")}/evaluations/admin`
    : "https://evaluate.bettermalaybalay.cloud/admin";
  return `${base}?highlight=${encodeURIComponent(highlightId)}`;
}

/**
 * Sends newly submitted anonymous barangay/SK evaluations to the BetterMC
 * moderation inbox along with automated & AI screening checks so moderators
 * can approve or reject (with reason) directly in the Moderation Queue.
 */
export async function sendEvaluationToBetterMcInbox(params: {
  record: StoredEvaluationRecord;
  barangayName: string;
  originUrl?: string;
}): Promise<EmailDispatchResult> {
  const { record, barangayName } = params;
  const officeGroup = OFFICE_TYPE_LABELS[record.officeType];
  const officeUnit = OFFICE_UNIT_META[record.officeUnit].label;
  const queueUrl = buildQueueUrl(params.originUrl, record.id);
  const verdict = badgeColors(record.aiLabel);
  const stars = renderStarsText(record.rating);

  const flagSummary =
    record.screeningFlags.length > 0
      ? record.screeningFlags
          .map((f) => `[${f.severity.toUpperCase()}] ${f.category}: ${f.message}`)
          .join("; ")
      : "None (passed automated safety & privacy checks)";

  const subject = `[BetterMC Evaluation] ${barangayName} · ${officeUnit} ${stars} — ${record.aiLabel.toUpperCase()}`;

  const html = `
    <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0b1930; line-height: 1.55; max-width: 640px; padding: 24px; background: #f4f8ff; border-radius: 18px;">
      <div style="background: #ffffff; border: 1px solid #dbe6f5; border-radius: 16px; padding: 24px;">
        <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #123e9b; margin-bottom: 6px;">BetterMC Civic Accountability Desk</div>
        <h2 style="margin: 0 0 8px; font-size: 20px; color: #0b1930;">New Anonymous Barangay / SK Evaluation</h2>
        <p style="margin: 0 0 18px; color: #475569; font-size: 14px;">
          Checked automatically by the system. Review in the Moderation Queue to <strong>Approve</strong> or <strong>Reject with Reason</strong>.
        </p>

        <div style="display: inline-block; padding: 6px 12px; border-radius: 999px; background: ${verdict.bg}; color: ${verdict.fg}; font-size: 12px; font-weight: 700; margin-bottom: 16px;">
          System Verdict: ${escapeHtml(record.aiLabel.toUpperCase())}
        </div>

        <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 18px;">
          <tr><td style="padding: 6px 0; color: #64748b; width: 150px;">Reference ID</td><td style="padding: 6px 0; font-family: monospace; font-size: 12px;">${escapeHtml(record.id)}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;">Barangay</td><td style="padding: 6px 0; font-weight: 600;">${escapeHtml(barangayName)}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;">Office</td><td style="padding: 6px 0; font-weight: 600;">${escapeHtml(officeGroup)} — ${escapeHtml(officeUnit)}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;">Star Rating</td><td style="padding: 6px 0; font-weight: 700; color: #b45309;">${escapeHtml(stars)}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;">Anonymous ID</td><td style="padding: 6px 0;">${escapeHtml(record.anonymousLabel)} · ${escapeHtml(record.periodKey)}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;">System Reason</td><td style="padding: 6px 0;">${escapeHtml(record.aiReason)}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;">Safety Flags</td><td style="padding: 6px 0;">${escapeHtml(flagSummary)}</td></tr>
        </table>

        <div style="padding: 16px; border-radius: 12px; background: #f8fafc; border: 1px solid #e2e8f0; margin-bottom: 20px;">
          <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #475569; margin-bottom: 6px;">Community Comment</div>
          <div style="font-size: 15px; color: #0b1930;">${escapeHtml(record.comment)}</div>
        </div>

        <a href="${escapeHtml(queueUrl)}" style="display: inline-block; padding: 12px 20px; border-radius: 12px; background: #123e9b; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 14px;">
          Review in Moderation Queue (Approve / Reject with Reason)
        </a>
      </div>
    </div>
  `.trim();

  const text = [
    `New Anonymous Barangay / SK Evaluation`,
    `Reference: ${record.id}`,
    `Barangay: ${barangayName}`,
    `Office: ${officeGroup} — ${officeUnit}`,
    `Star Rating: ${stars}`,
    `Anonymous ID: ${record.anonymousLabel} (${record.periodKey})`,
    `System Verdict: ${record.aiLabel.toUpperCase()} — ${record.aiReason}`,
    `Automated Flags: ${flagSummary}`,
    `Status: ${record.status}`,
    ``,
    `Community Comment:`,
    record.comment,
    ``,
    `Moderate (Approve or Reject with Reason): ${queueUrl}`,
  ].join("\n");

  return dispatchResend({ subject, html, text });
}

/**
 * Notifies BetterMC's inbox when a flagged/low-rated office submits an official Right of Reply.
 */
export async function sendReplyToBetterMcInbox(params: {
  reply: StoredRightOfReply;
  barangayName: string;
  originUrl?: string;
}): Promise<EmailDispatchResult> {
  const { reply, barangayName } = params;
  const officeGroup = OFFICE_TYPE_LABELS[reply.officeType];
  const queueUrl = buildQueueUrl(params.originUrl, reply.id);
  const subject = `[BetterMC Right of Reply] ${barangayName} · ${officeGroup} (${reply.periodKey})`;

  const html = `
    <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0b1930; line-height: 1.55; max-width: 640px; padding: 24px; background: #f4f8ff; border-radius: 18px;">
      <div style="background: #ffffff; border: 1px solid #dbe6f5; border-radius: 16px; padding: 24px;">
        <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #123e9b; margin-bottom: 6px;">Office Right of Reply · Pending Approval</div>
        <h2 style="margin: 0 0 12px; font-size: 20px;">${escapeHtml(barangayName)} — ${escapeHtml(officeGroup)}</h2>
        <p style="margin: 0 0 12px;"><strong>Explanation:</strong><br/>${escapeHtml(reply.explanation)}</p>
        <p style="margin: 0 0 20px;"><strong>Improvement Plan:</strong><br/>${escapeHtml(reply.improvementPlan)}</p>
        <a href="${escapeHtml(queueUrl)}" style="display: inline-block; padding: 12px 20px; border-radius: 12px; background: #123e9b; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 14px;">
          Review Reply in Moderation Queue
        </a>
      </div>
    </div>
  `.trim();

  const text = [
    `Office Right of Reply Pending Approval`,
    `Reference: ${reply.id}`,
    `Barangay: ${barangayName}`,
    `Office: ${officeGroup} (${reply.periodKey})`,
    ``,
    `Explanation: ${reply.explanation}`,
    `Improvement Plan: ${reply.improvementPlan}`,
    ``,
    `Moderate: ${queueUrl}`,
  ].join("\n");

  return dispatchResend({ subject, html, text });
}

/**
 * Logs Approve / Reject (with Reason) moderation outcomes to BetterMC's inbox for audit trail.
 */
export async function sendModerationDecisionToBetterMcInbox(params: {
  targetType: "evaluation" | "reply";
  id: string;
  barangaySlug: string;
  decision: "approved" | "rejected";
  rejectionReason?: string | null;
  summaryText: string;
}): Promise<EmailDispatchResult> {
  const verdict = badgeColors(params.decision);
  const label = params.decision.toUpperCase();
  const subject = `[BetterMC Moderation ${label}] ${params.barangaySlug} (${params.targetType} ${params.id.slice(0, 14)})`;

  const html = `
    <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0b1930; line-height: 1.55; max-width: 600px; padding: 20px; background: #f8fafc; border-radius: 16px;">
      <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 20px;">
        <div style="display: inline-block; padding: 5px 12px; border-radius: 999px; background: ${verdict.bg}; color: ${verdict.fg}; font-size: 12px; font-weight: 700; margin-bottom: 12px;">
          Moderation Decision: ${label}
        </div>
        <p style="margin: 0 0 8px;"><strong>Target:</strong> ${escapeHtml(params.targetType)} · <code>${escapeHtml(params.id)}</code></p>
        <p style="margin: 0 0 8px;"><strong>Barangay:</strong> ${escapeHtml(params.barangaySlug)}</p>
        <p style="margin: 0 0 8px;"><strong>Content:</strong> ${escapeHtml(params.summaryText)}</p>
        ${
          params.decision === "rejected" && params.rejectionReason
            ? `<div style="margin-top: 12px; padding: 12px 14px; border-radius: 10px; background: #fef2f2; border: 1px solid #fecaca; color: #991b1b;"><strong>Reason for Rejection:</strong> ${escapeHtml(params.rejectionReason)}</div>`
            : ""
        }
      </div>
    </div>
  `.trim();

  const text = [
    `BetterMC Moderation Decision: ${label}`,
    `Target: ${params.targetType} (${params.id})`,
    `Barangay: ${params.barangaySlug}`,
    `Content: ${params.summaryText}`,
    ...(params.decision === "rejected" && params.rejectionReason
      ? [`Reason for Rejection: ${params.rejectionReason}`]
      : []),
  ].join("\n");

  return dispatchResend({ subject, html, text });
}
