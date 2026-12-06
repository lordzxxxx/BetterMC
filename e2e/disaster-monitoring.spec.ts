import { expect, test } from "@playwright/test";

test.describe("Disaster Monitoring & Project NOAH Citywide Integration", () => {
  test("shared weather bulletin prioritizes Malaybalay and keeps regional text concise", async ({ page }) => {
    await page.route("**/api/disaster-monitoring", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          checkedAt: "2026-12-06T03:08:21.268Z",
          pagasa: {
            available: true,
            rainfallWarningTitle: "Rainfall Advisory No. 5 #MINPRSD",
            rainfallWarningIssuedAt: "11:00 AM 06 December 2026",
            rainfallWarningText: "#MisamisOriental, #Bukidnon, #SurigaoDelNorte and many other Mindanao locations.",
            dailySynopsisIssuedAt: "4:00 AM, 06 December 2026",
            dailySynopsisText: "Easterlies affecting the country.",
            bukidnonSeverity: "advisory",
            matchedTerms: ["#Bukidnon"],
            regionalActiveWarning: true,
            sourceLabel: "DOST-PAGASA Mindanao PRSD",
            sourceUrl: "https://www.pagasa.dost.gov.ph/regional-forecast/minprsd",
          },
        }),
      });
    });

    await page.goto("/");
    const weatherCard = page.locator(".citywide-weather-card");
    await expect(page.getByRole("heading", { name: /Weather update for Malaybalay City/i })).toBeVisible();
    await expect(weatherCard.locator(".citywide-weather-local-summary")).toContainText("Bukidnon is named in a PAGASA regional advisory");
    await expect(weatherCard.locator(".citywide-weather-local-summary")).toContainText("no separate Malaybalay City impact details");
    await expect(weatherCard.locator(".citywide-weather-regional-context")).toContainText("Rainfall Advisory No. 5 #MINPRSD");
    await expect(weatherCard).not.toContainText(/#MisamisOriental|#SurigaoDelNorte/);
    const cardMetrics = await weatherCard.evaluate((element) => ({
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
    }));
    expect(cardMetrics.scrollWidth).toBeLessThanOrEqual(cardMetrics.clientWidth + 1);
  });

  test("renders /disaster-monitoring with expanded Project NOAH map, Sawaga River honesty, and barangay links", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.route("**/api/disaster-monitoring", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          checkedAt: "2026-12-04T05:15:00.000Z",
          warning: {
            level: "Normal",
            headline: "No Active PAGASA Warning for Malaybalay City / Bukidnon",
            rationale:
              "DOST-PAGASA Mindanao PRSD reports no active Red, Orange, or Yellow warning for Bukidnon.",
            basis: "official-clear-check",
            triggeringSourceLabel: "DOST-PAGASA Mindanao PRSD",
            triggeringSourceUrl: "https://www.pagasa.dost.gov.ph/regional-forecast/minprsd",
            updatedAt: "11:00 AM 04 December 2026",
            isOfficialEmergencyWarning: false,
          },
          pagasa: {
            available: true,
            fetchedAt: "2026-12-04T05:15:00.000Z",
            rainfallWarningTitle: "Heavy Rainfall Warning No. 8 #MINPRSD",
            rainfallWarningIssuedAt: "11:00 AM 04 December 2026",
            rainfallWarningText: "Orange Warning: #SurigaoDelSur",
            thunderstormAdvisoryText: "As of today, there is no Thunderstorm Advisory Issued.",
            dailySynopsisIssuedAt: "4:00 AM, 04 December 2026",
            dailySynopsisText: "LPA embedded along the ITCZ affecting parts of Mindanao.",
            bukidnonSeverity: "none",
            matchedTerms: [],
            regionalActiveWarning: true,
            sourceLabel: "DOST-PAGASA Mindanao PRSD",
            sourceUrl: "https://www.pagasa.dost.gov.ph/regional-forecast/minprsd",
            weatherSourceUrl: "https://www.pagasa.dost.gov.ph/weather",
            floodSourceUrl: "https://www.pagasa.dost.gov.ph/flood",
            provenanceTier: "Live & Auto-Synced",
          },
          rainfall: {
            available: true,
            fetchedAt: "2026-12-04T05:15:00.000Z",
            observedTime: "2026-12-04T13:00",
            currentPrecipitationMm: 0.4,
            next24hTotalRainfallMm: 6.2,
            peakHourlyRainfallMm: 2.1,
            peakRainProbabilityPct: 55,
            temperatureC: 26,
            relativeHumidityPct: 80,
            windSpeedKmh: 9,
            sourceLabel: "Open-Meteo",
            sourceUrl: "https://open-meteo.com/en/docs",
            provenanceTier: "Forecast / Modeled",
          },
          glofas: {
            available: true,
            fetchedAt: "2026-12-04T05:15:00.000Z",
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
            sourceLabel: "Copernicus GloFAS v4",
            sourceUrl: "https://open-meteo.com/en/docs/flood-api",
            provenanceTier: "Forecast / Modeled",
            disclaimer: "Modeled discharge only, not a live physical sensor.",
          },
          physicalGauge: {
            available: false,
            stationName: "Sawaga River",
            waterLevelM: null,
            lastMeasuredAt: null,
            reason:
              "Live physical river-level sensor telemetry for the Sawaga River is currently unavailable via public API.",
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
              durationMs: 240,
              checkedAt: "2026-12-04T05:15:00.000Z",
            },
          ],
          mgbUplandGuidance: [
            {
              barangayName: "Busdi",
              barangaySlug: "busdi",
              barangayCode: "1001312003",
              terrainNote: "Upper Pulangi upland",
              susceptibilityNote: "Consult MGB 1:10,000 Geohazard Map.",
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
      });
    });

    await page.goto("/disaster-monitoring");
    await expect(
      page.getByRole("heading", { name: /Malaybalay City Weather & Hazard Updates/i }),
    ).toBeVisible();
    await expect(
      page.locator(".dm-warning-banner"),
    ).toHaveCount(0);
    await expect(page.locator(".dm-location-select-wrap")).toHaveCount(0);
    await expect(page.locator(".dm-tier-tag")).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: /Malaybalay City Warning Check/i }),
    ).toBeVisible();
    await expect(page.locator(".dm-regional-bulletin-reference")).toContainText("Heavy Rainfall Warning No. 8 #MINPRSD");
    await expect(page.locator(".dm-pagasa-card.is-warning-check")).not.toContainText("Orange Warning: #SurigaoDelSur");
    await expect(page.getByText(/Weather model by date/i)).toHaveCount(0);
    await expect(page.locator(".noah-clean-gis.is-expanded")).toBeVisible();

    const gisControls = page.locator(".noah-clean-gis");
    await expect(
      gisControls.getByRole("combobox", { name: "Select active barangay in Malaybalay GIS" }),
    ).toHaveValue("ALL");
    await expect(gisControls.getByRole("button", { name: "Street" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await gisControls.getByRole("button", { name: "Satellite" }).click();
    await expect(gisControls.getByRole("button", { name: "Satellite" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(gisControls.locator(".noah-imagery-note")).toBeVisible();
    const layerDetails = gisControls.locator(".noah-advanced-controls");
    if (!(await layerDetails.evaluate((details: HTMLDetailsElement) => details.open))) {
      await layerDetails.locator("summary").click();
    }
    await expect(layerDetails).toHaveJSProperty(
      "open",
      true,
    );
    const floodToggle = gisControls.getByRole("button", { name: /Flood Hazard/ });
    await floodToggle.click();
    await expect(floodToggle).toHaveAttribute("aria-pressed", "false");
    const scenarioSelect = gisControls.getByRole("combobox", {
      name: "Select NOAH flood hazard return period",
    });
    await scenarioSelect.selectOption("5yr");
    await expect(scenarioSelect).toHaveValue("5yr");
    await expect(floodToggle).toHaveAttribute("aria-pressed", "true");

    const mapStage = page.locator(".noah-clean-map-stage");
    await expect(mapStage).toBeVisible();
    const mapSize = await mapStage.boundingBox();
    const viewport = page.viewportSize();
    expect(mapSize?.height ?? 0).toBeGreaterThanOrEqual(viewport && viewport.width <= 640 ? 400 : 600);
    await gisControls.getByRole("button", { name: "Open full screen map" }).click();
    await expect(gisControls.getByRole("button", { name: "Exit full screen map" })).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => mapStage.evaluate((stage: HTMLElement) =>
      stage.matches(":fullscreen") || stage.classList.contains("is-fallback-fullscreen"),
    )).toBe(true);
    const fullscreenSize = await mapStage.boundingBox();
    expect(fullscreenSize?.width ?? 0).toBeGreaterThanOrEqual((await page.evaluate(() => innerWidth)) - 24);
    expect(fullscreenSize?.height ?? 0).toBeGreaterThanOrEqual((await page.evaluate(() => innerHeight)) - 1);
    await gisControls.getByRole("button", { name: "Exit full screen map" }).click();
    await expect(gisControls.getByRole("button", { name: "Open full screen map" })).toHaveAttribute("aria-pressed", "false");

    await expect(page.getByRole("heading", { name: "Local emergency contacts" })).toBeVisible();
    await page.getByText("View guidance for 1 barangay").click();
    await expect(page.getByRole("link", { name: /Brgy. Busdi/i })).toBeVisible();
    await expect(page.locator(".dm-national-hotline").getByRole("link", { name: "Call 911" })).toHaveAttribute("href", "tel:911");
    await expect(page.getByRole("link", { name: "Call Malaybalay City Disaster Risk Reduction and Management Office at 0917-827-6117" })).toHaveAttribute("href", "tel:09178276117");
    await expect(page.getByText(/Number unavailable/i)).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Barangay emergency response teams" })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    expect(errors).toEqual([]);
  });

  test("preserves existing barangay microsite Project NOAH map integration on /barangays/casisang", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/barangays/casisang");
    await expect(page.locator(".noah-clean-gis")).toBeVisible();
    await expect(page.locator(".noah-clean-gis.is-expanded")).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: /Malaybalay flood hazard and weather map/i }),
    ).toBeVisible();
    expect(errors).toEqual([]);
  });
});
