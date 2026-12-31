import { barangayMicrosites } from "./barangayProfiles";
import { serviceCategories } from "./serviceCatalog";
import { educationInstitutions } from "./civicDirectories";
import { governmentOffices } from "./governmentOffices";
import { INITIAL_PESO_OPPORTUNITIES } from "./pesoData";
import { legislativeHearingRecords, bacLivestreamEntries } from "./publicInformation";
import { civicRecordings } from "./civicRecordings";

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

export function generateSitemapXml(): string {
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
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`;
}
