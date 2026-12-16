import {
  aiModerationLabelSchema,
  type AiModerationLabel,
  type OfficeUnit,
  type ScreeningFlag,
} from "../../src/evaluation/types.js";

const CLAUDE_API_URL = "https://api.anthropic.com/v1/messages";
const CLAUDE_MODEL = "claude-3-5-haiku-latest";
const CLAUDE_TIMEOUT_MS = 8_000;

export type AiScreeningDecision = {
  label: AiModerationLabel;
  reason: string;
  provider: "claude" | "deterministic-fallback";
};

export function isAutoApproveSafeEnabled(): boolean {
  return process.env.EVALUATION_AUTO_APPROVE_SAFE === "true";
}

function deterministicFallback(
  comment: string,
  flags: readonly ScreeningFlag[],
): AiScreeningDecision {
  if (flags.some((f) => f.severity === "block")) {
    return {
      label: "reject",
      reason: flags[0]?.message ?? "Blocked by automated safety screening.",
      provider: "deterministic-fallback",
    };
  }
  if (flags.some((f) => f.severity === "review")) {
    return {
      label: "needs_review",
      reason: flags[0]?.message ?? "Flagged for human moderator review.",
      provider: "deterministic-fallback",
    };
  }
  if (comment.trim().length < 20) {
    return {
      label: "needs_review",
      reason: "Short comment queued for human verification.",
      provider: "deterministic-fallback",
    };
  }
  return {
    label: "approve",
    reason: "Constructive office-focused feedback with no detected PII, names, or abuse.",
    provider: "deterministic-fallback",
  };
}

/**
 * Screens an evaluation comment using the Claude API (server-side ANTHROPIC_API_KEY only).
 * Falls back safely to deterministic screening when ANTHROPIC_API_KEY is not configured.
 */
export async function screenWithClaude(options: {
  barangayName: string;
  officeUnit: OfficeUnit;
  rating: number;
  comment: string;
  automatedFlags: readonly ScreeningFlag[];
}): Promise<AiScreeningDecision> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return deterministicFallback(options.comment, options.automatedFlags);
  }

  const systemPrompt = [
    "You are a civic moderation classifier for BetterMC (Malaybalay City, Philippines).",
    "Evaluate citizen feedback targeting a Barangay or SK office (never an individual).",
    "Comments may be in English, Tagalog, or Bisaya (Cebuano).",
    "Return ONLY valid JSON with keys: label ('approve' | 'reject' | 'needs_review') and reason (1 concise sentence).",
    "Reject if it names/accuses a specific person, includes phone/address/social links, profanity, threats, or spam.",
    "Use 'needs_review' if borderline, unclear, or all-caps.",
  ].join(" ");

  const userPrompt = JSON.stringify({
    barangay: options.barangayName,
    officeUnit: options.officeUnit,
    rating: options.rating,
    comment: options.comment,
    automatedFlags: options.automatedFlags,
  });

  try {
    const response = await fetch(CLAUDE_API_URL, {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: CLAUDE_MODEL,
        max_tokens: 180,
        system: systemPrompt,
        messages: [{ role: "user", content: userPrompt }],
      }),
      signal: AbortSignal.timeout(CLAUDE_TIMEOUT_MS),
    });

    if (!response.ok) {
      return deterministicFallback(options.comment, options.automatedFlags);
    }

    const payload = (await response.json()) as {
      content?: Array<{ type?: string; text?: string }>;
    };
    const rawText = payload.content?.find((c) => c.type === "text")?.text ?? "";
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return deterministicFallback(options.comment, options.automatedFlags);
    }
    const parsed = JSON.parse(jsonMatch[0]) as { label?: string; reason?: string };
    const labelResult = aiModerationLabelSchema.safeParse(parsed.label);
    if (!labelResult.success || typeof parsed.reason !== "string") {
      return deterministicFallback(options.comment, options.automatedFlags);
    }
    return {
      label: labelResult.data,
      reason: parsed.reason.slice(0, 260),
      provider: "claude",
    };
  } catch {
    return deterministicFallback(options.comment, options.automatedFlags);
  }
}
