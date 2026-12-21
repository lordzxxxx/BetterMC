import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowBigUp,
  CheckCircle2,
  FolderKanban,
  Lock,
  MapPin,
  RefreshCw,
  X,
} from "lucide-react";
import { barangayMicrosites, resolveBarangaySlug } from "../barangayProfiles";
import {
  CIVIC_ISSUE_CATEGORIES,
  CIVIC_ISSUE_CATEGORY_META,
  CIVIC_ISSUE_STATUS_LABELS,
  submitCivicIssueSchema,
  type CivicIssueCategory,
  type PublicCivicIssue,
} from "../civicMap/types";
import { screenEvaluationComment } from "../evaluation/screening";
import { DATA_PRIVACY_ACT_NOTICE } from "../evaluation/types";
import { BarangaySearchCombo } from "./BarangaySearchCombo";
import { EvalDropdown } from "./EvalDropdown";
import { MalaybalayCivicLeafletMap, type CivicMapDatum } from "./MalaybalayCivicLeafletMap";

type IssuesApiPayload = {
  ok: boolean;
  issues: PublicCivicIssue[];
  totalApproved: number;
  countsByBarangay: Record<string, number>;
  myUpvotedIds: string[];
};

type Toast = {
  id: number;
  kind: "success" | "error";
  text: string;
};

const barangayBySlug = new Map(barangayMicrosites.map((b) => [b.slug, b]));

export function CivicIssueMapPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawParam = (searchParams.get("barangay") || "").trim().toLowerCase();
  const resolvedSlug = rawParam ? resolveBarangaySlug(rawParam) ?? rawParam : "";
  const selectedBarangay = useMemo(
    () => (resolvedSlug ? barangayMicrosites.find((b) => b.slug === resolvedSlug) ?? null : null),
    [resolvedSlug],
  );

  const [categoryFilter, setCategoryFilter] = useState<"all" | CivicIssueCategory>("all");
  const [sortBy, setSortBy] = useState<"upvotes" | "newest">("upvotes");
  const [loading, setLoading] = useState(true);
  const [issues, setIssues] = useState<PublicCivicIssue[]>([]);
  const [totalApproved, setTotalApproved] = useState(0);
  const [countsByBarangay, setCountsByBarangay] = useState<Record<string, number>>({});
  const [myUpvotedIds, setMyUpvotedIds] = useState<Set<string>>(new Set());
  const [upvotingId, setUpvotingId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Report form state (never defaults to Casisang)
  const [formBarangaySlug, setFormBarangaySlug] = useState<string>(() => resolvedSlug);
  const [purokArea, setPurokArea] = useState("");
  const [category, setCategory] = useState<CivicIssueCategory>("streetlight");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [captchaImage, setCaptchaImage] = useState("");
  const [challengeToken, setChallengeToken] = useState("");
  const [challengeAnswer, setChallengeAnswer] = useState("");
  const [loadingChallenge, setLoadingChallenge] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [lastReceipt, setLastReceipt] = useState<{
    issueLabel: string;
    message: string;
  } | null>(null);

  const formRef = useRef<HTMLElement | null>(null);

  const pushToast = useCallback((kind: "success" | "error", text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, kind, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5500);
  }, []);

  const loadIssues = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ sort: sortBy });
      if (selectedBarangay) qs.set("barangay", selectedBarangay.slug);
      if (categoryFilter !== "all") qs.set("category", categoryFilter);
      const res = await fetch(`/api/issues?${qs.toString()}`, { credentials: "same-origin" });
      if (!res.ok) throw new Error("Could not load civic concerns.");
      const json = (await res.json()) as IssuesApiPayload;
      if (json.ok) {
        setIssues(json.issues ?? []);
        setTotalApproved(json.totalApproved ?? 0);
        setCountsByBarangay(json.countsByBarangay ?? {});
        setMyUpvotedIds(new Set(json.myUpvotedIds ?? []));
      }
    } catch {
      pushToast("error", "Could not load neighborhood concerns right now.");
    } finally {
      setLoading(false);
    }
  }, [sortBy, selectedBarangay, categoryFilter, pushToast]);

  useEffect(() => {
    let cancelled = false;
    const qs = new URLSearchParams({ sort: sortBy });
    if (selectedBarangay) qs.set("barangay", selectedBarangay.slug);
    if (categoryFilter !== "all") qs.set("category", categoryFilter);
    fetch(`/api/issues?${qs.toString()}`, { credentials: "same-origin" })
      .then((res) => {
        if (!res.ok) throw new Error("Could not load civic concerns.");
        return res.json() as Promise<IssuesApiPayload>;
      })
      .then((json) => {
        if (!cancelled && json.ok) {
          setIssues(json.issues ?? []);
          setTotalApproved(json.totalApproved ?? 0);
          setCountsByBarangay(json.countsByBarangay ?? {});
          setMyUpvotedIds(new Set(json.myUpvotedIds ?? []));
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoading(false);
          pushToast("error", "Could not load neighborhood concerns right now.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [sortBy, selectedBarangay, categoryFilter, pushToast]);

  const loadChallenge = useCallback(async () => {
    setLoadingChallenge(true);
    setChallengeAnswer("");
    try {
      const res = await fetch("/api/issues?mode=challenge", { credentials: "same-origin" });
      if (!res.ok) throw new Error("Unable to load security code.");
      const json = (await res.json()) as {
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
    fetch("/api/issues?mode=challenge", { credentials: "same-origin" })
      .then((res) => {
        if (!res.ok) throw new Error("Unable to load security code.");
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
  }, []);

  const selectMapBarangay = useCallback(
    (slug: string | null) => {
      const next = new URLSearchParams(searchParams);
      if (slug) {
        next.set("barangay", slug);
        setFormBarangaySlug(slug);
      } else {
        next.delete("barangay");
      }
      setSearchParams(next);
    },
    [searchParams, setSearchParams],
  );

  const mapData = useMemo<CivicMapDatum[]>(
    () =>
      barangayMicrosites.map((b) => ({
        barangaySlug: b.slug,
        barangayName: b.name,
        barangayCode: b.code,
        count: countsByBarangay[b.slug] ?? 0,
      })),
    [countsByBarangay],
  );

  const comboOptions = useMemo(
    () =>
      barangayMicrosites.map((b) => {
        const cnt = countsByBarangay[b.slug] ?? 0;
        return {
          slug: b.slug,
          name: b.name,
          classification:
            cnt > 0
              ? `${b.classification} · ${cnt} ${cnt === 1 ? "concern" : "concerns"}`
              : b.classification,
        };
      }),
    [countsByBarangay],
  );

  const liveScreening = useMemo(() => {
    const combined = `${title} ${description}`.trim();
    if (combined.length < 6) return null;
    return screenEvaluationComment({
      comment: combined,
      allowPublicLocationLandmarks: true,
    });
  }, [title, description]);

  const scrollToForm = () => {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleToggleUpvote = async (issueId: string) => {
    setUpvotingId(issueId);
    try {
      const res = await fetch("/api/issues/upvote", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ issueId }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        upvoted?: boolean;
        upvoteCount?: number;
        message?: string;
      };
      if (!res.ok || !json.ok) {
        pushToast("error", json.message ?? "Could not update upvote.");
        return;
      }
      setIssues((prev) =>
        prev.map((item) =>
          item.id === issueId
            ? { ...item, upvoteCount: json.upvoteCount ?? item.upvoteCount }
            : item,
        ),
      );
      setMyUpvotedIds((prev) => {
        const next = new Set(prev);
        if (json.upvoted) next.add(issueId);
        else next.delete(issueId);
        return next;
      });
    } catch {
      pushToast("error", "Network error updating upvote.");
    } finally {
      setUpvotingId(null);
    }
  };

  const handleSubmitIssue = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    if (!formBarangaySlug) {
      const msg = "Please search and choose your barangay first.";
      setFormError(msg);
      pushToast("error", msg);
      return;
    }

    const clientCheck = submitCivicIssueSchema.safeParse({
      barangaySlug: formBarangaySlug,
      purokArea,
      category,
      title,
      description,
      challengeToken,
      challengeAnswer,
      website: honeypot,
    });
    if (!clientCheck.success) {
      const msg = clientCheck.error.issues[0]?.message ?? "Check your concern details.";
      setFormError(msg);
      pushToast("error", msg);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/issues", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(clientCheck.data),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        issue?: PublicCivicIssue;
        message?: string;
      };
      if (!res.ok || !json.ok) {
        const errMsg = json.message ?? "Could not submit concern.";
        setFormError(errMsg);
        pushToast("error", errMsg);
        if (/security code|expired|used|changed/i.test(errMsg)) {
          void loadChallenge();
        }
        return;
      }

      setTitle("");
      setDescription("");
      setPurokArea("");
      setLastReceipt({
        issueLabel: json.issue?.issueLabel ?? "Submitted",
        message: json.message ?? "Your neighborhood concern has been posted.",
      });
      pushToast("success", json.message ?? "Concern published on the Civic Issue Map.");
      void loadChallenge();
      await loadIssues();
    } catch {
      pushToast("error", "Network error while submitting concern.");
    } finally {
      setSubmitting(false);
    }
  };

  const totalUpvotesVisible = useMemo(
    () => issues.reduce((sum, i) => sum + i.upvoteCount, 0),
    [issues],
  );

  return (
    <div className="civic-map-page">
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

      <section className="page-hero page-hero-compact civic-map-hero">
        <div className="container civic-map-hero-inner">
          <div>
            <span className="eyebrow">Sumbong sa Barangay · Malaybalay Civic Issue Map</span>
            <h1>Report a Neighborhood Concern</h1>
            <p>
              Pin broken streetlights, potholes, clogged drainage, uncollected garbage, or water
              outages to your Barangay &amp; Purok. Tap <strong>Same issue</strong> on existing
              reports so the most urgent street problems rise visibly to the top.
            </p>
            <div className="civic-map-hero-actions">
              <button
                type="button"
                className="button primary eval-cta-btn"
                onClick={scrollToForm}
              >
                <MapPin size={16} aria-hidden="true" />
                Report a Concern
              </button>
              <Link
                className="button secondary eval-cta-btn"
                to={selectedBarangay ? `/projects?barangay=${selectedBarangay.slug}` : "/projects"}
              >
                <FolderKanban size={16} aria-hidden="true" />
                View Public Projects Map
              </Link>
            </div>
          </div>

          <aside className="eval-privacy-card" aria-label="Privacy and anti-spam notice">
            <div className="eval-privacy-head">
              <Lock size={16} aria-hidden="true" />
              <strong>Privacy-First ({DATA_PRIVACY_ACT_NOTICE.law})</strong>
            </div>
            <p>
              No name, email, or phone number required. Clean, factual reports publish automatically
              as <code>Issue #0001</code>+ while personal names, phone numbers, and abuse are
              blocked.
            </p>
            <p>
              <strong>Anti-spam:</strong> Max 2 reports per device every 15 minutes; 1 upvote per
              device per issue.
            </p>
          </aside>
        </div>
      </section>

      <div className="section container civic-map-main">
        {/* Interactive Issue Map */}
        <section className="bettermc-surface-card civic-map-panel" aria-labelledby="issues-map-heading">
          <div className="civic-panel-head">
            <div>
              <span className="office-section-eyebrow">Live Neighborhood Map</span>
              <h2 id="issues-map-heading">
                {selectedBarangay
                  ? `Barangay ${selectedBarangay.name} Reported Concerns`
                  : `Citywide Reported Concerns (${totalApproved})`}
              </h2>
            </div>
            {selectedBarangay ? (
              <button
                type="button"
                className="button secondary civic-clear-filter-btn"
                onClick={() => selectMapBarangay(null)}
              >
                <X size={15} aria-hidden="true" />
                Show all 46 barangays
              </button>
            ) : null}
          </div>

          <MalaybalayCivicLeafletMap
            mode="issues"
            data={mapData}
            selectedBarangaySlug={selectedBarangay?.slug ?? null}
            onSelectBarangay={selectMapBarangay}
            ariaLabel="Interactive Malaybalay City 46-barangay civic issue map"
          />

          <div className="civic-filter-controls">
            <BarangaySearchCombo
              value={selectedBarangay?.slug ?? ""}
              options={comboOptions}
              onChange={(slug) => selectMapBarangay(slug)}
              label="Filter concerns by barangay"
              hint="Tap a barangay on the map or search any of the 46 barangays"
              placeholder="All 46 barangays — type to filter..."
            />

            <div className="civic-sort-col">
              <span id="issues-sort-label" className="eval-field-label">
                Sort reported concerns
              </span>
              <EvalDropdown
                ariaLabel="Sort reported concerns"
                labelledBy="issues-sort-label"
                value={sortBy}
                onChange={(val) => setSortBy(val as "upvotes" | "newest")}
                searchable={false}
                options={[
                  { value: "upvotes", label: "Most affected (Upvotes)" },
                  { value: "newest", label: "Newest reports first" },
                ]}
              />
            </div>
          </div>

          <div className="civic-chip-bar" role="group" aria-label="Filter concerns by category">
            <button
              type="button"
              className={`civic-filter-chip${categoryFilter === "all" ? " is-active" : ""}`}
              aria-pressed={categoryFilter === "all"}
              onClick={() => setCategoryFilter("all")}
            >
              All Categories
            </button>
            {CIVIC_ISSUE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`civic-filter-chip${categoryFilter === cat ? " is-active" : ""}`}
                aria-pressed={categoryFilter === cat}
                onClick={() => setCategoryFilter(cat)}
              >
                {CIVIC_ISSUE_CATEGORY_META[cat].shortLabel}
              </button>
            ))}
          </div>
        </section>

        {/* Live Ranked Feed of Reported Concerns */}
        <section className="civic-results-section" aria-labelledby="issues-feed-heading">
          <div className="civic-results-head">
            <div>
              <span className="office-section-eyebrow">Community Issue Tracker</span>
              <h2 id="issues-feed-heading">
                {issues.length} {issues.length === 1 ? "active concern" : "active concerns"}
                {selectedBarangay ? ` in Barangay ${selectedBarangay.name}` : " citywide"}
              </h2>
            </div>
            <span className="civic-results-meta">
              Total community endorsements: <strong>{totalUpvotesVisible}</strong>
            </span>
          </div>

          {loading ? (
            <div className="eval-skeleton" aria-label="Loading reported concerns" />
          ) : issues.length === 0 ? (
            <div className="bettermc-surface-card civic-empty-card">
              <p>
                No neighborhood concerns reported yet
                {selectedBarangay ? ` for Barangay ${selectedBarangay.name}` : ""}. Be the first to
                log a broken streetlight, pothole, clogged drainage, or service issue below.
              </p>
              <button type="button" className="button primary eval-cta-btn" onClick={scrollToForm}>
                Report the First Concern
              </button>
            </div>
          ) : (
            <ul className="civic-issues-list">
              {issues.map((issue) => {
                const barangay = barangayBySlug.get(issue.barangaySlug);
                const isUpvoted = myUpvotedIds.has(issue.id);
                const catMeta = CIVIC_ISSUE_CATEGORY_META[issue.category];
                return (
                  <li key={issue.id} className="bettermc-surface-card civic-issue-card">
                    <div className="civic-issue-card-main">
                      <div className="civic-issue-meta-row">
                        <code className="eval-code civic-ref-code">{issue.issueLabel}</code>
                        <button
                          type="button"
                          className="civic-barangay-tag"
                          onClick={() => selectMapBarangay(issue.barangaySlug)}
                        >
                          <MapPin size={13} aria-hidden="true" />
                          Barangay {barangay?.name ?? issue.barangaySlug} · {issue.purokArea}
                        </button>
                        <span className="civic-category-tag">{catMeta.shortLabel}</span>
                        <span className={`civic-status-tag is-${issue.status}`}>
                          {CIVIC_ISSUE_STATUS_LABELS[issue.status]}
                        </span>
                      </div>

                      <h3 className="civic-issue-title">{issue.title}</h3>
                      <p className="civic-issue-desc">{issue.description}</p>

                      <div className="civic-issue-foot">
                        <time dateTime={issue.createdAt}>
                          Reported{" "}
                          {new Date(issue.createdAt).toLocaleDateString("en-PH", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </time>
                      </div>
                    </div>

                    <div className="civic-issue-upvote-col">
                      <button
                        type="button"
                        className={`civic-upvote-btn${isUpvoted ? " is-upvoted" : ""}`}
                        aria-pressed={isUpvoted}
                        disabled={upvotingId === issue.id}
                        onClick={() => void handleToggleUpvote(issue.id)}
                      >
                        <ArrowBigUp size={20} aria-hidden="true" />
                        <strong>{issue.upvoteCount}</strong>
                        <span>{isUpvoted ? "Upvoted" : "Same issue"}</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Zero-PII Report a Concern Form */}
        <section
          id="report-concern-form"
          ref={formRef}
          className="bettermc-surface-card eval-form-panel"
          aria-labelledby="report-form-heading"
        >
          <div className="eval-form-panel-head">
            <div>
              <span className="office-section-eyebrow">Submit Anonymous Concern</span>
              <h2 id="report-form-heading">Pin a Neighborhood Issue to the Map</h2>
            </div>
          </div>

          {lastReceipt ? (
            <div className="eval-receipt-banner" role="status">
              <div className="eval-receipt-head">
                <CheckCircle2 size={17} aria-hidden="true" />
                <strong>Concern Logged</strong>
                <span className="eval-period-pill">{lastReceipt.issueLabel}</span>
              </div>
              <p>{lastReceipt.message}</p>
            </div>
          ) : null}

          <form onSubmit={handleSubmitIssue} className="civic-report-form" noValidate>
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

            <div className="civic-report-grid">
              <BarangaySearchCombo
                value={formBarangaySlug}
                options={comboOptions}
                onChange={(slug) => setFormBarangaySlug(slug)}
                label="Barangay *"
                hint="Search or select which of the 46 Malaybalay barangays"
                placeholder="Choose your barangay..."
              />

              <div className="eval-field-block">
                <label htmlFor="issue-purok-input" className="eval-field-label">
                  Purok / Sitio / Zone *
                </label>
                <input
                  id="issue-purok-input"
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  autoComplete="off"
                  value={purokArea}
                  onChange={(e) => setPurokArea(e.target.value)}
                  placeholder="e.g. Purok 3 or Zone 2"
                />
              </div>

              <div className="eval-field-block">
                <span id="issue-category-label" className="eval-field-label">
                  Concern Category *
                </span>
                <EvalDropdown
                  ariaLabel="Concern Category"
                  labelledBy="issue-category-label"
                  value={category}
                  onChange={(val) => setCategory(val as CivicIssueCategory)}
                  searchable={false}
                  options={CIVIC_ISSUE_CATEGORIES.map((cat) => ({
                    value: cat,
                    label: CIVIC_ISSUE_CATEGORY_META[cat].label,
                  }))}
                />
              </div>

              <div className="eval-field-block">
                <label htmlFor="issue-title-input" className="eval-field-label">
                  Short Summary *
                </label>
                <input
                  id="issue-title-input"
                  type="text"
                  required
                  minLength={6}
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={CIVIC_ISSUE_CATEGORY_META[category].examplePlaceholder}
                />
              </div>
            </div>

            <div className="eval-field-block">
              <label htmlFor="issue-desc-input" className="eval-field-label">
                Factual Details (location landmark &amp; impact) *
              </label>
              <textarea
                id="issue-desc-input"
                required
                minLength={15}
                maxLength={600}
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the location landmark (e.g. near barangay hall or highway junction) and how long the issue has been ongoing. Avoid personal names or phone numbers."
              />
              <div className="eval-comment-meta-bar">
                <span className="eval-char-counter">{description.length} / 600</span>
                <span className="eval-inbox-hint">Auto-checked for privacy &amp; safety</span>
              </div>
            </div>

            {/* Security Code (Alphanumeric CAPTCHA on the right side) */}
            <div className="civic-report-captcha-row">
              <div className="eval-captcha-field">
                <div className="eval-captcha-label-row">
                  <label htmlFor="issue-captcha-input" className="eval-field-label">
                    Security Code (Letters &amp; Numbers) *
                  </label>
                  <span className="eval-captcha-counter" aria-hidden="true">
                    {challengeAnswer.length} / 6
                  </span>
                </div>
                <div className="eval-captcha-row">
                  <input
                    id="issue-captcha-input"
                    type="text"
                    className="eval-captcha-input"
                    required
                    minLength={6}
                    maxLength={6}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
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
                      onClick={() => void loadChallenge()}
                    >
                      <RefreshCw size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="civic-report-submit-col">
                <button
                  type="submit"
                  className="button primary eval-cta-btn"
                  disabled={submitting || loadingChallenge || !challengeToken}
                >
                  {submitting ? "Submitting..." : "Submit Neighborhood Concern"}
                </button>
              </div>
            </div>

            {liveScreening?.blocked ? (
              <div className="eval-inline-warning" role="alert">
                <AlertTriangle size={16} aria-hidden="true" />
                <span>
                  <strong>Blocked — revise report:</strong>{" "}
                  {liveScreening.flags.find((f) => f.severity === "block")?.message}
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
          </form>
        </section>
      </div>
    </div>
  );
}
