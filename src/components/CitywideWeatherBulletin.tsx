import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Clock3, CloudRain, RefreshCw, ShieldAlert } from "lucide-react";
import {
  PAGASA_MINPRSD_URL,
  PAGASA_WEATHER_URL,
  type DisasterMonitoringPayload,
  type WarningLevel,
} from "../disasterMonitoring";

type BulletinState =
  | { status: "loading" }
  | { status: "unavailable" }
  | { status: "ready"; data: CitywideWeatherBulletinPayload; refreshing: boolean; refreshFailed: boolean };

type CitywideWeatherBulletinPayload = Pick<DisasterMonitoringPayload, "ok" | "checkedAt"> & {
  warning: Pick<DisasterMonitoringPayload["warning"], "level" | "headline" | "rationale" | "basis" | "isOfficialEmergencyWarning">;
  pagasa: Pick<DisasterMonitoringPayload["pagasa"],
    | "available"
    | "rainfallWarningTitle"
    | "rainfallWarningIssuedAt"
    | "rainfallWarningText"
    | "dailySynopsisIssuedAt"
    | "dailySynopsisText"
    | "bukidnonSeverity"
    | "regionalActiveWarning"
    | "sourceLabel"
    | "sourceUrl"
  >;
};

const WARNING_LEVELS: WarningLevel[] = ["Normal", "Advisory", "Alert", "Critical", "Unavailable"];
const PAGASA_SEVERITIES = ["red", "orange", "yellow", "advisory", "none"] as const;

function isMonitoringPayload(value: unknown): value is CitywideWeatherBulletinPayload {
  if (!value || typeof value !== "object") return false;
  const payload = value as Partial<CitywideWeatherBulletinPayload>;
  const warning = payload.warning;
  const pagasa = payload.pagasa;
  return (
    payload.ok === true &&
    typeof payload.checkedAt === "string" &&
    Boolean(warning && WARNING_LEVELS.includes(warning.level) && typeof warning.headline === "string" && typeof warning.rationale === "string" && typeof warning.isOfficialEmergencyWarning === "boolean") &&
    Boolean(pagasa && typeof pagasa.available === "boolean" && typeof pagasa.sourceLabel === "string" && typeof pagasa.sourceUrl === "string" && typeof pagasa.regionalActiveWarning === "boolean" && PAGASA_SEVERITIES.includes(pagasa.bukidnonSeverity) && (typeof pagasa.dailySynopsisText === "string" || pagasa.dailySynopsisText === null) && (typeof pagasa.dailySynopsisIssuedAt === "string" || pagasa.dailySynopsisIssuedAt === null) && (typeof pagasa.rainfallWarningTitle === "string" || pagasa.rainfallWarningTitle === null) && (typeof pagasa.rainfallWarningIssuedAt === "string" || pagasa.rainfallWarningIssuedAt === null) && (typeof pagasa.rainfallWarningText === "string" || pagasa.rainfallWarningText === null))
  );
}

function formatManilaTimestamp(value?: string | null): string {
  if (!value) return "Not provided by source";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(parsed);
}

function getStatus(data: CitywideWeatherBulletinPayload) {
  const { warning, pagasa } = data;
  const officialLocalWarning =
    warning.basis === "official-pagasa-advisory" &&
    warning.isOfficialEmergencyWarning &&
    ["Advisory", "Alert", "Critical"].includes(warning.level);

  if (!pagasa.available || warning.level === "Unavailable") {
    return { label: "PAGASA check unavailable", tone: "unavailable" };
  }
  if (!officialLocalWarning) {
    return {
      label: pagasa.regionalActiveWarning
        ? "Regional bulletin · no warning matched to Malaybalay"
        : "No active warning matched to Malaybalay",
      tone: "clear",
    };
  }
  const severity = pagasa.bukidnonSeverity;
  const label = severity === "red"
    ? "Red rainfall warning"
    : severity === "orange"
      ? "Orange rainfall warning"
      : severity === "yellow"
        ? "Yellow rainfall warning"
        : "Weather advisory";
  return { label, tone: severity === "none" ? "advisory" : severity };
}

export default function CitywideWeatherBulletin({ compact = false }: { compact?: boolean }) {
  const [state, setState] = useState<BulletinState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const requestRefresh = useCallback(() => {
    setState((previous) => previous.status === "ready"
      ? { ...previous, refreshing: true, refreshFailed: false }
      : { status: "loading" });
    setAttempt((value) => value + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/disaster-monitoring", {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(`PAGASA status request failed (${response.status})`);
        const payload: unknown = await response.json();
        if (!isMonitoringPayload(payload)) throw new Error("PAGASA status response was incomplete");
        if (!controller.signal.aborted) {
          setState({ status: "ready", data: payload, refreshing: false, refreshFailed: false });
        }
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setState((previous) => previous.status === "ready"
          ? { ...previous, refreshing: false, refreshFailed: true }
          : { status: "unavailable" });
      });

    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    const timer = window.setInterval(requestRefresh, 15 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [requestRefresh]);

  const readyState = state.status === "ready" ? state : null;
  const ready = readyState?.data ?? null;
  const status = ready ? getStatus(ready) : null;

  return (
    <section
      className={`section container citywide-weather-bulletin${compact ? " is-compact" : ""}`}
      aria-labelledby="citywide-weather-bulletin-title"
    >
      <article className={`citywide-weather-card${status ? ` is-${status.tone}` : ""}`}>
        <header className="citywide-weather-card-header">
          <span className="citywide-weather-icon" aria-hidden="true"><CloudRain /></span>
          <div>
            <span className="citywide-weather-kicker">Malaybalay City · Official weather update</span>
            <h2 id="citywide-weather-bulletin-title">DOST-PAGASA Mindanao Advisories &amp; Synopsis</h2>
          </div>
          <span className={`citywide-weather-status${status ? ` is-${status.tone}` : ""}`} role="status">
            {status?.label ?? (state.status === "loading" ? "Checking official sources" : "Source unavailable")}
          </span>
        </header>

        {ready && readyState ? (
          <div className="citywide-weather-card-content" aria-live="polite">
            {ready.pagasa.rainfallWarningTitle && ready.pagasa.regionalActiveWarning ? (
              <div className="citywide-weather-regional-note">
                <strong>{ready.pagasa.rainfallWarningTitle}</strong>
                {ready.pagasa.rainfallWarningIssuedAt ? <span>Issued {ready.pagasa.rainfallWarningIssuedAt}</span> : null}
                {ready.pagasa.rainfallWarningText ? <p>{ready.pagasa.rainfallWarningText}</p> : null}
              </div>
            ) : null}
            {ready.warning.isOfficialEmergencyWarning && ready.warning.basis === "official-pagasa-advisory" ? (
              <div className="citywide-weather-warning-summary">
                <strong>{ready.warning.headline}</strong>
                <p>{ready.warning.rationale}</p>
              </div>
            ) : null}
            <p className="citywide-weather-synopsis">
              {ready.pagasa.dailySynopsisText ?? "The latest PAGASA daily synopsis is not available in the current feed."}
            </p>
            <div className="citywide-weather-card-meta">
              <span><Clock3 aria-hidden="true" />
                {ready.pagasa.dailySynopsisIssuedAt
                  ? `Synopsis issued ${ready.pagasa.dailySynopsisIssuedAt} · checked ${formatManilaTimestamp(ready.checkedAt)} PHT`
                  : `Source checked ${formatManilaTimestamp(ready.checkedAt)} PHT`}
              </span>
              {readyState.refreshFailed ? <span className="citywide-weather-refresh-note">Refresh failed; showing the last retrieved update.</span> : null}
              <button type="button" onClick={requestRefresh} disabled={readyState.refreshing}>
                <RefreshCw aria-hidden="true" className={readyState.refreshing ? "spin" : ""} />
                {readyState.refreshing ? "Checking…" : "Refresh"}
              </button>
            </div>
          </div>
        ) : (
          <div className="citywide-weather-card-content" role="status">
            <p className="citywide-weather-synopsis">
              {state.status === "loading"
                ? "Checking the latest DOST-PAGASA Mindanao bulletin and synopsis…"
                : "The official bulletin feed could not be checked. No warning status is inferred; open PAGASA for current information."}
            </p>
            {state.status === "unavailable" ? (
              <button type="button" className="citywide-weather-retry" onClick={requestRefresh}>
                <RefreshCw aria-hidden="true" /> Try again
              </button>
            ) : null}
          </div>
        )}

        <footer className="citywide-weather-card-footer">
          <span><ShieldAlert aria-hidden="true" /> Official information from DOST-PAGASA. Model forecasts are shown separately.</span>
          <a href={PAGASA_MINPRSD_URL} target="_blank" rel="noreferrer">Mindanao advisories <ArrowUpRight aria-hidden="true" /></a>
          <a href={PAGASA_WEATHER_URL} target="_blank" rel="noreferrer">Daily synopsis <ArrowUpRight aria-hidden="true" /></a>
        </footer>
      </article>
    </section>
  );
}
