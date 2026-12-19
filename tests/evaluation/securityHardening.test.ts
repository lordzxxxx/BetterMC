import { afterEach, beforeEach, describe, expect, it } from "vitest";
import adminHandler from "../../api/evaluations/admin";
import evaluationsHandler from "../../api/evaluations/index";
import replyHandler from "../../api/evaluations/reply";
import verifyHandler from "../../api/evaluations/verify";
import {
  clearAllEvaluationLimiters,
  getClientIp,
  timingSafeEqual,
} from "../../api/_evaluation/security";
import { evaluationStore } from "../../api/_evaluation/store";
import { SlidingWindowRateLimiter } from "../../src/evaluation/rateLimiter";
import { sanitizeCommentText, screenEvaluationComment } from "../../src/evaluation/screening";
import { screenWithClaude } from "../../api/_evaluation/aiModeration";

describe("Security hardening & anti-abuse defenses", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    evaluationStore.reset();
    clearAllEvaluationLimiters();
    process.env = {
      ...originalEnv,
      EVALUATION_ADMIN_TOKEN: "test-admin-secret",
      EVALUATION_OFFICE_TOKEN: "test-office-secret",
    };
    delete process.env.VERCEL_ENV;
    delete process.env.EVALUATION_HASH_SALT;
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SECRET_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("locks out brute-force admin authentication attempts after 5 failures with 429", async () => {
    const ip = "198.51.100.10";
    for (let i = 0; i < 5; i++) {
      const res = await adminHandler(
        new Request("https://bettermalaybalay.cloud/api/evaluations/admin", {
          method: "GET",
          headers: {
            origin: "https://bettermalaybalay.cloud",
            authorization: "Bearer wrong-token",
            "x-forwarded-for": ip,
          },
        }),
      );
      expect(res.status).toBe(401);
    }

    const locked = await adminHandler(
      new Request("https://bettermalaybalay.cloud/api/evaluations/admin", {
        method: "GET",
        headers: {
          origin: "https://bettermalaybalay.cloud",
          authorization: "Bearer wrong-token",
          "x-forwarded-for": ip,
        },
      }),
    );
    expect(locked.status).toBe(429);
    expect(Number(locked.headers.get("retry-after"))).toBeGreaterThan(0);
  });

  it("throttles CAPTCHA generation floods per IP/device after 20 requests", async () => {
    const ip = "198.51.100.20";
    const cookie = "bmc_device_id=99999999-8888-7777-6666-555555555555";
    for (let i = 0; i < 20; i++) {
      const res = await verifyHandler(
        new Request("https://bettermalaybalay.cloud/api/evaluations/verify?barangay=casisang", {
          method: "GET",
          headers: {
            origin: "https://bettermalaybalay.cloud",
            "x-forwarded-for": ip,
            cookie,
          },
        }),
      );
      expect(res.status).toBe(200);
    }

    const throttled = await verifyHandler(
      new Request("https://bettermalaybalay.cloud/api/evaluations/verify?barangay=casisang", {
        method: "GET",
        headers: {
          origin: "https://bettermalaybalay.cloud",
          "x-forwarded-for": ip,
          cookie,
        },
      }),
    );
    expect(throttled.status).toBe(429);
    expect(Number(throttled.headers.get("retry-after"))).toBeGreaterThan(0);
  });

  it("rejects POST requests without Origin or Sec-Fetch-Site in production", async () => {
    process.env.VERCEL_ENV = "production";
    process.env.EVALUATION_HASH_SALT = "prod-salt-for-security-test-1234";

    const noOriginVerify = await verifyHandler(
      new Request("https://www.bettermalaybalay.cloud/api/evaluations/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      }),
    );
    expect(noOriginVerify.status).toBe(403);

    const noOriginSubmit = await evaluationsHandler(
      new Request("https://www.bettermalaybalay.cloud/api/evaluations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      }),
    );
    expect(noOriginSubmit.status).toBe(403);
  });

  it("blocks zero-width Unicode bypasses, template injection, HTML tags, and PH gambling spam", () => {
    expect(sanitizeCommentText("g\u200Ba\u200Cg\u200Do")).toBe("gago");

    const hiddenProfanity = screenEvaluationComment({
      comment: "The office was really g\u200Ba\u200Cg\u200Do during payout.",
    });
    expect(hiddenProfanity.blocked).toBe(true);

    const templateProbe = screenEvaluationComment({
      comment: "Testing service quality {{7*7}} in our barangay.",
    });
    expect(templateProbe.blocked).toBe(true);

    const htmlProbe = screenEvaluationComment({
      comment: "Hello <div onmouseover=alert(1)>residents</div> check this out.",
    });
    expect(htmlProbe.blocked).toBe(true);

    const phSpam = screenEvaluationComment({
      comment: "Win big scatter online and claim gcash free today!",
    });
    expect(phSpam.blocked).toBe(true);
  });

  it("prefers trusted platform-injected IP headers and uses constant-time equality", () => {
    const req = new Request("https://www.bettermalaybalay.cloud/api/evaluations", {
      headers: {
        "x-forwarded-for": "1.2.3.4, 5.6.7.8",
        "x-vercel-forwarded-for": "203.0.113.77",
      },
    });
    expect(getClientIp(req)).toBe("203.0.113.77");

    expect(timingSafeEqual("abcdef", "abcdef")).toBe(true);
    expect(timingSafeEqual("abcdef", "abc")).toBe(false);
    expect(timingSafeEqual("abcdef", "abcdeg")).toBe(false);
  });

  it("blocks unsafe/XSS official right-of-reply submissions and locks out brute-force office auth", async () => {
    await evaluationStore.addEvaluation({
      id: "eval-sec-low",
      barangaySlug: "sumpong",
      officeType: "barangay_government",
      officeUnit: "barangay_captain",
      rating: 1,
      comment: "Office was closed during posted business hours.",
      status: "approved",
      anonymousLabel: "Resident #1111",
      residentHash: "hash-1",
      ipHash: "ip-1",
      periodKey: "2026-Q4",
      screeningFlags: [],
      aiLabel: "approve",
      aiReason: "ok",
      moderatedBy: "admin",
      moderatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    });

    const badReply = await replyHandler(
      new Request("https://bettermalaybalay.cloud/api/evaluations/reply", {
        method: "POST",
        headers: {
          origin: "https://bettermalaybalay.cloud",
          "content-type": "application/json",
          authorization: "Bearer test-office-secret",
          "x-forwarded-for": "198.51.100.30",
        },
        body: JSON.stringify({
          barangaySlug: "sumpong",
          officeType: "barangay_government",
          explanation: "Visit https://phishing-example.com for your refund schedule.",
          improvementPlan: "We will call residents at 0917-123-4567 for further details.",
        }),
      }),
    );
    expect(badReply.status).toBe(422);

    const bruteIp = "198.51.100.31";
    for (let i = 0; i < 5; i++) {
      const r = await replyHandler(
        new Request("https://bettermalaybalay.cloud/api/evaluations/reply", {
          method: "POST",
          headers: {
            origin: "https://bettermalaybalay.cloud",
            "content-type": "application/json",
            authorization: "Bearer wrong",
            "x-forwarded-for": bruteIp,
          },
          body: JSON.stringify({}),
        }),
      );
      expect(r.status).toBe(401);
    }
    const locked = await replyHandler(
      new Request("https://bettermalaybalay.cloud/api/evaluations/reply", {
        method: "POST",
        headers: {
          origin: "https://bettermalaybalay.cloud",
          "content-type": "application/json",
          authorization: "Bearer wrong",
          "x-forwarded-for": bruteIp,
        },
        body: JSON.stringify({}),
      }),
    );
    expect(locked.status).toBe(429);
  });

  it("evicts oldest keys in SlidingWindowRateLimiter when flooded past capacity", () => {
    const limiter = new SlidingWindowRateLimiter(60_000, 1);
    const now = Date.now();
    for (let i = 0; i < 2_500; i++) {
      expect(limiter.allow(`flood-ip-${i}`, now)).toBe(true);
    }
    // Still operates cleanly without throwing or unbounded growth
    expect(limiter.allow("flood-ip-2499", now)).toBe(false);
  });

  it("rejects XSS, phone numbers, and emails inside free-text purokArea input", async () => {
    const headers = {
      origin: "https://bettermalaybalay.cloud",
      cookie: "bmc_device_id=77777777-6666-5555-4444-333333333333",
      "x-forwarded-for": "198.51.100.40",
    };
    const chRes = await verifyHandler(
      new Request("https://bettermalaybalay.cloud/api/evaluations/verify?barangay=casisang", {
        method: "GET",
        headers,
      }),
    );
    const ch = (await chRes.json()) as { challengeToken: string; devTestCode: string };

    for (const badPurok of [
      "<script>alert(1)</script>",
      "Purok 3 09171234567",
      "user@example.com",
      "X",
    ]) {
      const res = await verifyHandler(
        new Request("https://bettermalaybalay.cloud/api/evaluations/verify", {
          method: "POST",
          headers: { ...headers, "content-type": "application/json" },
          body: JSON.stringify({
            barangaySlug: "casisang",
            method: "resident_check",
            purokArea: badPurok,
            residencyConfirmed: true,
            challengeToken: ch.challengeToken,
            challengeAnswer: ch.devTestCode,
          }),
        }),
      );
      expect(res.status).toBe(400);
    }
  });

  it("flags gibberish, repetitive spam, and brief 1-star drive-by reviews as needs_review while approving genuine feedback", async () => {
    delete process.env.ANTHROPIC_API_KEY;

    const gibberish = await screenWithClaude({
      barangayName: "Casisang",
      officeUnit: "barangay_captain",
      rating: 4,
      comment: "asdfghjkl zxcvbnm qwertyuiop test review",
      automatedFlags: [],
    });
    expect(gibberish.label).toBe("needs_review");

    const repetitive = await screenWithClaude({
      barangayName: "Casisang",
      officeUnit: "barangay_captain",
      rating: 5,
      comment: "good good good good good good good",
      automatedFlags: [],
    });
    expect(repetitive.label).toBe("needs_review");

    const briefOneStar = await screenWithClaude({
      barangayName: "Casisang",
      officeUnit: "barangay_captain",
      rating: 1,
      comment: "very bad office service here",
      automatedFlags: [],
    });
    expect(briefOneStar.label).toBe("needs_review");

    const constructive = await screenWithClaude({
      barangayName: "Casisang",
      officeUnit: "barangay_captain",
      rating: 4,
      comment: "Barangay clearance processing was organized and staff assisted residents promptly.",
      automatedFlags: [],
    });
    expect(constructive.label).toBe("approve");
  });
});
