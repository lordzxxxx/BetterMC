import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Droplets,
  ExternalLink,
  Info,
  MapPin,
  Mountain,
  RefreshCw,
  ShieldAlert,
  Sun,
  ThermometerSun,
  Wind,
  XCircle,
} from "lucide-react";
import MalaybalayGisMap from "../MalaybalayGisMap";
import EmergencyContacts from "./EmergencyContacts";
import { MALAYBALAY_WATERWAYS } from "../malaybalayGisData";
import { barangayMicrosites } from "../barangayProfiles";
import {
  AUTHORITATIVE_DISASTER_AGENCIES,
  MGB_LANDSLIDE_GUIDANCE_BARANGAYS,
  PAGASA_FLOOD_URL,
  PAGASA_MINPRSD_URL,
  type DisasterMonitoringPayload,
} from "../disasterMonitoring";
import {
  fetchMalaybalayWeather,
  MALAYBALAY_COORDINATES,
  weatherCondition,
  type MalaybalayWeather,
} from "../weather";
import type { SourceSyncLog } from "../liveSync";

type GovSyncSummary = {
  source?: string;
  syncHealth?: "healthy" | "partial" | "degraded";
  syncedAt?: string;
  lastSuccessfulSyncAt?: string | null;
  checkedSourcesCount?: number;
  succeededSourcesCount?: number;
  failedSourcesCount?: number;
  sourceLogs?: SourceSyncLog[];
};

const localDate = (value: string) => new Date(`${value}:00+08:00`);
const mobileViewportMatches = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(max-width: 640px)").matches;

const formatHour = (value: string) =>
  new Intl.DateTimeFormat("en-PH", {
    hour: "numeric",
    timeZone: "Asia/Manila",
  }).format(localDate(value));

const formatDayShort = (isoDate: string) => {
  const parsed = new Date(`${isoDate}T12:00:00+08:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat("en-PH", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "Asia/Manila",
  }).format(parsed);
};

function formatManilaTimestamp(iso?: string | null): string {
  if (!iso) return "Not yet recorded";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(parsed);
}

function WeatherGlyph({ code, className }: { code: number; className?: string }) {
  if (code === 0) return <Sun className={className ?? "weather-icon-sun"} aria-hidden="true" />;
  if (code <= 2) return <CloudSun className={className ?? "weather-icon-sun"} aria-hidden="true" />;
  if (code <= 3) return <Cloud className={className ?? "weather-icon-cloud"} aria-hidden="true" />;
  if (code === 45 || code === 48)
    return <CloudFog className={className ?? "weather-icon-cloud"} aria-hidden="true" />;
  if (code >= 95)
    return <CloudLightning className={className ?? "weather-icon-storm"} aria-hidden="true" />;
  return <CloudRain className={className ?? "weather-icon-rain"} aria-hidden="true" />;
}

export default function DisasterMonitoringPage() {
  const [weather, setWeather] = useState<MalaybalayWeather | null>(null);
  const [weatherLoading, setWeatherLoading] = useState<boolean>(true);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const [monitoring, setMonitoring] = useState<DisasterMonitoringPayload | null>(null);
  const [monitoringLoading, setMonitoringLoading] = useState<boolean>(true);
  const [govSync, setGovSync] = useState<GovSyncSummary | null>(null);
  const [showAllGovLogs, setShowAllGovLogs] = useState<boolean>(false);
  const [reloadNonce, setReloadNonce] = useState<number>(0);
  const [dailyForecastOpen, setDailyForecastOpen] = useState(() => !mobileViewportMatches());

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mobileViewport = window.matchMedia("(max-width: 640px)");
    const syncDailyForecastDisclosure = () => setDailyForecastOpen(!mobileViewport.matches);
    mobileViewport.addEventListener("change", syncDailyForecastDisclosure);
    return () => mobileViewport.removeEventListener("change", syncDailyForecastDisclosure);
  }, []);

  const handleRefresh = useCallback(() => {
    setWeatherLoading(true);
    setWeatherError(null);
    setMonitoringLoading(true);
    setReloadNonce((n) => n + 1);
  }, []);

  // Automated 15-minute weather synchronization
  useEffect(() => {
    const timer = window.setInterval(() => {
      setReloadNonce((n) => n + 1);
    }, 15 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Fetch synced Malaybalay City weather
  useEffect(() => {
    const controller = new AbortController();
    fetchMalaybalayWeather(controller.signal, {
      latitude: MALAYBALAY_COORDINATES.latitude,
      longitude: MALAYBALAY_COORDINATES.longitude,
      locationName: "Malaybalay City",
    })
      .then((data) => {
        if (!controller.signal.aborted) {
          setWeather(data);
          setWeatherError(null);
        }
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (!controller.signal.aborted) {
          setWeatherError("Weather forecast is temporarily unavailable. Try refreshing.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setWeatherLoading(false);
      });
    return () => controller.abort();
  }, [reloadNonce]);

  // Fetch official PAGASA bulletins & government sync logs
  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([
      fetch("/api/disaster-monitoring", { headers: { Accept: "application/json" } }),
      fetch("/api/announcements", { headers: { Accept: "application/json" } }),
    ])
      .then(async ([disasterRes, govRes]) => {
        if (cancelled) return;
        if (disasterRes.status === "fulfilled" && disasterRes.value.ok) {
          try {
            const data = (await disasterRes.value.json()) as DisasterMonitoringPayload;
            if (!cancelled && data?.ok) setMonitoring(data);
          } catch {
            // Ignore non-JSON responses in local dev server
          }
        }
        if (govRes.status === "fulfilled" && govRes.value.ok) {
          try {
            const gData = (await govRes.value.json()) as GovSyncSummary;
            if (!cancelled && gData && typeof gData === "object") setGovSync(gData);
          } catch {
            // Ignore non-JSON responses in local dev server
          }
        }
      })
      .finally(() => {
        if (!cancelled) setMonitoringLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadNonce]);

  const hourlySamples = useMemo(() => {
    if (!weather) return [];
    return weather.hourly.time
      .slice(0, 24)
      .map((time, index) => ({
        time,
        temperature: weather.hourly.temperature_2m[index],
        rainProb: weather.hourly.precipitation_probability[index],
        precipMm: weather.hourly.precipitation?.[index] ?? 0,
        code: weather.hourly.weather_code[index],
        wind: weather.hourly.wind_speed_10m[index],
      }))
      .filter((_, index) => index % 3 === 0);
  }, [weather]);

  const dailyForecast = useMemo(() => {
    if (!weather?.daily?.time?.length) return [];
    return weather.daily.time.map((date, idx) => ({
      date,
      code: weather.daily!.weather_code[idx] ?? 0,
      maxC: weather.daily!.temperature_2m_max[idx],
      minC: weather.daily!.temperature_2m_min[idx],
      rainMm: weather.daily!.precipitation_sum[idx] ?? 0,
      rainProb: weather.daily!.precipitation_probability_max[idx] ?? 0,
      windMax: weather.daily!.wind_speed_10m_max[idx] ?? 0,
    }));
  }, [weather]);

  const peak24hRain = useMemo(() => {
    if (!weather) return null;
    const probs = weather.hourly.precipitation_probability.slice(0, 24);
    return probs.length ? Math.max(...probs) : null;
  }, [weather]);

  const sawagaRiver = MALAYBALAY_WATERWAYS.find((w) => w.id === "sawaga-river");
  const sawagaBarangays = (sawagaRiver?.traversedBarangays ?? []).map((name) => {
    const profile = barangayMicrosites.find(
      (b) => b.name.toLowerCase() === name.toLowerCase(),
    );
    return {
      name,
      slug: profile?.slug ?? name.toLowerCase().replace(/\s+/g, "-"),
    };
  });

  const agencies = monitoring?.authoritativeAgencies ?? AUTHORITATIVE_DISASTER_AGENCIES;
  const uplandBarangays = monitoring?.mgbUplandGuidance ?? MGB_LANDSLIDE_GUIDANCE_BARANGAYS;
  const visibleGovLogs = showAllGovLogs
    ? govSync?.sourceLogs ?? []
    : (govSync?.sourceLogs ?? []).slice(0, 6);
  const pagasaCheckStatus = !monitoring
    ? { label: monitoringLoading ? "Checking official feed" : "Status unavailable", tone: monitoringLoading ? "checking" : "unavailable" }
    : !monitoring.pagasa.available || monitoring.warning.level === "Unavailable"
      ? { label: "Current status needs verification", tone: "unavailable" }
      : monitoring.warning.isOfficialEmergencyWarning && monitoring.warning.basis === "official-pagasa-advisory"
        ? {
            label: monitoring.pagasa.bukidnonSeverity === "red"
              ? "Red warning"
              : monitoring.pagasa.bukidnonSeverity === "orange"
                ? "Orange warning"
                : monitoring.pagasa.bukidnonSeverity === "yellow"
                  ? "Yellow warning"
                  : "Official advisory",
            tone: monitoring.pagasa.bukidnonSeverity === "none" ? "advisory" : monitoring.pagasa.bukidnonSeverity,
          }
        : {
            label: monitoring.pagasa.regionalActiveWarning
              ? "Regional bulletin · no local match"
              : "No active local warning matched",
            tone: "clear",
          };

  return (
    <div className="disaster-monitor-page">
      {/* Clean Weather & Hazard Hero */}
      <section className="section container dm-hero-section">
        <div className="dm-hero-header">
          <div>
            <span className="eyebrow">Malaybalay Weather &amp; Project NOAH</span>
            <h1>Malaybalay City Weather &amp; Hazard Updates</h1>
            <p className="dm-hero-lead">
              Automatically synchronized, location-specific weather forecasts for Malaybalay City
              and all 46 barangays, paired with official DOST-PAGASA bulletins and UP Project NOAH
              flood hazard maps.
            </p>
          </div>
          <div className="dm-hero-actions">
            <button
              type="button"
              className="button primary"
              onClick={handleRefresh}
              disabled={weatherLoading && monitoringLoading}
            >
              <RefreshCw
                aria-hidden="true"
                className={weatherLoading || monitoringLoading ? "spin" : ""}
              />
              {weatherLoading ? "Syncing…" : "Refresh"}
            </button>
            <a className="button secondary" href="#emergency-contacts">
              <ShieldAlert aria-hidden="true" /> Emergency contacts
            </a>
          </div>
        </div>

        {/* Clean Current Weather Dashboard */}
        <div className="wx-hero-card" aria-label="Current Malaybalay weather conditions">
          {weatherLoading && !weather ? (
            <div className="wx-loading-state" role="status">
              <span>Loading synchronized weather for Malaybalay City…</span>
            </div>
          ) : weatherError && !weather ? (
            <div className="wx-error-state" role="alert">
              <p>{weatherError}</p>
              <button type="button" className="button secondary" onClick={handleRefresh}>
                Retry
              </button>
            </div>
          ) : weather ? (
            <>
              <div className="wx-hero-top">
                <div className="wx-current-main">
                  <span className="wx-current-glyph">
                    <WeatherGlyph code={weather.current.weather_code} />
                  </span>
                  <div className="wx-temp-stack">
                    <div className="wx-temp-value">
                      <strong>{Math.round(weather.current.temperature_2m)}°</strong>
                      <span>C</span>
                    </div>
                    <div className="wx-temp-meta">
                      <h2>{weatherCondition(weather.current.weather_code)}</h2>
                      <p>
                        Malaybalay City · Feels like{" "}
                        <strong>{Math.round(weather.current.apparent_temperature)}°C</strong>
                      </p>
                    </div>
                  </div>
                </div>

                <dl className="wx-metrics-grid">
                  <div>
                    <dt>
                      <Droplets aria-hidden="true" /> Humidity
                    </dt>
                    <dd>{weather.current.relative_humidity_2m}%</dd>
                  </div>
                  <div>
                    <dt>
                      <CloudRain aria-hidden="true" /> Rain (1h)
                    </dt>
                    <dd>{weather.current.precipitation.toFixed(1)} mm</dd>
                  </div>
                  <div>
                    <dt>
                      <Wind aria-hidden="true" /> Wind
                    </dt>
                    <dd>{Math.round(weather.current.wind_speed_10m)} km/h</dd>
                  </div>
                  <div>
                    <dt>
                      <ThermometerSun aria-hidden="true" /> 24h Rain Chance
                    </dt>
                    <dd>{peak24hRain !== null ? `${peak24hRain}%` : "—"}</dd>
                  </div>
                </dl>
              </div>

              {/* 24-Hour 3-Hour Interval Forecast Strip */}
              <div className="wx-hourly-section">
                <div className="wx-sub-header">
                  <h3>Next 24 Hours (3-Hour Intervals)</h3>
                  <span className="wx-sync-stamp">
                    <Clock3 aria-hidden="true" /> Auto-synced{" "}
                    {formatManilaTimestamp(weather.syncedAt)} PHT ·{" "}
                    {weather.sourceLabel ?? "Open-Meteo"}
                    {weather.crossCheck?.temperatureC !== null &&
                    weather.crossCheck?.temperatureC !== undefined
                      ? ` (${weather.crossCheck.provider}: ${Math.round(weather.crossCheck.temperatureC)}°C)`
                      : ""}
                  </span>
                </div>
                <div
                  className="wx-hourly-rail"
                  aria-label="24-hour weather forecast intervals"
                  role="region"
                  tabIndex={0}
                >
                  {hourlySamples.map((slot, idx) => (
                    <div
                      key={slot.time}
                      className={`wx-hour-tile${idx === 0 ? " is-now" : ""}`}
                    >
                      <span className="wx-hour-time">
                        {idx === 0 ? "Now" : formatHour(slot.time)}
                      </span>
                      <WeatherGlyph code={slot.code} />
                      <strong className="wx-hour-temp">
                        {Math.round(slot.temperature)}°C
                      </strong>
                      <span className="wx-hour-cond">{weatherCondition(slot.code)}</span>
                      <span className="wx-hour-rain">
                        <Droplets aria-hidden="true" /> {slot.rainProb}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* 7-Day Daily Forecast */}
              {dailyForecast.length > 0 && (
                <details
                  className="wx-daily-section wx-daily-details"
                  open={dailyForecastOpen}
                  onToggle={(event) => setDailyForecastOpen(event.currentTarget.open)}
                >
                  <summary className="wx-sub-header wx-daily-summary">
                    <h3>7-Day Forecast · Malaybalay City</h3>
                    <span className="wx-coords-note">
                      {MALAYBALAY_COORDINATES.latitude.toFixed(4)}°N,{" "}
                      {MALAYBALAY_COORDINATES.longitude.toFixed(4)}°E
                    </span>
                  </summary>
                  <div className="wx-daily-grid" aria-label="7-day weather forecast">
                    {dailyForecast.map((day, idx) => (
                      <div key={day.date} className="wx-daily-row">
                        <strong className="wx-daily-day">
                          {idx === 0 ? "Today" : formatDayShort(day.date)}
                        </strong>
                        <span className="wx-daily-cond">
                          <WeatherGlyph code={day.code} />
                          <span>{weatherCondition(day.code)}</span>
                        </span>
                        <span className="wx-daily-rain">
                          <Droplets aria-hidden="true" /> {day.rainProb}% · {day.rainMm.toFixed(1)}{" "}
                          mm
                        </span>
                        <span className="wx-daily-temps">
                          <small>{Math.round(day.minC)}°</small>
                          <strong>{Math.round(day.maxC)}°C</strong>
                        </span>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </>
          ) : null}
        </div>
      </section>

      {/* Official PAGASA Bulletins (Clean, Source-Verified, No 911 Card Clutter) */}
      <section
        className="section container dm-cards-section"
        aria-labelledby="dm-monitoring-grid-title"
      >
        <div className="dm-section-heading">
          <div>
            <span className="eyebrow">Official Weather Bulletins</span>
            <h2 id="dm-monitoring-grid-title">
              DOST-PAGASA Mindanao Advisories &amp; Synopsis
            </h2>
          </div>
          <a href={PAGASA_MINPRSD_URL} target="_blank" rel="noreferrer" className="dm-head-link">
            Open PAGASA #MINPRSD <ExternalLink aria-hidden="true" />
          </a>
        </div>

        <div className="dm-two-col">
          <article className={`dm-card dm-pagasa-card is-warning-check is-${pagasaCheckStatus.tone}`}>
            <header className="dm-card-header">
              <div>
                <span className="dm-pagasa-card-kicker">Official location check · DOST-PAGASA Mindanao PRSD</span>
                <h3>Malaybalay City Warning Check</h3>
              </div>
              <span className={`dm-pagasa-status is-${pagasaCheckStatus.tone}`} role="status">
                {pagasaCheckStatus.label}
              </span>
            </header>
            {monitoring?.pagasa.available ? (
              <div className="dm-card-body">
                <p className="dm-metric-highlight">
                  {monitoring.pagasa.bukidnonSeverity === "none"
                    ? "No active PAGASA warning naming Malaybalay City"
                    : `PAGASA ${monitoring.pagasa.bukidnonSeverity.toUpperCase()} notice referencing Malaybalay (${monitoring.pagasa.matchedTerms.join(", ")})`}
                </p>
                {monitoring.pagasa.rainfallWarningTitle && (
                  <p className="dm-detail-text">
                    <strong>Latest regional bulletin:</strong>{" "}
                    {monitoring.pagasa.rainfallWarningTitle}
                    {monitoring.pagasa.rainfallWarningIssuedAt
                      ? ` · Issued ${monitoring.pagasa.rainfallWarningIssuedAt}`
                      : ""}
                  </p>
                )}
                {monitoring.pagasa.thunderstormAdvisoryText && (
                  <p className="dm-sub-box">
                    <strong>Thunderstorm Advisory:</strong>{" "}
                    {monitoring.pagasa.thunderstormAdvisoryText.slice(0, 220)}
                  </p>
                )}
              </div>
            ) : (
              <div className="dm-card-body">
                <p className="dm-unavailable-note">
                  {monitoringLoading
                    ? "Checking DOST-PAGASA Mindanao PRSD…"
                    : "Live PAGASA Mindanao PRSD feed is temporarily unavailable. Check PAGASA directly."}
                </p>
              </div>
            )}
            <footer className="dm-card-footer">
              <span>Last checked: {formatManilaTimestamp(monitoring?.checkedAt)}</span>
              <a href={PAGASA_FLOOD_URL} target="_blank" rel="noreferrer">
                PAGASA Flood Bulletins <ExternalLink aria-hidden="true" />
              </a>
            </footer>
          </article>

          <article className="dm-card dm-pagasa-card is-synopsis">
            <header className="dm-card-header">
              <div>
                <span className="dm-pagasa-card-kicker">Regional outlook · official bulletin</span>
                <h3>Daily Regional Weather Synopsis</h3>
              </div>
              <CloudRain aria-hidden="true" />
            </header>
            <div className="dm-card-body">
              {monitoring?.pagasa.dailySynopsisText ? (
                <>
                  <p className="dm-detail-text">{monitoring.pagasa.dailySynopsisText}</p>
                  <p className="dm-meta-line">
                    <Clock3 aria-hidden="true" /> Issued:{" "}
                    <strong>{monitoring.pagasa.dailySynopsisIssuedAt ?? "Latest"}</strong>
                  </p>
                </>
              ) : (
                <p className="dm-unavailable-note">
                  {monitoringLoading
                    ? "Loading PAGASA daily weather synopsis…"
                    : "Daily weather synopsis is temporarily unavailable. Visit PAGASA directly."}
                </p>
              )}
            </div>
            <footer className="dm-card-footer">
              <span>Official Philippine weather authority</span>
              <a href="https://www.pagasa.dost.gov.ph/weather" target="_blank" rel="noreferrer">
                PAGASA Weather <ExternalLink aria-hidden="true" />
              </a>
            </footer>
          </article>
        </div>
      </section>

      {/* Expanded Citywide Project NOAH Interactive Map */}
      <section className="section container dm-map-section" aria-labelledby="dm-noah-map-title">
        <div className="dm-section-heading">
          <div>
            <span className="eyebrow">UP Project NOAH Citywide Integration</span>
            <h2 id="dm-noah-map-title">
              Interactive Malaybalay Flood Hazard &amp; Waterway Map (All 46 Barangays)
            </h2>
            <p className="dm-section-desc">
              Explore UP Project NOAH 5-Year and 100-Year LiDAR flood hazard overlays, the Sawaga
              River and its tributaries, and evacuation/civic facilities across all 46 barangays.
              Every barangay microsite also includes its own local Project NOAH map.
            </p>
          </div>
        </div>

        <MalaybalayGisMap expanded />
      </section>

      {/* Sawaga River Corridor & MGB Upland Guidance */}
      <section className="section container dm-corridors-section">
        <div className="dm-two-col">
          <article className="dm-panel">
            <header className="dm-panel-header">
              <div>
                <h3>Sawaga River Corridor Barangays</h3>
              </div>
              <MapPin aria-hidden="true" />
            </header>
            <p className="dm-panel-desc">
              Barangays along the Sawaga River main stem from Mount Kitanglad headwaters through
              Poblacion southward toward the Pulangi River. Open any barangay microsite for local
              flood hazard data and officials.
            </p>
            <div className="dm-barangay-chips">
              {sawagaBarangays.map((b) => (
                <Link key={b.slug} to={`/barangays/${b.slug}`} className="dm-barangay-chip">
                  <span>Brgy. {b.name}</span>
                  <ArrowRight aria-hidden="true" />
                </Link>
              ))}
            </div>
          </article>

          <article className="dm-panel">
            <header className="dm-panel-header">
              <div>
                <h3>Upland &amp; Landslide-Prone Barangays</h3>
              </div>
              <Mountain aria-hidden="true" />
            </header>
            <p className="dm-panel-desc">
              Mountainous and steep-slope barangays along Mount Kitanglad, Pantaron Range, and Upper
              Pulangi require heightened vigilance during sustained rainfall. Check DENR-MGB 1:10,000
              Geohazard Maps for parcel-level landslide susceptibility.
            </p>
            <details className="dm-upland-details">
              <summary>
                View guidance for {uplandBarangays.length}{" "}
                {uplandBarangays.length === 1 ? "barangay" : "barangays"}
              </summary>
              <ul className="dm-upland-list">
                {uplandBarangays.map((item) => (
                  <li key={item.barangayCode}>
                    <div>
                      <Link to={`/barangays/${item.barangaySlug}`}>
                        <strong>Brgy. {item.barangayName}</strong>
                      </Link>
                      <span className="dm-upland-terrain"> · {item.terrainNote}</span>
                    </div>
                    <p>{item.susceptibilityNote}</p>
                  </li>
                ))}
              </ul>
            </details>
            <div className="dm-panel-links">
              <a href="https://lcp.mgb.gov.ph/" target="_blank" rel="noreferrer">
                DENR-MGB Geohazard Portal <ExternalLink aria-hidden="true" />
              </a>
              <a href="https://noah.up.edu.ph/" target="_blank" rel="noreferrer">
                UP Project NOAH Landslide Map <ExternalLink aria-hidden="true" />
              </a>
            </div>
          </article>
        </div>
      </section>

      <EmergencyContacts />

      {/* Compact Source Verification & Sync Transparency */}
      <section className="section container dm-audit-section" aria-labelledby="dm-audit-title">
        <div className="dm-section-heading">
          <div>
            <span className="eyebrow">Source Verification &amp; Sync Transparency</span>
            <h2 id="dm-audit-title">Authoritative Agencies &amp; Automated Sync Health</h2>
          </div>
        </div>

        <div className="dm-agencies-grid" aria-label="Authoritative disaster agencies">
          {agencies.map((agency) => (
            <a
              key={agency.id}
              href={agency.url}
              target="_blank"
              rel="noreferrer"
              className="dm-agency-card"
            >
              <strong>
                {agency.name} <ExternalLink aria-hidden="true" />
              </strong>
              <p>{agency.role}</p>
            </a>
          ))}
        </div>

        <details className="dm-sync-audit-details">
          <summary>
            View live source check logs (
            {govSync?.succeededSourcesCount ?? 0}/{govSync?.checkedSourcesCount ?? 19} government
            feeds synced)
          </summary>
          <div className="dm-two-col dm-audit-tables">
            <article className="dm-panel">
              <header className="dm-panel-header">
                <div>
                  <h3>Weather &amp; Disaster Upstream Checks</h3>
                  <p className="dm-panel-sub">
                    Last checked: {formatManilaTimestamp(monitoring?.checkedAt)}
                  </p>
                </div>
              </header>
              <div className="dm-log-list">
                {(monitoring?.sourceChecks ?? []).map((check) => (
                  <div key={check.id} className="dm-log-row">
                    <div className="dm-log-main">
                      <span className={`dm-status-dot is-${check.status}`} aria-hidden="true">
                        {check.status === "synced" ? (
                          <CheckCircle2 />
                        ) : check.status === "failed" ? (
                          <XCircle />
                        ) : (
                          <Info />
                        )}
                      </span>
                      <div>
                        <a href={check.url} target="_blank" rel="noreferrer">
                          <strong>{check.label}</strong> <ExternalLink aria-hidden="true" />
                        </a>
                        <span className="dm-log-meta">
                          {check.provenanceTier} ·{" "}
                          {check.status === "synced"
                            ? `Synced (${check.durationMs}ms${check.note ? ` · ${check.note}` : ""})`
                            : check.status === "failed"
                              ? `Unavailable (${check.error ?? "upstream error"})`
                              : check.note ?? "Official reference portal"}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </article>

            <article className="dm-panel">
              <header className="dm-panel-header">
                <div>
                  <h3>Government Data &amp; Livestream Sync Status</h3>
                  <p className="dm-panel-sub">
                    {govSync?.syncedAt
                      ? `Last check: ${formatManilaTimestamp(govSync.syncedAt)} · ${govSync.succeededSourcesCount ?? 0}/${govSync.checkedSourcesCount ?? 0} sources reached`
                      : "Government sources sync on demand and every 3 hours via GitHub Actions."}
                  </p>
                </div>
              </header>
              {visibleGovLogs.length > 0 ? (
                <>
                  <div className="dm-log-list">
                    {visibleGovLogs.map((log) => (
                      <div key={log.sourceId} className="dm-log-row">
                        <div className="dm-log-main">
                          <span className={`dm-status-dot is-${log.status}`} aria-hidden="true">
                            {log.status === "synced" ? <CheckCircle2 /> : <XCircle />}
                          </span>
                          <div>
                            <a href={log.url} target="_blank" rel="noreferrer">
                              <strong>{log.label}</strong> <ExternalLink aria-hidden="true" />
                            </a>
                            <span className="dm-log-meta">
                              {log.status === "synced"
                                ? `Synced · ${log.itemsFound} items · ${log.durationMs}ms`
                                : `Failed (${log.error ?? "unreachable"})`}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  {(govSync?.sourceLogs?.length ?? 0) > 6 && (
                    <button
                      type="button"
                      className="button secondary dm-toggle-logs-btn"
                      onClick={() => setShowAllGovLogs((v) => !v)}
                    >
                      {showAllGovLogs
                        ? "Show fewer government sources"
                        : `View all ${govSync?.sourceLogs?.length} monitored government sources`}
                    </button>
                  )}
                </>
              ) : (
                <p className="dm-panel-desc">
                  Monitored sources include City Government of Malaybalay RSS feeds, Sangguniang
                  Panlungsod sessions, BAC procurement broadcasts, PESO, BPLD, City Agriculture, and
                  City Veterinary Office.
                </p>
              )}
            </article>
          </div>
        </details>
      </section>
    </div>
  );
}
