import { upvoteCivicIssueSchema } from "../../src/civicMap/types.js";
import { SlidingWindowRateLimiter } from "../../src/evaluation/rateLimiter.js";
import { hashIdentifier } from "../../src/evaluation/screening.js";
import {
  BodyTooLargeError,
  FIFTEEN_MINUTES_MS,
  checkSharedRateLimit,
  formatRetryMinutes,
  getClientIp,
  getHashSalt,
  isAbusiveBotUserAgent,
  isAllowedEvaluationOrigin,
  isJsonContentType,
  jsonResponse,
  readBoundedJson,
  resolveDeviceIdentity,
} from "../_evaluation/security.js";
import { civicMapStore } from "../_civicMap/store.js";

export const config = {
  runtime: "edge",
};

export const upvoteDeviceLimiter = new SlidingWindowRateLimiter(30, FIFTEEN_MINUTES_MS);
export const upvoteIpLimiter = new SlidingWindowRateLimiter(60, FIFTEEN_MINUTES_MS);

export async function POST(request: Request): Promise<Response> {
  if (!isAllowedEvaluationOrigin(request, { requireBrowserOrigin: true })) {
    return jsonResponse({ message: "Origin not permitted." }, 403);
  }
  if (isAbusiveBotUserAgent(request)) {
    return jsonResponse({ message: "Automated scanner requests are not permitted." }, 403);
  }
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

  const parsed = upvoteCivicIssueSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse({ message: "Invalid issue ID." }, 400);
  }

  const ip = getClientIp(request);
  const salt = getHashSalt();
  const [ipHash, device] = await Promise.all([
    hashIdentifier(ip, salt),
    resolveDeviceIdentity(request, salt),
  ]);
  const cookieHeader = device.setCookieHeader
    ? { "set-cookie": device.setCookieHeader }
    : undefined;

  const [devCheck, ipCheck] = await Promise.all([
    checkSharedRateLimit(
      upvoteDeviceLimiter,
      "issue-upv-dev",
      device.deviceHash,
      FIFTEEN_MINUTES_MS,
      30,
    ),
    checkSharedRateLimit(upvoteIpLimiter, "issue-upv-ip", ipHash, FIFTEEN_MINUTES_MS, 60),
  ]);
  if (!devCheck.allowed || !ipCheck.allowed) {
    const retryAfter = Math.max(devCheck.retryAfterSec, ipCheck.retryAfterSec);
    return jsonResponse(
      {
        message: `Too many upvote actions. Please try again in ${formatRetryMinutes(retryAfter)}.`,
      },
      429,
      { ...cookieHeader, "retry-after": String(retryAfter) },
    );
  }

  const result = await civicMapStore.toggleIssueUpvote(parsed.data.issueId, device.deviceHash);
  if (!result) {
    return jsonResponse({ message: "Concern not found." }, 404, cookieHeader);
  }

  return jsonResponse(
    {
      ok: true,
      issueId: parsed.data.issueId,
      upvoted: result.upvoted,
      upvoteCount: result.upvoteCount,
    },
    200,
    cookieHeader,
  );
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method === "POST") return POST(request);
  return jsonResponse({ message: "Method not allowed." }, 405);
}
