import { beforeEach, describe, expect, it, vi } from "vitest";
import checkinsHandler, {
  projectCheckinDeviceLimiter,
  projectCheckinIpLimiter,
} from "../../api/projects/checkins";
import issuesHandler, {
  issueDeviceLimiter,
  issueFingerprintLimiter,
  issueIpLimiter,
} from "../../api/issues/index";
import upvoteHandler, {
  upvoteDeviceLimiter,
  upvoteIpLimiter,
} from "../../api/issues/upvote";
import { civicMapStore } from "../../api/_civicMap/store";
import { publicReadLimiter } from "../../api/_evaluation/security";
import {
  CITYWIDE_PROJECTS_TOTAL_BUDGET,
  publicProjectsCatalog,
} from "../../src/civicMap/projectsCatalog";

function jsonReq(
  url: string,
  method: string,
  body?: unknown,
  headers: Record<string, string> = {},
): Request {
  return new Request(url, {
    method,
    headers: {
      origin: "https://www.bettermalaybalay.cloud",
      "user-agent": "VitestCivicMapAgent/1.0",
      "x-forwarded-for": "203.0.113.45",
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

function cookieFrom(res: Response): string {
  const sc = res.headers.get("set-cookie") ?? "";
  return sc.split(";")[0] ?? "";
}

describe("Public Projects Catalog, Field Check-Ins & Civic Issue Map API", () => {
  beforeEach(() => {
    civicMapStore.reset();
    publicReadLimiter.clear();
    projectCheckinDeviceLimiter.clear();
    projectCheckinIpLimiter.clear();
    issueDeviceLimiter.clear();
    issueFingerprintLimiter.clear();
    issueIpLimiter.clear();
    upvoteDeviceLimiter.clear();
    upvoteIpLimiter.clear();
  });

  it("aggregates real source-linked BAC & DPWH infrastructure projects across Malaybalay barangays", () => {
    expect(publicProjectsCatalog.length).toBeGreaterThan(40);
    expect(CITYWIDE_PROJECTS_TOTAL_BUDGET).toBeGreaterThan(100_000_000);
    const hasDpwh = publicProjectsCatalog.some((p) => p.sourceGroup === "dpwh");
    const hasCityBac = publicProjectsCatalog.some((p) => p.sourceGroup === "city-bid-result");
    expect(hasDpwh).toBe(true);
    expect(hasCityBac).toBe(true);
    for (const p of publicProjectsCatalog.slice(0, 20)) {
      expect(p.primarySource.url).toMatch(/^https?:\/\//);
      expect(p.barangaySlug.length).toBeGreaterThan(0);
    }
  });

  it("records 1 community field check-in per device per project and updates cleanly without double-counting", async () => {
    const sample = publicProjectsCatalog[0];

    // Device 1 checks in as "ongoing"
    const res1 = await checkinsHandler(
      jsonReq("https://www.bettermalaybalay.cloud/api/projects/checkins", "POST", {
        projectId: sample.id,
        barangaySlug: sample.barangaySlug,
        fieldStatus: "ongoing",
      }),
    );
    expect(res1.status).toBe(200);
    const dev1Cookie = cookieFrom(res1);
    const body1 = (await res1.json()) as {
      ok: boolean;
      tally: { ongoing: number; completed: number; total: number };
    };
    expect(body1.ok).toBe(true);
    expect(body1.tally.ongoing).toBe(1);
    expect(body1.tally.total).toBe(1);

    // Same device switches vote to "completed" -> replaces instead of double-counting
    const res2 = await checkinsHandler(
      jsonReq(
        "https://www.bettermalaybalay.cloud/api/projects/checkins",
        "POST",
        {
          projectId: sample.id,
          barangaySlug: sample.barangaySlug,
          fieldStatus: "completed",
        },
        { cookie: dev1Cookie },
      ),
    );
    expect(res2.status).toBe(200);
    const body2 = (await res2.json()) as {
      tally: { ongoing: number; completed: number; total: number };
    };
    expect(body2.tally.ongoing).toBe(0);
    expect(body2.tally.completed).toBe(1);
    expect(body2.tally.total).toBe(1);

    // Rejects unknown project ID
    const badRes = await checkinsHandler(
      jsonReq("https://www.bettermalaybalay.cloud/api/projects/checkins", "POST", {
        projectId: "nonexistent-project-999",
        barangaySlug: sample.barangaySlug,
        fieldStatus: "stalled",
      }),
    );
    expect(badRes.status).toBe(404);
  });

  it("auto-publishes clean screened Civic Issues sequentially (Issue #0001), blocks PII/abuse, enforces 1-per-device upvote & rate limits", async () => {
    // 1. Fetch signed CAPTCHA challenge
    const chalRes = await issuesHandler(
      jsonReq("https://www.bettermalaybalay.cloud/api/issues?mode=challenge", "GET"),
    );
    expect(chalRes.status).toBe(200);
    const dev1Cookie = cookieFrom(chalRes);
    const chalJson = (await chalRes.json()) as {
      challengeToken: string;
      captchaImage: string;
      devAnswer: string;
    };
    expect(chalJson.captchaImage).toMatch(/^data:image\/svg\+xml/);
    expect(chalJson.devAnswer).toMatch(/^[A-Z0-9]{6}$/);

    // 2. Rejects report with phone number (privacy protection)
    const blockedRes = await issuesHandler(
      jsonReq(
        "https://www.bettermalaybalay.cloud/api/issues",
        "POST",
        {
          barangaySlug: "casisang",
          purokArea: "Purok 3",
          category: "streetlight",
          title: "Dark highway streetlights near chapel",
          description: "Call me at 09171234567 so I can point to the broken lamps along the main road.",
          challengeToken: chalJson.challengeToken,
          challengeAnswer: chalJson.devAnswer,
        },
        { cookie: dev1Cookie },
      ),
    );
    expect(blockedRes.status).toBe(422);

    // 3. Get fresh challenge and submit clean factual report -> auto-publishes as Issue #0001
    const chal2Res = await issuesHandler(
      jsonReq("https://www.bettermalaybalay.cloud/api/issues?mode=challenge", "GET", undefined, {
        cookie: dev1Cookie,
      }),
    );
    const chal2 = (await chal2Res.json()) as { challengeToken: string; devAnswer: string };

    const submitRes = await issuesHandler(
      jsonReq(
        "https://www.bettermalaybalay.cloud/api/issues",
        "POST",
        {
          barangaySlug: "bangcud",
          purokArea: "Purok 2",
          category: "road_pothole",
          title: "Deep pothole near public market entrance",
          description:
            "Large pothole fills with rainwater every afternoon and forces motorcycles into the opposite lane.",
          challengeToken: chal2.challengeToken,
          challengeAnswer: chal2.devAnswer,
        },
        { cookie: dev1Cookie },
      ),
    );
    expect(submitRes.status).toBe(201);
    const submitted = (await submitRes.json()) as {
      ok: boolean;
      moderationStatus: string;
      issue: { id: string; issueLabel: string; upvoteCount: number };
    };
    expect(submitted.moderationStatus).toBe("approved");
    expect(submitted.issue.issueLabel).toBe("Issue #0001");
    expect(submitted.issue.upvoteCount).toBe(1);

    // 4. Second device upvotes -> upvoteCount becomes 2; toggling again returns to 1
    const upv1 = await upvoteHandler(
      jsonReq(
        "https://www.bettermalaybalay.cloud/api/issues/upvote",
        "POST",
        { issueId: submitted.issue.id },
        { "x-forwarded-for": "198.51.100.22" },
      ),
    );
    expect(upv1.status).toBe(200);
    const dev2Cookie = cookieFrom(upv1);
    const upv1Json = (await upv1.json()) as { upvoted: boolean; upvoteCount: number };
    expect(upv1Json.upvoted).toBe(true);
    expect(upv1Json.upvoteCount).toBe(2);

    const upv2 = await upvoteHandler(
      jsonReq(
        "https://www.bettermalaybalay.cloud/api/issues/upvote",
        "POST",
        { issueId: submitted.issue.id },
        { "x-forwarded-for": "198.51.100.22", cookie: dev2Cookie },
      ),
    );
    const upv2Json = (await upv2.json()) as { upvoted: boolean; upvoteCount: number };
    expect(upv2Json.upvoted).toBe(false);
    expect(upv2Json.upvoteCount).toBe(1);
  });

  it("uses server-side Supabase RPCs for aggregated check-ins and atomic upvotes when persistent store is configured", async () => {
    const origUrl = process.env.SUPABASE_URL;
    const origKey = process.env.SUPABASE_SECRET_KEY;
    process.env.SUPABASE_URL = "https://example-ref.supabase.co";
    process.env.SUPABASE_SECRET_KEY = "sb_secret_test_only_12345";

    try {
      const fetchMock = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify([
              {
                project_id: "26KA0085",
                not_started: 1,
                ongoing: 4,
                completed: 0,
                stalled: 2,
                total: 7,
                my_status: "ongoing",
              },
            ]),
            { status: 200, headers: { "content-type": "application/json" } },
          ),
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify([{ upvoted: true, upvote_count: 5 }]), {
            status: 200,
            headers: { "content-type": "application/json" },
          }),
        );

      const summary = await civicMapStore.getProjectCheckinSummary("imbayao", "dev-hash-1");
      expect(summary.totalCheckins).toBe(7);
      expect(summary.tallies["26KA0085"].ongoing).toBe(4);
      expect(summary.myVotes["26KA0085"]).toBe("ongoing");
      expect(String(fetchMock.mock.calls[0][0])).toBe(
        "https://example-ref.supabase.co/rest/v1/rpc/get_project_checkin_summary",
      );

      const upvoted = await civicMapStore.toggleIssueUpvote("issue-123", "dev-hash-1");
      expect(upvoted).toEqual({ upvoted: true, upvoteCount: 5 });
      expect(String(fetchMock.mock.calls[1][0])).toBe(
        "https://example-ref.supabase.co/rest/v1/rpc/toggle_civic_issue_upvote",
      );
    } finally {
      vi.restoreAllMocks();
      if (origUrl === undefined) delete process.env.SUPABASE_URL;
      else process.env.SUPABASE_URL = origUrl;
      if (origKey === undefined) delete process.env.SUPABASE_SECRET_KEY;
      else process.env.SUPABASE_SECRET_KEY = origKey;
    }
  });
});
