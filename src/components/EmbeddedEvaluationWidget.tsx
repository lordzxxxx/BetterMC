import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ExternalLink, Info } from "lucide-react";
import { barangayMicrosites } from "../barangayProfiles";
import {
  getPerformanceStatusLabel,
  getPerformanceTone,
  getPerformanceUrgencyText,
} from "../evaluation/aggregation";
import {
  EVALUATION_SUBDOMAIN_URL,
  evaluationSubdomainUrlForBarangay,
} from "../evaluation/subdomain";
import {
  OFFICE_TYPE_LABELS,
  OFFICE_UNIT_META,
  type OfficePerformanceSummary,
  type OfficeUnit,
  type PublicEvaluationComment,
  type PublicRightOfReply,
} from "../evaluation/types";

function EmbedStarIcon({ size = 20, filled = true }: { size?: number; filled?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`eval-clean-star ${filled ? "is-filled" : "is-empty"} eval-embed-star-icon`}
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
  replies?: PublicRightOfReply[];
};

type EmbeddedEvaluationWidgetProps = {
  barangaySlug?: string;
  barangayName?: string;
  compact?: boolean;
};

const UNITS_BY_OFFICE: Record<"barangay_government" | "sk", OfficeUnit[]> = {
  barangay_government: ["barangay_captain", "barangay_kagawads"],
  sk: ["sk_chairperson", "sk_kagawads"],
};

export function EmbeddedEvaluationWidget({
  barangaySlug,
  barangayName,
  compact = false,
}: EmbeddedEvaluationWidgetProps) {
  const [payload, setPayload] = useState<EmbeddedPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAllComments, setShowAllComments] = useState(false);

  const isHomepageSummary = !barangaySlug;
  const activeSlug = barangaySlug || "casisang";
  const activeBarangay = useMemo(
    () =>
      barangayMicrosites.find((b) => b.slug === activeSlug) ??
      barangayMicrosites[0],
    [activeSlug],
  );

  useEffect(() => {
    let cancelled = false;
    const endpoint = isHomepageSummary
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
  }, [activeSlug, isHomepageSummary]);

  // Homepage mode: ranked summary from highest-rated (top-serving) down to lowest-rated
  const rankedStandings = useMemo(() => {
    if (!isHomepageSummary || !payload?.summaries) return [];
    return payload.summaries
      .filter((s) => s.reviewCount > 0 && s.averageRating !== null)
      .sort((a, b) => {
        const diff = (b.averageRating ?? 0) - (a.averageRating ?? 0);
        if (Math.abs(diff) > 0.001) return diff;
        if (b.reviewCount !== a.reviewCount) return b.reviewCount - a.reviewCount;
        return a.barangayName.localeCompare(b.barangayName);
      });
  }, [isHomepageSummary, payload]);

  const homepageTotals = useMemo(() => {
    const totalReviews = rankedStandings.reduce((acc, s) => acc + s.reviewCount, 0);
    const ratedBarangays = new Set(rankedStandings.map((s) => s.barangaySlug)).size;
    const topEntry = rankedStandings[0] ?? null;
    const lowestEntry =
      rankedStandings.length > 1 ? rankedStandings[rankedStandings.length - 1] : null;
    return { totalReviews, ratedBarangays, topEntry, lowestEntry };
  }, [rankedStandings]);

  if (isHomepageSummary) {
    return (
      <section
        className={`section container eval-embed-section eval-home-summary-section${compact ? " is-compact" : ""}`}
        aria-labelledby="eval-home-summary-heading"
      >
        <div className="eval-embed-card eval-home-summary-card">
          <div className="eval-home-summary-head">
            <div className="eval-embed-heading-copy">
              <span className="office-section-eyebrow">
                Community Accountability · {payload?.periodKey ?? "2026-Q4"}
              </span>
              <h2 id="eval-home-summary-heading">
                Barangay &amp; SK Community Ratings
              </h2>
              <p className="eval-embed-sub">
                See how Malaybalay’s 46 barangays and SK councils are rated by verified residents,
                ranked from highest-rated to lowest-rated.
              </p>
            </div>

            <div className="eval-home-summary-actions">
              <a
                className="button primary eval-cta-btn"
                href={EVALUATION_SUBDOMAIN_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                Rate Your Barangay
                <ExternalLink size={15} aria-hidden="true" />
              </a>
              <Link className="button secondary eval-cta-btn" to="/evaluations">
                View All 46 Barangays
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>

          {!loading ? (
            rankedStandings.length > 0 ? (
              <div className="eval-home-kpi-strip" aria-label="Evaluation summary metrics">
                <div className="eval-home-kpi">
                  <span>Top-Serving Office</span>
                  <strong>
                    {homepageTotals.topEntry
                      ? `Barangay ${homepageTotals.topEntry.barangayName}`
                      : "—"}
                  </strong>
                  <small>
                    {homepageTotals.topEntry
                      ? `${homepageTotals.topEntry.averageRating?.toFixed(1)} ★ · ${OFFICE_TYPE_LABELS[homepageTotals.topEntry.officeType]}`
                      : "No ratings yet"}
                  </small>
                </div>
                <div className="eval-home-kpi">
                  <span>Lowest-Rated Office</span>
                  <strong>
                    {homepageTotals.lowestEntry
                      ? `Barangay ${homepageTotals.lowestEntry.barangayName}`
                      : "—"}
                  </strong>
                  <small>
                    {homepageTotals.lowestEntry
                      ? `${homepageTotals.lowestEntry.averageRating?.toFixed(1)} ★ · ${getPerformanceUrgencyText(homepageTotals.lowestEntry.performanceStatus)}`
                      : "No low-rated offices yet"}
                  </small>
                </div>
                <div className="eval-home-kpi">
                  <span>Verified Reviews</span>
                  <strong>
                    {homepageTotals.totalReviews}{" "}
                    {homepageTotals.totalReviews === 1 ? "review" : "reviews"}
                  </strong>
                  <small>
                    Across {homepageTotals.ratedBarangays} rated{" "}
                    {homepageTotals.ratedBarangays === 1 ? "barangay" : "barangays"} (46 total)
                  </small>
                </div>
              </div>
            ) : (
              <div className="eval-home-kpi-strip" aria-label="Evaluation portal status">
                <div className="eval-home-kpi">
                  <span>Barangays Covered</span>
                  <strong>46 Barangays</strong>
                  <small>Barangay Government &amp; SK Councils</small>
                </div>
                <div className="eval-home-kpi">
                  <span>Current Period</span>
                  <strong>{payload?.periodKey ?? "2026-Q4"}</strong>
                  <small>Open for verified Malaybalay residents</small>
                </div>
                <div className="eval-home-kpi">
                  <span>Published Ratings</span>
                  <strong>No ratings yet</strong>
                  <small>Reviews appear here after moderation</small>
                </div>
              </div>
            )
          ) : null}

          <div className="eval-embed-block" aria-label="Ranked barangay performance from top-serving to lowest-rated">
            <div className="eval-embed-block-head">
              <span className="eval-embed-block-label">
                Top-Serving to Lowest-Rated Standings
              </span>
              <span className="eval-home-rank-hint">
                {rankedStandings.length > 0 ? "Highest rated first" : "Awaiting verified reviews"}
              </span>
            </div>

            {loading ? (
              <div className="eval-skeleton" aria-hidden="true">
                <span />
                <span />
              </div>
            ) : rankedStandings.length === 0 ? (
              <div className="eval-home-empty-card">
                <div className="eval-home-empty-copy">
                  <strong>No community ratings published yet</strong>
                  <p>
                    Standings from highest-rated to lowest-rated barangays will appear here
                    automatically once verified residents submit evaluations and moderators approve
                    them.
                  </p>
                </div>
                <a
                  className="button primary eval-cta-btn"
                  href={EVALUATION_SUBDOMAIN_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Be the First to Rate Your Barangay
                  <ExternalLink size={15} aria-hidden="true" />
                </a>
              </div>
            ) : (
              <ol className="eval-home-ranking-list">
                {rankedStandings.map((item, idx) => {
                  const tone = getPerformanceTone(item.performanceStatus);
                  return (
                    <li key={`${item.barangaySlug}-${item.officeType}`}>
                      <Link
                        to={`/evaluations?barangay=${item.barangaySlug}`}
                        className={`eval-home-rank-row eval-spotlight-card is-tone-${tone}`}
                      >
                        <div className="eval-home-rank-left">
                          <span className="eval-home-rank-num" aria-label={`Rank ${idx + 1}`}>
                            #{idx + 1}
                          </span>
                          <div className="eval-home-rank-info">
                            <strong>Barangay {item.barangayName}</strong>
                            <span>
                              {OFFICE_TYPE_LABELS[item.officeType]} ·{" "}
                              {getPerformanceUrgencyText(item.performanceStatus)}
                            </span>
                          </div>
                        </div>

                        <div className="eval-home-rank-right">
                          <span className={`eval-status-badge is-tone-${tone}`}>
                            {getPerformanceStatusLabel(item.performanceStatus)}
                          </span>
                          <span className="eval-home-rank-score">
                            <strong>{item.averageRating?.toFixed(1)}</strong>
                            <EmbedStarIcon size={16} />
                            <small>
                              ({item.reviewCount} {item.reviewCount === 1 ? "review" : "reviews"})
                            </small>
                          </span>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </div>
      </section>
    );
  }

  // Barangay Profile page embedded mode (when barangaySlug IS provided)
  const bgSummary = payload?.summaries.find(
    (s) => s.barangaySlug === activeSlug && s.officeType === "barangay_government",
  );
  const skSummary = payload?.summaries.find(
    (s) => s.barangaySlug === activeSlug && s.officeType === "sk",
  );

  const barangayComments = (payload?.comments ?? []).filter(
    (c) => c.barangaySlug === activeSlug,
  );
  const barangayReplies = (payload?.replies ?? []).filter(
    (r) => r.barangaySlug === activeSlug,
  );
  const visibleComments = showAllComments
    ? barangayComments
    : barangayComments.slice(0, 4);

  const directRateUrl = `${evaluationSubdomainUrlForBarangay(activeSlug)}#rate-form`;
  const totalBarangayReviews = (bgSummary?.reviewCount ?? 0) + (skSummary?.reviewCount ?? 0);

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
                ? `${barangayName} Office Ratings & Feedback`
                : `Barangay ${activeBarangay.name} Office Ratings & Feedback`}
            </h2>
            <p className="eval-embed-sub">
              View live Barangay Government &amp; SK ratings and anonymous resident feedback.
              Moderated by BetterMC, no email required.
            </p>
          </div>
        </div>

        <div className="eval-embed-block">
          <div className="eval-embed-block-head">
            <div className="eval-embed-barangay-title">
              <span className="eval-embed-block-label">
                Barangay {activeBarangay.name} — Office Results &amp; Ratings
              </span>
              <span className="eval-embed-barangay-meta">
                {activeBarangay.classification} · {totalBarangayReviews}{" "}
                {totalBarangayReviews === 1 ? "verified review" : "verified reviews"}
              </span>
            </div>

            <a
              className="button primary eval-cta-btn eval-rate-pill-btn"
              href={directRateUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Rate Barangay {activeBarangay.name}
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          </div>

          <div className="eval-embed-grid">
            {([
              { key: "barangay_government", summary: bgSummary },
              { key: "sk", summary: skSummary },
            ] as const).map(({ key, summary }) => {
              const tone = getPerformanceTone(summary?.performanceStatus);
              const units = UNITS_BY_OFFICE[key];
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
                    <>
                      <div className="eval-embed-score-line">
                        <strong className="eval-embed-score-num">
                          {summary?.averageRating !== null && summary?.averageRating !== undefined
                            ? summary.averageRating.toFixed(1)
                            : "—"}
                        </strong>
                        <span
                          className="eval-stars-display"
                          role="img"
                          aria-label={`${summary?.averageRating ?? 0} out of 5 stars`}
                        >
                          {[1, 2, 3, 4, 5].map((starVal) => (
                            <EmbedStarIcon
                              key={starVal}
                              size={18}
                              filled={starVal <= Math.round(summary?.averageRating ?? 0)}
                            />
                          ))}
                        </span>
                        <span>
                          ({summary?.reviewCount ?? 0}{" "}
                          {summary?.reviewCount === 1 ? "review" : "reviews"})
                        </span>
                      </div>

                      <dl className="eval-embed-unit-list">
                        {units.map((unit) => {
                          const stat = summary?.unitBreakdown?.[unit];
                          return (
                            <div key={unit}>
                              <dt>{OFFICE_UNIT_META[unit].label}</dt>
                              <dd className="eval-unit-stat-val">
                                {stat?.averageRating !== null && stat?.averageRating !== undefined ? (
                                  <>
                                    <span>{stat.averageRating.toFixed(1)}</span>
                                    <EmbedStarIcon size={14} />
                                    <span>({stat.count})</span>
                                  </>
                                ) : (
                                  "No ratings yet"
                                )}
                              </dd>
                            </div>
                          );
                        })}
                      </dl>
                    </>
                  )}
                </article>
              );
            })}
          </div>
        </div>

        <div className="eval-embed-block">
          <span className="eval-embed-block-label">
            Community Feedback &amp; Comments · Barangay {activeBarangay.name} ({barangayComments.length})
          </span>

          {barangayReplies.length > 0 ? (
            <div className="eval-embed-replies" aria-label="Approved official office replies">
              {barangayReplies.map((reply) => (
                <div key={reply.id} className="eval-reply-card">
                  <div className="eval-reply-badge">
                    <strong>
                      Official Right of Reply · {OFFICE_TYPE_LABELS[reply.officeType]} · {reply.periodKey}
                    </strong>
                  </div>
                  <p>
                    <strong>Explanation:</strong> {reply.explanation}
                  </p>
                  <p>
                    <strong>Improvement Plan:</strong> {reply.improvementPlan}
                  </p>
                </div>
              ))}
            </div>
          ) : null}

          {visibleComments.length > 0 ? (
            <>
              <div className="eval-embed-comments-grid">
                {visibleComments.map((item) => (
                  <article key={item.id} className="eval-embed-quote">
                    <div className="eval-embed-quote-meta">
                      <code className="eval-code eval-anon-label">{item.anonymousLabel}</code>
                      <span className="eval-unit-chip">
                        {OFFICE_UNIT_META[item.officeUnit].label}
                      </span>
                      <span className="eval-comment-rating-pill">
                        <span>{item.rating.toFixed(1)}</span>
                        <EmbedStarIcon size={15} />
                      </span>
                    </div>
                    <blockquote className="eval-quote-text">“{item.comment}”</blockquote>
                    <div className="eval-embed-quote-foot">
                      <span>{item.periodKey}</span>
                      <time dateTime={item.createdAt}>
                        {new Date(item.createdAt).toLocaleDateString("en-PH", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </time>
                    </div>
                  </article>
                ))}
              </div>
              {barangayComments.length > 4 ? (
                <div className="eval-embed-more-row">
                  <button
                    type="button"
                    className="button secondary eval-cta-btn"
                    onClick={() => setShowAllComments((prev) => !prev)}
                  >
                    {showAllComments
                      ? "Show fewer comments"
                      : `Show all ${barangayComments.length} comments`}
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            <div className="eval-embed-quote eval-embed-quote-empty">
              <p>
                No approved community comments yet for Barangay {activeBarangay.name}. Be the first
                verified resident to share anonymous feedback on office services.
              </p>
            </div>
          )}
        </div>

        <div className="eval-embed-guide" aria-label="How barangay evaluations work">
          <div className="eval-embed-guide-head">
            <Info size={16} aria-hidden="true" />
            <strong>How evaluations work</strong>
          </div>
          <p className="eval-embed-disclaimer" style={{ borderTop: 0, paddingTop: 0, marginTop: 0 }}>
            <strong>Disclaimer:</strong> Ratings reflect independent, verified resident feedback
            submitted on BetterMC — not an official City Government or DILG audit. Protected under
            the Philippines Data Privacy Act (RA 10173).
          </p>
        </div>

        <div className="eval-embed-actions">
          <a
            className="button primary eval-cta-btn"
            href={directRateUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Rate Barangay {activeBarangay.name}
            <ExternalLink size={15} aria-hidden="true" />
          </a>
          <Link
            className="button secondary eval-cta-btn"
            to={`/evaluations?barangay=${activeBarangay.slug}`}
          >
            View In-Site Evaluation Page
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
