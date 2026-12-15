import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Award,
  Building2,
  ExternalLink,
  MessageSquarePlus,
  ShieldCheck,
  Star,
  Users,
} from "lucide-react";
import { barangayMicrosites } from "../barangayProfiles";
import { evaluationSubdomainUrlForBarangay } from "../evaluation/subdomain";
import {
  OFFICE_TYPE_LABELS,
  OFFICE_UNIT_META,
  type OfficePerformanceSummary,
  type PublicEvaluationComment,
} from "../evaluation/types";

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

  const activeSlug = barangaySlug || selectedSlug;
  const activeBarangay = useMemo(
    () =>
      barangayMicrosites.find((b) => b.slug === activeSlug) ??
      barangayMicrosites[0],
    [activeSlug],
  );

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/evaluations?barangay=${encodeURIComponent(activeSlug)}`)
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
  }, [activeSlug]);

  const bgSummary = payload?.summaries.find(
    (s) => s.barangaySlug === activeSlug && s.officeType === "barangay_government",
  );
  const skSummary = payload?.summaries.find(
    (s) => s.barangaySlug === activeSlug && s.officeType === "sk",
  );
  const latestComment = payload?.comments[0] ?? null;
  const standaloneUrl = evaluationSubdomainUrlForBarangay(activeSlug);

  return (
    <section
      className={`section container eval-embed-section${compact ? " is-compact" : ""}`}
      aria-labelledby={`eval-embed-heading-${activeSlug}`}
    >
      <div className="eval-embed-card">
        <div className="eval-embed-header">
          <div>
            <span className="office-section-eyebrow">
              <ShieldCheck size={14} aria-hidden="true" />
              Anonymous Community Accountability · {payload?.periodKey ?? "2026-Q4"}
            </span>
            <h2 id={`eval-embed-heading-${activeSlug}`}>
              {barangayName
                ? `SK & Barangay Evaluation — ${barangayName}`
                : "Rate Your Barangay & SK Offices"}
            </h2>
            <p className="eval-embed-sub">
              No email required — private residency check, office-level ratings (no name-dropping),
              and moderated community feedback.
            </p>
          </div>

          {!barangaySlug ? (
            <label className="eval-embed-picker">
              <span className="sr-only">Choose barangay to preview ratings</span>
              <select
                aria-label="Choose barangay to preview ratings"
                value={selectedSlug}
                onChange={(e) => setSelectedSlug(e.target.value)}
              >
                {barangayMicrosites.map((b) => (
                  <option key={b.slug} value={b.slug}>
                    Barangay {b.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>

        <div className="eval-embed-grid">
          {([
            { key: "barangay_government", summary: bgSummary },
            { key: "sk", summary: skSummary },
          ] as const).map(({ key, summary }) => (
            <article key={key} className="eval-embed-stat">
              <div className="eval-embed-stat-top">
                <span className="eval-embed-stat-title">
                  <span className={`eval-office-icon-badge is-sm${key === "sk" ? " is-sk" : ""}`} aria-hidden="true">
                    {key === "sk" ? <Users size={15} /> : <Building2 size={15} />}
                  </span>
                  <strong>{OFFICE_TYPE_LABELS[key]}</strong>
                </span>
                <span className={`eval-status-badge is-${summary?.performanceStatus ?? "inactive"}`}>
                  {summary?.performanceStatus === "top_performing"
                    ? "Top performing"
                    : summary?.performanceStatus === "low_rated"
                      ? "Low rated"
                      : summary?.reviewCount
                        ? "Active"
                        : "No activity yet"}
                </span>
              </div>
              {loading ? (
                <div className="eval-skeleton" aria-hidden="true">
                  <span />
                </div>
              ) : (
                <div className="eval-embed-score-line">
                  <Star size={18} className="eval-embed-star-icon" aria-hidden="true" />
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
          ))}
        </div>

        {latestComment ? (
          <div className="eval-embed-quote">
            <div className="eval-embed-quote-meta">
              <Award size={15} aria-hidden="true" />
              <strong>{latestComment.anonymousLabel}</strong>
              <span className="eval-unit-chip">
                {OFFICE_UNIT_META[latestComment.officeUnit].label}
              </span>
              <span className="eval-embed-quote-stars">
                {latestComment.rating}.0 ★
              </span>
            </div>
            <p>“{latestComment.comment}”</p>
          </div>
        ) : null}

        <div className="eval-embed-actions">
          <Link
            className="button primary eval-cta-btn"
            to={`/evaluations?barangay=${activeBarangay.slug}#rate-form`}
          >
            <MessageSquarePlus size={17} aria-hidden="true" />
            Rate {activeBarangay.name} Offices
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <a
            className="button secondary eval-cta-btn"
            href={standaloneUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={16} aria-hidden="true" />
            Open evaluate.bettermalaybalay.cloud
          </a>
        </div>
      </div>
    </section>
  );
}
