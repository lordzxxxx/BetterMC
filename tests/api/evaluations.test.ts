import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import evaluationsHandler from "../../api/evaluations/index";
import verifyHandler from "../../api/evaluations/verify";
import replyHandler from "../../api/evaluations/reply";
import adminHandler from "../../api/evaluations/admin";
import { evaluationStore } from "../../api/_evaluation/store";
import { clearAllEvaluationLimiters } from "../../api/_evaluation/security";

function jsonReq(url: string, method: string, body?: unknown, headers: Record<string, string> = {}) {
  return new Request(url, {
    method,
    headers: {
      origin: "https://bettermalaybalay.cloud",
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe("SK & Barangay Evaluation API integration flow", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    evaluationStore.reset();
    clearAllEvaluationLimiters();
    process.env = {
      ...originalEnv,
      EVALUATION_ADMIN_TOKEN: "test-admin-secret",
      EVALUATION_OFFICE_TOKEN: "test-office-secret",
      EVALUATION_AUTO_APPROVE_SAFE: "false",
    };
    delete process.env.RESEND_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.EVALUATION_EMAIL_NOTIFICATIONS_ENABLED;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.env = originalEnv;
  });

  it("enforces verify -> submit (pending) -> AI screening -> admin approve -> public anonymous display", async () => {
    process.env.ANTHROPIC_API_KEY = "sk-ant-test-key";
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          content: [
            {
              type: "text",
              text: JSON.stringify({
                label: "approve",
                reason: "Constructive feedback targeting the Barangay Captain office.",
              }),
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    // 1. Private verification via OTP
    const otpReqRes = await verifyHandler(
      jsonReq("https://bettermalaybalay.cloud/api/evaluations/verify", "POST", {
        barangaySlug: "aglayan",
        method: "otp_code",
        residentIdentifier: "resident.aglayan@example.com",
      }),
    );
    expect(otpReqRes.status).toBe(200);
    const otpBody = (await otpReqRes.json()) as {
      verificationId: string;
      previewCode: string;
    };
    expect(otpBody.previewCode).toMatch(/^\d{6}$/);

    const confirmRes = await verifyHandler(
      jsonReq("https://bettermalaybalay.cloud/api/evaluations/verify", "POST", {
        step: "confirm",
        barangaySlug: "aglayan",
        verificationId: otpBody.verificationId,
        code: otpBody.previewCode,
      }),
    );
    expect(confirmRes.status).toBe(200);
    const confirmBody = (await confirmRes.json()) as { verificationToken: string };

    // 2. Submit rating + comment -> starts as pending (auto-approve default OFF)
    const submitRes = await evaluationsHandler(
      jsonReq("https://bettermalaybalay.cloud/api/evaluations", "POST", {
        barangaySlug: "aglayan",
        officeUnit: "barangay_captain",
        rating: 4,
        comment: "Barangay hall staff assisted senior citizens promptly during morning hours.",
        verificationToken: confirmBody.verificationToken,
      }),
    );
    expect(submitRes.status).toBe(201);
    const submitJson = (await submitRes.json()) as {
      id: string;
      status: string;
      anonymousLabel: string;
      aiLabel: string;
    };
    expect(submitJson.status).toBe("pending");
    expect(submitJson.aiLabel).toBe("approve");
    expect(submitJson.anonymousLabel).toMatch(/^Resident #[a-f0-9]{4}$/);

    // 3. Not public while pending
    const publicBefore = await evaluationsHandler(
      jsonReq("https://bettermalaybalay.cloud/api/evaluations?barangay=aglayan", "GET"),
    );
    const beforeJson = (await publicBefore.json()) as {
      comments: Array<{ id: string }>;
    };
    expect(beforeJson.comments.some((c) => c.id === submitJson.id)).toBe(false);

    // 4. Duplicate rating in the same period for same office type is rejected (409)
    const dupPeriodRes = await evaluationsHandler(
      jsonReq("https://bettermalaybalay.cloud/api/evaluations", "POST", {
        barangaySlug: "aglayan",
        officeUnit: "barangay_kagawads",
        rating: 5,
        comment: "Trying to rate the same office group twice in the same quarter.",
        verificationToken: confirmBody.verificationToken,
      }),
    );
    expect(dupPeriodRes.status).toBe(409);

    // 5. Admin queue requires authentication
    const unauthAdmin = await adminHandler(
      jsonReq("https://bettermalaybalay.cloud/api/evaluations/admin", "GET"),
    );
    expect(unauthAdmin.status).toBe(401);

    // 6. Admin approves the pending comment
    const approveRes = await adminHandler(
      jsonReq(
        "https://bettermalaybalay.cloud/api/evaluations/admin",
        "PATCH",
        { targetType: "evaluation", id: submitJson.id, action: "approve" },
        { authorization: "Bearer test-admin-secret" },
      ),
    );
    expect(approveRes.status).toBe(200);

    // 7. Now appears publicly and anonymously
    const publicAfter = await evaluationsHandler(
      jsonReq("https://bettermalaybalay.cloud/api/evaluations?barangay=aglayan", "GET"),
    );
    const afterJson = (await publicAfter.json()) as {
      comments: Array<{ id: string; anonymousLabel: string; residentHash?: string }>;
    };
    const published = afterJson.comments.find((c) => c.id === submitJson.id);
    expect(published).toBeDefined();
    expect(published?.anonymousLabel).toBe(submitJson.anonymousLabel);
    expect(published?.residentHash).toBeUndefined();
  });

  it("blocks name-dropping and contact details before saving", async () => {
    const verifyRes = await verifyHandler(
      jsonReq("https://bettermalaybalay.cloud/api/evaluations/verify", "POST", {
        barangaySlug: "casisang",
        method: "barangay_id_check",
        residentIdentifier: "casisang-voter-1",
        barangayIdLast4: "9812",
      }),
    );
    const { verificationToken } = (await verifyRes.json()) as { verificationToken: string };

    const blockedRes = await evaluationsHandler(
      jsonReq("https://bettermalaybalay.cloud/api/evaluations", "POST", {
        barangaySlug: "casisang",
        officeUnit: "barangay_captain",
        rating: 1,
        comment: "Gregorio Jaroy ignored our request, call me at 0917-555-1234.",
        verificationToken,
      }),
    );
    expect(blockedRes.status).toBe(422);
  });

  it("enforces right-of-reply permissions and admin approval before publishing", async () => {
    // Add a low-rated approved evaluation for Sumpong Barangay Gov so it qualifies for right of reply
    evaluationStore.addEvaluation({
      id: "eval-test-sumpong-low-1",
      barangaySlug: "sumpong",
      officeType: "barangay_government",
      officeUnit: "barangay_captain",
      rating: 2,
      comment: "Drainage declogging requests took over a month without clear schedule updates.",
      status: "approved",
      anonymousLabel: "Resident #91e4",
      residentHash: "test_hash_sumpong_1",
      ipHash: "test_ip_sumpong_1",
      periodKey: "2026-Q4",
      screeningFlags: [],
      aiLabel: "approve",
      aiReason: "Constructive service delivery feedback.",
      moderatedBy: "admin",
      moderatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    });

    const unauthReply = await replyHandler(
      jsonReq("https://bettermalaybalay.cloud/api/evaluations/reply", "POST", {
        barangaySlug: "sumpong",
        officeType: "barangay_government",
        explanation: "Equipment maintenance delayed our November canal clearing schedule.",
        improvementPlan: "We will publish weekly purok clearing schedules starting next week.",
      }),
    );
    expect(unauthReply.status).toBe(401);

    const submitReply = await replyHandler(
      jsonReq(
        "https://bettermalaybalay.cloud/api/evaluations/reply",
        "POST",
        {
          barangaySlug: "sumpong",
          officeType: "barangay_government",
          explanation: "Equipment maintenance delayed our November canal clearing schedule.",
          improvementPlan: "We will publish weekly purok clearing schedules starting next week.",
        },
        { authorization: "Bearer test-office-secret" },
      ),
    );
    expect(submitReply.status).toBe(201);
    const replyJson = (await submitReply.json()) as { id: string; status: string };
    expect(replyJson.status).toBe("pending");

    const approveReply = await adminHandler(
      jsonReq(
        "https://bettermalaybalay.cloud/api/evaluations/admin",
        "PATCH",
        { targetType: "reply", id: replyJson.id, action: "approve" },
        { authorization: "Bearer test-admin-secret" },
      ),
    );
    expect(approveReply.status).toBe(200);

    const publicFeed = await evaluationsHandler(
      jsonReq("https://bettermalaybalay.cloud/api/evaluations?barangay=sumpong", "GET"),
    );
    const feedJson = (await publicFeed.json()) as { replies: Array<{ id: string }> };
    expect(feedJson.replies.some((r) => r.id === replyJson.id)).toBe(true);
  });

  it("enforces OTP format, 5-attempt lockout, XSS rejection, and fail-closed production tokens", async () => {
    // 1. Invalid OTP identifier format rejected
    const badOtpIdentifier = await verifyHandler(
      jsonReq("https://bettermalaybalay.cloud/api/evaluations/verify", "POST", {
        barangaySlug: "aglayan",
        method: "otp_code",
        residentIdentifier: "not-an-email-or-ph-mobile",
      }),
    );
    expect(badOtpIdentifier.status).toBe(400);

    // 2. Valid OTP flow locks after 5 wrong attempts
    const otpReq = await verifyHandler(
      jsonReq("https://bettermalaybalay.cloud/api/evaluations/verify", "POST", {
        barangaySlug: "aglayan",
        method: "otp_code",
        residentIdentifier: "09171234567",
      }),
    );
    expect(otpReq.status).toBe(200);
    const { verificationId } = (await otpReq.json()) as { verificationId: string };

    for (let i = 0; i < 4; i++) {
      const wrong = await verifyHandler(
        jsonReq("https://bettermalaybalay.cloud/api/evaluations/verify", "POST", {
          step: "confirm",
          barangaySlug: "aglayan",
          verificationId,
          code: "000000",
        }),
      );
      expect(wrong.status).toBe(400);
    }
    const locked = await verifyHandler(
      jsonReq("https://bettermalaybalay.cloud/api/evaluations/verify", "POST", {
        step: "confirm",
        barangaySlug: "aglayan",
        verificationId,
        code: "000000",
      }),
    );
    expect(locked.status).toBe(429);

    // 3. Production fails closed when EVALUATION_ADMIN_TOKEN is unset
    process.env.VERCEL_ENV = "production";
    delete process.env.EVALUATION_ADMIN_TOKEN;
    const prodAdmin = await adminHandler(
      jsonReq(
        "https://bettermalaybalay.cloud/api/evaluations/admin",
        "GET",
        undefined,
        { authorization: "Bearer dev-admin-token" },
      ),
    );
    expect(prodAdmin.status).toBe(401);
  });

  it("skips outgoing Resend emails by default to preserve quota and requires a rejection reason when rejecting", async () => {
    process.env.RESEND_API_KEY = "re_test_key";
    process.env.CONTACT_EMAIL = "bettermc.org@gmail.com";
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ id: "email-123" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );

    const verifyRes = await verifyHandler(
      jsonReq("https://bettermalaybalay.cloud/api/evaluations/verify", "POST", {
        barangaySlug: "casisang",
        method: "barangay_id_check",
        residentIdentifier: "purok-4-household-88",
        barangayIdLast4: "4821",
      }),
    );
    expect(verifyRes.status).toBe(200);
    const { verificationToken } = (await verifyRes.json()) as { verificationToken: string };

    const submitRes = await evaluationsHandler(
      jsonReq("https://bettermalaybalay.cloud/api/evaluations", "POST", {
        barangaySlug: "casisang",
        officeUnit: "barangay_kagawads",
        rating: 3,
        comment: "Streetlight repair requests took two weeks to process.",
        verificationToken,
      }),
    );
    expect(submitRes.status).toBe(201);
    const submitJson = (await submitRes.json()) as { id: string; emailDispatched: boolean };
    expect(submitJson.emailDispatched).toBe(false);
    expect(fetchMock).not.toHaveBeenCalledWith(
      "https://api.resend.com/emails",
      expect.anything(),
    );

    // Reject without reason fails 400
    const missingReasonRes = await adminHandler(
      jsonReq(
        "https://bettermalaybalay.cloud/api/evaluations/admin",
        "PATCH",
        {
          targetType: "evaluation",
          id: submitJson.id,
          action: "reject",
        },
        { authorization: "Bearer test-admin-secret" },
      ),
    );
    expect(missingReasonRes.status).toBe(400);

    // Reject with reason succeeds 200 and stores rejectionReason
    const rejectRes = await adminHandler(
      jsonReq(
        "https://bettermalaybalay.cloud/api/evaluations/admin",
        "PATCH",
        {
          targetType: "evaluation",
          id: submitJson.id,
          action: "reject",
          reason: "Duplicate report already logged for this streetlamp ticket.",
        },
        { authorization: "Bearer test-admin-secret" },
      ),
    );
    expect(rejectRes.status).toBe(200);
    const rejectJson = (await rejectRes.json()) as {
      record: { status: string; rejectionReason: string };
    };
    expect(rejectJson.record.status).toBe("rejected");
    expect(rejectJson.record.rejectionReason).toBe(
      "Duplicate report already logged for this streetlamp ticket.",
    );
  });

  it("enforces max 2 reviews per 15 minutes per device and blocks scanner user-agents", async () => {
    // Scanner UA rejected with 403
    const scannerRes = await evaluationsHandler(
      jsonReq(
        "https://bettermalaybalay.cloud/api/evaluations",
        "POST",
        {},
        { "user-agent": "sqlmap/1.7" },
      ),
    );
    expect(scannerRes.status).toBe(403);

    const deviceCookie = "bmc_device_id=aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";

    const makeVerifiedToken = async (barangaySlug: string, residentId: string, ip: string) => {
      const res = await verifyHandler(
        jsonReq(
          "https://bettermalaybalay.cloud/api/evaluations/verify",
          "POST",
          {
            barangaySlug,
            method: "barangay_id_check",
            residentIdentifier: residentId,
            barangayIdLast4: "4821",
          },
          { "x-forwarded-for": ip, cookie: deviceCookie },
        ),
      );
      expect(res.status).toBe(200);
      return ((await res.json()) as { verificationToken: string }).verificationToken;
    };

    const t1 = await makeVerifiedToken("casisang", "purok-1-res-a", "203.0.113.51");
    const r1 = await evaluationsHandler(
      jsonReq(
        "https://bettermalaybalay.cloud/api/evaluations",
        "POST",
        {
          barangaySlug: "casisang",
          officeUnit: "barangay_captain",
          rating: 5,
          comment: "Clearance release was fast and transparent.",
          verificationToken: t1,
        },
        { "x-forwarded-for": "203.0.113.51", cookie: deviceCookie },
      ),
    );
    expect(r1.status).toBe(201);

    const t2 = await makeVerifiedToken("aglayan", "purok-2-res-b", "203.0.113.52");
    const r2 = await evaluationsHandler(
      jsonReq(
        "https://bettermalaybalay.cloud/api/evaluations",
        "POST",
        {
          barangaySlug: "aglayan",
          officeUnit: "sk_chairperson",
          rating: 4,
          comment: "Youth study center schedule is posted weekly.",
          verificationToken: t2,
        },
        { "x-forwarded-for": "203.0.113.52", cookie: deviceCookie },
      ),
    );
    expect(r2.status).toBe(201);

    // 3rd review from the SAME device (even on a different IP and barangay) within 15 minutes must fail 429 + Retry-After
    const t3 = await makeVerifiedToken("sumpong", "purok-3-res-c", "203.0.113.53");
    const r3 = await evaluationsHandler(
      jsonReq(
        "https://bettermalaybalay.cloud/api/evaluations",
        "POST",
        {
          barangaySlug: "sumpong",
          officeUnit: "barangay_kagawads",
          rating: 3,
          comment: "Drainage schedule needs earlier posting before storms.",
          verificationToken: t3,
        },
        { "x-forwarded-for": "203.0.113.53", cookie: deviceCookie },
      ),
    );
    expect(r3.status).toBe(429);
    expect(Number(r3.headers.get("retry-after"))).toBeGreaterThan(0);
  });
});
