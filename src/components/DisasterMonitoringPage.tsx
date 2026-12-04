import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock3,
  CloudRain,
  Compass,
  Droplets,
  ExternalLink,
  Info,
  Layers,
  MapPin,
  Mountain,
  Radio,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Waves,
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
  SAWAGA_PHYSICAL_GAUGE_STATUS,
  type DisasterMonitoringPayload,
  type WarningLevel,
} from "../disasterMonitoring";
import type { DataFreshnessTier, SourceSyncLog } from "../liveSync";

type GovSyncSummary = {
  source?: string;
  syncHealth?: "healthy" | "partial" | "degraded";
  syncedAt?: string;
  lastSuccessfulSyncAt?: string | null;
  checkedSourcesCount?: number;
  succeededSourcesCount?: number;
  failedSourcesCount?: number;
  newlyAddedCount?: number;
  updatedAnnouncementsCount?: number;
  newlyAddedRecordingsCount?: number;
  updatedRecordingsCount?: number;
  sourceLogs?: SourceSyncLog[];
};

const WARNING_CLASS_MAP: Record<WarningLevel, string> = {
  Normal: "is-normal",
  Advisory: "is-advisory",
  Alert: "is-alert",
  Critical: "is-critical",
  Unavailable: "is-unavailable",
};

const PROVENANCE_LEGEND: { tier: DataFreshnessTier; summary: string }[] = [
  {
    tier: "Live & Auto-Synced",
    summary: "Fetched automatically from official PAGASA & LGU feeds with live timestamps.",
  },
  {
    tier: "Recently Published Official",
    summary: "Official government issuances, ordinances, procurement notices, and advisories.",
  },
  {
    tier: "Historical / Archived",
    summary: "Recorded past proceedings, completed livestreams, and archived disclosure files.",
  },
  {
    tier: "Forecast / Modeled",
    summary: "Weather forecasts, GloFAS river discharge models, and UP NOAH / MGB hazard maps.",
  },
  {
    tier: "Manually Verified",
    summary: "Curated civic registries, barangay profiles, and verified emergency hotlines.",
  },
];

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

function WarningIcon({ level }: { level: WarningLevel }) {
  if (level === "Critical") return <AlertOctagon aria-hidden="true" />;
  if (level === "Alert") return <AlertTriangle aria-hidden="true" />;
  if (level === "Advisory") return <Info aria-hidden="true" />;
  if (level === "Normal") return <ShieldCheck aria-hidden="true" />;
  return <ShieldAlert aria-hidden="true" />;
}

export default function DisasterMonitoringPage() {
  const [monitoring, setMonitoring] = useState<DisasterMonitoringPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [govSync, setGovSync] = useState<GovSyncSummary | null>(null);
  const [showAllGovLogs, setShowAllGovLogs] = useState<boolean>(false);
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  const handleRefresh = useCallback(() => {
    setLoading(true);
    setFetchError(null);
    setReloadNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([
      fetch("/api/disaster-monitoring", { headers: { Accept: "application/json" } }),
      fetch("/api/announcements", { headers: { Accept: "application/json" } }),
    ])
      .then(async ([disasterRes, govRes]) => {
        if (cancelled) return;
        if (disasterRes.status === "fulfilled" && disasterRes.value.ok) {
          const data = (await disasterRes.value.json()) as DisasterMonitoringPayload;
          if (!cancelled) setMonitoring(data);
        } else {
          setFetchError(
            "Live monitoring API is currently unreachable. Static UP Project NOAH flood hazard maps and official agency links remain available below.",
          );
        }

        if (govRes.status === "fulfilled" && govRes.value.ok) {
          const gData = (await govRes.value.json()) as GovSyncSummary;
          if (!cancelled) setGovSync(gData);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFetchError(
            "Unable to reach live monitoring endpoints. Check official PAGASA and Malaybalay CDRRMO channels directly.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadNonce]);

  const sawagaRiver = MALAYBALAY_WATERWAYS.find((w) => w.id === "sawaga-river");
  const sawagaBarangays = (sawagaRiver?.traversedBarangays ?? []).map((name) => {
    const profile = barangayMicrosites.find(
      (b) => b.name.toLowerCase() === name.toLowerCase(),
    );
    return {
      name,
      slug: profile?.slug ?? name.toLowerCase().replace(/\s+/g, "-"),
      population: profile?.population,
    };
  });

  const activeWarning = monitoring?.warning;
  const warningLevel: WarningLevel = activeWarning?.level ?? (loading ? "Unavailable" : "Unavailable");
  const agencies = monitoring?.authoritativeAgencies ?? AUTHORITATIVE_DISASTER_AGENCIES;
  const uplandBarangays = monitoring?.mgbUplandGuidance ?? MGB_LANDSLIDE_GUIDANCE_BARANGAYS;
  const physicalGauge = monitoring?.physicalGauge ?? SAWAGA_PHYSICAL_GAUGE_STATUS;

  const visibleGovLogs = showAllGovLogs
    ? govSync?.sourceLogs ?? []
    : (govSync?.sourceLogs ?? []).slice(0, 6);

  return (
    <div className="disaster-monitor-page">
      {/* Hero & Verified Warning Banner */}
      <section className="section container dm-hero-section">
        <div className="dm-hero-header">
          <div>
            <span className="eyebrow">
              <Compass aria-hidden="true" /> Project NOAH &amp; Disaster Risk Monitoring
            </span>
            <h1>Malaybalay City Hazard, Rainfall &amp; Sawaga River Monitor</h1>
            <p className="dm-hero-lead">
              Citywide UP Project NOAH flood hazard mapping, live DOST-PAGASA Mindanao PRSD advisory
              checks, Open-Meteo rainfall forecasts, Copernicus GloFAS Sawaga River discharge
              modeling, and MGB upland landslide guidance.
            </p>
          </div>
          <div className="dm-hero-actions">
            <button
              type="button"
              className="button primary"
              onClick={handleRefresh}
              disabled={loading}
            >
              <RefreshCw aria-hidden="true" className={loading ? "spin" : ""} />
              {loading ? "Checking sources…" : "Refresh live check"}
            </button>
            <a className="button secondary" href="#emergency-contacts">
              <ShieldAlert aria-hidden="true" /> Emergency contacts
            </a>
          </div>
        </div>

        {/* Warning Classification Banner */}
        <div
          className={`dm-warning-banner ${WARNING_CLASS_MAP[warningLevel]}`}
          role="region"
          aria-label="Current Malaybalay disaster warning status"
        >
          <div className="dm-warning-badge-col">
            <span className="dm-warning-pill">
              <WarningIcon level={warningLevel} />
              <strong>{loading ? "Checking…" : warningLevel}</strong>
            </span>
            <span className="dm-provenance-chip">
              {activeWarning?.isOfficialEmergencyWarning
                ? "Live & Auto-Synced · Official PAGASA"
                : activeWarning?.basis === "modeled-rainfall-guidance"
                  ? "Forecast / Modeled Guidance"
                  : activeWarning?.basis === "official-clear-check"
                    ? "Live & Auto-Synced · PAGASA Checked"
                    : "Live Status Unavailable"}
            </span>
          </div>
          <div className="dm-warning-body">
            <h2>
              {loading
                ? "Checking DOST-PAGASA Mindanao PRSD & Rainfall Models…"
                : activeWarning?.headline ??
                  "Live Warning Feed Temporarily Unavailable — Check Official Sources"}
            </h2>
            <p>
              {fetchError ??
                activeWarning?.rationale ??
                "BetterMC never displays an active flood warning or claims normal conditions without a verified upstream check."}
            </p>
            <div className="dm-warning-meta">
              <a className="dm-warning-call" href="tel:911" aria-label="Call national emergency hotline 911">
                <ShieldAlert aria-hidden="true" /> Call 911
              </a>
              <a href="#emergency-contacts">Find local responders <ArrowRight aria-hidden="true" /></a>
              <span>
                <Clock3 aria-hidden="true" /> Last checked:{" "}
                <strong>{formatManilaTimestamp(monitoring?.checkedAt)}</strong>
              </span>
              {activeWarning?.triggeringSourceUrl && (
                <a
                  href={activeWarning.triggeringSourceUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Source: {activeWarning.triggeringSourceLabel}{" "}
                  <ExternalLink aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Warning Classification Scale Key */}
        <div className="dm-scale-strip" aria-label="Warning classification definitions">
          <div className={`dm-scale-item ${warningLevel === "Normal" ? "is-current" : ""}`}>
            <span className="dm-dot is-normal" aria-hidden="true" />
            <div>
              <strong>Normal</strong>
              <span>No active PAGASA warning for Bukidnon / Malaybalay.</span>
            </div>
          </div>
          <div className={`dm-scale-item ${warningLevel === "Advisory" ? "is-current" : ""}`}>
            <span className="dm-dot is-advisory" aria-hidden="true" />
            <div>
              <strong>Advisory</strong>
              <span>PAGASA advisory or elevated rainfall forecast — monitor updates.</span>
            </div>
          </div>
          <div className={`dm-scale-item ${warningLevel === "Alert" ? "is-current" : ""}`}>
            <span className="dm-dot is-alert" aria-hidden="true" />
            <div>
              <strong>Alert</strong>
              <span>Official PAGASA Yellow/Orange Rainfall Warning for Bukidnon.</span>
            </div>
          </div>
          <div className={`dm-scale-item ${warningLevel === "Critical" ? "is-current" : ""}`}>
            <span className="dm-dot is-critical" aria-hidden="true" />
            <div>
              <strong>Critical</strong>
              <span>Official PAGASA Red Warning — immediate evacuation readiness.</span>
            </div>
          </div>
        </div>
      </section>

      <EmergencyContacts />

      {/* Expanded Citywide Project NOAH Interactive Map */}
      <section className="section container dm-map-section" aria-labelledby="dm-noah-map-title">
        <div className="dm-section-heading">
          <div>
            <span className="eyebrow">
              <Layers aria-hidden="true" /> UP Project NOAH Citywide Integration
            </span>
            <h2 id="dm-noah-map-title">
              Interactive Malaybalay Flood Hazard &amp; Waterway Map (All 46 Barangays)
            </h2>
            <p className="dm-section-desc">
              Explore UP Project NOAH 5-Year and 100-Year LiDAR flood hazard overlays, the Sawaga
              River and its tributaries, and evacuation/civic facilities across all 46 barangays.
              Individual barangay microsites retain their own dedicated Project NOAH maps.
            </p>
          </div>
          <span className="dm-tier-tag is-forecast">Forecast / Modeled Static Hazard Layer</span>
        </div>

        <MalaybalayGisMap expanded />
      </section>

      {/* Real-Time River, Rainfall & PAGASA Monitoring Grid */}
      <section className="section container dm-cards-section" aria-labelledby="dm-monitoring-grid-title">
        <div className="dm-section-heading">
          <div>
            <span className="eyebrow">
              <Radio aria-hidden="true" /> Source-Verified Environmental Telemetry
            </span>
            <h2 id="dm-monitoring-grid-title">
              Sawaga River, Rainfall &amp; Official PAGASA Bulletins
            </h2>
          </div>
        </div>

        <div className="dm-grid">
          {/* Card 1: PAGASA Official Bulletins */}
          <article className="dm-card">
            <header className="dm-card-header">
              <div>
                <span className="dm-tier-tag is-live">Live &amp; Auto-Synced</span>
                <h3>DOST-PAGASA Mindanao PRSD</h3>
              </div>
              <ShieldAlert aria-hidden="true" />
            </header>
            {monitoring?.pagasa.available ? (
              <div className="dm-card-body">
                <p className="dm-metric-highlight">
                  {monitoring.pagasa.rainfallWarningTitle ??
                    "No Heavy Rainfall Warning currently issued"}
                </p>
                {monitoring.pagasa.rainfallWarningIssuedAt && (
                  <p className="dm-meta-line">
                    <Clock3 aria-hidden="true" /> Issued:{" "}
                    <strong>{monitoring.pagasa.rainfallWarningIssuedAt}</strong>
                  </p>
                )}
                <p className="dm-detail-text">
                  <strong>Bukidnon / Malaybalay status:</strong>{" "}
                  {monitoring.pagasa.bukidnonSeverity === "none"
                    ? "Not listed in active Red, Orange, or Yellow warning zones."
                    : `Named under ${monitoring.pagasa.bukidnonSeverity.toUpperCase()} tier (${monitoring.pagasa.matchedTerms.join(", ")}).`}
                </p>
                {monitoring.pagasa.thunderstormAdvisoryText && (
                  <p className="dm-sub-box">
                    <strong>Thunderstorm Advisory:</strong>{" "}
                    {monitoring.pagasa.thunderstormAdvisoryText.slice(0, 220)}
                  </p>
                )}
                {monitoring.pagasa.dailySynopsisText && (
                  <p className="dm-sub-box">
                    <strong>PAGASA Synopsis ({monitoring.pagasa.dailySynopsisIssuedAt ?? "Latest"}):</strong>{" "}
                    {monitoring.pagasa.dailySynopsisText.slice(0, 260)}
                  </p>
                )}
              </div>
            ) : (
              <div className="dm-card-body">
                <p className="dm-unavailable-note">
                  {loading
                    ? "Connecting to PAGASA Mindanao PRSD…"
                    : monitoring?.pagasa.error ??
                      "Live PAGASA Mindanao PRSD feed is currently unavailable. Visit PAGASA directly for the latest bulletin."}
                </p>
              </div>
            )}
            <footer className="dm-card-footer">
              <a href={PAGASA_MINPRSD_URL} target="_blank" rel="noreferrer">
                PAGASA #MINPRSD <ExternalLink aria-hidden="true" />
              </a>
              <a href={PAGASA_FLOOD_URL} target="_blank" rel="noreferrer">
                PAGASA Flood Bulletins <ExternalLink aria-hidden="true" />
              </a>
            </footer>
          </article>

          {/* Card 2: Rainfall & Weather Conditions */}
          <article className="dm-card">
            <header className="dm-card-header">
              <div>
                <span className="dm-tier-tag is-forecast">Forecast / Modeled</span>
                <h3>Malaybalay Rainfall &amp; Weather</h3>
              </div>
              <CloudRain aria-hidden="true" />
            </header>
            {monitoring?.rainfall.available ? (
              <div className="dm-card-body">
                <dl className="dm-kpi-grid">
                  <div>
                    <dt>Current Rain (1h)</dt>
                    <dd>
                      {monitoring.rainfall.currentPrecipitationMm !== null
                        ? `${monitoring.rainfall.currentPrecipitationMm.toFixed(1)} mm`
                        : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt>Next 24h Total</dt>
                    <dd>
                      {monitoring.rainfall.next24hTotalRainfallMm !== null
                        ? `${monitoring.rainfall.next24hTotalRainfallMm.toFixed(1)} mm`
                        : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt>Peak Hourly</dt>
                    <dd>
                      {monitoring.rainfall.peakHourlyRainfallMm !== null
                        ? `${monitoring.rainfall.peakHourlyRainfallMm.toFixed(1)} mm/h`
                        : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt>Peak Rain Prob.</dt>
                    <dd>
                      {monitoring.rainfall.peakRainProbabilityPct !== null
                        ? `${monitoring.rainfall.peakRainProbabilityPct}%`
                        : "—"}
                    </dd>
                  </div>
                </dl>
                <p className="dm-meta-line">
                  <Droplets aria-hidden="true" /> Temp:{" "}
                  {monitoring.rainfall.temperatureC !== null
                    ? `${Math.round(monitoring.rainfall.temperatureC)}°C`
                    : "—"}{" "}
                  · Humidity:{" "}
                  {monitoring.rainfall.relativeHumidityPct !== null
                    ? `${monitoring.rainfall.relativeHumidityPct}%`
                    : "—"}{" "}
                  · Wind:{" "}
                  {monitoring.rainfall.windSpeedKmh !== null
                    ? `${Math.round(monitoring.rainfall.windSpeedKmh)} km/h`
                    : "—"}
                </p>
                <p className="dm-meta-line">
                  <Clock3 aria-hidden="true" /> Model timestamp:{" "}
                  <strong>{monitoring.rainfall.observedTime ?? "Latest"} (PHT)</strong>
                </p>
              </div>
            ) : (
              <div className="dm-card-body">
                <p className="dm-unavailable-note">
                  {loading
                    ? "Loading Open-Meteo rainfall model…"
                    : "Modelled rainfall forecast is temporarily unavailable."}
                </p>
              </div>
            )}
            <footer className="dm-card-footer">
              <span>Model-based forecast — not a physical rain gauge</span>
              <a href="https://open-meteo.com/en/docs" target="_blank" rel="noreferrer">
                Open-Meteo <ExternalLink aria-hidden="true" />
              </a>
            </footer>
          </article>

          {/* Card 3: Sawaga River Physical Gauge vs. GloFAS Discharge Model */}
          <article className="dm-card">
            <header className="dm-card-header">
              <div>
                <span className="dm-tier-tag is-forecast">
                  Forecast / Modeled · No Live Gauge
                </span>
                <h3>Sawaga River Hydrological Monitor</h3>
              </div>
              <Waves aria-hidden="true" />
            </header>
            <div className="dm-card-body">
              <div className="dm-gauge-unavailable-box" role="note">
                <strong>Sawaga River Level: Data Unavailable</strong>
                <p>Monitoring status: no verified station feed connected · Last recorded update: unavailable</p>
                <p>{physicalGauge.reason}</p>
                <p>Reference sources: {physicalGauge.officialReferenceUrls.map((source, index) => <span key={source.url}>{index > 0 ? " · " : ""}<a href={source.url} target="_blank" rel="noreferrer">{source.label}</a></span>)}</p>
              </div>

              {monitoring?.glofas.available ? (
                <div className="dm-glofas-block">
                  <span className="dm-glofas-label">
                    Copernicus GloFAS v4 Modeled Discharge (Sawaga Grid Cell)
                  </span>
                  <dl className="dm-kpi-grid">
                    <div>
                      <dt>Today ({monitoring.glofas.todayDate})</dt>
                      <dd>
                        {monitoring.glofas.todayDischargeM3s !== null
                          ? `${monitoring.glofas.todayDischargeM3s.toFixed(2)} m³/s`
                          : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt>7-Day Modeled Peak</dt>
                      <dd>
                        {monitoring.glofas.peak7DayDischargeM3s !== null
                          ? `${monitoring.glofas.peak7DayDischargeM3s.toFixed(2)} m³/s`
                          : "—"}
                      </dd>
                    </div>
                  </dl>
                  <p className="dm-meta-line">
                    Peak forecast date: <strong>{monitoring.glofas.peak7DayDate ?? "—"}</strong> ·
                    Grid:{" "}
                    {monitoring.glofas.gridLatitude !== null &&
                    monitoring.glofas.gridLongitude !== null
                      ? `${monitoring.glofas.gridLatitude.toFixed(3)}°N, ${monitoring.glofas.gridLongitude.toFixed(3)}°E`
                      : "Sawaga catchment"}
                  </p>
                </div>
              ) : (
                <p className="dm-unavailable-note">
                  {loading
                    ? "Loading Copernicus GloFAS discharge model…"
                    : "GloFAS modeled river discharge is currently unavailable."}
                </p>
              )}
            </div>
            <footer className="dm-card-footer">
              <span>Hydrological model guidance — not a measured river stage</span>
              <a
                href="https://open-meteo.com/en/docs/flood-api"
                target="_blank"
                rel="noreferrer"
              >
                GloFAS API <ExternalLink aria-hidden="true" />
              </a>
            </footer>
          </article>
        </div>
      </section>

      {/* Sawaga River Corridor Barangays & MGB Landslide Guidance */}
      <section className="section container dm-corridors-section">
        <div className="dm-two-col">
          {/* Sawaga River Corridor */}
          <article className="dm-panel">
            <header className="dm-panel-header">
              <div>
                <span className="dm-tier-tag is-verified">Manually Verified · NOAH Basin</span>
                <h3>Sawaga River Corridor Barangays ({sawagaBarangays.length})</h3>
              </div>
              <MapPin aria-hidden="true" />
            </header>
            <p className="dm-panel-desc">
              Verified barangays along the Sawaga River main stem from Mount Kitanglad headwaters
              through Poblacion and southward toward the Pulangi River. Select any barangay to open
              its microsite and barangay-level Project NOAH hazard profile.
            </p>
            <div className="dm-barangay-chips">
              {sawagaBarangays.map((b) => (
                <Link
                  key={b.slug}
                  to={`/barangays/${b.slug}`}
                  className="dm-barangay-chip"
                >
                  <span>Brgy. {b.name}</span>
                  <ArrowRight aria-hidden="true" />
                </Link>
              ))}
            </div>
          </article>

          {/* MGB Landslide & Upland Guidance */}
          <article className="dm-panel">
            <header className="dm-panel-header">
              <div>
                <span className="dm-tier-tag is-forecast">
                  Forecast / Modeled · MGB Reference
                </span>
                <h3>Upland &amp; Landslide-Prone Barangays ({uplandBarangays.length})</h3>
              </div>
              <Mountain aria-hidden="true" />
            </header>
            <p className="dm-panel-desc">
              Mountainous and steep-slope barangays along Mount Kitanglad, Pantaron Range, and Upper
              Pulangi require heightened vigilance during sustained rainfall. Check official DENR-MGB
              1:10,000 Geohazard Maps for parcel-level landslide susceptibility.
            </p>
            <details className="dm-upland-details">
              <summary>View guidance for {uplandBarangays.length} {uplandBarangays.length === 1 ? "barangay" : "barangays"}</summary>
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

      {/* Data Provenance & Automated Synchronization Audit */}
      <section className="section container dm-audit-section" aria-labelledby="dm-audit-title">
        <div className="dm-section-heading">
          <div>
            <span className="eyebrow">
              <Activity aria-hidden="true" /> Source Verification &amp; Sync Transparency
            </span>
            <h2 id="dm-audit-title">
              Data Provenance, Official Agencies &amp; Automated Sync Health
            </h2>
          </div>
        </div>

        {/* 5-Tier Data Provenance Legend */}
        <div className="dm-provenance-grid" aria-label="Data provenance categories">
          {PROVENANCE_LEGEND.map((item) => (
            <div key={item.tier} className="dm-provenance-card">
              <strong>{item.tier}</strong>
              <p>{item.summary}</p>
            </div>
          ))}
        </div>

        {/* Source Check Tables */}
        <div className="dm-two-col dm-audit-tables">
          {/* Disaster Monitoring Source Checks */}
          <article className="dm-panel">
            <header className="dm-panel-header">
              <div>
                <h3>Disaster Monitoring Upstream Checks</h3>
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

          {/* Automated Government Data Sync Health */}
          <article className="dm-panel">
            <header className="dm-panel-header">
              <div>
                <h3>Government Data &amp; Livestream Sync Status</h3>
                <p className="dm-panel-sub">
                  {govSync?.syncedAt
                    ? `${govSync.lastSuccessfulSyncAt ? "Last complete check" : "Latest partial check"}: ${formatManilaTimestamp(govSync.syncedAt)} · ${govSync.succeededSourcesCount ?? 0}/${govSync.checkedSourcesCount ?? 0} sources reached`
                    : "Government sources are checked on request; scheduled GitHub Actions checks also audit source availability."}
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
                              ? `Synced · ${log.itemsFound} items · ${log.attempts} attempt${log.attempts > 1 ? "s" : ""} · ${log.durationMs}ms`
                              : `Failed (${log.error ?? "unreachable"}) · ${log.attempts} attempts`}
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
                Monitored official sources include City Government of Malaybalay RSS feeds,
                Sangguniang Panlungsod session livestreams, BAC procurement broadcasts, PESO
                Malaybalay, BPLD, City Agriculture, and City Veterinary Office.
              </p>
            )}
          </article>
        </div>

        {/* Authoritative Agencies Grid */}
        <div className="dm-agencies-grid" aria-label="Authoritative disaster agencies">
          {agencies.map((agency) => (
            <a
              key={agency.id}
              href={agency.url}
              target="_blank"
              rel="noreferrer"
              className="dm-agency-card"
            >
              <span className="dm-agency-tier">{agency.provenanceTier}</span>
              <strong>
                {agency.name} <ExternalLink aria-hidden="true" />
              </strong>
              <p>{agency.role}</p>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
