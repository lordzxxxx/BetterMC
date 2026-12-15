import type { StoredEvaluationRecord } from "../../src/evaluation/types.js";
import { OFFICE_TYPE_LABELS, OFFICE_UNIT_META } from "../../src/evaluation/types.js";

const DEFAULT_BETTERMC_EMAIL = "bettermc.org@gmail.com";
const DEFAULT_RESEND_FROM = "BetterMC Evaluation Desk <onboarding@resend.dev>";
const RESEND_TIMEOUT_MS = 8_000;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export type EmailDispatchResult = {
  dispatched: boolean;
  recipient: string;
  reason?: string;
};

/**
 * Sends newly submitted anonymous barangay/SK evaluations to the BetterMC
 * moderation inbox along with automated & AI screening checks so moderators
 * can approve or reject (with reason) from the Moderation Queue.
 */
export async function sendEvaluationToBetterMcInbox(params: {
  record: StoredEvaluationRecord;
  barangayName: string;
  originUrl?: string;
}): Promise<EmailDispatchResult> {
  const recipient = process.env.CONTACT_EMAIL || DEFAULT_BETTERMC_EMAIL;
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return {
      dispatched: false,
      recipient,
      reason: "RESEND_API_KEY not configured",
    };
  }

  const from = process.env.RESEND_FROM || DEFAULT_RESEND_FROM;
  const { record, barangayName } = params;
  const officeGroup = OFFICE_TYPE_LABELS[record.officeType];
  const officeUnit = OFFICE_UNIT_META[record.officeUnit].label;
  const queueUrl = params.originUrl
    ? `${params.originUrl.replace(/\/$/, "")}/evaluations/admin`
    : "https://evaluate.bettermalaybalay.cloud/admin";

  const flagSummary =
    record.screeningFlags.length > 0
      ? record.screeningFlags.map((f) => `[${f.severity.toUpperCase()}] ${f.category}: ${f.message}`).join("; ")
      : "None (clean)";

  const subject = `[BetterMC Evaluation] ${barangayName} · ${officeUnit} (${record.rating}/5 ★) — ${record.aiLabel.toUpperCase()}`;

  const html = `
    <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0f172a; line-height: 1.55; max-width: 640px;">
      <h2 style="margin: 0 0 8px; color: #123e9b;">New Anonymous Barangay / SK Evaluation</h2>
      <p style="margin: 0 0 16px; color: #475569; font-size: 14px;">
        Submitted to BetterMC for automated screening &amp; moderator review (Approve or Reject with Reason).
      </p>
      <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 16px;">
        <tr><td style="padding: 6px 0; color: #64748b; width: 160px;">Barangay</td><td style="padding: 6px 0; font-weight: 600;">${escapeHtml(barangayName)}</td></tr>
        <tr><td style="padding: 6px 0; color: #64748b;">Office Group</td><td style="padding: 6px 0;">${escapeHtml(officeGroup)}</td></tr>
        <tr><td style="padding: 6px 0; color: #64748b;">Office Unit</td><td style="padding: 6px 0; font-weight: 600;">${escapeHtml(officeUnit)}</td></tr>
        <tr><td style="padding: 6px 0; color: #64748b;">Rating</td><td style="padding: 6px 0; font-weight: 700;">${record.rating} / 5 ★</td></tr>
        <tr><td style="padding: 6px 0; color: #64748b;">Anonymous ID</td><td style="padding: 6px 0;">${escapeHtml(record.anonymousLabel)}</td></tr>
        <tr><td style="padding: 6px 0; color: #64748b;">Period</td><td style="padding: 6px 0;">${escapeHtml(record.periodKey)}</td></tr>
        <tr><td style="padding: 6px 0; color: #64748b;">System Check</td><td style="padding: 6px 0;"><strong>${escapeHtml(record.aiLabel.toUpperCase())}</strong> — ${escapeHtml(record.aiReason)}</td></tr>
        <tr><td style="padding: 6px 0; color: #64748b;">Automated Flags</td><td style="padding: 6px 0;">${escapeHtml(flagSummary)}</td></tr>
        <tr><td style="padding: 6px 0; color: #64748b;">Current Status</td><td style="padding: 6px 0;">${escapeHtml(record.status)}</td></tr>
      </table>
      <div style="padding: 14px 16px; border-radius: 12px; background: #f8fafc; border: 1px solid #e2e8f0; margin-bottom: 16px;">
        <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; color: #475569; margin-bottom: 6px;">Resident Comment</div>
        <div style="font-size: 15px; color: #0f172a;">${escapeHtml(record.comment)}</div>
      </div>
      <p style="margin: 0; font-size: 14px;">
        <a href="${escapeHtml(queueUrl)}" style="display: inline-block; padding: 10px 16px; border-radius: 10px; background: #123e9b; color: #ffffff; text-decoration: none; font-weight: 600;">
          Open Moderation Queue (Approve / Reject with Reason)
        </a>
      </p>
    </div>
  `.trim();

  const text = [
    `New Anonymous Barangay / SK Evaluation`,
    `Barangay: ${barangayName}`,
    `Office: ${officeGroup} — ${officeUnit}`,
    `Rating: ${record.rating}/5`,
    `Anonymous Label: ${record.anonymousLabel}`,
    `Period: ${record.periodKey}`,
    `System AI Check: ${record.aiLabel.toUpperCase()} — ${record.aiReason}`,
    `Automated Flags: ${flagSummary}`,
    `Status: ${record.status}`,
    ``,
    `Comment:`,
    record.comment,
    ``,
    `Moderate (Approve or Reject with Reason): ${queueUrl}`,
  ].join("\n");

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
        subject,
        html,
        text,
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
