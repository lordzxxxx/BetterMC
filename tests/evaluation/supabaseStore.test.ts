import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { evaluationStore } from "../../api/_evaluation/store";
import { checkSharedRateLimit, ipSubmissionLimiter } from "../../api/_evaluation/security";

describe("Supabase persistent store & distributed rate limiter", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    evaluationStore.reset();
    ipSubmissionLimiter.clear();
    process.env = {
      ...originalEnv,
      SUPABASE_URL: "https://example-ref.supabase.co",
      SUPABASE_SECRET_KEY: "sb_secret_test_only_12345",
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.env = originalEnv;
  });

  it("reads and writes evaluations via Supabase PostgREST with secret headers", async () => {
    expect(evaluationStore.isPersistent()).toBe(true);

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("", { status: 201 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              id: "eval-sb-1",
              barangay_slug: "casisang",
              office_type: "barangay_government",
              office_unit: "barangay_captain",
              rating: 5,
              comment_text: "Prompt and polite assistance at the barangay hall.",
              status: "approved",
              anonymous_label: "Resident #ab12",
              resident_hash: "hash-ab12",
              ip_hash: "ip-1",
              period_key: "2026-Q4",
              screening_flags: [],
              ai_label: "approve",
              ai_reason: "Constructive review",
              rejection_reason: null,
              email_dispatched: false,
              moderated_by: "admin",
              moderated_at: "2026-12-19T00:00:00.000Z",
              created_at: "2026-12-19T00:00:00.000Z",
            },
          ]),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );

    await evaluationStore.addEvaluation({
      id: "eval-sb-1",
      barangaySlug: "casisang",
      officeType: "barangay_government",
      officeUnit: "barangay_captain",
      rating: 5,
      comment: "Prompt and polite assistance at the barangay hall.",
      status: "approved",
      anonymousLabel: "Resident #ab12",
      residentHash: "hash-ab12",
      ipHash: "ip-1",
      periodKey: "2026-Q4",
      screeningFlags: [],
      aiLabel: "approve",
      aiReason: "Constructive review",
      moderatedBy: "admin",
      moderatedAt: "2026-12-19T00:00:00.000Z",
      createdAt: "2026-12-19T00:00:00.000Z",
    });

    const list = await evaluationStore.listEvaluations({ barangaySlug: "casisang" });
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe("eval-sb-1");
    expect(list[0].comment).toBe("Prompt and polite assistance at the barangay hall.");

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [firstUrl, firstInit] = fetchMock.mock.calls[0];
    expect(String(firstUrl)).toBe("https://example-ref.supabase.co/rest/v1/barangay_evaluations");
    expect((firstInit?.headers as Record<string, string>)["apikey"]).toBe("sb_secret_test_only_12345");
  });

  it("invokes atomic Supabase RPC for distributed rate limiting", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify([{ allowed: false, retry_after_sec: 420, remaining: 0 }]),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const res = await checkSharedRateLimit(
      ipSubmissionLimiter,
      "submit-ip",
      "ip-hash-xyz",
      15 * 60 * 1000,
      2,
    );
    expect(res.allowed).toBe(false);
    expect(res.retryAfterSec).toBe(420);
    expect(res.remaining).toBe(0);
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      "https://example-ref.supabase.co/rest/v1/rpc/check_evaluation_rate_limit",
    );
  });
});
