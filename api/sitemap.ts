import { barangayMicrosites } from "../src/barangayProfiles.js";
import { serviceCategories } from "../src/serviceCatalog.js";
import { educationInstitutions } from "../src/civicDirectories.js";
import { governmentOffices } from "../src/governmentOffices.js";
import { INITIAL_PESO_OPPORTUNITIES } from "../src/pesoData.js";
import { legislativeHearingRecords, bacLivestreamEntries } from "../src/publicInformation.js";
import { civicRecordings } from "../src/civicRecordings.js";

export const config = { runtime: "edge" };

const SITE_URL = "https://www.bettermalaybalay.cloud";
const staticPaths = [
  "/",
  "/transparency",
  "/budget",
  "/hearings",
  "/weather",
  "/disaster-monitoring",
  "/government",
  "/offices",
  "/peso",
  "/jobs",
  "/legislation",
  "/education",
  "/education/offices",
  "/procurement/livestreams",
  "/procurement/bidding-opportunities",
  "/barangays",
  "/services",
  "/participate",
  "/about",
];

function escapeXml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

export default function handler(): Response {
  const paths = [
    ...staticPaths,
    ...governmentOffices.map((office) => (office.slug === "peso" ? "/peso" : `/offices/${office.slug}`)),
    ...INITIAL_PESO_OPPORTUNITIES.map((item) => `/jobs/${item.slug}`),
    ...serviceCategories.map((category) => `/services/${category.slug}`),
    ...barangayMicrosites.map((barangay) => `/barangays/${barangay.slug}`),
    ...educationInstitutions.map((school) => `/education/${school.slug}`),
    ...legislativeHearingRecords.map((record) => `/hearings/${record.id}`),
    ...bacLivestreamEntries.map((record) => `/procurement/livestreams/${record.id}`),
    ...civicRecordings.map((recording) => `/recordings/${recording.id}`),
  ];
  const urls = [...new Set(paths)]
    .map((path) => `<url><loc>${escapeXml(`${SITE_URL}${path}`)}</loc><changefreq>weekly</changefreq></url>`)
    .join("");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`, {
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, max-age=3600, stale-while-revalidate=86400",
      "x-content-type-options": "nosniff",
    },
  });
}
