import { barangayMicrosites, barangaySlug } from "./barangayProfiles";
import { BAC_2026_SOURCE, type BidRecord } from "./bidRecords";
import { fetchWithRetry } from "./liveSync";

export type BarangayBacSync = {
  ok: boolean;
  checkedAt: string;
  sourceUrl: string;
  records: BidRecord[];
  error?: string;
};

const knownSlugs = new Set(barangayMicrosites.map((profile) => profile.slug));
const canonicalNames = barangayMicrosites.map((profile) => ({
  slug: profile.slug,
  name: profile.name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(),
}));

function decodeTitle(value: string): string {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function explicitlyNamedBarangays(title: string): string[] {
  const normalized = title.toLowerCase().replace(/[^a-z0-9]+/g, " ");
  const matched = new Set<string>();
  const pattern = /\b(?:brgys?|barangays?)\s+((?:st|sto)\s+\w+|\d{1,2}|[a-z][a-z -]{2,70})/g;
  for (const match of normalized.matchAll(pattern)) {
    for (const part of match[1].split(/\s+and\s+/)) {
      const designation = part.trim();
      const number = designation.match(/^(\d{1,2})(?:\s|$)/)?.[1];
      if (number && knownSlugs.has(`barangay-${number}`)) matched.add(`barangay-${number}`);
      for (const candidate of canonicalNames) {
        if (designation === candidate.name || designation.startsWith(`${candidate.name} `)) {
          matched.add(candidate.slug);
        }
      }
    }
  }
  return [...matched];
}

export function parseBarangayBacIndex(html: string): BidRecord[] {
  const records = new Map<string, BidRecord>();
  const anchors = html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi);
  for (const anchor of anchors) {
    const title = decodeTitle(anchor[2]);
    const number = title.match(/^ITB-(2026)-(\d{2,4})\b/i)?.[0].toUpperCase();
    if (!number) continue;
    const url = anchor[1].replace(/&amp;/g, "&");
    if (!/^https:\/\/(?:drive\.google\.com|sites\.google\.com)\//i.test(url)) continue;
    const barangays = explicitlyNamedBarangays(title).filter((slug) => knownSlugs.has(slug));
    if (barangays.length === 0) continue;
    const stage: BidRecord["stage"] = /\bRE[ -]?BID\b/i.test(title)
      ? "Re-bid"
      : /\bSVP\b|SMALL VALUE/i.test(title)
        ? "Small value procurement"
        : "Bidding opportunity";
    if (!records.has(number)) records.set(number, { number, title, url, barangays, stage });
  }
  return [...records.values()];
}

export async function syncBarangayBacIndex(slug: string): Promise<BarangayBacSync> {
  const checkedAt = new Date().toISOString();
  if (!knownSlugs.has(slug) || barangaySlug(slug) !== slug) {
    return { ok: false, checkedAt, sourceUrl: BAC_2026_SOURCE, records: [], error: "Unknown barangay" };
  }
  const result = await fetchWithRetry(BAC_2026_SOURCE, {}, { timeoutMs: 8000, maxRetries: 1 });
  if (!result.response) {
    return { ok: false, checkedAt, sourceUrl: BAC_2026_SOURCE, records: [], error: result.error ?? "BAC source unavailable" };
  }
  try {
    const html = await result.response.text();
    const records = parseBarangayBacIndex(html)
      .filter((record) => record.barangays.includes(slug))
      .map((record) => ({ ...record, sourceCheckedAt: checkedAt }));
    return { ok: true, checkedAt, sourceUrl: BAC_2026_SOURCE, records };
  } catch (error) {
    return { ok: false, checkedAt, sourceUrl: BAC_2026_SOURCE, records: [], error: error instanceof Error ? error.message : "BAC source could not be read" };
  }
}
