import {
  AUTHORITATIVE_DISASTER_AGENCIES,
  classifyDisasterWarning,
  fetchDisasterMonitoringSnapshot,
  MGB_LANDSLIDE_GUIDANCE_BARANGAYS,
  PAGASA_FLOOD_URL,
  PAGASA_MINPRSD_URL,
  PAGASA_WEATHER_URL,
  SAWAGA_PHYSICAL_GAUGE_STATUS,
  type DisasterMonitoringPayload,
} from "../src/disasterMonitoring";

export const config = {
  runtime: "edge",
};

function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=180, stale-while-revalidate=900",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
      ...extraHeaders,
    },
  });
}

export async function GET(): Promise<Response> {
  try {
    const payload = await fetchDisasterMonitoringSnapshot({
      timeoutMs: 6000,
      maxRetries: 1,
    });
    return jsonResponse(payload, 200);
  } catch (err) {
    const now = new Date().toISOString();
    const errorMsg =
      err instanceof Error ? err.message : "Disaster monitoring upstream unavailable";
    const pagasa = {
      available: false,
      fetchedAt: now,
      rainfallWarningTitle: null,
      rainfallWarningIssuedAt: null,
      rainfallWarningText: null,
      thunderstormAdvisoryText: null,
      dailySynopsisIssuedAt: null,
      dailySynopsisText: null,
      bukidnonSeverity: "none" as const,
      matchedTerms: [],
      regionalActiveWarning: false,
      sourceLabel: "DOST-PAGASA Mindanao PRSD",
      sourceUrl: PAGASA_MINPRSD_URL,
      weatherSourceUrl: PAGASA_WEATHER_URL,
      floodSourceUrl: PAGASA_FLOOD_URL,
      provenanceTier: "Live & Auto-Synced" as const,
      error: errorMsg,
    };
    const rainfall = {
      available: false,
      fetchedAt: now,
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
      provenanceTier: "Forecast / Modeled" as const,
      error: errorMsg,
    };
    const glofas = {
      available: false,
      fetchedAt: now,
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
      isLivePhysicalGauge: false as const,
      sourceLabel: "Copernicus GloFAS v4 River Discharge Model (via Open-Meteo Flood API)",
      sourceUrl: "https://open-meteo.com/en/docs/flood-api",
      provenanceTier: "Forecast / Modeled" as const,
      disclaimer:
        "Modeled daily hydrological discharge for the Sawaga River grid cell. Not a live physical river-level sensor.",
      error: errorMsg,
    };

    const fallback: DisasterMonitoringPayload = {
      ok: true,
      checkedAt: now,
      warning: classifyDisasterWarning(pagasa, rainfall, glofas),
      pagasa,
      rainfall,
      glofas,
      physicalGauge: SAWAGA_PHYSICAL_GAUGE_STATUS,
      sourceChecks: [],
      mgbUplandGuidance: MGB_LANDSLIDE_GUIDANCE_BARANGAYS,
      authoritativeAgencies: AUTHORITATIVE_DISASTER_AGENCIES,
    };
    return jsonResponse(fallback, 200);
  }
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method === "GET") {
    return GET();
  }
  return jsonResponse(
    { ok: false, error: "Method not allowed. Use GET for disaster monitoring." },
    405,
    { Allow: "GET" },
  );
}
