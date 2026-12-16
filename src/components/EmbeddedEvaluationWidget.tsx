import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ExternalLink, Info } from "lucide-react";
import { EvalDropdown } from "./EvalDropdown";
import { barangayMicrosites } from "../barangayProfiles";
import {
  getPerformanceStatusLabel,
  getPerformanceTone,
  getPerformanceUrgencyText,
} from "../evaluation/aggregation";
import { evaluationSubdomainUrlForBarangay } from "../evaluation/subdomain";
import {
  OFFICE_TYPE_LABELS,
  OFFICE_UNIT_META,
  type OfficePerformanceSummary,
  type PublicEvaluationComment,
} from "../evaluation/types";

function EmbedStarIcon({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="eval-clean-star is-filled eval-embed-star-icon"
    >
      <path d="M12 2.4c.42 0 .8.24.98.62l2.46 5.02 5.54.8c.42.06.77.36.9.76.13.4.02.84-.28 1.14l-4.01 3.91.95 5.52c.07.42-.1.84-.44 1.09-.35.25-.8.28-1.18.08L12 18.74l-4.92 2.6c-.38.2-.83.17-1.18-.08-.34-.25-.51-.67-.44-1.09l.95-5.52-4.01-3.91a1.09 1.09 0 0 1-.28-1.14c.13-.4.48-.7.9-.76l5.54-.8 2.46-5.02c.18-.38.56-.62.98-.62Z" />
    </svg>
  );
}

type EmbeddedPayload = {
  ok: boolean;
  periodKey: string;
  summaries: OfficePerformanceSummary[];
  comments: PublicEvaluationComment[];
};

type EmbeddedEvaluationWidgetProps = {
  barangaySlug?: string;
  barangayName?: string;
  compact?: boolean;
};

export function EmbeddedEvaluationWidget({
  barangaySlug,
  barangayName,
  compact = false,
}: EmbeddedEvaluationWidgetProps) {
  const [selectedSlug, setSelectedSlug] = useState(barangaySlug || "casisang");
  const [payload, setPayload] = useState<EmbeddedPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const isHomepageSpotlight = !barangaySlug;
  const activeSlug = barangaySlug || selectedSlug;
  const activeBarangay = useMemo(
    () =>
      barangayMicrosites.find((b) => b.slug === activeSlug) ??
      barangayMicrosites[0],
    [activeSlug],
  );

  useEffect(() => {
    let cancelled = false;
    // On the main BetterMC homepage, fetch citywide summaries so residents can see
    // which barangays are excelling (green), moderate (orange), or not performing (red).
    const endpoint = isHomepageSpotlight
      ? "/api/evaluations"
      : `/api/evaluations?barangay=${encodeURIComponent(activeSlug)}`;
    fetch(endpoint)
      .then((res) => (res.ok ? (res.json() as Promise<EmbeddedPayload>) : null))
      .then((json) => {
        if (!cancelled) {
          if (json?.ok) setPayload(json);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeSlug, isHomepageSpotlight]);

  const bgSummary = payload?.summaries.find(
    (s) => s.barangaySlug === activeSlug && s.officeType === "barangay_government",
  );
  const skSummary = payload?.summaries.find(
    (s) => s.barangaySlug === activeSlug && s.officeType === "sk",
  );

  const citywideSpotlight = useMemo(() => {
    if (!isHomepageSpotlight || !payload?.summaries) return [];
    const rated = payload.summaries.filter((s) => s.reviewCount > 0 && s.averageRating !== null);
    const excelling = rated
      .filter((s) => getPerformanceTone(s.performanceStatus) === "excelling")
      .sort((a, b) => (b.averageRating ?? 0) - (a.averageRating ?? 0))
      .slice(0, 2);
    const moderate = rated
      .filter((s) => getPerformanceTone(s.performanceStatus) === "moderate")
      .sort((a, b) => (b.averageRating ?? 0) - (a.averageRating ?? 0))
      .slice(0, 1);
    const notPerforming = rated
      .filter((s) => getPerformanceTone(s.performanceStatus) === "not_performing")
      .sort((a, b) => (a.averageRating ?? 0) - (b.averageRating ?? 0))
      .slice(0, 1);
    return [...excelling, ...moderate, ...notPerforming];
  }, [isHomepageSpotlight, payload]);

  const latestComment = useMemo(() => {
    if (!payload?.comments) return null;
    return payload.comments.find((c) => c.barangaySlug === activeSlug) ?? null;
  }, [payload, activeSlug]);

  const standaloneUrl = evaluationSubdomainUrlForBarangay(activeSlug);

  return (
    <section
      className={`section container eval-embed-section${compact ? " is-compact" : ""}`}
      aria-labelledby={`eval-embed-heading-${activeSlug}`}
    >
      <div className="eval-embed-card">
        <div className="eval-embed-header">
          <div className="eval-embed-heading-copy">
            <span className="office-section-eyebrow">
              Barangay &amp; SK Performance · {payload?.periodKey ?? "2026-Q4"}
            </span>
            <h2 id={`eval-embed-heading-${activeSlug}`}>
              {barangayName
                ? `${barangayName} Office Ratings`
                : "Rate Your Barangay & SK Offices"}
            </h2>
            <p className="eval-embed-sub">
              {isHomepageSpotlight
                ? "Track which Malaybalay barangays are excelling, need attention, or are underperforming based on verified resident evaluations."
                : "Rate Barangay Government and SK offices anonymously. Moderated by BetterMC, no email required."}
            </p>
          </div>

          {isHomepageSpotlight ? (
            <div className="eval-embed-picker">
              <EvalDropdown
                ariaLabel="Choose barangay to preview ratings"
                align="right"
                value={selectedSlug}
                onChange={(val) => setSelectedSlug(val)}
                searchable
                searchPlaceholder="Search 46 barangays..."
                options={barangayMicrosites.map((b) => ({
                  value: b.slug,
                  label: `Barangay ${b.name}`,
                }))}
              />
            </div>
          ) : null}
        </div>

        {isHomepageSpotlight && citywideSpotlight.length > 0 ? (
          <div className="eval-embed-block" aria-label="Citywide barangay performance standings">
            <span className="eval-embed-block-label">Citywide Barangay Standings</span>
            <div className="eval-spotlight-grid">
              {citywideSpotlight.map((item) => {
                const tone = getPerformanceTone(item.performanceStatus);
                return (
                  <Link
                    key={`${item.barangaySlug}-${item.officeType}`}
                    to={`/evaluations?barangay=${item.barangaySlug}`}
                    className={`eval-spotlight-card is-tone-${tone}`}
                  >
                    <div className="eval-spotlight-top">
                      <span className={`eval-status-badge eval-spotlight-status is-tone-${tone}`}>
                        {getPerformanceStatusLabel(item.performanceStatus)}
                      </span>
                      <span className="eval-spotlight-score">
                        <span>{item.averageRating?.toFixed(1)}</span>
                        <EmbedStarIcon size={16} />
                      </span>
                    </div>
                    <strong className="eval-spotlight-name">Barangay {item.barangayName}</strong>
                    <span className="eval-spotlight-office">
                      {OFFICE_TYPE_LABELS[item.officeType]} ·{" "}
                      {getPerformanceUrgencyText(item.performanceStatus)}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="eval-embed-block">
          <span className="eval-embed-block-label">
            {isHomepageSpotlight
              ? `Barangay ${activeBarangay.name} Office Ratings`
              : "Office Star Ratings"}
          </span>
          <div className="eval-embed-grid">
            {([
              { key: "barangay_government", summary: bgSummary },
              { key: "sk", summary: skSummary },
            ] as const).map(({ key, summary }) => {
              const tone = getPerformanceTone(summary?.performanceStatus);
              return (
                <article key={key} className={`eval-embed-stat is-tone-${tone}`}>
                  <div className="eval-embed-stat-top">
                    <strong>{OFFICE_TYPE_LABELS[key]}</strong>
                    <span className={`eval-status-badge is-tone-${tone}`}>
                      {getPerformanceStatusLabel(summary?.performanceStatus)}
                    </span>
                  </div>
                  {loading ? (
                    <div className="eval-skeleton" aria-hidden="true">
                      <span />
                    </div>
                  ) : (
                    <div className="eval-embed-score-line">
                      <EmbedStarIcon size={24} />
                      <strong className="eval-embed-score-num">
                        {summary?.averageRating !== null && summary?.averageRating !== undefined
                          ? summary.averageRating.toFixed(1)
                          : "—"}
                      </strong>
                      <span>
                        ({summary?.reviewCount ?? 0}{" "}
                        {summary?.reviewCount === 1 ? "review" : "reviews"})
                      </span>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>

        <div className="eval-embed-block">
          <span className="eval-embed-block-label">
            Latest Community Comment · Barangay {activeBarangay.name}
          </span>
          {latestComment ? (
            <div className="eval-embed-quote">
              <div className="eval-embed-quote-meta">
                <code className="eval-code eval-anon-label">{latestComment.anonymousLabel}</code>
                <span className="eval-unit-chip">
                  {OFFICE_UNIT_META[latestComment.officeUnit].label}
                </span>
                <span className="eval-comment-rating-pill">
                  <span>{latestComment.rating.toFixed(1)}</span>
                  <EmbedStarIcon size={15} />
                </span>
              </div>
              <blockquote className="eval-quote-text">“{latestComment.comment}”</blockquote>
            </div>
          ) : (
            <div className="eval-embed-quote eval-embed-quote-empty">
              <p>
                No approved community comments yet for Barangay {activeBarangay.name}. Select{" "}
                <strong>Rate {activeBarangay.name} Offices</strong> below to be the first verified
                resident to share anonymous feedback.
              </p>
            </div>
          )}
        </div>

        <div className="eval-embed-guide" aria-label="How barangay evaluations work">
          <div className="eval-embed-guide-head">
            <Info size={16} aria-hidden="true" />
            <strong>How to use this evaluation desk</strong>
          </div>
          <ol className="eval-embed-guide-steps">
            <li>
              <strong>Pick your barangay</strong> above to view Barangay Government and SK ratings.
            </li>
            <li>
              <strong>Verify privately &amp; rate</strong> — confirm residency with your Barangay ID
              or mobile code (no email required; identity stays hidden as{" "}
              <code className="eval-code">Resident #xxxx</code>).
            </li>
            <li>
              <strong>Rate the office, not individuals</strong> — avoid personal names, phone
              numbers, or addresses. Every comment is moderated before publishing.
            </li>
          </ol>
          <p className="eval-embed-disclaimer">
            <strong>Disclaimer:</strong> Ratings and comments reflect independent, verified resident
            feedback submitted on BetterMC — not an official City Government or DILG audit. Handled
            in accordance with the Philippines Data Privacy Act (RA 10173).
          </p>
        </div>

        <div className="eval-embed-actions">
          <Link
            className="button primary eval-cta-btn"
            to={`/evaluations?barangay=${activeBarangay.slug}#rate-form`}
          >
            Rate {activeBarangay.name} Offices
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
          <a
            className="button secondary eval-cta-btn"
            href={standaloneUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={15} aria-hidden="true" />
            evaluate.bettermalaybalay.cloud
          </a>
        </div>
      </div>
    </section>
  );
}
