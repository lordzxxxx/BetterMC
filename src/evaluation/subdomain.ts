export const EVALUATION_CANONICAL_LABEL = "evaluate";
export const EVALUATION_SUBDOMAIN_HOST = "evaluate.bettermalaybalay.cloud";
export const EVALUATION_SUBDOMAIN_URL = `https://${EVALUATION_SUBDOMAIN_HOST}`;
export const EVALUATION_SUBDOMAIN_ALIASES = [
  "evaluation",
  "rate",
  "feedback",
] as const;

const ALL_EVALUATION_LABELS = new Set<string>([
  EVALUATION_CANONICAL_LABEL,
  ...EVALUATION_SUBDOMAIN_ALIASES,
]);

export function evaluationSubdomainUrlForBarangay(barangaySlug?: string): string {
  if (!barangaySlug) return EVALUATION_SUBDOMAIN_URL;
  return `${EVALUATION_SUBDOMAIN_URL}/?barangay=${encodeURIComponent(barangaySlug)}`;
}

/**
 * Resolves the standalone evaluation subdomain (e.g. evaluate.bettermalaybalay.cloud,
 * rate.bettermalaybalay.cloud, evaluate.localhost:5173) or local preview query (?evaluate=1).
 */
export function isEvaluationSubdomain(hostname: string, search = ""): boolean {
  if (search) {
    const params = new URLSearchParams(search);
    const paramSub = (
      params.get("subdomain") ??
      params.get("domain") ??
      ""
    )
      .trim()
      .toLowerCase();
    if (ALL_EVALUATION_LABELS.has(paramSub)) return true;
    if (params.get("evaluate") === "1") return true;
  }

  const normalized = hostname.trim().toLowerCase().split(":")[0];
  const suffixes = [
    ".bettermalaybalay.cloud",
    ".bettermc.ph",
    ".bettergov.org",
    ".bettermalaybalay.com",
    ".vercel.app",
    ".localhost",
  ];
  const suffix = suffixes.find((candidate) => normalized.endsWith(candidate));
  if (!suffix) return false;
  const sub = normalized.slice(0, -suffix.length);
  return ALL_EVALUATION_LABELS.has(sub);
}
