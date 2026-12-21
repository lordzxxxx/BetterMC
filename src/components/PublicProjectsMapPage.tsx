import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { barangayMicrosites, resolveBarangaySlug } from "../barangayProfiles";
import {
  CITYWIDE_PROJECTS_TOTAL_BUDGET,
  barangayProjectsAggregates,
  publicProjectsCatalog,
  type ProjectSourceFilter,
} from "../civicMap/projectsCatalog";
import {
  PROJECT_FIELD_STATUSES,
  PROJECT_FIELD_STATUS_META,
  type ProjectCheckinTally,
  type ProjectFieldStatus,
} from "../civicMap/types";
import { BarangaySearchCombo } from "./BarangaySearchCombo";
import { MalaybalayCivicLeafletMap, type CivicMapDatum } from "./MalaybalayCivicLeafletMap";

type CheckinsApiPayload = {
  ok: boolean;
  tallies: Record<string, ProjectCheckinTally>;
  myVotes: Record<string, ProjectFieldStatus>;
  totalCheckins: number;
};

type Toast = {
  id: number;
  kind: "success" | "error";
  text: string;
};

const SOURCE_FILTERS: Array<{ value: ProjectSourceFilter; label: string }> = [
  { value: "all", label: "All Sources" },
  { value: "city-bid-result", label: "City BAC Awards" },
  { value: "dpwh", label: "DPWH 2026" },
  { value: "city-development", label: "City 20% NTA / BDP" },
  { value: "philgeps-award", label: "PhilGEPS Awards" },
];

function formatPesoCompact(amount: number | null): string {
  if (amount === null || !Number.isFinite(amount) || amount <= 0) {
    return "Amount not published";
  }
  return `₱${amount.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatPesoShort(amount: number): string {
  if (amount >= 1_000_000_000) return `₱${(amount / 1_000_000_000).toFixed(2)}B`;
  if (amount >= 1_000_000) return `₱${(amount / 1_000_000).toFixed(1)}M`;
  if (amount >= 1_000) return `₱${Math.round(amount / 1_000)}K`;
  return `₱${Math.round(amount)}`;
}

export function PublicProjectsMapPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawParam = (searchParams.get("barangay") || "").trim().toLowerCase();
  const resolvedSlug = rawParam ? resolveBarangaySlug(rawParam) ?? rawParam : "";
  const selectedBarangay = useMemo(
    () => (resolvedSlug ? barangayMicrosites.find((b) => b.slug === resolvedSlug) ?? null : null),
    [resolvedSlug],
  );

  const [sourceFilter, setSourceFilter] = useState<ProjectSourceFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [visibleLimit, setVisibleLimit] = useState(18);
  const [tallies, setTallies] = useState<Record<string, ProjectCheckinTally>>({});
  const [myVotes, setMyVotes] = useState<Record<string, ProjectFieldStatus>>({});
  const [totalCheckins, setTotalCheckins] = useState(0);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const mutationVersionRef = useRef(0);

  const pushToast = useCallback((kind: "success" | "error", text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, kind, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const versionAtStart = mutationVersionRef.current;
    fetch("/api/projects/checkins", { credentials: "same-origin" })
      .then((res) => {
        if (!res.ok) throw new Error("Unable to load check-ins.");
        return res.json() as Promise<CheckinsApiPayload>;
      })
      .then((json) => {
        if (!cancelled && json.ok && mutationVersionRef.current === versionAtStart) {
          setTallies(json.tallies ?? {});
          setMyVotes(json.myVotes ?? {});
          setTotalCheckins(json.totalCheckins ?? 0);
        }
      })
      .catch(() => {
        // Non-blocking: official projects still render cleanly even if check-ins fail
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectBarangay = useCallback(
    (slug: string | null) => {
      const next = new URLSearchParams(searchParams);
      if (slug) next.set("barangay", slug);
      else next.delete("barangay");
      setSearchParams(next);
      setVisibleLimit(18);
    },
    [searchParams, setSearchParams],
  );

  const mapData = useMemo<CivicMapDatum[]>(() => {
    return barangayProjectsAggregates.map((agg) => {
      const filteredCount =
        sourceFilter === "all"
          ? agg.projectCount
          : publicProjectsCatalog.filter(
              (p) => p.barangaySlug === agg.barangaySlug && p.sourceGroup === sourceFilter,
            ).length;
      return {
        barangaySlug: agg.barangaySlug,
        barangayName: agg.barangayName,
        barangayCode: agg.barangayCode,
        count: filteredCount,
        subtitle:
          agg.totalDisclosedBudget > 0
            ? `Disclosed: ${formatPesoShort(agg.totalDisclosedBudget)}`
            : undefined,
      };
    });
  }, [sourceFilter]);

  const comboOptions = useMemo(
    () =>
      barangayProjectsAggregates.map((agg) => ({
        slug: agg.barangaySlug,
        name: agg.barangayName,
        classification: `${agg.classification} · ${agg.projectCount} ${agg.projectCount === 1 ? "project" : "projects"}`,
      })),
    [],
  );

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publicProjectsCatalog.filter((project) => {
      if (selectedBarangay && project.barangaySlug !== selectedBarangay.slug) return false;
      if (sourceFilter !== "all" && project.sourceGroup !== sourceFilter) return false;
      if (!q) return true;
      return (
        project.title.toLowerCase().includes(q) ||
        project.barangayName.toLowerCase().includes(q) ||
        project.referenceNumber.toLowerCase().includes(q) ||
        (project.contractor ?? "").toLowerCase().includes(q) ||
        project.implementingOffice.toLowerCase().includes(q)
      );
    });
  }, [selectedBarangay, sourceFilter, searchQuery]);

  const displayedProjects = useMemo(
    () => filteredProjects.slice(0, visibleLimit),
    [filteredProjects, visibleLimit],
  );

  const filteredBudgetSum = useMemo(
    () => filteredProjects.reduce((sum, p) => sum + (p.approvedBudget ?? 0), 0),
    [filteredProjects],
  );

  const handleFieldCheckin = async (
    projectId: string,
    barangaySlug: string,
    fieldStatus: ProjectFieldStatus,
  ) => {
    mutationVersionRef.current += 1;
    setSubmittingId(projectId);
    try {
      const response = await fetch("/api/projects/checkins", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ projectId, barangaySlug, fieldStatus }),
      });
      const json = (await response.json()) as {
        ok?: boolean;
        tally?: ProjectCheckinTally;
        message?: string;
      };
      if (!response.ok || !json.ok || !json.tally) {
        pushToast("error", json.message ?? "Could not save check-in. Please try again.");
        return;
      }
      const hadPrevious = Boolean(myVotes[projectId]);
      setTallies((prev) => ({ ...prev, [projectId]: json.tally! }));
      setMyVotes((prev) => ({ ...prev, [projectId]: fieldStatus }));
      if (!hadPrevious) setTotalCheckins((n) => n + 1);
      pushToast(
        "success",
        `Recorded "${PROJECT_FIELD_STATUS_META[fieldStatus].label}" field check-in.`,
      );
    } catch {
      pushToast("error", "Network error while saving field check-in.");
    } finally {
      setSubmittingId(null);
    }
  };

  const barangaysWithProjects = barangayProjectsAggregates.filter((a) => a.projectCount > 0).length;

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
            <span className="eyebrow">Where Are Our Projects? · Malaybalay City</span>
            <h1>Interactive Public Projects Map</h1>
            <p>
              Tap any of Malaybalay’s 46 barangays to inspect source-linked City BAC awards, 20%
              NTA development projects, and 2026 DPWH contracts — then record an anonymous on-the-ground
              community check-in.
            </p>
            <div className="civic-map-hero-actions">
              <Link
                className="button primary eval-cta-btn"
                to={selectedBarangay ? `/report?barangay=${selectedBarangay.slug}` : "/report"}
              >
                <MapPin size={16} aria-hidden="true" />
                Report a Neighborhood Concern
              </Link>
              <Link
                className="button secondary eval-cta-btn"
                to={
                  selectedBarangay
                    ? `/evaluations?barangay=${selectedBarangay.slug}`
                    : "/evaluations"
                }
              >
                Rate Barangay &amp; SK Offices
              </Link>
            </div>
          </div>

          <div className="civic-kpi-grid" aria-label="Citywide projects summary">
            <div className="civic-kpi-tile">
              <span>Disclosed Projects</span>
              <strong>{publicProjectsCatalog.length}</strong>
              <small>Across {barangaysWithProjects} barangays</small>
            </div>
            <div className="civic-kpi-tile">
              <span>Disclosed Budget</span>
              <strong>{formatPesoShort(CITYWIDE_PROJECTS_TOTAL_BUDGET)}</strong>
              <small>FDP, BAC &amp; DPWH sources</small>
            </div>
            <div className="civic-kpi-tile">
              <span>Field Check-Ins</span>
              <strong>{totalCheckins}</strong>
              <small>Anonymous citizen status checks</small>
            </div>
          </div>
        </div>
      </section>

      <div className="section container civic-map-main">
        {/* Interactive Map + Filters */}
        <section className="bettermc-surface-card civic-map-panel" aria-labelledby="projects-map-heading">
          <div className="civic-panel-head">
            <div>
              <span className="office-section-eyebrow">46-Barangay GIS Project Map</span>
              <h2 id="projects-map-heading">
                {selectedBarangay
                  ? `Barangay ${selectedBarangay.name} Public Projects`
                  : "All 46 Malaybalay Barangays"}
              </h2>
            </div>
            {selectedBarangay ? (
              <button
                type="button"
                className="button secondary civic-clear-filter-btn"
                onClick={() => selectBarangay(null)}
              >
                <X size={15} aria-hidden="true" />
                Clear barangay filter
              </button>
            ) : null}
          </div>

          <MalaybalayCivicLeafletMap
            mode="projects"
            data={mapData}
            selectedBarangaySlug={selectedBarangay?.slug ?? null}
            onSelectBarangay={selectBarangay}
            ariaLabel="Interactive Malaybalay City 46-barangay public projects map"
          />

          <div className="civic-filter-controls">
            <BarangaySearchCombo
              value={selectedBarangay?.slug ?? ""}
              options={comboOptions}
              onChange={(slug) => selectBarangay(slug)}
              label="Filter by barangay"
              hint="Tap a polygon on the map or search any of the 46 barangays"
              placeholder="All 46 barangays — type to filter (e.g. Apo Macote, Casisang)..."
            />

            <div className="civic-search-field">
              <label htmlFor="projects-keyword-search" className="eval-field-label">
                Search project, contractor, or reference #
              </label>
              <div className="civic-input-icon-wrap">
                <Search size={16} aria-hidden="true" />
                <input
                  id="projects-keyword-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setVisibleLimit(18);
                  }}
                  placeholder="e.g. Concreting, water system, RRN Construction, 26KA..."
                />
              </div>
            </div>
          </div>

          <div className="civic-chip-bar" role="group" aria-label="Filter projects by official source">
            {SOURCE_FILTERS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`civic-filter-chip${sourceFilter === opt.value ? " is-active" : ""}`}
                aria-pressed={sourceFilter === opt.value}
                onClick={() => {
                  setSourceFilter(opt.value);
                  setVisibleLimit(18);
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>

        {/* Filtered Results Summary & Project Cards */}
        <section className="civic-results-section" aria-labelledby="projects-list-heading">
          <div className="civic-results-head">
            <div>
              <span className="office-section-eyebrow">Verified Records &amp; Community Check-Ins</span>
              <h2 id="projects-list-heading">
                {filteredProjects.length}{" "}
                {filteredProjects.length === 1 ? "disclosed project" : "disclosed projects"}
                {selectedBarangay ? ` in Barangay ${selectedBarangay.name}` : " citywide"}
              </h2>
            </div>
            <span className="civic-results-meta">
              Combined disclosed value: <strong>{formatPesoCompact(filteredBudgetSum)}</strong>
            </span>
          </div>

          <div className="civic-privacy-strip">
            <ShieldCheck size={16} aria-hidden="true" />
            <span>
              <strong>Community Field Check-In:</strong> Citizens can record one anonymous status
              update per device per project. Official contract records come strictly from published
              FDP, BAC, PhilGEPS, and DPWH sources.
            </span>
          </div>

          {displayedProjects.length === 0 ? (
            <div className="bettermc-surface-card civic-empty-card">
              <p>No disclosed projects matched your current barangay, source, or keyword filter.</p>
              <button
                type="button"
                className="button secondary"
                onClick={() => {
                  selectBarangay(null);
                  setSourceFilter("all");
                  setSearchQuery("");
                }}
              >
                Reset all project filters
              </button>
            </div>
          ) : (
            <div className="civic-projects-grid">
              {displayedProjects.map((project) => {
                const tally = tallies[project.id] ?? {
                  not_started: 0,
                  ongoing: 0,
                  completed: 0,
                  stalled: 0,
                  total: 0,
                };
                const myVote = myVotes[project.id];
                const isBusy = submittingId === project.id;

                return (
                  <article key={project.id} className="bettermc-surface-card civic-project-card">
                    <div className="civic-project-card-top">
                      <div className="civic-project-badges">
                        <button
                          type="button"
                          className="civic-barangay-tag"
                          onClick={() => selectBarangay(project.barangaySlug)}
                        >
                          <MapPin size={13} aria-hidden="true" />
                          Barangay {project.barangayName}
                        </button>
                        <span className="civic-source-tag">{project.sourceGroupLabel}</span>
                      </div>
                      <code className="eval-code civic-ref-code">{project.referenceNumber}</code>
                    </div>

                    <h3 className="civic-project-title">{project.title}</h3>

                    <dl className="civic-project-facts">
                      <div>
                        <dt>Disclosed Budget / Cost</dt>
                        <dd className="civic-peso-val">
                          {formatPesoCompact(project.approvedBudget)}
                        </dd>
                      </div>
                      <div>
                        <dt>Implementing Office</dt>
                        <dd>{project.implementingOffice}</dd>
                      </div>
                      {project.contractor ? (
                        <div>
                          <dt>Contractor / Bidder</dt>
                          <dd>{project.contractor}</dd>
                        </div>
                      ) : null}
                      <div>
                        <dt>Official Listed Status</dt>
                        <dd>
                          {project.status}
                          {project.completionRate &&
                          project.completionRate !== "Not listed" &&
                          !project.status
                            .toLowerCase()
                            .includes(project.completionRate.toLowerCase())
                            ? ` · ${project.completionRate}`
                            : ""}
                        </dd>
                      </div>
                    </dl>

                    <div className="civic-checkin-box">
                      <div className="civic-checkin-head">
                        <span>Community On-the-Ground Check-In</span>
                        <small>
                          {tally.total} {tally.total === 1 ? "resident check-in" : "resident check-ins"}
                        </small>
                      </div>

                      <div
                        className="civic-checkin-buttons"
                        role="group"
                        aria-label={`Community field status for ${project.title}`}
                      >
                        {PROJECT_FIELD_STATUSES.map((st) => {
                          const meta = PROJECT_FIELD_STATUS_META[st];
                          const isSelected = myVote === st;
                          const count = tally[st];
                          return (
                            <button
                              key={st}
                              type="button"
                              disabled={isBusy}
                              aria-pressed={isSelected}
                              className={`civic-checkin-btn is-tone-${meta.tone}${isSelected ? " is-selected" : ""}`}
                              onClick={() =>
                                void handleFieldCheckin(project.id, project.barangaySlug, st)
                              }
                            >
                              <span>{meta.shortLabel}</span>
                              <strong>{count}</strong>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="civic-project-card-foot">
                      <a
                        className="civic-source-link"
                        href={project.primarySource.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Building2 size={14} aria-hidden="true" />
                        <span>Official Source Document</span>
                        <ExternalLink size={13} aria-hidden="true" />
                      </a>
                      <Link
                        className="civic-inline-link"
                        to={`/barangays/${project.barangaySlug}`}
                      >
                        Barangay profile
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {filteredProjects.length > displayedProjects.length ? (
            <div className="civic-load-more-wrap">
              <button
                type="button"
                className="button secondary eval-cta-btn"
                onClick={() => setVisibleLimit((n) => n + 18)}
              >
                Show more projects ({filteredProjects.length - displayedProjects.length} remaining)
              </button>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
