import {
  barangayMicrositeBySlug,
  barangaySlugFromHostname,
  type BarangayMicrositeProfile,
} from "./barangayProfiles";
import {
  educationInstitutionBySlug,
  schoolSlugFromHostname,
  type EducationInstitution,
} from "./civicDirectories";
import {
  governmentOfficeBySlug,
  officeSlugFromHostname,
  type GovernmentOffice,
} from "./governmentOffices";

import {
  EVALUATION_SUBDOMAIN_HOST,
  isEvaluationSubdomain,
} from "./evaluation/subdomain";

export type MicrositeHeaderContext =
  | { kind: "office"; slug: string; office: GovernmentOffice }
  | { kind: "barangay"; slug: string; barangay: BarangayMicrositeProfile }
  | { kind: "school"; slug: string; school: EducationInstitution };

/**
 * Resolves a standalone microsite context strictly from hostname subdomains
 * (City Offices, Barangays, and Schools) while returning null on internal BetterMC hosts.
 */
export function resolveStandaloneMicrosite(hostname: string): MicrositeHeaderContext | null {
  if (!hostname) return null;

  const officeSlug = officeSlugFromHostname(hostname, "");
  if (officeSlug) {
    const office = governmentOfficeBySlug.get(officeSlug);
    if (office) return { kind: "office", slug: officeSlug, office };
  }

  const barangaySlug = barangaySlugFromHostname(hostname, "");
  if (barangaySlug) {
    const barangay = barangayMicrositeBySlug.get(barangaySlug);
    if (barangay) return { kind: "barangay", slug: barangaySlug, barangay };
  }

  const schoolSlug = schoolSlugFromHostname(hostname, "");
  if (schoolSlug) {
    const school = educationInstitutionBySlug.get(schoolSlug);
    if (school) return { kind: "school", slug: schoolSlug, school };
  }

  return null;
}

/**
 * If a visitor opens an old or alias subdomain under `.bettermalaybalay.cloud`
 * (e.g. `barangay-1.bettermalaybalay.cloud`, `sto-nino.bettermalaybalay.cloud`,
 * or `cmo.bettermalaybalay.cloud`), returns the canonical HTTPS destination URL
 * preserving path, query string, and hash. Never redirects localhost or preview hosts.
 */
export function canonicalSubdomainRedirectUrl(
  hostname: string,
  pathname = "/",
  search = "",
  hash = "",
): string | null {
  const normalized = hostname.trim().toLowerCase().split(":")[0];
  if (!normalized.endsWith(".bettermalaybalay.cloud") || normalized === "www.bettermalaybalay.cloud") {
    return null;
  }

  const cleanPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
  if (isEvaluationSubdomain(normalized, "") && normalized !== EVALUATION_SUBDOMAIN_HOST) {
    return `https://${EVALUATION_SUBDOMAIN_HOST}${cleanPath}${search}${hash}`;
  }

  const context = resolveStandaloneMicrosite(normalized);
  if (!context) return null;

  const canonicalHost =
    context.kind === "barangay"
      ? context.barangay.subdomainHost
      : context.kind === "office"
        ? context.office.subdomainHost
        : context.school.subdomainHost;

  if (!canonicalHost || canonicalHost === normalized) {
    return null;
  }

  return `https://${canonicalHost}${cleanPath}${search}${hash}`;
}
