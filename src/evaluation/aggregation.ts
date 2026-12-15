import type {
  OfficePerformanceSummary,
  OfficeType,
  OfficeUnit,
  StoredEvaluationRecord,
} from "./types";

export type BarangayDirectoryRef = {
  slug: string;
  name: string;
};

export const LOW_RATING_THRESHOLD = 2.5;
export const TOP_PERFORMING_THRESHOLD = 4.2;

export type PerformanceTone =
  | "excelling"
  | "moderate"
  | "not_performing"
  | "inactive";

export function getPerformanceTone(
  status: OfficePerformanceSummary["performanceStatus"] | undefined,
): PerformanceTone {
  if (status === "top_performing" || status === "good") return "excelling";
  if (status === "needs_attention") return "moderate";
  if (status === "low_rated") return "not_performing";
  return "inactive";
}

export function getPerformanceStatusLabel(
  status: OfficePerformanceSummary["performanceStatus"] | undefined,
): string {
  switch (status) {
    case "top_performing":
      return "Excelling";
    case "good":
      return "Good standing";
    case "needs_attention":
      return "Needs attention";
    case "low_rated":
      return "Not performing";
    default:
      return "No activity yet";
  }
}

export function getPerformanceUrgencyText(
  status: OfficePerformanceSummary["performanceStatus"] | undefined,
): string {
  switch (status) {
    case "top_performing":
      return "Strong community standing";
    case "good":
      return "Steady public service";
    case "needs_attention":
      return "Improvement advised";
    case "low_rated":
      return "Urgent improvement needed";
    default:
      return "Awaiting resident reviews";
  }
}

export function aggregateOfficePerformance(
  barangays: readonly BarangayDirectoryRef[],
  records: readonly StoredEvaluationRecord[],
): OfficePerformanceSummary[] {
  const approved = records.filter((record) => record.status === "approved");
  const summaries: OfficePerformanceSummary[] = [];

  for (const barangay of barangays) {
    for (const officeType of ["barangay_government", "sk"] as const) {
      const matching = approved.filter(
        (r) => r.barangaySlug === barangay.slug && r.officeType === officeType,
      );

      const units: OfficeUnit[] =
        officeType === "sk"
          ? ["sk_chairperson", "sk_kagawads"]
          : ["barangay_captain", "barangay_kagawads"];

      const unitBreakdown: Record<
        OfficeUnit,
        { averageRating: number | null; count: number }
      > = {
        sk_chairperson: { averageRating: null, count: 0 },
        sk_kagawads: { averageRating: null, count: 0 },
        barangay_captain: { averageRating: null, count: 0 },
        barangay_kagawads: { averageRating: null, count: 0 },
      };

      for (const unit of units) {
        const unitRecords = matching.filter((r) => r.officeUnit === unit);
        if (unitRecords.length > 0) {
          const sum = unitRecords.reduce((acc, r) => acc + r.rating, 0);
          unitBreakdown[unit] = {
            averageRating: Number((sum / unitRecords.length).toFixed(2)),
            count: unitRecords.length,
          };
        }
      }

      const reviewCount = matching.length;
      const averageRating =
        reviewCount > 0
          ? Number(
              (
                matching.reduce((acc, r) => acc + r.rating, 0) / reviewCount
              ).toFixed(2),
            )
          : null;

      let performanceStatus: OfficePerformanceSummary["performanceStatus"] =
        "inactive";
      if (reviewCount === 0 || averageRating === null) {
        performanceStatus = "inactive";
      } else if (averageRating >= TOP_PERFORMING_THRESHOLD) {
        performanceStatus = "top_performing";
      } else if (averageRating >= 3.5) {
        performanceStatus = "good";
      } else if (averageRating > LOW_RATING_THRESHOLD) {
        performanceStatus = "needs_attention";
      } else {
        performanceStatus = "low_rated";
      }

      summaries.push({
        barangaySlug: barangay.slug,
        barangayName: barangay.name,
        officeType,
        averageRating,
        reviewCount,
        unitBreakdown,
        performanceStatus,
        canSubmitReply:
          performanceStatus === "low_rated" ||
          performanceStatus === "needs_attention",
      });
    }
  }

  return summaries;
}

export function getLeaderboard(
  summaries: readonly OfficePerformanceSummary[],
  officeType?: OfficeType,
  limit = 6,
): OfficePerformanceSummary[] {
  return summaries
    .filter(
      (s) =>
        (!officeType || s.officeType === officeType) &&
        s.reviewCount > 0 &&
        s.averageRating !== null &&
        s.averageRating >= 4.0,
    )
    .sort((a, b) => {
      const diff = (b.averageRating ?? 0) - (a.averageRating ?? 0);
      if (diff !== 0) return diff;
      return b.reviewCount - a.reviewCount;
    })
    .slice(0, limit);
}

export function getFlaggedOffices(
  summaries: readonly OfficePerformanceSummary[],
  officeType?: OfficeType,
): OfficePerformanceSummary[] {
  return summaries
    .filter(
      (s) =>
        (!officeType || s.officeType === officeType) &&
        (s.performanceStatus === "low_rated" ||
          s.performanceStatus === "inactive"),
    )
    .sort((a, b) => {
      // Low-rated active offices first, then inactive offices
      if (a.performanceStatus !== b.performanceStatus) {
        return a.performanceStatus === "low_rated" ? -1 : 1;
      }
      return (a.averageRating ?? 0) - (b.averageRating ?? 0);
    });
}
