import { afterEach, describe, expect, it, vi } from "vitest";
import jobsHandler from "../../api/jobs";
import {
  OFFICIAL_LIVESTREAM_VIDEO_SOURCES,
  OFFICIAL_MALAYBALAY_SYNC_SOURCES,
} from "../../src/liveSync";
import { generateSitemapXml } from "../../src/sitemap";
import { governmentOffices } from "../../src/governmentOffices";
import { barangayMicrosites } from "../../src/barangayProfiles";

const origin = "https://www.bettermalaybalay.cloud";
const emptyFeed = '<?xml version="1.0"?><rss version="2.0"><channel></channel></rss>';
const emptyHtml = "<html><body></body></html>";

function healthyOriginResponse(input: RequestInfo | URL): Response {
  const url = String(input);
  return new Response(url.includes("facebook.com") ? emptyHtml : emptyFeed, { status: 200 });
}

describe("jobs and static sitemap CPU safeguards", () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it("keeps PESO filters and lifecycle while avoiding all livestream-channel fetches", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => healthyOriginResponse(input));
    const res = await jobsHandler(new Request(origin + "/api/jobs?q=Pharmacist"));
    expect(res.status).toBe(200);
    const response = await res.json();
    expect(response.opportunities.some((o: { slug: string }) => o.slug === "csc-2024-pharmacist-i-cho")).toBe(true);
    const expectedSources = OFFICIAL_MALAYBALAY_SYNC_SOURCES.filter((s) =>
      s.channelRole === "peso" || s.channelRole === "lgu-website" || s.id === "fb-councilor-flores");
    expect(fetchSpy).toHaveBeenCalledTimes(expectedSources.length);
    const calledUrls = fetchSpy.mock.calls.map(([input]) => String(input));
    for (const channel of OFFICIAL_LIVESTREAM_VIDEO_SOURCES) {
      expect(calledUrls).not.toContain(channel.videosPageUrl);
    }
  });

  it("generates a deterministic XML sitemap with all office and barangay paths, no duplicates", () => {
    const xml = generateSitemapXml();
    expect(generateSitemapXml()).toBe(xml);
    const locations = Array.from(xml.matchAll(/<loc>(.*?)<\/loc>/g), (match) => match[1]);
    expect(locations.length).toBeGreaterThan(200);
    expect(new Set(locations).size).toBe(locations.length);
    for (const office of governmentOffices) {
      expect(locations).toContain(origin + (office.slug === "peso" ? "/peso" : `/offices/${office.slug}`));
    }
    for (const barangay of barangayMicrosites) {
      expect(locations).toContain(origin + `/barangays/${barangay.slug}`);
    }
  });
});
