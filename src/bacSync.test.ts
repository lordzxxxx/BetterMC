import { describe, expect, it } from "vitest";
import handler from "../api/barangay-procurement";
import { parseBarangayBacIndex } from "./bacSync";

describe("City BAC barangay matching", () => {
  it("keeps only explicitly named barangays, preserves source links, and deduplicates repeated anchors", () => {
    const casisang = '<a href="https://drive.google.com/file/d/a/view">ITB-2026-198.CONSTRUCTION OF ROAD AT BRGY. CASISANG, MALAYBALAY CITY.</a>';
    const html = [
      casisang,
      casisang,
      '<a href="https://drive.google.com/file/d/b/view">ITB-2026-197.PURCHASE OF VEHICLE FOR BARANGAY 8, MALAYBALAY CITY.</a>',
      '<a href="https://drive.google.com/file/d/c/view">ITB-2026-030.WELCOME ARCH, BARANGAYS CASISANG AND SUMPONG.</a>',
      '<a href="https://drive.google.com/file/d/d/view">ITB-2026-301.SUPPLIES FOR MALAYBALAY CITY.</a>',
      '<a href="https://example.com/other">ITB-2026-302.WORK AT BRGY. CASISANG.</a>',
    ].join("");
    const records = parseBarangayBacIndex(html);
    expect(records).toHaveLength(3);
    expect(records[0].barangays).toEqual(["casisang"]);
    expect(records[0].url).toBe("https://drive.google.com/file/d/a/view");
    expect(records[1].barangays).toEqual(["barangay-8"]);
    expect(records[2].barangays).toEqual(["casisang", "sumpong"]);
  });

  it("rejects unknown barangays and non-GET requests before fetching the source", async () => {
    const unknown = await handler(new Request("https://www.bettermalaybalay.cloud/api/barangay-procurement?slug=unknown"));
    expect(unknown.status).toBe(400);
    expect((await unknown.json()).records).toEqual([]);

    const post = await handler(new Request("https://www.bettermalaybalay.cloud/api/barangay-procurement?slug=casisang", { method: "POST" }));
    expect(post.status).toBe(405);
    expect(post.headers.get("Allow")).toBe("GET");
  });
});
