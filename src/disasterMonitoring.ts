import { fetchWithRetry, type DataFreshnessTier } from "./liveSync";
import { MALAYBALAY_COORDINATES } from "./weather";

export type WarningLevel = "Normal" | "Advisory" | "Alert" | "Critical" | "Unavailable";

export type PagasaBukidnonSeverity = "red" | "orange" | "yellow" | "advisory" | "none";

export type PagasaAdvisorySnapshot = {
  available: boolean;
  fetchedAt: string;
  rainfallWarningTitle: string | null;
  rainfallWarningIssuedAt: string | null;
  rainfallWarningText: string | null;
  thunderstormAdvisoryText: string | null;
  dailySynopsisIssuedAt: string | null;
  dailySynopsisText: string | null;
  bukidnonSeverity: PagasaBukidnonSeverity;
  matchedTerms: string[];
  regionalActiveWarning: boolean;
  sourceLabel: string;
  sourceUrl: string;
  weatherSourceUrl: string;
  floodSourceUrl: string;
  provenanceTier: DataFreshnessTier;
  error?: string;
};

export type PagasaLocalContextTone = Exclude<PagasaBukidnonSeverity, "none"> | "clear";

export type PagasaLocalWeatherContext = {
  statusLabel: string;
  headline: string;
  detail: string;
  tone: PagasaLocalContextTone;
};

/** Summarize a regional PAGASA bulletin without implying province-wide text is city-specific. */
export function getPagasaLocalWeatherContext(
  pagasa: Pick<PagasaAdvisorySnapshot, "bukidnonSeverity" | "matchedTerms" | "regionalActiveWarning">,
): PagasaLocalWeatherContext {
  const namesMalaybalay = pagasa.matchedTerms.some((term) => /malaybalay/i.test(term));
  const severity = pagasa.bukidnonSeverity;

  if (severity === "red" || severity === "orange" || severity === "yellow") {
    const tier = `${severity[0].toUpperCase()}${severity.slice(1)}`;
    const area = namesMalaybalay ? "Malaybalay City" : "Bukidnon";
    return {
      statusLabel: `${tier} warning · ${namesMalaybalay ? "Malaybalay" : "Bukidnon"}`,
      headline: `${tier} rainfall warning names ${area}`,
      detail: namesMalaybalay
        ? "Malaybalay City is listed among the affected locations in the current regional bulletin. Follow PAGASA and local CDRRMO instructions."
        : "The bulletin names Bukidnon at province level; it does not provide a separate Malaybalay City impact statement. Follow PAGASA and local CDRRMO instructions.",
      tone: severity,
    };
  }

  if (severity === "advisory") {
    return {
      statusLabel: namesMalaybalay ? "Advisory · Malaybalay named" : "Advisory · Bukidnon named",
      headline: namesMalaybalay
        ? "Malaybalay City is named in an official PAGASA advisory"
        : "Bukidnon is named in a PAGASA regional advisory",
      detail: namesMalaybalay
        ? "The current regional advisory includes Malaybalay City. Check the linked source for the full affected-area details."
        : "The current bulletin names Bukidnon, but provides no separate Malaybalay City impact details.",
      tone: "advisory",
    };
  }

  return pagasa.regionalActiveWarning
    ? {
        statusLabel: "Regional bulletin · no Malaybalay match",
        headline: "No Malaybalay City warning match",
        detail: "The active Mindanao bulletin does not name Malaybalay City among its matched locations. Review the linked source for the locations it does name.",
        tone: "clear",
      }
    : {
        statusLabel: "No active local warning",
        headline: "No active warning matched to Malaybalay City",
        detail: "The latest checked PAGASA feed does not identify an active rainfall or thunderstorm warning for Malaybalay City.",
        tone: "clear",
      };
}

export type OpenMeteoRainfallSnapshot = {
  available: boolean;
  fetchedAt: string;
  observedTime: string | null;
  currentPrecipitationMm: number | null;
  next24hTotalRainfallMm: number | null;
  peakHourlyRainfallMm: number | null;
  peakRainProbabilityPct: number | null;
  temperatureC: number | null;
  relativeHumidityPct: number | null;
  windSpeedKmh: number | null;
  sourceLabel: string;
  sourceUrl: string;
  provenanceTier: DataFreshnessTier;
  error?: string;
};

export type GlofasDailyPoint = {
  date: string;
  dischargeM3s: number | null;
  meanM3s: number | null;
  medianM3s: number | null;
  maxM3s: number | null;
};

export type GlofasRiverDischargeSnapshot = {
  available: boolean;
  fetchedAt: string;
  gridLatitude: number | null;
  gridLongitude: number | null;
  elevationM: number | null;
  todayDate: string | null;
  todayDischargeM3s: number | null;
  todayMeanM3s: number | null;
  todayMaxM3s: number | null;
  peak7DayDischargeM3s: number | null;
  peak7DayDate: string | null;
  dailySeries: GlofasDailyPoint[];
  isLivePhysicalGauge: false;
  sourceLabel: string;
  sourceUrl: string;
  provenanceTier: DataFreshnessTier;
  disclaimer: string;
  error?: string;
};

export type PhysicalRiverGaugeStatus = {
  available: false;
  stationName: string;
  waterLevelM: null;
  lastMeasuredAt: null;
  reason: string;
  officialReferenceUrls: { label: string; url: string }[];
};

export type VerifiedWarningAssessment = {
  level: WarningLevel;
  headline: string;
  rationale: string;
  basis:
    | "official-pagasa-advisory"
    | "modeled-rainfall-guidance"
    | "official-clear-check"
    | "sources-unavailable";
  triggeringSourceLabel: string;
  triggeringSourceUrl: string;
  updatedAt: string;
  isOfficialEmergencyWarning: boolean;
};

export type MonitoringSourceCheck = {
  id: string;
  label: string;
  agency: string;
  url: string;
  status: "synced" | "failed" | "reference-only";
  provenanceTier: DataFreshnessTier;
  attempts: number;
  httpStatus?: number;
  durationMs: number;
  checkedAt: string;
  note?: string;
  error?: string;
};

export type MgbLandslideBarangayProfile = {
  barangayName: string;
  barangaySlug: string;
  barangayCode: string;
  terrainNote: string;
  susceptibilityNote: string;
};

export type DisasterMonitoringPayload = {
  ok: true;
  checkedAt: string;
  warning: VerifiedWarningAssessment;
  pagasa: PagasaAdvisorySnapshot;
  rainfall: OpenMeteoRainfallSnapshot;
  glofas: GlofasRiverDischargeSnapshot;
  physicalGauge: PhysicalRiverGaugeStatus;
  sourceChecks: MonitoringSourceCheck[];
  mgbUplandGuidance: MgbLandslideBarangayProfile[];
  authoritativeAgencies: {
    id: string;
    name: string;
    role: string;
    url: string;
    provenanceTier: DataFreshnessTier;
  }[];
};

export const PAGASA_MINPRSD_URL = "https://www.pagasa.dost.gov.ph/regional-forecast/minprsd";
export const PAGASA_WEATHER_URL = "https://www.pagasa.dost.gov.ph/weather";
export const PAGASA_FLOOD_URL = "https://www.pagasa.dost.gov.ph/flood";
export const OPEN_METEO_MALAYBALAY_MONITOR_URL =
  `https://api.open-meteo.com/v1/forecast?latitude=${MALAYBALAY_COORDINATES.latitude}&longitude=${MALAYBALAY_COORDINATES.longitude}&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&hourly=precipitation,precipitation_probability&forecast_hours=24&timezone=Asia%2FManila`;
export const OPEN_METEO_GLOFAS_SAWAGA_URL =
  "https://flood-api.open-meteo.com/v1/flood?latitude=8.1528&longitude=125.1312&daily=river_discharge,river_discharge_mean,river_discharge_median,river_discharge_max&past_days=3&forecast_days=7";

/**
 * Upland and mountainous barangays of Malaybalay City along Mount Kitanglad,
 * Mount Capistrano, and the Upper Pulangi / Pantaron Range corridors.
 * Reference-only static guidance pointing residents to official MGB Geohazard & UP NOAH portals.
 */
export const MGB_LANDSLIDE_GUIDANCE_BARANGAYS: MgbLandslideBarangayProfile[] = [
  {
    barangayName: "Busdi",
    barangaySlug: "busdi",
    barangayCode: "1001312003",
    terrainNote: "Upper Pulangi upland & steep ridge corridor",
    susceptibilityNote: "Consult MGB 1:10,000 Geohazard Map during prolonged monsoon or LPA rainfall.",
  },
  {
    barangayName: "Caburacanan",
    barangaySlug: "caburacanan",
    barangayCode: "1001312007",
    terrainNote: "Eastern upland watershed & valley slopes",
    susceptibilityNote: "Monitor road cuts and creek slopes during sustained heavy rain.",
  },
  {
    barangayName: "Dalwangan",
    barangaySlug: "dalwangan",
    barangayCode: "1001312014",
    terrainNote: "Mount Kitanglad northern foothills",
    susceptibilityNote: "Steep agricultural slopes require early evacuation readiness under PAGASA rainfall warnings.",
  },
  {
    barangayName: "Imbayao",
    barangaySlug: "imbayao",
    barangayCode: "1001312017",
    terrainNote: "Kitanglad Range foothills & Kalawaig headwaters",
    susceptibilityNote: "Watch for muddy runoff and slope saturation along feeder roads.",
  },
  {
    barangayName: "Indalasa",
    barangaySlug: "indalasa",
    barangayCode: "1001312018",
    terrainNote: "Pantaron Range eastern highlands",
    susceptibilityNote: "Remote highland slopes; follow BDRRMC & CDRRMO advisories for road accessibility.",
  },
  {
    barangayName: "Kibalabag",
    barangaySlug: "kibalabag",
    barangayCode: "1001312021",
    terrainNote: "Northern highland watershed slopes",
    susceptibilityNote: "Inspect MGB landslide susceptibility overlays for hillside sitios.",
  },
  {
    barangayName: "Kulaman",
    barangaySlug: "kulaman",
    barangayCode: "1001312022",
    terrainNote: "Upper Pulangi canyon & ridge terrain",
    susceptibilityNote: "Steep valley walls and river crossings require heightened vigilance during heavy rain.",
  },
  {
    barangayName: "Manalog",
    barangaySlug: "manalog",
    barangayCode: "1001312032",
    terrainNote: "Northern upland range",
    susceptibilityNote: "Check official MGB geohazard assessment and BDRRMC evacuation routes.",
  },
  {
    barangayName: "Mapayag",
    barangaySlug: "mapayag",
    barangayCode: "1001312034",
    terrainNote: "Mount Kitanglad eastern flank",
    susceptibilityNote: "Mountainous barangay with steep slopes; avoid hillside travel during heavy downpours.",
  },
  {
    barangayName: "Saint Peter",
    barangaySlug: "saint-peter",
    barangayCode: "1001312058",
    terrainNote: "Eastern upland & Pulangi tributaries",
    susceptibilityNote: "Monitor slope stability and river crossings along upland access roads.",
  },
  {
    barangayName: "Silae",
    barangaySlug: "silae",
    barangayCode: "1001312062",
    terrainNote: "Upper Pulangi highland basin",
    susceptibilityNote: "Check MGB geohazard map and CDRRMO updates during continuous rainfall.",
  },
  {
    barangayName: "Zamboanguita",
    barangaySlug: "zamboanguita",
    barangayCode: "1001312067",
    terrainNote: "Eastern mountain boundary & river valleys",
    susceptibilityNote: "Steep terrain; prioritize official PAGASA and CDRRMO advisories.",
  },
];

export const AUTHORITATIVE_DISASTER_AGENCIES: DisasterMonitoringPayload["authoritativeAgencies"] = [
  {
    id: "pagasa-minprsd",
    name: "DOST-PAGASA Mindanao PRSD",
    role: "Official Heavy Rainfall Warnings, Thunderstorm Advisories, and Regional Forecasts for Bukidnon & Northern Mindanao",
    url: PAGASA_MINPRSD_URL,
    provenanceTier: "Live & Auto-Synced",
  },
  {
    id: "pagasa-flood",
    name: "DOST-PAGASA Flood Forecasting & Warning",
    role: "Official General Flood Advisories, river basin bulletins, and hydrological monitoring notices",
    url: PAGASA_FLOOD_URL,
    provenanceTier: "Recently Published Official",
  },
  {
    id: "up-noah",
    name: "UP Resilience Institute — Project NOAH",
    role: "5-Year and 100-Year LiDAR flood hazard maps and landslide susceptibility layers",
    url: "https://noah.up.edu.ph/",
    provenanceTier: "Forecast / Modeled",
  },
  {
    id: "mgb-geohazard",
    name: "DENR-MGB Geohazard Portal",
    role: "Official 1:10,000 rain-induced landslide and flood susceptibility maps for Malaybalay City",
    url: "https://lcp.mgb.gov.ph/",
    provenanceTier: "Forecast / Modeled",
  },
  {
    id: "ndrrmc-ocd",
    name: "NDRRMC / Office of Civil Defense (OCD)",
    role: "National disaster situational reports, emergency advisories, and civil defense directives",
    url: "https://ndrrmc.gov.ph/",
    provenanceTier: "Recently Published Official",
  },
  {
    id: "malaybalay-cdrrmo",
    name: "Malaybalay City DRRMO (CDRRMO)",
    role: "Local emergency operations center, Sawaga River ground monitoring, and evacuation directives",
    url: "https://malaybalaycity.gov.ph/",
    provenanceTier: "Manually Verified",
  },
];

export const SAWAGA_PHYSICAL_GAUGE_STATUS: PhysicalRiverGaugeStatus = {
  available: false,
  stationName: "No verified Sawaga River level station connected",
  waterLevelM: null,
  lastMeasuredAt: null,
  reason:
    "No verified public Sawaga River water-level feed is connected. The last physical observation and station are unknown. Copernicus GloFAS discharge below is modeled forecast guidance, not a measured water level.",
  officialReferenceUrls: [
    { label: "PAGASA Flood Bulletins", url: PAGASA_FLOOD_URL },
    { label: "PAGASA Mindanao PRSD", url: PAGASA_MINPRSD_URL },
    { label: "DOST-ASTI PhilSensors", url: "https://philsensors.asti.dost.gov.ph/" },
    { label: "Malaybalay City Government", url: "https://malaybalaycity.gov.ph/" },
  ],
};

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;/gi, "'")
    .replace(/&deg;/gi, "°");
}

function htmlToCleanLines(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(?:p|div|li|tr|h[1-6])>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

function extractTabPaneContent(html: string, paneId: string): string | null {
  const regex = new RegExp(
    `<div[^>]*id=["']${paneId}["'][^>]*>([\\s\\S]*?)<\\/div>\\s*(?:<div[^>]*class=["'][^"']*tab-pane|<\\/div>)`,
    "i",
  );
  const match = html.match(regex);
  if (!match) return null;
  const cleaned = htmlToCleanLines(match[1]);
  return cleaned.length > 0 ? cleaned : null;
}

/**
 * Parses official PAGASA Mindanao PRSD HTML (`#rainfalls` and `#thunderstorms` panes)
 * and evaluates whether Bukidnon or Malaybalay City is explicitly named in any warning tier.
 */
export function parsePagasaMinprsdHtml(html: string): {
  rainfallWarningTitle: string | null;
  rainfallWarningIssuedAt: string | null;
  rainfallWarningText: string | null;
  thunderstormAdvisoryText: string | null;
  bukidnonSeverity: PagasaBukidnonSeverity;
  matchedTerms: string[];
  regionalActiveWarning: boolean;
} {
  const rainfallText = extractTabPaneContent(html, "rainfalls");
  const thunderstormText = extractTabPaneContent(html, "thunderstorms");

  const lines = rainfallText ? rainfallText.split("\n") : [];
  const hasNoRainfallAdvisory =
    !rainfallText || /no\s+(?:heavy\s+)?rainfall\s+(?:warning|advisory)/i.test(rainfallText);
  const hasNoThunderstormAdvisory =
    !thunderstormText || /no\s+thunderstorm\s+advisory/i.test(thunderstormText);

  const rainfallWarningTitle = !hasNoRainfallAdvisory && lines.length > 0 ? lines[0] : null;
  const issuedLine = lines.find((line) => /issued\s+at/i.test(line)) ?? null;
  const rainfallWarningIssuedAt = issuedLine
    ? issuedLine.replace(/^.*?issued\s+at:?\s*/i, "").trim()
    : null;

  const matchedTerms = new Set<string>();
  let bukidnonSeverity: PagasaBukidnonSeverity = "none";

  // Location-specific matcher: matches Malaybalay directly, OR #Bukidnon ONLY when either
  // province-wide (no parenthesized municipality list) or Malaybalay is listed inside the parentheses.
  const lineTargetsMalaybalay = (text: string): string | null => {
    const direct = text.match(/(?:cityofmalaybalay|malaybalay)/i);
    if (direct) return direct[0];

    const bukidnonWithList = text.match(/#?bukidnon\s*\(([^)]+)\)/i);
    if (bukidnonWithList) {
      const inner = bukidnonWithList[1];
      if (/(?:cityofmalaybalay|malaybalay)/i.test(inner)) {
        return `Bukidnon (${inner.trim()})`;
      }
      // Other Bukidnon municipalities only (e.g., Kitaotao, Quezon, Maramag) — not Malaybalay City
      return null;
    }

    const provinceWide = text.match(/#?bukidnon\b(?!\s*\()/i);
    if (provinceWide) return provinceWide[0];

    return null;
  };

  const updateSeverity = (next: PagasaBukidnonSeverity) => {
    const rank: Record<PagasaBukidnonSeverity, number> = {
      none: 0,
      advisory: 1,
      yellow: 2,
      orange: 3,
      red: 4,
    };
    if (rank[next] > rank[bukidnonSeverity]) {
      bukidnonSeverity = next;
    }
  };

  if (!hasNoRainfallAdvisory && rainfallText) {
    for (const line of lines) {
      const matched = lineTargetsMalaybalay(line);
      if (!matched) continue;
      matchedTerms.add(matched);
      if (/^red\s+warning/i.test(line)) {
        updateSeverity("red");
      } else if (/^orange\s+warning/i.test(line)) {
        updateSeverity("orange");
      } else if (/^yellow\s+warning/i.test(line)) {
        updateSeverity("yellow");
      } else {
        updateSeverity("advisory");
      }
    }
  }

  if (!hasNoThunderstormAdvisory && thunderstormText) {
    const matched = lineTargetsMalaybalay(thunderstormText);
    if (matched) {
      matchedTerms.add(matched);
      updateSeverity("advisory");
    }
  }

  const regionalActiveWarning = !hasNoRainfallAdvisory || !hasNoThunderstormAdvisory;

  return {
    rainfallWarningTitle,
    rainfallWarningIssuedAt,
    rainfallWarningText: rainfallText,
    thunderstormAdvisoryText: thunderstormText,
    bukidnonSeverity,
    matchedTerms: [...matchedTerms],
    regionalActiveWarning,
  };
}

/**
 * Parses official PAGASA daily weather synopsis (`https://www.pagasa.dost.gov.ph/weather`).
 */
export function parsePagasaWeatherSynopsisHtml(html: string): {
  issuedAt: string | null;
  synopsis: string | null;
} {
  const plain = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const issuedMatch = plain.match(/Daily\s+Weather\s+Issued\s+at:\s*([^S]{5,60}?)\s+Synopsis/i);
  const synopsisMatch = plain.match(
    /Synopsis\s+([\s\S]{30,520}?)(?:\s+Forecast\s+Weather\s+Conditions|\s+Place|\s+Metro\s+Manila)/i,
  );

  return {
    issuedAt: issuedMatch ? decodeHtmlEntities(issuedMatch[1]).trim() : null,
    synopsis: synopsisMatch ? decodeHtmlEntities(synopsisMatch[1]).trim() : null,
  };
}

function parsePagasaAdvisoryTime(value: string | null): number | null {
  if (!value) return null;
  const match = value.match(/(\d{1,2}):(\d{2})\s*(AM|PM)\s+(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/i);
  if (!match) return null;
  const month = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"]
    .indexOf(match[5].toLowerCase());
  if (month < 0) return null;
  const hour = Number(match[1]) % 12 + (match[3].toUpperCase() === "PM" ? 12 : 0);
  const minute = Number(match[2]);
  const day = Number(match[4]);
  if (minute > 59 || day < 1 || day > 31) return null;
  const timestamp = Date.UTC(Number(match[6]), month, day, hour - 8, minute);
  const local = new Date(timestamp + 8 * 60 * 60_000);
  return local.getUTCFullYear() === Number(match[6]) &&
    local.getUTCMonth() === month && local.getUTCDate() === day ? timestamp : null;
}

/**
 * Classifies current disaster warning status using strictly verified rules.
 * Never fabricates an active emergency warning or a fake "Normal" when official sources are down.
 */
export function classifyDisasterWarning(
  pagasa: PagasaAdvisorySnapshot,
  rainfall: OpenMeteoRainfallSnapshot,
  _glofas: GlofasRiverDischargeSnapshot,
): VerifiedWarningAssessment {
  void _glofas;
  const nowIso = pagasa.fetchedAt || rainfall.fetchedAt || new Date().toISOString();
  const advisoryIssuedAt = parsePagasaAdvisoryTime(pagasa.rainfallWarningIssuedAt);
  const advisoryFresh = advisoryIssuedAt !== null &&
    Date.parse(nowIso) - advisoryIssuedAt >= -15 * 60_000 &&
    Date.parse(nowIso) - advisoryIssuedAt <= 4 * 60 * 60_000;

  if (pagasa.available && pagasa.bukidnonSeverity !== "none" && !advisoryFresh) {
    return {
      level: "Unavailable",
      headline: "Latest PAGASA advisory needs a current check",
      rationale: "The advisory found on the PAGASA page has no verifiable recent issue time. Check the official bulletin directly before treating it as active.",
      basis: "sources-unavailable",
      triggeringSourceLabel: pagasa.rainfallWarningTitle ?? "DOST-PAGASA Mindanao PRSD",
      triggeringSourceUrl: pagasa.sourceUrl,
      updatedAt: pagasa.rainfallWarningIssuedAt ?? nowIso,
      isOfficialEmergencyWarning: false,
    };
  }

  // 1. Official PAGASA Red Warning for Bukidnon / Malaybalay -> CRITICAL
  if (pagasa.available && pagasa.bukidnonSeverity === "red") {
    return {
      level: "Critical",
      headline: "PAGASA Red Rainfall Warning Affecting Bukidnon / Malaybalay",
      rationale:
        "DOST-PAGASA Mindanao PRSD has issued a Red Rainfall Warning naming Bukidnon/Malaybalay. Serious flooding in low-lying areas along the Sawaga River and landslides in upland barangays are expected. Follow Malaybalay CDRRMO evacuation directives immediately.",
      basis: "official-pagasa-advisory",
      triggeringSourceLabel: pagasa.rainfallWarningTitle ?? "DOST-PAGASA Mindanao PRSD",
      triggeringSourceUrl: pagasa.sourceUrl,
      updatedAt: pagasa.rainfallWarningIssuedAt ?? nowIso,
      isOfficialEmergencyWarning: true,
    };
  }

  // 2. Official PAGASA Orange or Yellow Warning for Bukidnon / Malaybalay -> ALERT
  if (
    pagasa.available &&
    (pagasa.bukidnonSeverity === "orange" || pagasa.bukidnonSeverity === "yellow")
  ) {
    const color = pagasa.bukidnonSeverity === "orange" ? "Orange" : "Yellow";
    return {
      level: "Alert",
      headline: `PAGASA ${color} Rainfall Warning Naming Bukidnon / Malaybalay`,
      rationale: `DOST-PAGASA Mindanao PRSD has issued a ${color} Rainfall Warning affecting Bukidnon/Malaybalay. Flooding is ${color === "Orange" ? "threatening" : "possible"} in low-lying areas and landslides in mountainous barangays. Stay vigilant and monitor CDRRMO instructions.`,
      basis: "official-pagasa-advisory",
      triggeringSourceLabel: pagasa.rainfallWarningTitle ?? "DOST-PAGASA Mindanao PRSD",
      triggeringSourceUrl: pagasa.sourceUrl,
      updatedAt: pagasa.rainfallWarningIssuedAt ?? nowIso,
      isOfficialEmergencyWarning: true,
    };
  }

  // 3. Official PAGASA Thunderstorm or General Rainfall Advisory naming Bukidnon / Malaybalay -> ADVISORY
  if (pagasa.available && pagasa.bukidnonSeverity === "advisory") {
    return {
      level: "Advisory",
      headline: "PAGASA Mindanao Rainfall / Thunderstorm Advisory Mentions Bukidnon",
      rationale:
        "DOST-PAGASA Mindanao PRSD has issued an advisory naming Bukidnon or Malaybalay. Continue monitoring official bulletins and local instructions.",
      basis: "official-pagasa-advisory",
      triggeringSourceLabel: pagasa.rainfallWarningTitle ?? "DOST-PAGASA Mindanao PRSD",
      triggeringSourceUrl: pagasa.sourceUrl,
      updatedAt: pagasa.rainfallWarningIssuedAt ?? nowIso,
      isOfficialEmergencyWarning: true,
    };
  }

  // 4. Official PAGASA feed unavailable -> do NOT fabricate Normal or Active Warning
  if (!pagasa.available) {
    return {
      level: "Unavailable",
      headline: "Official PAGASA Warning Feed Temporarily Unavailable",
      rationale:
        "BetterMC could not reach the live DOST-PAGASA Mindanao PRSD advisory feed. Do not assume normal conditions; check PAGASA and Malaybalay CDRRMO directly for active warnings.",
      basis: "sources-unavailable",
      triggeringSourceLabel: "DOST-PAGASA Mindanao PRSD (Direct Check Required)",
      triggeringSourceUrl: PAGASA_MINPRSD_URL,
      updatedAt: nowIso,
      isOfficialEmergencyWarning: false,
    };
  }

  // 5. PAGASA is online with no warning naming Bukidnon, but modeled rainfall in Malaybalay
  // reaches PAGASA's heavy-rain reference threshold (>= 7.5 mm/hr) or >= 30 mm over 24h
  const currentMm = rainfall.currentPrecipitationMm ?? 0;
  const peakHourlyMm = rainfall.peakHourlyRainfallMm ?? 0;
  const total24hMm = rainfall.next24hTotalRainfallMm ?? 0;
  if (rainfall.available && (currentMm >= 7.5 || peakHourlyMm >= 7.5 || total24hMm >= 30)) {
    return {
      level: "Advisory",
      headline: "Elevated Modeled Rainfall Forecast — Continue Monitoring Official Bulletins",
      rationale: `PAGASA Mindanao PRSD currently lists no active Red/Orange/Yellow warning for Bukidnon, but Open-Meteo forecasts up to ${peakHourlyMm.toFixed(1)} mm/hr (${total24hMm.toFixed(1)} mm over 24h) near Malaybalay. This is model-based guidance, not an official flood warning.`,
      basis: "modeled-rainfall-guidance",
      triggeringSourceLabel: "Open-Meteo Rainfall Model + PAGASA #MINPRSD Check",
      triggeringSourceUrl: PAGASA_MINPRSD_URL,
      updatedAt: rainfall.observedTime ?? nowIso,
      isOfficialEmergencyWarning: false,
    };
  }

  // 6. Official PAGASA checked, no warning for Bukidnon/Malaybalay, rainfall below threshold -> NORMAL
  return {
    level: "Normal",
    headline: "No Active PAGASA Warning for Malaybalay City / Bukidnon",
    rationale: pagasa.regionalActiveWarning
      ? "DOST-PAGASA Mindanao PRSD has an active regional weather advisory for other Mindanao provinces, but Bukidnon and Malaybalay City are not currently listed under a Red, Orange, or Yellow warning."
      : "DOST-PAGASA Mindanao PRSD reports no active heavy rainfall or thunderstorm warning for Bukidnon and Malaybalay City based on the latest automated check.",
    basis: "official-clear-check",
    triggeringSourceLabel: "DOST-PAGASA Mindanao PRSD",
    triggeringSourceUrl: PAGASA_MINPRSD_URL,
    updatedAt: pagasa.rainfallWarningIssuedAt ?? nowIso,
    isOfficialEmergencyWarning: false,
  };
}

export async function fetchDisasterMonitoringSnapshot(options?: {
  timeoutMs?: number;
  maxRetries?: number;
}): Promise<DisasterMonitoringPayload> {
  const timeoutMs = options?.timeoutMs ?? 6500;
  const maxRetries = options?.maxRetries ?? 1;
  const checkedAt = new Date().toISOString();

  const headers = {
    "User-Agent": "BetterMC-DisasterMonitor/1.0 (+https://www.bettermalaybalay.cloud)",
    Accept: "text/html,application/json;q=0.9,*/*;q=0.8",
  };

  const t0 = Date.now();
  const [minprsdRes, weatherRes, openMeteoRes, glofasRes] = await Promise.all([
    (async () => {
      const s = Date.now();
      const res = await fetchWithRetry(PAGASA_MINPRSD_URL, { headers }, { timeoutMs, maxRetries });
      return { res, durationMs: Date.now() - s };
    })(),
    (async () => {
      const s = Date.now();
      const res = await fetchWithRetry(PAGASA_WEATHER_URL, { headers }, { timeoutMs, maxRetries });
      return { res, durationMs: Date.now() - s };
    })(),
    (async () => {
      const s = Date.now();
      const res = await fetchWithRetry(
        OPEN_METEO_MALAYBALAY_MONITOR_URL,
        { headers: { Accept: "application/json" } },
        { timeoutMs, maxRetries },
      );
      return { res, durationMs: Date.now() - s };
    })(),
    (async () => {
      const s = Date.now();
      const res = await fetchWithRetry(
        OPEN_METEO_GLOFAS_SAWAGA_URL,
        { headers: { Accept: "application/json" } },
        { timeoutMs, maxRetries },
      );
      return { res, durationMs: Date.now() - s };
    })(),
  ]);

  const sourceChecks: MonitoringSourceCheck[] = [];

  // 1. Parse PAGASA MINPRSD + Weather Synopsis
  let pagasa: PagasaAdvisorySnapshot = {
    available: false,
    fetchedAt: checkedAt,
    rainfallWarningTitle: null,
    rainfallWarningIssuedAt: null,
    rainfallWarningText: null,
    thunderstormAdvisoryText: null,
    dailySynopsisIssuedAt: null,
    dailySynopsisText: null,
    bukidnonSeverity: "none",
    matchedTerms: [],
    regionalActiveWarning: false,
    sourceLabel: "DOST-PAGASA Mindanao PRSD",
    sourceUrl: PAGASA_MINPRSD_URL,
    weatherSourceUrl: PAGASA_WEATHER_URL,
    floodSourceUrl: PAGASA_FLOOD_URL,
    provenanceTier: "Live & Auto-Synced",
  };

  if (minprsdRes.res.response) {
    try {
      const html = await minprsdRes.res.response.text();
      const parsed = parsePagasaMinprsdHtml(html);
      pagasa = {
        ...pagasa,
        available: true,
        ...parsed,
      };
      sourceChecks.push({
        id: "pagasa-minprsd",
        label: "DOST-PAGASA Mindanao PRSD Advisories",
        agency: "DOST-PAGASA",
        url: PAGASA_MINPRSD_URL,
        status: "synced",
        provenanceTier: "Live & Auto-Synced",
        attempts: minprsdRes.res.attempts,
        httpStatus: minprsdRes.res.httpStatus,
        durationMs: minprsdRes.durationMs,
        checkedAt,
        note: parsed.rainfallWarningTitle ?? "No active heavy rainfall warning",
      });
    } catch (err) {
      pagasa.error = err instanceof Error ? err.message : "Failed to parse PAGASA HTML";
      sourceChecks.push({
        id: "pagasa-minprsd",
        label: "DOST-PAGASA Mindanao PRSD Advisories",
        agency: "DOST-PAGASA",
        url: PAGASA_MINPRSD_URL,
        status: "failed",
        provenanceTier: "Live & Auto-Synced",
        attempts: minprsdRes.res.attempts,
        httpStatus: minprsdRes.res.httpStatus,
        durationMs: minprsdRes.durationMs,
        checkedAt,
        error: pagasa.error,
      });
    }
  } else {
    pagasa.error = minprsdRes.res.error ?? "PAGASA Mindanao PRSD unreachable";
    sourceChecks.push({
      id: "pagasa-minprsd",
      label: "DOST-PAGASA Mindanao PRSD Advisories",
      agency: "DOST-PAGASA",
      url: PAGASA_MINPRSD_URL,
      status: "failed",
      provenanceTier: "Live & Auto-Synced",
      attempts: minprsdRes.res.attempts,
      httpStatus: minprsdRes.res.httpStatus,
      durationMs: minprsdRes.durationMs,
      checkedAt,
      error: pagasa.error,
    });
  }

  if (weatherRes.res.response) {
    try {
      const html = await weatherRes.res.response.text();
      const syn = parsePagasaWeatherSynopsisHtml(html);
      pagasa.dailySynopsisIssuedAt = syn.issuedAt;
      pagasa.dailySynopsisText = syn.synopsis;
      sourceChecks.push({
        id: "pagasa-weather",
        label: "DOST-PAGASA Daily Weather Synopsis",
        agency: "DOST-PAGASA",
        url: PAGASA_WEATHER_URL,
        status: "synced",
        provenanceTier: "Live & Auto-Synced",
        attempts: weatherRes.res.attempts,
        httpStatus: weatherRes.res.httpStatus,
        durationMs: weatherRes.durationMs,
        checkedAt,
        note: syn.issuedAt ? `Issued ${syn.issuedAt}` : "Synced",
      });
    } catch (err) {
      sourceChecks.push({
        id: "pagasa-weather",
        label: "DOST-PAGASA Daily Weather Synopsis",
        agency: "DOST-PAGASA",
        url: PAGASA_WEATHER_URL,
        status: "failed",
        provenanceTier: "Live & Auto-Synced",
        attempts: weatherRes.res.attempts,
        httpStatus: weatherRes.res.httpStatus,
        durationMs: weatherRes.durationMs,
        checkedAt,
        error: err instanceof Error ? err.message : "Failed to parse synopsis",
      });
    }
  } else {
    sourceChecks.push({
      id: "pagasa-weather",
      label: "DOST-PAGASA Daily Weather Synopsis",
      agency: "DOST-PAGASA",
      url: PAGASA_WEATHER_URL,
      status: "failed",
      provenanceTier: "Live & Auto-Synced",
      attempts: weatherRes.res.attempts,
      httpStatus: weatherRes.res.httpStatus,
      durationMs: weatherRes.durationMs,
      checkedAt,
      error: weatherRes.res.error ?? "PAGASA weather page unreachable",
    });
  }

  // 2. Parse Open-Meteo Rainfall Model
  let rainfall: OpenMeteoRainfallSnapshot = {
    available: false,
    fetchedAt: checkedAt,
    observedTime: null,
    currentPrecipitationMm: null,
    next24hTotalRainfallMm: null,
    peakHourlyRainfallMm: null,
    peakRainProbabilityPct: null,
    temperatureC: null,
    relativeHumidityPct: null,
    windSpeedKmh: null,
    sourceLabel: "Open-Meteo Weather & Rainfall Model (Malaybalay City)",
    sourceUrl: "https://open-meteo.com/en/docs",
    provenanceTier: "Forecast / Modeled",
  };

  if (openMeteoRes.res.response) {
    try {
      const json = (await openMeteoRes.res.response.json()) as {
        current?: {
          time?: string;
          precipitation?: number;
          temperature_2m?: number;
          relative_humidity_2m?: number;
          wind_speed_10m?: number;
        };
        hourly?: {
          precipitation?: number[];
          precipitation_probability?: number[];
        };
      };
      const hourlyPrecip = Array.isArray(json.hourly?.precipitation)
        ? json.hourly.precipitation.filter((v): v is number => typeof v === "number")
        : [];
      const hourlyProb = Array.isArray(json.hourly?.precipitation_probability)
        ? json.hourly.precipitation_probability.filter((v): v is number => typeof v === "number")
        : [];
      const total24 = hourlyPrecip.reduce((acc, v) => acc + v, 0);
      const peakHourly = hourlyPrecip.length > 0 ? Math.max(...hourlyPrecip) : 0;
      const peakProb = hourlyProb.length > 0 ? Math.max(...hourlyProb) : null;

      rainfall = {
        ...rainfall,
        available: Boolean(json.current),
        observedTime: json.current?.time ?? null,
        currentPrecipitationMm:
          typeof json.current?.precipitation === "number" ? json.current.precipitation : null,
        next24hTotalRainfallMm: Number(total24.toFixed(2)),
        peakHourlyRainfallMm: Number(peakHourly.toFixed(2)),
        peakRainProbabilityPct: peakProb,
        temperatureC:
          typeof json.current?.temperature_2m === "number" ? json.current.temperature_2m : null,
        relativeHumidityPct:
          typeof json.current?.relative_humidity_2m === "number"
            ? json.current.relative_humidity_2m
            : null,
        windSpeedKmh:
          typeof json.current?.wind_speed_10m === "number" ? json.current.wind_speed_10m : null,
      };
      sourceChecks.push({
        id: "open-meteo-rainfall",
        label: "Open-Meteo Hourly Rainfall & Weather Model",
        agency: "Open-Meteo",
        url: "https://open-meteo.com/en/docs",
        status: "synced",
        provenanceTier: "Forecast / Modeled",
        attempts: openMeteoRes.res.attempts,
        httpStatus: openMeteoRes.res.httpStatus,
        durationMs: openMeteoRes.durationMs,
        checkedAt,
        note: `Model run ${json.current?.time ?? "latest"}`,
      });
    } catch (err) {
      rainfall.error = err instanceof Error ? err.message : "Failed to parse rainfall model";
      sourceChecks.push({
        id: "open-meteo-rainfall",
        label: "Open-Meteo Hourly Rainfall & Weather Model",
        agency: "Open-Meteo",
        url: "https://open-meteo.com/en/docs",
        status: "failed",
        provenanceTier: "Forecast / Modeled",
        attempts: openMeteoRes.res.attempts,
        httpStatus: openMeteoRes.res.httpStatus,
        durationMs: openMeteoRes.durationMs,
        checkedAt,
        error: rainfall.error,
      });
    }
  } else {
    rainfall.error = openMeteoRes.res.error ?? "Open-Meteo unreachable";
    sourceChecks.push({
      id: "open-meteo-rainfall",
      label: "Open-Meteo Hourly Rainfall & Weather Model",
      agency: "Open-Meteo",
      url: "https://open-meteo.com/en/docs",
      status: "failed",
      provenanceTier: "Forecast / Modeled",
      attempts: openMeteoRes.res.attempts,
      httpStatus: openMeteoRes.res.httpStatus,
      durationMs: openMeteoRes.durationMs,
      checkedAt,
      error: rainfall.error,
    });
  }

  // 3. Parse Copernicus GloFAS River Discharge Model (Sawaga River grid cell)
  let glofas: GlofasRiverDischargeSnapshot = {
    available: false,
    fetchedAt: checkedAt,
    gridLatitude: null,
    gridLongitude: null,
    elevationM: null,
    todayDate: null,
    todayDischargeM3s: null,
    todayMeanM3s: null,
    todayMaxM3s: null,
    peak7DayDischargeM3s: null,
    peak7DayDate: null,
    dailySeries: [],
    isLivePhysicalGauge: false,
    sourceLabel: "Copernicus GloFAS v4 River Discharge Model (via Open-Meteo Flood API)",
    sourceUrl: "https://open-meteo.com/en/docs/flood-api",
    provenanceTier: "Forecast / Modeled",
    disclaimer:
      "Modeled daily hydrological discharge for the Sawaga River grid cell (~5 km resolution). This is a forecast model, NOT a live physical river-level sensor.",
  };

  if (glofasRes.res.response) {
    try {
      const json = (await glofasRes.res.response.json()) as {
        latitude?: number;
        longitude?: number;
        elevation?: number;
        daily?: {
          time?: string[];
          river_discharge?: (number | null)[];
          river_discharge_mean?: (number | null)[];
          river_discharge_median?: (number | null)[];
          river_discharge_max?: (number | null)[];
        };
      };
      const times = Array.isArray(json.daily?.time) ? json.daily.time : [];
      const series: GlofasDailyPoint[] = times.map((date, i) => ({
        date,
        dischargeM3s:
          typeof json.daily?.river_discharge?.[i] === "number"
            ? json.daily.river_discharge[i]
            : null,
        meanM3s:
          typeof json.daily?.river_discharge_mean?.[i] === "number"
            ? json.daily.river_discharge_mean[i]
            : null,
        medianM3s:
          typeof json.daily?.river_discharge_median?.[i] === "number"
            ? json.daily.river_discharge_median[i]
            : null,
        maxM3s:
          typeof json.daily?.river_discharge_max?.[i] === "number"
            ? json.daily.river_discharge_max[i]
            : null,
      }));
      const todayManila = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Manila",
      }).format(new Date());
      const todayPoint = series.find((pt) => pt.date === todayManila) ?? series[series.length - 1];
      const forwardPoints = series.filter((pt) => pt.date >= todayManila && pt.dischargeM3s !== null);
      let peakPt: GlofasDailyPoint | null = null;
      for (const pt of forwardPoints) {
        if (
          pt.dischargeM3s !== null &&
          (peakPt === null || (peakPt.dischargeM3s ?? -1) < pt.dischargeM3s)
        ) {
          peakPt = pt;
        }
      }

      glofas = {
        ...glofas,
        available: series.length > 0,
        gridLatitude: typeof json.latitude === "number" ? json.latitude : null,
        gridLongitude: typeof json.longitude === "number" ? json.longitude : null,
        elevationM: typeof json.elevation === "number" ? json.elevation : null,
        todayDate: todayPoint?.date ?? null,
        todayDischargeM3s: todayPoint?.dischargeM3s ?? null,
        todayMeanM3s: todayPoint?.meanM3s ?? null,
        todayMaxM3s: todayPoint?.maxM3s ?? null,
        peak7DayDischargeM3s: peakPt?.dischargeM3s ?? null,
        peak7DayDate: peakPt?.date ?? null,
        dailySeries: series,
      };
      sourceChecks.push({
        id: "open-meteo-glofas",
        label: "Copernicus GloFAS Sawaga River Discharge Model",
        agency: "ECMWF / Copernicus GloFAS",
        url: "https://open-meteo.com/en/docs/flood-api",
        status: "synced",
        provenanceTier: "Forecast / Modeled",
        attempts: glofasRes.res.attempts,
        httpStatus: glofasRes.res.httpStatus,
        durationMs: glofasRes.durationMs,
        checkedAt,
        note:
          todayPoint?.dischargeM3s !== null && todayPoint?.dischargeM3s !== undefined
            ? `Modeled ${todayPoint.dischargeM3s.toFixed(2)} m³/s (grid ${json.latitude?.toFixed(3)}, ${json.longitude?.toFixed(3)})`
            : "Synced",
      });
    } catch (err) {
      glofas.error = err instanceof Error ? err.message : "Failed to parse GloFAS model";
      sourceChecks.push({
        id: "open-meteo-glofas",
        label: "Copernicus GloFAS Sawaga River Discharge Model",
        agency: "ECMWF / Copernicus GloFAS",
        url: "https://open-meteo.com/en/docs/flood-api",
        status: "failed",
        provenanceTier: "Forecast / Modeled",
        attempts: glofasRes.res.attempts,
        httpStatus: glofasRes.res.httpStatus,
        durationMs: glofasRes.durationMs,
        checkedAt,
        error: glofas.error,
      });
    }
  } else {
    glofas.error = glofasRes.res.error ?? "Open-Meteo Flood API unreachable";
    sourceChecks.push({
      id: "open-meteo-glofas",
      label: "Copernicus GloFAS Sawaga River Discharge Model",
      agency: "ECMWF / Copernicus GloFAS",
      url: "https://open-meteo.com/en/docs/flood-api",
      status: "failed",
      provenanceTier: "Forecast / Modeled",
      attempts: glofasRes.res.attempts,
      httpStatus: glofasRes.res.httpStatus,
      durationMs: glofasRes.durationMs,
      checkedAt,
      error: glofas.error,
    });
  }

  // Reference-only authoritative agencies (static hazard maps & protected portals)
  sourceChecks.push(
    {
      id: "up-noah-static",
      label: "UP Project NOAH 5-Yr & 100-Yr Flood Hazard GeoJSON",
      agency: "UP Resilience Institute",
      url: "https://noah.up.edu.ph/",
      status: "reference-only",
      provenanceTier: "Forecast / Modeled",
      attempts: 0,
      durationMs: 0,
      checkedAt,
      note: "Static LiDAR flood hazard overlays hosted in BetterMC /data/",
    },
    {
      id: "mgb-geohazard",
      label: "DENR-MGB Landslide & Geohazard Reference",
      agency: "DENR-MGB",
      url: "https://lcp.mgb.gov.ph/",
      status: "reference-only",
      provenanceTier: "Forecast / Modeled",
      attempts: 0,
      durationMs: 0,
      checkedAt,
      note: "Direct reference portal for 1:10,000 landslide susceptibility maps",
    },
    {
      id: "ndrrmc-ocd",
      label: "NDRRMC / OCD Situational Reports",
      agency: "NDRRMC / OCD",
      url: "https://ndrrmc.gov.ph/",
      status: "reference-only",
      provenanceTier: "Recently Published Official",
      attempts: 0,
      durationMs: Date.now() - t0,
      checkedAt,
      note: "Direct official portal link (automated scraping blocked by upstream protection)",
    },
  );

  const warning = classifyDisasterWarning(pagasa, rainfall, glofas);

  return {
    ok: true,
    checkedAt,
    warning,
    pagasa,
    rainfall,
    glofas,
    physicalGauge: SAWAGA_PHYSICAL_GAUGE_STATUS,
    sourceChecks,
    mgbUplandGuidance: MGB_LANDSLIDE_GUIDANCE_BARANGAYS,
    authoritativeAgencies: AUTHORITATIVE_DISASTER_AGENCIES,
  };
}
