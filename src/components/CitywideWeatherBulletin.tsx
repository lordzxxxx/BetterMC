import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Clock3, RefreshCw, ShieldAlert } from "lucide-react";
import {
  PAGASA_MINPRSD_URL,
  PAGASA_WEATHER_URL,
  type DisasterMonitoringPayload,
  getPagasaLocalWeatherContext,
} from "../disasterMonitoring";

type BulletinState =
  | { status: "loading" }
  | { status: "unavailable" }
  | { status: "ready"; data: CitywideWeatherBulletinPayload; refreshing: boolean; refreshFailed: boolean };

type CitywideWeatherBulletinPayload = Pick<DisasterMonitoringPayload, "ok" | "checkedAt"> & {
  pagasa: Pick<DisasterMonitoringPayload["pagasa"],
    | "available"
    | "rainfallWarningTitle"
    | "rainfallWarningIssuedAt"
    | "dailySynopsisIssuedAt"
    | "dailySynopsisText"
    | "bukidnonSeverity"
    | "matchedTerms"
    | "regionalActiveWarning"
    | "sourceLabel"
    | "sourceUrl"
  >;
};

const PAGASA_SEVERITIES = ["red", "orange", "yellow", "advisory", "none"] as const;

function isMonitoringPayload(value: unknown): value is CitywideWeatherBulletinPayload {
  if (!value || typeof value !== "object") return false;
  const payload = value as Partial<CitywideWeatherBulletinPayload>;
  const pagasa = payload.pagasa;
  return (
    payload.ok === true &&
    typeof payload.checkedAt === "string" &&
    Boolean(pagasa && typeof pagasa.available === "boolean" && typeof pagasa.sourceLabel === "string" && typeof pagasa.sourceUrl === "string" && typeof pagasa.regionalActiveWarning === "boolean" && PAGASA_SEVERITIES.includes(pagasa.bukidnonSeverity) && Array.isArray(pagasa.matchedTerms) && pagasa.matchedTerms.every((term) => typeof term === "string") && (typeof pagasa.dailySynopsisText === "string" || pagasa.dailySynopsisText === null) && (typeof pagasa.dailySynopsisIssuedAt === "string" || pagasa.dailySynopsisIssuedAt === null) && (typeof pagasa.rainfallWarningTitle === "string" || pagasa.rainfallWarningTitle === null) && (typeof pagasa.rainfallWarningIssuedAt === "string" || pagasa.rainfallWarningIssuedAt === null))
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
  const { pagasa } = data;
  if (!pagasa.available) {
    return { label: "PAGASA check unavailable", tone: "unavailable" };
  }
  const localContext = getPagasaLocalWeatherContext(pagasa);
  return { label: localContext.statusLabel, tone: localContext.tone };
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
  const localContext = ready?.pagasa.available ? getPagasaLocalWeatherContext(ready.pagasa) : null;

  return (
    <section
      className={`section container citywide-weather-bulletin${compact ? " is-compact" : ""}`}
      aria-labelledby="citywide-weather-bulletin-title"
    >
      <article className={`citywide-weather-card${status ? ` is-${status.tone}` : ""}`}>
        <header className="citywide-weather-card-header">
          <div>
            <span className="citywide-weather-kicker">Malaybalay City · Official DOST-PAGASA update</span>
            <h2 id="citywide-weather-bulletin-title">Weather update for Malaybalay City</h2>
          </div>
          <span className={`citywide-weather-status${status ? ` is-${status.tone}` : ""}`} role="status">
            {status?.label ?? (state.status === "loading" ? "Checking official sources" : "Source unavailable")}
          </span>
        </header>

        {ready && readyState ? (
          <div className="citywide-weather-card-content" aria-live="polite">
            <div className="citywide-weather-content-grid">
              <section className={`citywide-weather-local-summary is-${localContext?.tone ?? "unavailable"}`} aria-label="Malaybalay City warning status">
                <span className="citywide-weather-local-label">Malaybalay City status</span>
                <h3>{localContext?.headline ?? "Current PAGASA status is unavailable"}</h3>
                <p>{localContext?.detail ?? "The official feed could not be verified. No active or clear status is inferred; check PAGASA directly."}</p>
              </section>
              <section className="citywide-weather-regional-context" aria-label="Regional PAGASA source context">
                <div className="citywide-weather-regional-heading">
                  <span className="citywide-weather-local-label">Regional bulletin · Mindanao PRSD</span>
                  {ready.pagasa.available && ready.pagasa.rainfallWarningIssuedAt ? <time>{ready.pagasa.rainfallWarningIssuedAt}</time> : null}
                </div>
                <strong className="citywide-weather-bulletin-title">
                  {!ready.pagasa.available
                    ? "Current regional bulletin unavailable"
                    : ready.pagasa.rainfallWarningTitle ?? "No active rainfall warning in the current feed"}
                </strong>
                <div className="citywide-weather-synopsis-block">
                  <span>Daily regional synopsis</span>
                  <p>{ready.pagasa.available
                    ? ready.pagasa.dailySynopsisText ?? "The latest PAGASA daily synopsis is not available in the current feed."
                    : "The official feed could not be checked; no current synopsis is shown."}</p>
                  {ready.pagasa.available && ready.pagasa.dailySynopsisIssuedAt ? <time>Issued {ready.pagasa.dailySynopsisIssuedAt}</time> : null}
                </div>
              </section>
            </div>
            <div className="citywide-weather-card-meta">
              <span><Clock3 aria-hidden="true" />
                {`Source checked ${formatManilaTimestamp(ready.checkedAt)} PHT`}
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
          <span><ShieldAlert aria-hidden="true" /> Regional source context is shown separately from Malaybalay-specific matches.</span>
          <a href={PAGASA_MINPRSD_URL} target="_blank" rel="noreferrer">Open regional bulletin <ArrowUpRight aria-hidden="true" /></a>
          <a href={PAGASA_WEATHER_URL} target="_blank" rel="noreferrer">Daily synopsis <ArrowUpRight aria-hidden="true" /></a>
        </footer>
      </article>
    </section>
  );
}
