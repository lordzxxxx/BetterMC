import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import handler, { POST, resetSubmissionRateLimits } from "../../api/submissions.js";

const validPayload = {
  category: "correction",
  subject: "Correct an office contact",
  details: "The published office number appears to have changed recently.",
  sourceUrl: "https://example.gov.ph/contact",
  email: "resident@example.com",
  website: "",
};

function request(
  payload: unknown = validPayload,
  headers: Record<string, string> = {},
) {
  return new Request("https://bettermalaybalay.cloud/api/submissions", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://bettermalaybalay.cloud",
      ...headers,
    },
    body: JSON.stringify(payload),
  });
}

describe("Vercel Edge submissions API", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    resetSubmissionRateLimits();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
  });

  it("dispatches notification email via Resend when configured", async () => {
    process.env.RESEND_API_KEY = "re_test_dummy_key";
    process.env.CONTACT_EMAIL = "bettermc.org@gmail.com";

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ id: "resend_test_123" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );

    const response = await POST(request());

    expect(response.status).toBe(201);
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://api.resend.com/emails",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer re_test_dummy_key",
        }),
      }),
    );
    await expect(response.json()).resolves.toMatchObject({
      message: expect.stringContaining("sent to the BetterMC desk"),
    });
  });

  it("handles handler default export for POST requests", async () => {
    process.env.RESEND_API_KEY = "re_test_dummy_key";

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ id: "resend_test_123" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );

    const response = await handler(request());
    expect(response.status).toBe(201);
  });

  it("rejects non-POST methods with 405", async () => {
    const getRequest = new Request("https://bettermalaybalay.cloud/api/submissions", {
      method: "GET",
    });
    const response = await handler(getRequest);
    expect(response.status).toBe(405);
  });

  it("rejects cross-site browser submissions", async () => {
    process.env.RESEND_API_KEY = "re_test_dummy_key";
    const response = await POST(
      request(validPayload, { origin: "https://attacker.example" }),
    );
    expect(response.status).toBe(403);
  });

  it("accepts valid submissions from barangay subdomains and vercel previews", async () => {
    process.env.RESEND_API_KEY = "re_test_dummy_key";
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ id: "resend_test_123" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );

    const subdomainResponse = await POST(
      request(validPayload, {
        origin: "https://casisang.bettermalaybalay.cloud",
      }),
    );
    expect(subdomainResponse.status).toBe(201);

    const vercelResponse = await POST(
      request(validPayload, {
        origin: "https://bettermc-preview.vercel.app",
      }),
    );
    expect(vercelResponse.status).toBe(201);
  });

  it("accepts submissions with empty sourceUrl without crashing", async () => {
    process.env.RESEND_API_KEY = "re_test_dummy_key";
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ id: "resend_test_123" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );

    const response = await POST(
      request({
        category: "broken-link",
        subject: "Kulang",
        details: "asijhakdasdas",
        sourceUrl: "",
        email: "pepotsagreda@gmail.com",
        website: "",
      }),
    );
    expect(response.status).toBe(201);
  });

  it("returns 503 if RESEND_API_KEY is not configured", async () => {
    delete process.env.RESEND_API_KEY;
    const response = await POST(request());
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      message: expect.stringContaining("bettermc.org@gmail.com"),
    });
  });

  it("enforces max 2 submissions per 15 minutes per device/IP with Retry-After and blocks honeypot bots", async () => {
    process.env.RESEND_API_KEY = "re_test_dummy_key";
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ id: "resend_ok" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );

    const headers = {
      "x-forwarded-for": "198.51.100.25",
      cookie: "bmc_device_id=11111111-2222-3333-4444-555555555555",
    };

    const first = await POST(request(validPayload, headers));
    expect(first.status).toBe(201);
    const second = await POST(request(validPayload, headers));
    expect(second.status).toBe(201);

    // 3rd submission within 15 minutes must be blocked with 429 + Retry-After
    const third = await POST(request(validPayload, headers));
    expect(third.status).toBe(429);
    expect(Number(third.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    // Honeypot bot payload from a fresh IP must be rejected without calling Resend
    const bot = await POST(
      request(
        { ...validPayload, website: "https://spam-bot.example" },
        { "x-forwarded-for": "198.51.100.99" },
      ),
    );
    expect(bot.status).toBe(400);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});
