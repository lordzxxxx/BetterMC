import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ExternalLink, Info } from "lucide-react";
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
  type OfficeUnit,
  type PublicEvaluationComment,
  type PublicRightOfReply,
} from "../evaluation/types";
import { BarangaySearchCombo } from "./BarangaySearchCombo";

function EmbedStarIcon({ size = 24, filled = true }: { size?: number; filled?: boolean }) {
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
  const [selectedSlug, setSelectedSlug] = useState(barangaySlug || "casisang");
  const [payload, setPayload] = useState<EmbeddedPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAllComments, setShowAllComments] = useState(false);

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

  const comboOptions = useMemo(() => {
    const ratingBySlug = new Map<string, { sum: number; count: number }>();
    for (const s of payload?.summaries ?? []) {
      if (s.reviewCount > 0 && s.averageRating !== null) {
        const cur = ratingBySlug.get(s.barangaySlug) ?? { sum: 0, count: 0 };
        cur.sum += s.averageRating * s.reviewCount;
        cur.count += s.reviewCount;
        ratingBySlug.set(s.barangaySlug, cur);
      }
    }
    return barangayMicrosites.map((b) => {
      const agg = ratingBySlug.get(b.slug);
      return {
        slug: b.slug,
        name: b.name,
        classification: b.classification,
        averageRating: agg && agg.count > 0 ? agg.sum / agg.count : null,
        reviewCount: agg?.count ?? 0,
      };
    });
  }, [payload]);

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

  const barangayComments = useMemo(() => {
    if (!payload?.comments) return [];
    return payload.comments.filter((c) => c.barangaySlug === activeSlug);
  }, [payload, activeSlug]);

  const barangayReplies = useMemo(() => {
    if (!payload?.replies) return [];
    return payload.replies.filter((r) => r.barangaySlug === activeSlug);
  }, [payload, activeSlug]);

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
                : "Rate Your Barangay & SK Offices"}
            </h2>
            <p className="eval-embed-sub">
              {isHomepageSpotlight
                ? "Search any of Malaybalay’s 46 barangays below to view live Barangay Government & SK ratings, community comments, and official replies."
                : "View live Barangay Government & SK ratings and anonymous resident feedback. Moderated by BetterMC, no email required."}
            </p>
          </div>
        </div>

        {/* Visible Searchbar with Dropdown + Clear Indicator */}
        {isHomepageSpotlight ? (
          <div className="eval-embed-search-row">
            <BarangaySearchCombo
              value={selectedSlug}
              options={comboOptions}
              onChange={(slug) => {
                setSelectedSlug(slug);
                setShowAllComments(false);
              }}
              label="Search your barangay"
              hint="Type your barangay name (e.g. Casisang, Brgy 1, Sumpong) or click the bar to browse all 46"
              placeholder="Search your barangay (e.g. Casisang, Sumpong, Brgy 1)..."
            />
          </div>
        ) : null}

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

        {/* Full Results, Ratings & Unit Breakdown for Selected Barangay */}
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

        {/* All Approved Comments & Official Replies for Selected Barangay */}
        <div className="eval-embed-block">
          <div className="eval-embed-block-head">
            <span className="eval-embed-block-label">
              Community Feedback &amp; Comments · Barangay {activeBarangay.name} ({barangayComments.length})
            </span>
          </div>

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
                      : `Show all ${barangayComments.length} comments for Barangay ${activeBarangay.name}`}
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

        {/* Helpful Guide + Disclaimer */}
        <div className="eval-embed-guide" aria-label="How barangay evaluations work">
          <div className="eval-embed-guide-head">
            <Info size={16} aria-hidden="true" />
            <strong>How to use this evaluation desk</strong>
          </div>
          <ol className="eval-embed-guide-steps">
            <li>
              <strong>Search your barangay</strong> using the searchbar above to view Barangay
              Government &amp; SK ratings and resident feedback.
            </li>
            <li>
              <strong>Click “Rate Barangay {activeBarangay.name}”</strong> to open{" "}
              <code className="eval-code">evaluate.bettermalaybalay.cloud</code> with your barangay
              already selected — verify residency privately with no email needed.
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
