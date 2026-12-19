import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { BarangaySearchCombo } from "./BarangaySearchCombo";
import { EvalDropdown } from "./EvalDropdown";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Lock,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import { barangayMicrosites, resolveBarangaySlug } from "../barangayProfiles";
import {
  getPerformanceStatusLabel,
  getPerformanceTone,
  getPerformanceUrgencyText,
} from "../evaluation/aggregation";
import {
  EVALUATION_SUBDOMAIN_HOST,
  evaluationSubdomainUrlForBarangay,
} from "../evaluation/subdomain";
import { screenEvaluationComment } from "../evaluation/screening";
import {
  DATA_PRIVACY_ACT_NOTICE,
  OFFICE_TYPE_LABELS,
  OFFICE_UNIT_META,
  submitEvaluationSchema,
  submitRightOfReplySchema,
  verificationRequestSchema,
  type OfficePerformanceSummary,
  type OfficeType,
  type OfficeUnit,
  type PublicEvaluationComment,
  type PublicRightOfReply,
} from "../evaluation/types";

type EvaluationApiPayload = {
  ok: boolean;
  periodKey: string;
  privacyNotice: typeof DATA_PRIVACY_ACT_NOTICE;
  summaries: OfficePerformanceSummary[];
  leaderboard: {
    barangay_government: OfficePerformanceSummary[];
    sk: OfficePerformanceSummary[];
  };
  flaggedOffices: OfficePerformanceSummary[];
  comments: PublicEvaluationComment[];
  replies: PublicRightOfReply[];
};

const DEVICE_STORAGE_KEY = "bettermc_eval_device_timestamps_v1";
const DEVICE_WINDOW_MS = 15 * 60 * 1000;
const DEVICE_MAX_REVIEWS = 2;

function readRecentDeviceSubmissions(): number[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(DEVICE_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed
      .filter((t): t is number => typeof t === "number" && now - t < DEVICE_WINDOW_MS)
      .sort((a, b) => a - b);
  } catch {
    return [];
  }
}

function recordDeviceSubmission(): number[] {
  const fresh = [...readRecentDeviceSubmissions(), Date.now()];
  try {
    window.localStorage.setItem(DEVICE_STORAGE_KEY, JSON.stringify(fresh));
  } catch {
    // Ignore private-mode storage errors; server enforces HttpOnly cookie + IP limits
  }
  return fresh;
}

type ToastMessage = {
  id: number;
  kind: "success" | "error";
  text: string;
};

function CleanStarIcon({
  size = 26,
  filled = true,
  className = "",
}: {
  size?: number;
  filled?: boolean;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`eval-clean-star ${filled ? "is-filled" : "is-empty"} ${className}`.trim()}
    >
      <path d="M12 2.4c.42 0 .8.24.98.62l2.46 5.02 5.54.8c.42.06.77.36.9.76.13.4.02.84-.28 1.14l-4.01 3.91.95 5.52c.07.42-.1.84-.44 1.09-.35.25-.8.28-1.18.08L12 18.74l-4.92 2.6c-.38.2-.83.17-1.18-.08-.34-.25-.51-.67-.44-1.09l.95-5.52-4.01-3.91a1.09 1.09 0 0 1-.28-1.14c.13-.4.48-.7.9-.76l5.54-.8 2.46-5.02c.18-.38.56-.62.98-.62Z" />
    </svg>
  );
}

function StarDisplay({ rating, size = 26 }: { rating: number; size?: number }) {
  return (
    <span className="eval-stars-display" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((value) => (
        <CleanStarIcon
          key={value}
          size={size}
          filled={value <= Math.round(rating)}
        />
      ))}
    </span>
  );
}

function StatusBadge({ status }: { status: OfficePerformanceSummary["performanceStatus"] }) {
  const tone = getPerformanceTone(status);
  return (
    <span className={`eval-status-badge is-${status} is-tone-${tone}`}>
      {getPerformanceStatusLabel(status)}
    </span>
  );
}

export function BarangayEvaluationPage({
  standalone = false,
  embedded = false,
}: {
  standalone?: boolean;
  embedded?: boolean;
} = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawBarangayParam = (searchParams.get("barangay") || "").trim().toLowerCase();
  const initialBarangay = (rawBarangayParam ? resolveBarangaySlug(rawBarangayParam) ?? rawBarangayParam : "casisang");
  const selectedBarangay = useMemo(
    () =>
      barangayMicrosites.find((b) => b.slug === initialBarangay) ??
      barangayMicrosites[0],
    [initialBarangay],
  );

  const [activeOfficeTab, setActiveOfficeTab] = useState<OfficeType>("barangay_government");
  const [sortBy, setSortBy] = useState<"newest" | "highest" | "lowest">("newest");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<EvaluationApiPayload | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Resident verification state (zero PII: Purok/Sitio text input + residency attestation + alphanumeric SVG CAPTCHA)
  const [purokArea, setPurokArea] = useState<string>("");
  const [residencyConfirmed, setResidencyConfirmed] = useState<boolean>(false);
  const [captchaImage, setCaptchaImage] = useState<string>("");
  const [challengeToken, setChallengeToken] = useState<string>("");
  const [challengeAnswer, setChallengeAnswer] = useState<string>("");
  const [loadingChallenge, setLoadingChallenge] = useState<boolean>(false);
  const [verificationToken, setVerificationToken] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState("");

  // Rating & comment form state
  const [officeUnit, setOfficeUnit] = useState<OfficeUnit>("barangay_captain");
  const [rating, setRating] = useState<number>(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deviceCooldownMins, setDeviceCooldownMins] = useState<number>(() => {
    const recent = readRecentDeviceSubmissions();
    if (recent.length < DEVICE_MAX_REVIEWS) return 0;
    const waitMs = Math.max(0, DEVICE_WINDOW_MS - (Date.now() - recent[0]));
    return Math.ceil(waitMs / 60_000);
  });
  const [lastReceipt, setLastReceipt] = useState<{
    id: string;
    anonymousLabel: string;
    status: string;
    message: string;
  } | null>(null);

  // Right-of-reply form state
  const [replyDrawerOpen, setReplyDrawerOpen] = useState(false);
  const [replyOfficeType, setReplyOfficeType] = useState<OfficeType>("barangay_government");
  const [replyToken, setReplyToken] = useState("");
  const [replyExplanation, setReplyExplanation] = useState("");
  const [replyPlan, setReplyPlan] = useState("");
  const [replyError, setReplyError] = useState<string | null>(null);
  const [submittingReply, setSubmittingReply] = useState(false);

  const formSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (embedded) return;
    const title = `Barangay ${selectedBarangay.name} Office Evaluation · BetterMC`;
    const description = `Anonymous SK and Barangay Government ratings and moderated community feedback for Barangay ${selectedBarangay.name}, Malaybalay City.`;
    document.title = title;
    const setMeta = (selector: string, value: string) => {
      const el = document.querySelector(selector);
      if (el) el.setAttribute("content", value);
    };
    setMeta('meta[name="description"]', description);
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:description"]', description);
    setMeta('meta[name="twitter:title"]', title);
    setMeta('meta[name="twitter:description"]', description);
  }, [embedded, selectedBarangay.name]);

  const pushToast = useCallback((kind: "success" | "error", text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, kind, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 6000);
  }, []);

  const loadEvaluations = useCallback(async () => {
    try {
      const response = await fetch(`/api/evaluations?sort=${encodeURIComponent(sortBy)}`);
      if (!response.ok) throw new Error("Unable to load evaluations.");
      const json = (await response.json()) as EvaluationApiPayload;
      setData(json);
    } catch {
      pushToast("error", "Could not load barangay evaluations. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [sortBy, pushToast]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/evaluations?sort=${encodeURIComponent(sortBy)}`)
      .then((res) => {
        if (!res.ok) throw new Error("Unable to load evaluations.");
        return res.json() as Promise<EvaluationApiPayload>;
      })
      .then((json) => {
        if (!cancelled) {
          setData(json);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoading(false);
          pushToast("error", "Could not load barangay evaluations. Please try again.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [sortBy, pushToast]);

  const loadSecurityChallenge = useCallback(async (slug: string) => {
    setLoadingChallenge(true);
    setChallengeAnswer("");
    try {
      const response = await fetch(
        `/api/evaluations/verify?barangay=${encodeURIComponent(slug)}`,
        { credentials: "same-origin" },
      );
      if (!response.ok) throw new Error("Could not load security code.");
      const json = (await response.json()) as {
        captchaImage?: string;
        challengeToken?: string;
      };
      if (json.captchaImage && json.challengeToken) {
        setCaptchaImage(json.captchaImage);
        setChallengeToken(json.challengeToken);
      }
    } catch {
      setCaptchaImage("");
      setChallengeToken("");
    } finally {
      setLoadingChallenge(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/evaluations/verify?barangay=${encodeURIComponent(selectedBarangay.slug)}`, {
      credentials: "same-origin",
    })
      .then((res) => {
        if (!res.ok) throw new Error("Could not load security code.");
        return res.json() as Promise<{ captchaImage?: string; challengeToken?: string }>;
      })
      .then((json) => {
        if (!cancelled && json.captchaImage && json.challengeToken) {
          setCaptchaImage(json.captchaImage);
          setChallengeToken(json.challengeToken);
          setChallengeAnswer("");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCaptchaImage("");
          setChallengeToken("");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedBarangay.slug]);

  const selectBarangay = useCallback(
    (slug: string) => {
      const next = new URLSearchParams(searchParams);
      next.set("barangay", slug);
      setSearchParams(next);
      setVerificationToken(null);
      setVerifyError(null);
      setPurokArea("");
      setResidencyConfirmed(false);
      setChallengeAnswer("");
    },
    [searchParams, setSearchParams],
  );

  const selectOfficeTab = useCallback((type: OfficeType) => {
    setActiveOfficeTab(type);
    setOfficeUnit(type === "sk" ? "sk_chairperson" : "barangay_captain");
  }, []);

  const comboOptions = useMemo(() => {
    const ratingBySlug = new Map<string, { sum: number; count: number }>();
    for (const s of data?.summaries ?? []) {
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
  }, [data]);

  const selectedSummaries = useMemo(() => {
    const all = data?.summaries ?? [];
    return {
      barangay_government: all.find(
        (s) => s.barangaySlug === selectedBarangay.slug && s.officeType === "barangay_government",
      ),
      sk: all.find(
        (s) => s.barangaySlug === selectedBarangay.slug && s.officeType === "sk",
      ),
    };
  }, [data, selectedBarangay.slug]);

  const visibleComments = useMemo(
    () =>
      (data?.comments ?? []).filter(
        (c) =>
          c.barangaySlug === selectedBarangay.slug &&
          c.officeType === activeOfficeTab,
      ),
    [data, selectedBarangay.slug, activeOfficeTab],
  );

  const visibleReplies = useMemo(
    () =>
      (data?.replies ?? []).filter(
        (r) =>
          r.barangaySlug === selectedBarangay.slug &&
          r.officeType === activeOfficeTab,
      ),
    [data, selectedBarangay.slug, activeOfficeTab],
  );

  const liveClientScreening = useMemo(() => {
    if (comment.trim().length < 5) return null;
    return screenEvaluationComment({ comment });
  }, [comment]);

  const scrollToRatingForm = () => {
    formSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  async function handleRequestVerification(event: React.FormEvent) {
    event.preventDefault();
    setVerifyError(null);
    setFormError(null);
    const clientCheck = verificationRequestSchema.safeParse({
      barangaySlug: selectedBarangay.slug,
      method: "resident_check",
      purokArea,
      residencyConfirmed,
      challengeToken,
      challengeAnswer,
      website: honeypot,
    });
    if (!clientCheck.success) {
      const msg = clientCheck.error.issues[0]?.message ?? "Check your residency details.";
      setVerifyError(msg);
      pushToast("error", msg);
      return;
    }
    setVerifying(true);
    try {
      const response = await fetch("/api/evaluations/verify", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(clientCheck.data),
      });
      const json = (await response.json()) as {
        message?: string;
        verified?: boolean;
        verificationToken?: string;
      };
      if (!response.ok || !json.verificationToken) {
        const errMsg = json.message ?? "Could not confirm residency. Please try again.";
        setVerifyError(errMsg);
        pushToast("error", errMsg);
        if (response.status === 429 || /expired|used|changed/i.test(errMsg)) {
          void loadSecurityChallenge(selectedBarangay.slug);
        }
        return;
      }
      setVerificationToken(json.verificationToken);
      pushToast("success", "Residency confirmed privately. You can now rate the office.");
    } catch {
      pushToast("error", "Network error during residency confirmation.");
    } finally {
      setVerifying(false);
    }
  }

  async function handleSubmitEvaluation(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    const recentDevice = readRecentDeviceSubmissions();
    if (recentDevice.length >= DEVICE_MAX_REVIEWS) {
      const waitMins = Math.max(
        1,
        Math.ceil((DEVICE_WINDOW_MS - (Date.now() - recentDevice[0])) / 60_000),
      );
      setDeviceCooldownMins(waitMins);
      const msg = `Device limit reached: maximum ${DEVICE_MAX_REVIEWS} reviews per 15 minutes. Please try again in ${waitMins} ${waitMins === 1 ? "minute" : "minutes"}.`;
      setFormError(msg);
      pushToast("error", msg);
      return;
    }
    if (!verificationToken) {
      setFormError("Complete private resident verification first.");
      return;
    }
    const evalCheck = submitEvaluationSchema.safeParse({
      barangaySlug: selectedBarangay.slug,
      officeUnit,
      rating,
      comment,
      verificationToken,
      website: honeypot,
    });
    if (!evalCheck.success) {
      setFormError(evalCheck.error.issues[0]?.message ?? "Check your rating and comment.");
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch("/api/evaluations", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(evalCheck.data),
      });
      const json = (await response.json()) as {
        id?: string;
        anonymousLabel?: string;
        status?: string;
        message?: string;
      };
      if (!response.ok) {
        setFormError(json.message ?? "Could not submit evaluation.");
        pushToast("error", json.message ?? "Could not submit evaluation.");
        return;
      }
      const updatedDeviceLog = recordDeviceSubmission();
      if (updatedDeviceLog.length >= DEVICE_MAX_REVIEWS) {
        const waitMins = Math.max(
          1,
          Math.ceil((DEVICE_WINDOW_MS - (Date.now() - updatedDeviceLog[0])) / 60_000),
        );
        setDeviceCooldownMins(waitMins);
      }
      setComment("");
      setRating(0);
      setLastReceipt({
        id: json.id ?? "submitted",
        anonymousLabel: json.anonymousLabel ?? "Verified Resident",
        status: json.status ?? "pending",
        message:
          json.message ??
          "Thank you! Your anonymous feedback was checked by the system and sent to BetterMC for moderator review.",
      });
      pushToast("success", json.message ?? "Evaluation submitted for moderation.");
      await loadEvaluations();
    } catch {
      pushToast("error", "Network error while submitting feedback.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmitReply(event: React.FormEvent) {
    event.preventDefault();
    setReplyError(null);
    if (!replyToken.trim()) {
      setReplyError("Office verification token is required.");
      return;
    }
    const replyCheck = submitRightOfReplySchema.safeParse({
      barangaySlug: selectedBarangay.slug,
      officeType: replyOfficeType,
      explanation: replyExplanation,
      improvementPlan: replyPlan,
      website: honeypot,
    });
    if (!replyCheck.success) {
      const msg = replyCheck.error.issues[0]?.message ?? "Check your explanation and plan.";
      setReplyError(msg);
      pushToast("error", msg);
      return;
    }
    setSubmittingReply(true);
    try {
      const response = await fetch("/api/evaluations/reply", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${replyToken.trim()}`,
        },
        body: JSON.stringify(replyCheck.data),
      });
      const json = (await response.json()) as { message?: string };
      if (!response.ok) {
        setReplyError(json.message ?? "Could not submit official reply.");
        pushToast("error", json.message ?? "Could not submit official reply.");
        return;
      }
      setReplyExplanation("");
      setReplyPlan("");
      setReplyDrawerOpen(false);
      pushToast("success", json.message ?? "Official reply submitted for approval.");
    } catch {
      pushToast("error", "Network error submitting reply.");
    } finally {
      setSubmittingReply(false);
    }
  }

  return (
    <div className="eval-page">
      {/* Accessible toast stack */}
      <div className="eval-toast-region" aria-live="polite" aria-atomic="true">
        {toasts.map((toast) => (
          <div key={toast.id} className={`eval-toast is-${toast.kind}`} role="status">
            {toast.kind === "success" ? (
              <CheckCircle2 size={18} aria-hidden="true" />
            ) : (
              <AlertTriangle size={18} aria-hidden="true" />
            )}
            <span>{toast.text}</span>
            <button
              type="button"
              className="eval-toast-close"
              aria-label="Dismiss notification"
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>

      {/* Hero (omitted in compact embed mode) */}
      {!embedded ? (
        <section className="page-hero page-hero-compact eval-hero">
          <div className="container eval-hero-inner">
            <div>
              <span className="eyebrow">
                {standalone
                  ? `${EVALUATION_SUBDOMAIN_HOST} · Standalone Evaluation Portal`
                  : "Community accountability · Malaybalay City"}
              </span>
              <h1>SK &amp; Barangay Office Evaluation</h1>
              <p>
                Rate Barangay Government and Sangguniang Kabataan (SK) offices anonymously.
                Feedback targets the office — never named individuals — and is moderated before publishing.
              </p>
              <div className="eval-hero-actions">
                <button
                  type="button"
                  className="button primary eval-cta-btn eval-hero-primary-btn"
                  onClick={scrollToRatingForm}
                >
                  Rate Barangay {selectedBarangay.name}
                </button>
                <Link
                  className="button secondary eval-cta-btn eval-hero-glass-btn"
                  to={standalone ? "/admin" : "/evaluations/admin"}
                >
                  <ShieldCheck size={16} aria-hidden="true" />
                  Moderation Queue
                </Link>
                {standalone ? null : (
                  <a
                    className="button secondary eval-cta-btn eval-hero-glass-btn"
                    href={evaluationSubdomainUrlForBarangay(selectedBarangay.slug)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink size={16} aria-hidden="true" />
                    {EVALUATION_SUBDOMAIN_HOST}
                  </a>
                )}
              </div>
            </div>
            <aside className="eval-privacy-card" aria-label="Philippines Data Privacy Act notice">
              <div className="eval-privacy-head">
                <Lock size={16} aria-hidden="true" />
                <strong>Privacy-First ({DATA_PRIVACY_ACT_NOTICE.law})</strong>
              </div>
              <p>{DATA_PRIVACY_ACT_NOTICE.whatWeStore}</p>
              <p>{DATA_PRIVACY_ACT_NOTICE.neverStoredOrShown}</p>
            </aside>
          </div>
        </section>
      ) : null}

      <main className="section container eval-main">
        {/* Barangay Selector with Search */}
        <section className="eval-selector-panel bettermc-surface-card" aria-labelledby="eval-selector-heading">
          <div className="eval-selector-header">
            <div>
              <span className="office-section-eyebrow">Barangay Directory</span>
              <h2 id="eval-selector-heading">
                Barangay {selectedBarangay.name}
              </h2>
            </div>
            <span className="eval-meta-text">
              {selectedBarangay.classification} · {data?.periodKey ?? "2026-Q4"}
            </span>
          </div>

          <div className="eval-selector-controls eval-selector-controls-single">
            <BarangaySearchCombo
              value={selectedBarangay.slug}
              options={comboOptions}
              onChange={(slug) => selectBarangay(slug)}
              label="Search your barangay"
              hint="Type a barangay name (e.g. Casisang, Brgy 1, Sumpong) or click to browse all 46"
              placeholder="Search your barangay (e.g. Casisang, Sumpong, Brgy 1)..."
            />
          </div>
        </section>

        {/* Separate SK & Barangay Government Aggregate Cards (smooth glide on barangay switch) */}
        <section
          key={`offices-${selectedBarangay.slug}`}
          className="eval-office-split eval-barangay-stage"
          aria-label="Separate Barangay Government and SK performance"
        >
          {(["barangay_government", "sk"] as const).map((type) => {
            const summary = selectedSummaries[type];
            const isActive = activeOfficeTab === type;
            const tone = getPerformanceTone(summary?.performanceStatus);
            const units: OfficeUnit[] =
              type === "sk"
                ? ["sk_chairperson", "sk_kagawads"]
                : ["barangay_captain", "barangay_kagawads"];
            return (
              <article
                key={type}
                className={`eval-office-card bettermc-surface-card is-tone-${tone}${isActive ? " is-selected" : ""}`}
              >
                <div className="eval-office-card-top">
                  <div>
                    <span className="office-section-eyebrow">
                      {type === "sk" ? "Youth Council" : "Barangay Council"}
                    </span>
                    <h3>{OFFICE_TYPE_LABELS[type]}</h3>
                  </div>
                  {summary ? <StatusBadge status={summary.performanceStatus} /> : null}
                </div>

                {loading ? (
                  <div className="eval-skeleton" aria-hidden="true">
                    <span />
                    <span />
                  </div>
                ) : (
                  <>
                    <div className="eval-score-row">
                      <strong className="eval-score-num">
                        {summary?.averageRating !== null && summary?.averageRating !== undefined
                          ? summary.averageRating.toFixed(1)
                          : "—"}
                      </strong>
                      <div>
                        <StarDisplay rating={summary?.averageRating ?? 0} size={26} />
                        <p className="eval-review-count">
                          {summary?.reviewCount ?? 0} verified{" "}
                          {summary?.reviewCount === 1 ? "review" : "reviews"} ·{" "}
                          <span className="eval-urgency-copy">
                            {getPerformanceUrgencyText(summary?.performanceStatus)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <dl className="eval-unit-breakdown">
                      {units.map((unit) => {
                        const unitStat = summary?.unitBreakdown[unit];
                        return (
                          <div key={unit}>
                            <dt>{OFFICE_UNIT_META[unit].label}</dt>
                            <dd className="eval-unit-stat-val">
                              {unitStat?.averageRating !== null && unitStat?.averageRating !== undefined ? (
                                <>
                                  <span>{unitStat.averageRating.toFixed(1)}</span>
                                  <CleanStarIcon size={15} />
                                  <span>({unitStat.count})</span>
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

                <div className="eval-office-card-actions">
                  <button
                    type="button"
                    className={`button ${isActive ? "primary" : "secondary"} eval-cta-btn`}
                    onClick={() => selectOfficeTab(type)}
                  >
                    {isActive ? "Viewing Feedback" : `View ${type === "sk" ? "SK" : "Barangay"} Feedback`}
                  </button>
                  {summary?.canSubmitReply ? (
                    <button
                      type="button"
                      className="button secondary eval-cta-btn"
                      onClick={() => {
                        setReplyOfficeType(type);
                        setReplyDrawerOpen(true);
                      }}
                    >
                      Office Right of Reply
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </section>

        {/* Right of Reply Drawer for Low-Rated Offices */}
        {replyDrawerOpen ? (
          <section className="eval-reply-drawer bettermc-surface-card" aria-labelledby="reply-drawer-title">
            <div className="eval-drawer-head">
              <div>
                <span className="office-section-eyebrow">Right of Reply</span>
                <h2 id="reply-drawer-title">
                  Submit Official Explanation &amp; Improvement Plan — {selectedBarangay.name} (
                  {OFFICE_TYPE_LABELS[replyOfficeType]})
                </h2>
              </div>
              <button
                type="button"
                className="eval-icon-btn"
                aria-label="Close right of reply form"
                onClick={() => setReplyDrawerOpen(false)}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <p className="eval-helper-text">
              Official replies are reviewed by moderators before publishing alongside community feedback.
            </p>
            <form onSubmit={handleSubmitReply} className="eval-form-grid" noValidate>
              <input
                type="text"
                className="eval-honeypot"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
              <label>
                <span>Office Verification Token</span>
                <input
                  type="password"
                  required
                  value={replyToken}
                  onChange={(e) => setReplyToken(e.target.value)}
                  placeholder="Enter office reply token"
                />
              </label>
              <label>
                <span>Explanation (20–1000 characters)</span>
                <textarea
                  required
                  minLength={20}
                  maxLength={1000}
                  rows={3}
                  value={replyExplanation}
                  onChange={(e) => setReplyExplanation(e.target.value)}
                  placeholder="Explain service delays or context factually without blaming residents..."
                />
                <span className="eval-char-counter">{replyExplanation.length} / 1000 characters</span>
              </label>
              <label>
                <span>Concrete Improvement Plan (20–1000 characters)</span>
                <textarea
                  required
                  minLength={20}
                  maxLength={1000}
                  rows={3}
                  value={replyPlan}
                  onChange={(e) => setReplyPlan(e.target.value)}
                  placeholder="Specify timelines, posted schedules, or actions the office will take..."
                />
                <span className="eval-char-counter">{replyPlan.length} / 1000 characters</span>
              </label>
              {replyError ? (
                <div className="eval-inline-warning" role="alert">
                  <AlertTriangle size={16} aria-hidden="true" />
                  <span>{replyError}</span>
                </div>
              ) : null}
              <div className="eval-form-actions">
                <button type="submit" className="button primary eval-cta-btn" disabled={submittingReply}>
                  {submittingReply ? "Submitting..." : "Submit Official Reply for Approval"}
                </button>
              </div>
            </form>
          </section>
        ) : null}

        {/* Separate Anonymous Community Comments Section */}
        <section
          key={`feed-${selectedBarangay.slug}-${activeOfficeTab}`}
          className="eval-feed-panel bettermc-surface-card eval-barangay-stage"
          aria-labelledby="eval-feed-heading"
        >
          <div className="eval-feed-header">
            <div>
              <span className="office-section-eyebrow">Anonymous Community Comments</span>
              <h2 id="eval-feed-heading">
                {selectedBarangay.name} — {OFFICE_TYPE_LABELS[activeOfficeTab]}
              </h2>
            </div>

            <div className="eval-feed-filters">
              <div className="eval-sort-label">
                <EvalDropdown
                  ariaLabel="Sort feedback"
                  align="right"
                  value={sortBy}
                  onChange={(val) => setSortBy(val as "newest" | "highest" | "lowest")}
                  searchable={false}
                  options={[
                    { value: "newest", label: "Newest first" },
                    { value: "highest", label: "Highest rated" },
                    { value: "lowest", label: "Lowest rated" },
                  ]}
                />
              </div>
            </div>
          </div>

          {visibleReplies.length > 0 ? (
            <div className="eval-official-replies" aria-label="Approved official office replies">
              {visibleReplies.map((reply) => (
                <article key={reply.id} className="eval-reply-card">
                  <div className="eval-reply-badge">
                    <strong>Official Office Right of Reply · {reply.periodKey}</strong>
                  </div>
                  <p>
                    <strong>Explanation:</strong> {reply.explanation}
                  </p>
                  <p>
                    <strong>Improvement Plan:</strong> {reply.improvementPlan}
                  </p>
                </article>
              ))}
            </div>
          ) : null}

          {loading ? (
            <div className="eval-skeleton" aria-label="Loading feedback" />
          ) : visibleComments.length === 0 ? (
            <div className="eval-empty-state">
              <p>
                No approved community comments yet for {selectedBarangay.name}{" "}
                {OFFICE_TYPE_LABELS[activeOfficeTab]}.
              </p>
              <button
                type="button"
                className="button secondary eval-cta-btn"
                onClick={scrollToRatingForm}
              >
                Be the first verified resident to rate
              </button>
            </div>
          ) : (
            <ul className="eval-comment-list eval-comment-grid">
              {visibleComments.map((item) => (
                <li key={item.id} className="eval-comment-card">
                  <div className="eval-comment-meta">
                    <div className="eval-comment-identity">
                      <code className="eval-anon-label eval-code">{item.anonymousLabel}</code>
                      <span className="eval-unit-chip">
                        {OFFICE_UNIT_META[item.officeUnit].label}
                      </span>
                    </div>
                    <span className="eval-comment-rating-pill" aria-label={`${item.rating} out of 5 stars`}>
                      <span>{item.rating.toFixed(1)}</span>
                      <CleanStarIcon size={16} />
                    </span>
                  </div>
                  <blockquote className="eval-comment-body eval-quote-text">
                    “{item.comment}”
                  </blockquote>
                  <div className="eval-comment-foot">
                    <span>{item.periodKey}</span>
                    <time dateTime={item.createdAt}>
                      {new Date(item.createdAt).toLocaleDateString("en-PH", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </time>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Separate Full-Width Evaluation Form (Clean 2-Column Balanced Layout) */}
        <section
          id="rate-form"
          ref={formSectionRef}
          className="eval-form-panel bettermc-surface-card"
          aria-labelledby="eval-form-heading"
        >
          <div className="eval-form-panel-head">
            <div>
              <span className="office-section-eyebrow">Submit Evaluation</span>
              <h2 id="eval-form-heading">Rate {selectedBarangay.name} Office</h2>
            </div>
          </div>

          {/* Resident Verification (Zero PII: Purok Area + Residency Confirmation + Alphanumeric CAPTCHA) */}
          {!verificationToken ? (
            <div className="eval-step-band">
              <div className="eval-step-band-head">
                <div className="eval-verify-head">
                  <strong>Resident Check</strong>
                </div>
              </div>
              <p className="eval-helper-text">
                Type your purok, sitio, or zone in Barangay {selectedBarangay.name} and enter the
                6-character security code shown below. No name, email, phone number, or ID number
                is required.
              </p>

              <form onSubmit={handleRequestVerification} className="eval-verify-inline-form" noValidate>
                <input
                  type="text"
                  className="eval-honeypot"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />

                <div className="eval-verify-fields">
                  <div className="eval-field-block">
                    <label htmlFor="eval-purok-input" className="eval-field-label">
                      Your Purok / Sitio / Zone
                    </label>
                    <input
                      id="eval-purok-input"
                      type="text"
                      required
                      minLength={2}
                      maxLength={60}
                      autoComplete="off"
                      aria-invalid={Boolean(verifyError)}
                      value={purokArea}
                      onChange={(e) => setPurokArea(e.target.value)}
                      placeholder="e.g. Purok 3, Sitio Kalabugao, or Zone 2"
                    />
                  </div>

                  <div className="eval-captcha-field">
                    <div className="eval-captcha-label-row">
                      <label htmlFor="eval-captcha-input" className="eval-field-label">
                        Security Code (Letters &amp; Numbers)
                      </label>
                      <span className="eval-captcha-counter" aria-hidden="true">
                        {challengeAnswer.length} / 6
                      </span>
                    </div>
                    <div className="eval-captcha-row">
                      <input
                        id="eval-captcha-input"
                        type="text"
                        className="eval-captcha-input"
                        required
                        minLength={6}
                        maxLength={6}
                        autoComplete="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        aria-invalid={Boolean(verifyError)}
                        value={challengeAnswer}
                        onChange={(e) =>
                          setChallengeAnswer(
                            e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 6),
                          )
                        }
                        placeholder="Type code shown"
                      />
                      <div className="eval-captcha-capsule">
                        {captchaImage ? (
                          <img
                            src={captchaImage}
                            alt="Security verification code — enter the 6 letters and numbers shown"
                            className="eval-captcha-img"
                            width={156}
                            height={44}
                            draggable={false}
                          />
                        ) : (
                          <span className="eval-captcha-loading" role="status">
                            Loading...
                          </span>
                        )}
                        <button
                          type="button"
                          className={`eval-challenge-refresh-btn${loadingChallenge ? " is-spinning" : ""}`}
                          aria-label="Generate a new security code"
                          title="New security code"
                          disabled={loadingChallenge}
                          onClick={() => void loadSecurityChallenge(selectedBarangay.slug)}
                        >
                          <RefreshCw size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="eval-verify-footer">
                  <label className="eval-residency-checkbox">
                    <input
                      type="checkbox"
                      checked={residencyConfirmed}
                      onChange={(e) => setResidencyConfirmed(e.target.checked)}
                    />
                    <span>
                      I confirm I live in <strong>Barangay {selectedBarangay.name}</strong> and am
                      submitting honest feedback about the office.
                    </span>
                  </label>

                  <div className="eval-verify-submit-wrap">
                    <button
                      type="submit"
                      className="button primary eval-cta-btn"
                      disabled={verifying || loadingChallenge || !challengeToken}
                    >
                      {verifying ? "Confirming..." : "Confirm Residency"}
                    </button>
                  </div>
                </div>

                {verifyError ? (
                  <div className="eval-inline-warning" role="alert">
                    <AlertTriangle size={16} aria-hidden="true" />
                    <span>
                      <strong>Action required:</strong> {verifyError}
                    </span>
                  </div>
                ) : null}
              </form>
            </div>
          ) : (
            <div className="eval-verified-pill" role="status">
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>
                Residency verified privately for {selectedBarangay.name} ({purokArea})
              </span>
            </div>
          )}

          {lastReceipt ? (
            <div className="eval-receipt-banner" role="status">
              <div className="eval-receipt-head">
                <CheckCircle2 size={17} aria-hidden="true" />
                <strong>Feedback Sent to BetterMC</strong>
                <span className="eval-period-pill">{lastReceipt.anonymousLabel}</span>
              </div>
              <p>{lastReceipt.message}</p>
            </div>
          ) : null}

          <hr className="eval-hairline" />

          {/* Clean 2-Column Split: Star Rating (Left) | Community Comment (Right) */}
          <form onSubmit={handleSubmitEvaluation} className="eval-submit-split" noValidate>
            <div className="eval-submit-col">
              <div className="eval-verify-head">
                <strong>Star Rating</strong>
              </div>

              <div className="eval-form-grid">
                <div className="eval-field-block">
                  <span id="eval-office-unit-label" className="eval-field-label">
                    Office to Evaluate
                  </span>
                  <EvalDropdown
                    ariaLabel="Office to Evaluate"
                    labelledBy="eval-office-unit-label"
                    value={officeUnit}
                    onChange={(val) => setOfficeUnit(val as OfficeUnit)}
                    searchable={false}
                    options={[
                      { value: "barangay_captain", label: "Barangay Government — Barangay Captain" },
                      { value: "barangay_kagawads", label: "Barangay Government — Barangay Kagawads" },
                      { value: "sk_chairperson", label: "SK — SK Chairperson" },
                      { value: "sk_kagawads", label: "SK — SK Kagawads" },
                    ]}
                  />
                </div>

                <fieldset className="eval-star-fieldset">
                  <legend>Rating</legend>
                  <div className="eval-star-picker">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={value}
                        type="button"
                        className={`eval-star-btn${rating >= value ? " is-active" : ""}`}
                        aria-label={`Rate ${value} out of 5 stars`}
                        aria-pressed={rating === value}
                        onClick={() => setRating(value)}
                      >
                        <CleanStarIcon size={30} filled={rating >= value} />
                      </button>
                    ))}
                  </div>
                  <span className="eval-star-text">
                    {rating > 0
                      ? `${rating} / 5 · ${["Needs urgent work", "Below expectations", "Satisfactory", "Good service", "Excellent service"][rating - 1]}`
                      : "Select 1 to 5 stars"}
                  </span>
                </fieldset>
              </div>
            </div>

            <div className="eval-submit-col eval-submit-col-comment">
              <div className="eval-verify-head">
                <strong>Community Comment</strong>
              </div>

              <div className="eval-form-grid">
                <label>
                  <span>Constructive Feedback</span>
                  <textarea
                    required
                    minLength={10}
                    maxLength={800}
                    rows={4}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Share your experience with this office's services. Avoid personal names or phone numbers."
                  />
                  <div className="eval-comment-meta-bar">
                    <span className="eval-char-counter">{comment.length} / 800</span>
                    <span className="eval-inbox-hint">
                      Queued in BetterMC Moderation Desk
                    </span>
                  </div>
                </label>

                {liveClientScreening?.blocked ? (
                  <div className="eval-inline-warning" role="alert">
                    <AlertTriangle size={16} aria-hidden="true" />
                    <span>
                      <strong>Blocked — revise comment:</strong>{" "}
                      {liveClientScreening.flags.find((f) => f.severity === "block")?.message}
                    </span>
                  </div>
                ) : null}

                {formError ? (
                  <div className="eval-inline-warning" role="alert">
                    <AlertTriangle size={16} aria-hidden="true" />
                    <span>
                      <strong>Action required:</strong> {formError}
                    </span>
                  </div>
                ) : null}

                {deviceCooldownMins > 0 ? (
                  <div className="eval-inline-warning" role="alert">
                    <AlertTriangle size={16} aria-hidden="true" />
                    <span>
                      <strong>Device cooldown active:</strong> Maximum 2 reviews per 15 minutes per
                      device. Please wait {deviceCooldownMins}{" "}
                      {deviceCooldownMins === 1 ? "minute" : "minutes"} before submitting again.
                    </span>
                  </div>
                ) : null}

                <div className="eval-submit-footer">
                  <button
                    type="submit"
                    className="button primary eval-cta-btn"
                    disabled={submitting || !verificationToken || deviceCooldownMins > 0}
                  >
                    {submitting ? "Submitting..." : "Submit Anonymous Rating"}
                  </button>
                </div>
              </div>
            </div>
          </form>
        </section>

        {/* Citywide Leaderboard & Flagged Offices */}
        {!embedded ? (
          <section className="eval-insights-grid" aria-label="Citywide performance highlights and flagged offices">
          <article className="bettermc-surface-card eval-insight-card">
            <div className="eval-insight-head">
              <div>
                <span className="office-section-eyebrow">Community Leaderboard</span>
                <h2>Top-Performing Offices</h2>
              </div>
            </div>
            <ul className="eval-ranking-list">
              {[
                ...(data?.leaderboard.barangay_government ?? []),
                ...(data?.leaderboard.sk ?? []),
              ]
                .slice(0, 6)
                .map((item) => (
                  <li key={`${item.barangaySlug}-${item.officeType}`}>
                    <button
                      type="button"
                      className="eval-ranking-btn"
                      onClick={() => {
                        selectBarangay(item.barangaySlug);
                        selectOfficeTab(item.officeType);
                      }}
                    >
                      <span>
                        <strong>{item.barangayName}</strong> ·{" "}
                        {item.officeType === "sk" ? "SK" : "Barangay Gov"}
                      </span>
                      <span className="eval-ranking-score">
                        <span>{item.averageRating?.toFixed(1)}</span>
                        <CleanStarIcon size={15} />
                        <span>({item.reviewCount})</span>
                      </span>
                    </button>
                  </li>
                ))}
            </ul>
          </article>

          <article className="bettermc-surface-card eval-insight-card">
            <div className="eval-insight-head">
              <div>
                <span className="office-section-eyebrow">Accountability Watch</span>
                <h2>Low-Rated &amp; Inactive Offices</h2>
              </div>
            </div>
            <ul className="eval-ranking-list">
              {(data?.flaggedOffices ?? []).slice(0, 6).map((item) => (
                <li key={`flag-${item.barangaySlug}-${item.officeType}`}>
                  <button
                    type="button"
                    className="eval-ranking-btn"
                    onClick={() => {
                      setSearchParams({ barangay: item.barangaySlug });
                      setActiveOfficeTab(item.officeType);
                    }}
                  >
                    <span>
                      <strong>{item.barangayName}</strong> ·{" "}
                      {item.officeType === "sk" ? "SK" : "Barangay Gov"}
                    </span>
                    <StatusBadge status={item.performanceStatus} />
                  </button>
                </li>
              ))}
            </ul>
          </article>
        </section>
        ) : null}
      </main>

      {/* Sticky mobile CTA */}
      <div className="eval-mobile-sticky-cta">
        <button
          type="button"
          className="button primary eval-cta-btn"
          onClick={scrollToRatingForm}
        >
          Rate your barangay
        </button>
      </div>
    </div>
  );
}
