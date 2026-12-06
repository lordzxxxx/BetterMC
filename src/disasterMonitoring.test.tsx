import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import disasterMonitoringHandler from "../api/disaster-monitoring";
import weatherHandler from "../api/weather";
import CitywideWeatherBulletin from "./components/CitywideWeatherBulletin";
import DisasterMonitoringPage from "./components/DisasterMonitoringPage";
import {
  classifyDisasterWarning,
  getPagasaLocalWeatherContext,
  parsePagasaMinprsdHtml,
  parsePagasaWeatherSynopsisHtml,
  type GlofasRiverDischargeSnapshot,
  type OpenMeteoRainfallSnapshot,
  type PagasaAdvisorySnapshot,
} from "./disasterMonitoring";
import {
  fetchWithRetry,
  mergeAnnouncementsWithLive,
  mergeRecordingsWithLive,
  normalizeBroadcastStatus,
} from "./liveSync";
import { civicRecordings } from "./civicRecordings";
import { newsletterUpdates } from "./publicInformation";

const basePagasa: PagasaAdvisorySnapshot = {
  available: true,
  fetchedAt: "2026-12-04T05:00:00.000Z",
  rainfallWarningTitle: null,
  rainfallWarningIssuedAt: "11:00 AM 04 December 2026",
  rainfallWarningText: null,
  thunderstormAdvisoryText: "As of today, there is no Thunderstorm Advisory Issued.",
  dailySynopsisIssuedAt: "4:00 AM, 04 December 2026",
  dailySynopsisText: "LPA affecting parts of Mindanao.",
  bukidnonSeverity: "none",
  matchedTerms: [],
  regionalActiveWarning: false,
  sourceLabel: "DOST-PAGASA Mindanao PRSD",
  sourceUrl: "https://www.pagasa.dost.gov.ph/regional-forecast/minprsd",
  weatherSourceUrl: "https://www.pagasa.dost.gov.ph/weather",
  floodSourceUrl: "https://www.pagasa.dost.gov.ph/flood",
  provenanceTier: "Live & Auto-Synced",
};

const baseRainfall: OpenMeteoRainfallSnapshot = {
  available: true,
  fetchedAt: "2026-12-04T05:00:00.000Z",
  observedTime: "2026-12-04T13:00",
  currentPrecipitationMm: 0.2,
  next24hTotalRainfallMm: 4.5,
  peakHourlyRainfallMm: 1.5,
  peakRainProbabilityPct: 45,
  temperatureC: 25,
  relativeHumidityPct: 82,
  windSpeedKmh: 8,
  sourceLabel: "Open-Meteo",
  sourceUrl: "https://open-meteo.com/en/docs",
  provenanceTier: "Forecast / Modeled",
};

const baseGlofas: GlofasRiverDischargeSnapshot = {
  available: true,
  fetchedAt: "2026-12-04T05:00:00.000Z",
  gridLatitude: 8.175,
  gridLongitude: 125.125,
  elevationM: 616,
  todayDate: "2026-12-04",
  todayDischargeM3s: 5.65,
  todayMeanM3s: 3.01,
  todayMaxM3s: 11.5,
  peak7DayDischargeM3s: 10.89,
  peak7DayDate: "2026-12-05",
  dailySeries: [],
  isLivePhysicalGauge: false,
  sourceLabel: "Copernicus GloFAS",
  sourceUrl: "https://open-meteo.com/en/docs/flood-api",
  provenanceTier: "Forecast / Modeled",
  disclaimer: "Model guidance only",
};

describe("Disaster Monitoring, PAGASA Parser, Warning Engine & Sync Enhancements", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    cleanup();
  });

  it("keeps PAGASA relevance specific to Malaybalay when only Bukidnon is matched", () => {
    const provinceOnly = getPagasaLocalWeatherContext({
      bukidnonSeverity: "advisory",
      matchedTerms: ["#Bukidnon"],
      regionalActiveWarning: true,
    });
    expect(provinceOnly.statusLabel).toBe("Advisory · Bukidnon named");
    expect(provinceOnly.headline).toBe("Bukidnon is named in a PAGASA regional advisory");
    expect(provinceOnly.detail).toContain("no separate Malaybalay City impact details");

    const cityNamed = getPagasaLocalWeatherContext({
      bukidnonSeverity: "orange",
      matchedTerms: ["Bukidnon (CityOfMalaybalay, Impasugong)"],
      regionalActiveWarning: true,
    });
    expect(cityNamed.statusLabel).toBe("Orange warning · Malaybalay");
    expect(cityNamed.headline).toBe("Orange rainfall warning names Malaybalay City");
    expect(cityNamed.tone).toBe("orange");

    const otherAreasOnly = getPagasaLocalWeatherContext({
      bukidnonSeverity: "none",
      matchedTerms: [],
      regionalActiveWarning: true,
    });
    expect(otherAreasOnly.statusLabel).toBe("Regional bulletin · no Malaybalay match");
    expect(otherAreasOnly.detail).not.toContain("no Bukidnon match");
  });

  it("shows a short city-first PAGASA summary instead of the full regional province list", async () => {
    const provinceList = "Rainfall Advisory #MINPRSD. #MisamisOriental, #Bukidnon, #SurigaoDelNorte and many other locations.";
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({
      ok: true,
      checkedAt: "2026-12-06T03:08:21.268Z",
      pagasa: {
        ...basePagasa,
        rainfallWarningTitle: "Rainfall Advisory No. 5 #MINPRSD",
        rainfallWarningIssuedAt: "11:00 AM 06 December 2026",
        rainfallWarningText: provinceList,
        matchedTerms: ["#Bukidnon"],
        bukidnonSeverity: "advisory",
        regionalActiveWarning: true,
      },
    }), { status: 200, headers: { "Content-Type": "application/json" } }));

    render(<CitywideWeatherBulletin />);

    expect(await screen.findByText("Bukidnon is named in a PAGASA regional advisory")).toBeInTheDocument();
    expect(screen.getByText("Rainfall Advisory No. 5 #MINPRSD")).toBeInTheDocument();
    expect(screen.getByText("LPA affecting parts of Mindanao.")).toBeInTheDocument();
    expect(screen.queryByText(/#MisamisOriental|#SurigaoDelNorte/)).not.toBeInTheDocument();
    expect(screen.queryByText(provinceList)).not.toBeInTheDocument();
  });

  it("does not present cached bulletin content as current when the PAGASA feed is unavailable", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({
      ok: true,
      checkedAt: "2026-12-06T03:08:21.268Z",
      pagasa: {
        ...basePagasa,
        available: false,
        rainfallWarningTitle: "Previously cached warning title",
        rainfallWarningText: "Previously cached regional text",
      },
    }), { status: 200, headers: { "Content-Type": "application/json" } }));

    render(<CitywideWeatherBulletin />);

    expect(await screen.findByText("Current PAGASA status is unavailable")).toBeInTheDocument();
    expect(screen.queryByText("Previously cached warning title")).not.toBeInTheDocument();
    expect(screen.getByText(/no current synopsis is shown/i)).toBeInTheDocument();
  });

  it("parses PAGASA MINPRSD HTML and detects Bukidnon/Malaybalay warning severity accurately", () => {
    const htmlOtherProvinces = `
      <div class="tab-content">
        <div id="rainfalls" class="tab-pane fade in active">
          <div>Heavy Rainfall Warning No. 8 #MINPRSD<br />
          Issued at 11:00 AM 04 December 2026<br />
          Orange Warning: #SurigaoDelSur(Lianga, Tandag)<br />
          Yellow Warning: #DinagatIslands</div>
        </div>
        <div id="thunderstorms" class="tab-pane fade in">
          <div>As of today, there is no Thunderstorm Advisory Issued.</div>
        </div>
      </div>
    `;
    const parsedOther = parsePagasaMinprsdHtml(htmlOtherProvinces);
    expect(parsedOther.rainfallWarningTitle).toContain("Heavy Rainfall Warning No. 8");
    expect(parsedOther.rainfallWarningIssuedAt).toBe("11:00 AM 04 December 2026");
    expect(parsedOther.bukidnonSeverity).toBe("none");
    expect(parsedOther.regionalActiveWarning).toBe(true);

    const htmlOtherBukidnonMunicipalities = `
      <div class="tab-content">
        <div id="rainfalls" class="tab-pane fade in active">
          <div>Rainfall Advisory No. 2 #MINPRSD<br />
          Issued at 08:00 PM 04 December 2026<br />
          Light to Moderate rains are expected over #Bukidnon(Kitaotao, Quezon, DonCarlos, Maramag).</div>
        </div>
        <div id="thunderstorms" class="tab-pane fade in">
          <div>As of today, there is no Thunderstorm Advisory Issued.</div>
        </div>
      </div>
    `;
    const parsedOtherBukidnon = parsePagasaMinprsdHtml(htmlOtherBukidnonMunicipalities);
    expect(parsedOtherBukidnon.bukidnonSeverity).toBe("none");
    expect(parsedOtherBukidnon.matchedTerms).toHaveLength(0);

    const htmlBukidnonOrange = `
      <div class="tab-content">
        <div id="rainfalls" class="tab-pane fade in active">
          <div>Heavy Rainfall Warning No. 12 #MINPRSD<br />
          Issued at 02:00 PM 04 December 2026<br />
          Orange Warning: #Bukidnon(CityOfMalaybalay, Impasugong)</div>
        </div>
        <div id="thunderstorms" class="tab-pane fade in">
          <div>As of today, there is no Thunderstorm Advisory Issued.</div>
        </div>
      </div>
    `;
    const parsedOrange = parsePagasaMinprsdHtml(htmlBukidnonOrange);
    expect(parsedOrange.bukidnonSeverity).toBe("orange");
    expect(parsedOrange.matchedTerms.length).toBeGreaterThan(0);

    const htmlBukidnonRed = htmlBukidnonOrange.replace("Orange Warning:", "Red Warning:");
    expect(parsePagasaMinprsdHtml(htmlBukidnonRed).bukidnonSeverity).toBe("red");
  });

  it("parses PAGASA Daily Weather Synopsis HTML", () => {
    const html = `<html><body>Daily Weather Issued at: 4:00 AM, 04 December 2026 Synopsis At 3:00 AM today, the Low Pressure Area (LPA) was estimated over Zamboanga del Norte affecting Mindanao. Forecast Weather Conditions</body></html>`;
    const syn = parsePagasaWeatherSynopsisHtml(html);
    expect(syn.issuedAt).toBe("4:00 AM, 04 December 2026");
    expect(syn.synopsis).toContain("Low Pressure Area");
  });

  it("classifies Normal, Advisory, Alert, Critical, and Unavailable without fabricating warnings", () => {
    expect(classifyDisasterWarning(basePagasa, baseRainfall, baseGlofas).level).toBe("Normal");

    const critical = classifyDisasterWarning(
      { ...basePagasa, bukidnonSeverity: "red", matchedTerms: ["#Bukidnon"] },
      baseRainfall,
      baseGlofas,
    );
    expect(critical.level).toBe("Critical");
    expect(critical.isOfficialEmergencyWarning).toBe(true);

    const alert = classifyDisasterWarning(
      { ...basePagasa, bukidnonSeverity: "orange", matchedTerms: ["#Bukidnon"] },
      baseRainfall,
      baseGlofas,
    );
    expect(alert.level).toBe("Alert");
    expect(alert.isOfficialEmergencyWarning).toBe(true);

    const modeledAdvisory = classifyDisasterWarning(
      basePagasa,
      { ...baseRainfall, peakHourlyRainfallMm: 9.2 },
      baseGlofas,
    );
    expect(modeledAdvisory.level).toBe("Advisory");
    expect(modeledAdvisory.isOfficialEmergencyWarning).toBe(false);

    const unavailable = classifyDisasterWarning(
      { ...basePagasa, available: false, error: "Upstream timeout" },
      baseRainfall,
      baseGlofas,
    );
    expect(unavailable.level).toBe("Unavailable");
    expect(unavailable.isOfficialEmergencyWarning).toBe(false);

    const staleOfficial = classifyDisasterWarning(
      { ...basePagasa, fetchedAt: "2026-12-04T12:00:00.000Z", rainfallWarningIssuedAt: "11:00 AM 04 December 2026", bukidnonSeverity: "orange" },
      baseRainfall,
      baseGlofas,
    );
    expect(staleOfficial.level).toBe("Unavailable");
    expect(staleOfficial.isOfficialEmergencyWarning).toBe(false);
  });

  it("rejects non-GET requests on /api/disaster-monitoring and /api/weather with 405", async () => {
    const res = await disasterMonitoringHandler(
      new Request("https://www.bettermalaybalay.cloud/api/disaster-monitoring", {
        method: "POST",
      }),
    );
    expect(res.status).toBe(405);

    const weatherRes = await weatherHandler(
      new Request("https://www.bettermalaybalay.cloud/api/weather", {
        method: "POST",
      }),
    );
    expect(weatherRes.status).toBe(405);
  });

  it("normalizes livestream broadcast statuses and retries transient HTTP 503 errors", async () => {
    expect(normalizeBroadcastStatus("LIVE")).toBe("live");
    expect(normalizeBroadcastStatus("SCHEDULED_LIVE")).toBe("scheduled");
    expect(normalizeBroadcastStatus("VOD")).toBe("completed");
    expect(normalizeBroadcastStatus(undefined, "HAPPENING NOW: 72nd Regular Session")).toBe("live");

    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        calls += 1;
        if (calls === 1) return new Response("Service Unavailable", { status: 503 });
        return new Response("OK", { status: 200 });
      }),
    );
    const retryRes = await fetchWithRetry(
      "https://example.test/feed",
      {},
      { maxRetries: 1, retryDelayMs: 1 },
    );
    expect(retryRes.attempts).toBe(2);
    expect(retryRes.httpStatus).toBe(200);
    expect(retryRes.response).not.toBeNull();
  });

  it("updates existing announcements and recordings in place when upstream metadata changes without duplicating", () => {
    const targetCard = newsletterUpdates[0];
    const updatedCard = {
      ...targetCard,
      title: `${targetCard.title} (Amended)`,
    };
    const newsRes = mergeAnnouncementsWithLive(newsletterUpdates, [updatedCard]);
    expect(newsRes.addedCount).toBe(0);
    expect(newsRes.updatedCount).toBe(1);
    expect(newsRes.merged.filter((c) => c.id === targetCard.id)).toHaveLength(1);
    expect(newsRes.merged.find((c) => c.id === targetCard.id)?.title).toContain("(Amended)");

    const targetRec = civicRecordings[0];
    const updatedRec = {
      ...targetRec,
      broadcastStatus: "completed" as const,
      duration: "2:45:00",
    };
    const recRes = mergeRecordingsWithLive(civicRecordings, [updatedRec]);
    expect(recRes.addedCount).toBe(0);
    expect(recRes.updatedCount).toBe(1);
    expect(recRes.merged.filter((r) => r.id === targetRec.id)).toHaveLength(1);
  });

  it("renders redesigned DisasterMonitoringPage without the removed 911 advisory banner card", async () => {
    const mockWeather = {
      timezone: "Asia/Manila",
      current: {
        time: "2026-12-04T21:15",
        temperature_2m: 22.5,
        apparent_temperature: 24.0,
        relative_humidity_2m: 91,
        precipitation: 0,
        weather_code: 3,
        wind_speed_10m: 6.4,
      },
      current_units: {
        temperature_2m: "°C",
        apparent_temperature: "°C",
        relative_humidity_2m: "%",
        precipitation: "mm",
        wind_speed_10m: "km/h",
      },
      hourly: {
        time: Array.from({ length: 24 }, (_, idx) => `2026-12-04T${String(idx).padStart(2, "0")}:00`),
        temperature_2m: Array.from({ length: 24 }, () => 23),
        apparent_temperature: Array.from({ length: 24 }, () => 24),
        relative_humidity_2m: Array.from({ length: 24 }, () => 85),
        precipitation: Array.from({ length: 24 }, () => 0.1),
        precipitation_probability: Array.from({ length: 24 }, () => 30),
        weather_code: Array.from({ length: 24 }, () => 2),
        wind_speed_10m: Array.from({ length: 24 }, () => 7),
      },
      hourly_units: {
        temperature_2m: "°C",
        apparent_temperature: "°C",
        relative_humidity_2m: "%",
        precipitation: "mm",
        precipitation_probability: "%",
        wind_speed_10m: "km/h",
      },
      daily: {
        time: ["2026-12-04", "2026-12-05", "2026-12-06"],
        weather_code: [2, 61, 3],
        temperature_2m_max: [29, 27, 28],
        temperature_2m_min: [20, 19, 20],
        precipitation_sum: [1.2, 8.4, 2.0],
        precipitation_probability_max: [40, 80, 50],
        wind_speed_10m_max: [12, 15, 10],
      },
    };

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("open-meteo.com") || url.includes("/api/weather")) {
          return new Response(JSON.stringify(mockWeather), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (url.includes("/api/disaster-monitoring")) {
          return new Response(
            JSON.stringify({
              ok: true,
              checkedAt: "2026-12-04T05:15:00.000Z",
              warning: classifyDisasterWarning(basePagasa, baseRainfall, baseGlofas),
              pagasa: basePagasa,
              rainfall: baseRainfall,
              glofas: baseGlofas,
              physicalGauge: {
                available: false,
                stationName: "Sawaga River",
                waterLevelM: null,
                lastMeasuredAt: null,
                reason: "Live physical river-level sensor telemetry for the Sawaga River is currently unavailable via public API.",
                officialReferenceUrls: [],
              },
              sourceChecks: [
                {
                  id: "pagasa-minprsd",
                  label: "DOST-PAGASA Mindanao PRSD Advisories",
                  agency: "DOST-PAGASA",
                  url: "https://www.pagasa.dost.gov.ph/regional-forecast/minprsd",
                  status: "synced",
                  provenanceTier: "Live & Auto-Synced",
                  attempts: 1,
                  durationMs: 210,
                  checkedAt: "2026-12-04T05:15:00.000Z",
                },
              ],
              mgbUplandGuidance: [
                {
                  barangayName: "Busdi",
                  barangaySlug: "busdi",
                  barangayCode: "1001312003",
                  terrainNote: "Upper Pulangi upland",
                  susceptibilityNote: "Check MGB 1:10,000 Geohazard Map.",
                },
              ],
              authoritativeAgencies: [
                {
                  id: "pagasa-minprsd",
                  name: "DOST-PAGASA Mindanao PRSD",
                  role: "Official rainfall warnings",
                  url: "https://www.pagasa.dost.gov.ph/regional-forecast/minprsd",
                  provenanceTier: "Live & Auto-Synced",
                },
              ],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({
            ok: true,
            syncedAt: "2026-12-04T05:15:00.000Z",
            lastSuccessfulSyncAt: "2026-12-04T05:15:00.000Z",
            checkedSourcesCount: 19,
            succeededSourcesCount: 19,
            failedSourcesCount: 0,
            sourceLogs: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }),
    );

    render(
      <MemoryRouter>
        <DisasterMonitoringPage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(/No active warning matched to Malaybalay City/i),
      ).toBeInTheDocument();
    });

    expect(screen.queryByText(/PAGASA Mindanao Rainfall \/ Thunderstorm Advisory Mentions Bukidnon/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Next 24 Hours \(3-Hour Intervals\)/i)).toBeInTheDocument();
    expect(screen.getByText(/7-Day Forecast/i)).toBeInTheDocument();
    expect(screen.getByText(/Sawaga River Corridor Barangays/i)).toBeInTheDocument();
    expect(screen.getByText(/Upland & Landslide-Prone Barangays/i)).toBeInTheDocument();
  });
});
