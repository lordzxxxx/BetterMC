import { describe, expect, it } from "vitest";
import {
  aggregateOfficePerformance,
  getFlaggedOffices,
  getLeaderboard,
  getPerformanceStatusLabel,
  getPerformanceTone,
  getPerformanceUrgencyText,
} from "./evaluation/aggregation";
import {
  formatAnonymousLabel,
  formatSequentialResidentLabel,
  hashIdentifier,
  screenEvaluationComment,
} from "./evaluation/screening";
import { SlidingWindowRateLimiter } from "./evaluation/rateLimiter";
import {
  EVALUATION_SUBDOMAIN_ALIASES,
  EVALUATION_SUBDOMAIN_HOST,
  evaluationSubdomainUrlForBarangay,
  isEvaluationSubdomain,
} from "./evaluation/subdomain";
import { canonicalSubdomainRedirectUrl } from "./micrositeContext";
import { resolveOfficeSlug } from "./governmentOffices";
import { resolveBarangaySlug } from "./barangayProfiles";
import { schoolSlugFromHostname } from "./civicDirectories";
import type { StoredEvaluationRecord } from "./evaluation/types";

describe("SK & Barangay Evaluation unit tests", () => {
  it("computes salted one-way SHA-256 hashes and anonymous labels without exposing PII", async () => {
    const hashA = await hashIdentifier("resident@example.com", "salt-1");
    const hashB = await hashIdentifier("resident@example.com", "salt-2");
    expect(hashA).toHaveLength(64);
    expect(hashA).not.toBe(hashB);
    expect(hashA).not.toContain("resident");
    expect(formatAnonymousLabel(hashA)).toMatch(/^Resident #[a-f0-9]{4}$/);
    expect(formatSequentialResidentLabel(1)).toBe("Resident #0001");
    expect(formatSequentialResidentLabel(42)).toBe("Resident #0042");
    expect(formatSequentialResidentLabel(10005)).toBe("Resident #10005");
  });

  it("blocks personal names, accusing individuals, phone numbers, addresses, and social links", () => {
    const officialNames = ["Gregorio D. Jaroy", "Juan Dela Cruz"];

    const namedOfficial = screenEvaluationComment({
      comment: "Gregorio Jaroy did not sign our papers fast enough.",
      knownOfficialNames: officialNames,
    });
    expect(namedOfficial.blocked).toBe(true);
    expect(namedOfficial.flags.some((f) => f.category === "personal_name")).toBe(true);

    const tagalogAccusation = screenEvaluationComment({
      comment: "Kasalanan ni Kapitan Reyes ang mabagal na serbisyo sa hall.",
    });
    expect(tagalogAccusation.blocked).toBe(true);
    expect(tagalogAccusation.flags.some((f) => f.category === "personal_name")).toBe(true);

    const phone = screenEvaluationComment({
      comment: "Call me at 0917-123-4567 for follow-up on our request.",
    });
    expect(phone.blocked).toBe(true);
    expect(phone.flags.some((f) => f.category === "contact_detail")).toBe(true);

    const social = screenEvaluationComment({
      comment: "Check proof on https://facebook.com/samplepage now.",
    });
    expect(social.blocked).toBe(true);
    expect(social.flags.some((f) => f.category === "social_link")).toBe(true);

    const address = screenEvaluationComment({
      comment: "Visit Purok 4B Lot 12 Block 3 to see the uncollected waste.",
    });
    expect(address.blocked).toBe(true);
    expect(address.flags.some((f) => f.category === "address")).toBe(true);
  });

  it("detects profanity and threats in English, Tagalog, and Bisaya, plus spam and duplicates", () => {
    const bisayaProfanity = screenEvaluationComment({
      comment: "Yawa ning serbisyo sa barangay hall, walay pulos gyud.",
    });
    expect(bisayaProfanity.blocked).toBe(true);
    expect(bisayaProfanity.flags.some((f) => f.category === "profanity")).toBe(true);

    const tagalogThreat = screenEvaluationComment({
      comment: "Bantay ka ugma, patayin namin ang nag-delay ng permit.",
    });
    expect(tagalogThreat.blocked).toBe(true);
    expect(tagalogThreat.flags.some((f) => f.category === "threat")).toBe(true);

    const spam = screenEvaluationComment({
      comment: "Free money casino!! Click here for quick loan now aaaaaaaa",
    });
    expect(spam.blocked).toBe(true);
    expect(spam.flags.some((f) => f.category === "spam")).toBe(true);

    const duplicate = screenEvaluationComment({
      comment: "Clearance processing was orderly and fast.",
      recentApprovedOrPendingComments: ["Clearance processing was orderly and fast!"],
    });
    expect(duplicate.blocked).toBe(true);
    expect(duplicate.flags.some((f) => f.category === "duplicate")).toBe(true);

    const clean = screenEvaluationComment({
      comment: "The SK office posted youth scholarship deadlines clearly on the board.",
      knownOfficialNames: ["Gregorio D. Jaroy"],
    });
    expect(clean.blocked).toBe(false);
    expect(clean.flags).toHaveLength(0);

    const xss = screenEvaluationComment({
      comment: "Office service <script>alert(1)</script> javascript:void(0)",
    });
    expect(xss.blocked).toBe(true);
    expect(xss.flags.some((f) => f.category === "spam")).toBe(true);

    const spacedPhone = screenEvaluationComment({
      comment: "Reach me on 0 9 1 7 1 2 3 4 5 6 7 for details.",
    });
    expect(spacedPhone.blocked).toBe(true);
    expect(spacedPhone.flags.some((f) => f.category === "contact_detail")).toBe(true);
  });

  it("aggregates ratings separately for SK and Barangay Government, builds leaderboard and flags", () => {
    const base: Omit<StoredEvaluationRecord, "id" | "barangaySlug" | "officeType" | "officeUnit" | "rating" | "status"> = {
      comment: "Sample approved feedback",
      anonymousLabel: "Resident #1111",
      residentHash: "hash",
      ipHash: "ip",
      periodKey: "2026-Q4",
      screeningFlags: [],
      aiLabel: "approve",
      aiReason: "ok",
      moderatedBy: "admin",
      moderatedAt: "2026-12-10T00:00:00Z",
      createdAt: "2026-12-10T00:00:00Z",
    };

    const records: StoredEvaluationRecord[] = [
      { ...base, id: "1", barangaySlug: "casisang", officeType: "barangay_government", officeUnit: "barangay_captain", rating: 5, status: "approved" },
      { ...base, id: "2", barangaySlug: "casisang", officeType: "sk", officeUnit: "sk_chairperson", rating: 2, status: "approved" },
      { ...base, id: "3", barangaySlug: "aglayan", officeType: "barangay_government", officeUnit: "barangay_captain", rating: 1, status: "pending" },
    ];

    const summaries = aggregateOfficePerformance(
      [
        { slug: "casisang", name: "Casisang" },
        { slug: "aglayan", name: "Aglayan" },
      ],
      records,
    );

    const casisangBg = summaries.find((s) => s.barangaySlug === "casisang" && s.officeType === "barangay_government");
    const casisangSk = summaries.find((s) => s.barangaySlug === "casisang" && s.officeType === "sk");
    const aglayanBg = summaries.find((s) => s.barangaySlug === "aglayan" && s.officeType === "barangay_government");

    expect(casisangBg?.averageRating).toBe(5);
    expect(casisangBg?.performanceStatus).toBe("top_performing");
    expect(casisangSk?.averageRating).toBe(2);
    expect(casisangSk?.performanceStatus).toBe("low_rated");
    expect(casisangSk?.canSubmitReply).toBe(true);
    // Pending evaluations must not affect public aggregates
    expect(aglayanBg?.reviewCount).toBe(0);
    expect(aglayanBg?.performanceStatus).toBe("inactive");

    expect(getLeaderboard(summaries, "barangay_government")).toHaveLength(1);
    expect(getFlaggedOffices(summaries).some((f) => f.barangaySlug === "casisang" && f.officeType === "sk")).toBe(true);
  });

  it("enforces sliding-window rate limits per key", () => {
    const limiter = new SlidingWindowRateLimiter(60_000, 2);
    expect(limiter.allow("user-1", 1_000)).toBe(true);
    expect(limiter.allow("user-1", 2_000)).toBe(true);
    expect(limiter.allow("user-1", 3_000)).toBe(false);
    expect(limiter.allow("user-1", 65_000)).toBe(true);
  });

  it("resolves evaluate.bettermalaybalay.cloud subdomain, redirects aliases, and avoids collisions", () => {
    expect(isEvaluationSubdomain(EVALUATION_SUBDOMAIN_HOST)).toBe(true);
    expect(isEvaluationSubdomain("evaluate.localhost:5173")).toBe(true);
    expect(isEvaluationSubdomain("localhost:5173", "?evaluate=1")).toBe(true);
    expect(isEvaluationSubdomain("www.bettermalaybalay.cloud")).toBe(false);
    expect(evaluationSubdomainUrlForBarangay("casisang")).toBe(
      "https://evaluate.bettermalaybalay.cloud/?barangay=casisang",
    );
    expect(canonicalSubdomainRedirectUrl(EVALUATION_SUBDOMAIN_HOST)).toBeNull();

    for (const alias of EVALUATION_SUBDOMAIN_ALIASES) {
      const host = `${alias}.bettermalaybalay.cloud`;
      expect(isEvaluationSubdomain(host)).toBe(true);
      expect(canonicalSubdomainRedirectUrl(host, "/", "?barangay=casisang", "")).toBe(
        "https://evaluate.bettermalaybalay.cloud/?barangay=casisang",
      );
      expect(resolveOfficeSlug(alias)).toBeNull();
      expect(resolveBarangaySlug(alias)).toBeNull();
      expect(schoolSlugFromHostname(host)).toBeNull();
    }
  });

  it("maps performance statuses to green (excelling), orange (moderate), red (not performing), and inactive tones", () => {
    expect(getPerformanceTone("top_performing")).toBe("excelling");
    expect(getPerformanceTone("good")).toBe("excelling");
    expect(getPerformanceTone("needs_attention")).toBe("moderate");
    expect(getPerformanceTone("low_rated")).toBe("not_performing");
    expect(getPerformanceTone("inactive")).toBe("inactive");

    expect(getPerformanceStatusLabel("top_performing")).toBe("Excelling");
    expect(getPerformanceStatusLabel("good")).toBe("Good standing");
    expect(getPerformanceStatusLabel("needs_attention")).toBe("Needs attention");
    expect(getPerformanceStatusLabel("low_rated")).toBe("Not performing");
    expect(getPerformanceStatusLabel("inactive")).toBe("No activity yet");

    expect(getPerformanceUrgencyText("top_performing")).toMatch(/strong/i);
    expect(getPerformanceUrgencyText("needs_attention")).toMatch(/improvement advised/i);
    expect(getPerformanceUrgencyText("low_rated")).toMatch(/urgent improvement needed/i);
  });
});
