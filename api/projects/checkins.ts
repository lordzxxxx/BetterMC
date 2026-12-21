import { publicProjectById } from "../../src/civicMap/projectsCatalog.js";
import { submitProjectCheckinSchema } from "../../src/civicMap/types.js";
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
  publicReadLimiter,
  readBoundedJson,
  resolveDeviceIdentity,
} from "../_evaluation/security.js";
import { civicMapStore } from "../_civicMap/store.js";

export const config = {
  runtime: "edge",
};

export const projectCheckinDeviceLimiter = new SlidingWindowRateLimiter(12, FIFTEEN_MINUTES_MS);
export const projectCheckinIpLimiter = new SlidingWindowRateLimiter(24, FIFTEEN_MINUTES_MS);

export async function GET(request: Request): Promise<Response> {
  if (isAbusiveBotUserAgent(request)) {
    return jsonResponse({ message: "Automated scanner requests are not permitted." }, 403);
  }
  const readCheck = await checkSharedRateLimit(
    publicReadLimiter,
    "projects-read",
    getClientIp(request),
    FIFTEEN_MINUTES_MS,
    120,
  );
  if (!readCheck.allowed) {
    return jsonResponse(
      {
        message: `Too many requests. Please try again in ${formatRetryMinutes(readCheck.retryAfterSec)}.`,
      },
      429,
      { "retry-after": String(readCheck.retryAfterSec) },
    );
  }

  const url = new URL(request.url);
  const barangayFilter = url.searchParams.get("barangay")?.trim().toLowerCase() || undefined;
  const salt = getHashSalt();
  const device = await resolveDeviceIdentity(request, salt);
  const checkins = await civicMapStore.listProjectCheckins(barangayFilter);
  const aggregated = civicMapStore.aggregateCheckins(checkins, device.deviceHash);

  return jsonResponse({
    ok: true,
    tallies: aggregated.tallies,
    myVotes: aggregated.myVotes,
    totalCheckins: aggregated.totalCheckins,
  });
}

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

  const parsed = submitProjectCheckinSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse(
      { message: parsed.error.issues[0]?.message ?? "Invalid check-in request." },
      400,
    );
  }

  const data = parsed.data;
  if (data.website) {
    return jsonResponse({ message: "Submission rejected." }, 400);
  }

  const project = publicProjectById.get(data.projectId);
  if (!project || project.barangaySlug !== data.barangaySlug) {
    return jsonResponse({ message: "Unknown public project selected." }, 404);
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
      projectCheckinDeviceLimiter,
      "proj-chk-dev",
      device.deviceHash,
      FIFTEEN_MINUTES_MS,
      12,
    ),
    checkSharedRateLimit(
      projectCheckinIpLimiter,
      "proj-chk-ip",
      ipHash,
      FIFTEEN_MINUTES_MS,
      24,
    ),
  ]);
  if (!devCheck.allowed || !ipCheck.allowed) {
    const retryAfter = Math.max(devCheck.retryAfterSec, ipCheck.retryAfterSec);
    return jsonResponse(
      {
        message: `Check-in limit reached. Please try again in ${formatRetryMinutes(retryAfter)}.`,
        retryAfterSec: retryAfter,
      },
      429,
      { ...cookieHeader, "retry-after": String(retryAfter) },
    );
  }

  const nowIso = new Date().toISOString();
  await civicMapStore.upsertProjectCheckin({
    id: `chk-${globalThis.crypto.randomUUID()}`,
    projectId: project.id,
    barangaySlug: project.barangaySlug,
    fieldStatus: data.fieldStatus,
    deviceHash: device.deviceHash,
    ipHash,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  const allBarangayCheckins = await civicMapStore.listProjectCheckins(project.barangaySlug);
  const aggregated = civicMapStore.aggregateCheckins(allBarangayCheckins, device.deviceHash);

  return jsonResponse(
    {
      ok: true,
      projectId: project.id,
      fieldStatus: data.fieldStatus,
      tally: aggregated.tallies[project.id] ?? {
        not_started: 0,
        ongoing: 0,
        completed: 0,
        stalled: 0,
        total: 0,
      },
      message: "Community field check-in recorded.",
    },
    200,
    cookieHeader,
  );
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method === "GET") return GET(request);
  if (request.method === "POST") return POST(request);
  return jsonResponse({ message: "Method not allowed." }, 405);
}
