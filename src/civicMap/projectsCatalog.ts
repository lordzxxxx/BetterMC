import {
  barangayFullDisclosures,
  type BarangayDisclosureItem,
} from "../barangayDisclosures";
import { barangayMicrosites } from "../barangayProfiles";
import type { Source } from "../data";

export type ProjectSourceFilter =
  | "all"
  | "city-bid-result"
  | "dpwh"
  | "city-development"
  | "philgeps-award";

export type PublicProjectRecord = {
  id: string;
  barangaySlug: string;
  barangayName: string;
  barangayCode: string;
  classification: "Urban" | "Rural";
  title: string;
  referenceNumber: string;
  period: string;
  approvedBudget: number | null;
  utilizedAmount: number | null;
  contractor: string | null;
  status: string;
  completionRate: string;
  implementingOffice: string;
  sourceKind: NonNullable<BarangayDisclosureItem["sourceKind"]>;
  sourceGroup: Exclude<ProjectSourceFilter, "all">;
  sourceGroupLabel: string;
  summary: string;
  primarySource: Source;
};

export type BarangayProjectsAggregate = {
  barangaySlug: string;
  barangayName: string;
  barangayCode: string;
  classification: "Urban" | "Rural";
  projectCount: number;
  totalDisclosedBudget: number;
  dpwhCount: number;
  cityBacCount: number;
};

function extractContractor(item: BarangayDisclosureItem): string | null {
  const match = item.summary.match(/Winning bidder:\s*([^.;]+?)(?:\.|;|$)/i);
  if (match?.[1]) return match[1].trim();
  const dpwhMatch = item.summary.match(/Contractor:\s*([^.;]+?)(?:\.|;|$)/i);
  if (dpwhMatch?.[1]) return dpwhMatch[1].trim();
  const bidderMatch = item.discussion.whatThisRecordShows.match(
    /(?:winning bidder|contractor)[:\s]+([^.;]+?)(?:\.|;|$)/i,
  );
  if (bidderMatch?.[1]) return bidderMatch[1].trim();
  return null;
}

function classifySourceGroup(
  kind: BarangayDisclosureItem["sourceKind"],
): { group: Exclude<ProjectSourceFilter, "all">; label: string } {
  switch (kind) {
    case "dpwh-contract":
    case "dpwh-procurement":
      return { group: "dpwh", label: "DPWH 2026" };
    case "city-bid-result":
      return { group: "city-bid-result", label: "City BAC Bid Results" };
    case "philgeps-award":
      return { group: "philgeps-award", label: "PhilGEPS Award" };
    default:
      return { group: "city-development", label: "City 20% NTA / BDP" };
  }
}

const profileBySlug = new Map(barangayMicrosites.map((b) => [b.slug, b]));

function buildPublicProjectsCatalog(): PublicProjectRecord[] {
  const seen = new Set<string>();
  const records: PublicProjectRecord[] = [];

  for (const profile of barangayFullDisclosures) {
    const meta = profileBySlug.get(profile.barangaySlug);
    if (!meta) continue;

    for (const item of profile.items) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);

      const sourceKind = item.sourceKind ?? "city-development";
      const { group, label } = classifySourceGroup(sourceKind);

      records.push({
        id: item.id,
        barangaySlug: profile.barangaySlug,
        barangayName: meta.name,
        barangayCode: meta.code,
        classification: meta.classification,
        title: item.title,
        referenceNumber: item.referenceNumber,
        period: item.period,
        approvedBudget: item.approvedBudget,
        utilizedAmount: item.utilizedAmount,
        contractor: extractContractor(item),
        status: item.status,
        completionRate: item.completionRate,
        implementingOffice: item.implementingOffice,
        sourceKind,
        sourceGroup: group,
        sourceGroupLabel: label,
        summary: item.summary,
        primarySource: item.primarySource,
      });
    }
  }

  return records.sort((a, b) => {
    const budgetDiff = (b.approvedBudget ?? 0) - (a.approvedBudget ?? 0);
    if (budgetDiff !== 0) return budgetDiff;
    return a.barangayName.localeCompare(b.barangayName);
  });
}

export const publicProjectsCatalog: PublicProjectRecord[] = buildPublicProjectsCatalog();

export const publicProjectById = new Map<string, PublicProjectRecord>(
  publicProjectsCatalog.map((p) => [p.id, p]),
);

export const barangayProjectsAggregates: BarangayProjectsAggregate[] = barangayMicrosites.map(
  (b) => {
    const list = publicProjectsCatalog.filter((p) => p.barangaySlug === b.slug);
    return {
      barangaySlug: b.slug,
      barangayName: b.name,
      barangayCode: b.code,
      classification: b.classification,
      projectCount: list.length,
      totalDisclosedBudget: list.reduce((sum, item) => sum + (item.approvedBudget ?? 0), 0),
      dpwhCount: list.filter((item) => item.sourceGroup === "dpwh").length,
      cityBacCount: list.filter(
        (item) => item.sourceGroup === "city-bid-result" || item.sourceGroup === "philgeps-award",
      ).length,
    };
  },
);

export const barangayProjectsAggregateBySlug = new Map<string, BarangayProjectsAggregate>(
  barangayProjectsAggregates.map((agg) => [agg.barangaySlug, agg]),
);

export const CITYWIDE_PROJECTS_TOTAL_BUDGET = publicProjectsCatalog.reduce(
  (sum, item) => sum + (item.approvedBudget ?? 0),
  0,
);
