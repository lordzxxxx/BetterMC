import {
  type CSSProperties,
  Fragment,
  FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  lazy,
  ReactNode,
  Suspense,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useCallback,
} from "react";
import { createPortal } from "react-dom";
import {
  ArrowRight,
  ArrowLeft,
  Award,
  BadgeDollarSign,
  BarChart3,
  BookOpen,
  BriefcaseBusiness,
  Building2,
  Car,
  Check,
  ChevronDown,
  CircleAlert,
  CloudSun,
  Clock3,
  Compass,
  Copy,
  Database,
  ExternalLink,
  FileCheck2,
  FileText,
  Globe,
  GraduationCap,
  Github,
  HandHeart,
  HeartPulse,
  House,
  IdCard,
  Landmark,
  Leaf,
  Mail,
  MapPin,
  Menu,
  Navigation,
  Phone,
  Plane,
  Printer,
  ReceiptText,
  RefreshCw,
  Search,
  Scale,
  ShieldCheck,
  ShieldAlert,
  TrendingUp,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import {
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigationType,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  cityEmergencyHotlines,
  civicRecords,
  departments,
  disclosures,
  financialSnapshot,
  gadResources,
  governanceHighlights,
  officials,
  officialPortraits,
  officialRecords,
  procurementSources,
  reportedProcurementSavings,
  publicProjects,
  services,
  specialBodyOrders,
  urgentEmergencyHotlines,
  type CivicRecord,
  type Disclosure,
  type Official,
  type OfficialRecord,
  VERIFIED_ON,
} from "./data";
import {
  bacLivestreamEntries,
  bacLivestreamSummary,
  BETTERGOV_HGAB_2027_URL,
  budgetTransparencyAllocations,
  civicDiscussionCards,
  legislativeHearingRecords,
  newsletterUpdates,
  PUBLIC_INFO_REVIEWED_ON,
  type NewsCardCategory,
  type NewsletterUpdateCard,
  type LegislativeHearingRecord,
  type BudgetAllocationItem,
} from "./publicInformation";
import {
  mergeAnnouncementsWithLive,
  mergeRecordingsWithLive,
  OFFICIAL_LIVESTREAM_VIDEO_SOURCES,
  sortAnnouncementsNewestFirst,
} from "./liveSync";
import {
  buildFacebookVideoEmbedUrl,
  civicRecordings,
  type CivicRecording,
} from "./civicRecordings";
import {
  barangayMicrositeBySlug,
  barangayMicrosites,
  barangaySlugFromHostname,
  resolveBarangaySlug,
  BARANGAY_PROFILE_REVIEWED_ON,
  MAIN_BETTERMC_PORTAL,
  type BarangayMicrositeProfile,
} from "./barangayProfiles";
import { useScrollRevealHeader } from "./hooks/useScrollRevealHeader";
import {
  governmentOffices,
  governmentOfficeBySlug,
  MAIN_BETTERMC_URL,
  officeSlugFromHostname,
} from "./governmentOffices";
import { INITIAL_PESO_OPPORTUNITIES } from "./pesoData";
import {
  GovernmentOfficesDirectoryPage,
  JobDetailPage,
  JobsDirectoryPage,
  OfficeLandingPage,
  PesoPortalPage,
} from "./components/OfficeAndPesoPages";
import { MicrositeHeader } from "./components/MicrositeHeader";
import { ProfileEmergencyBar } from "./components/ProfileEmergencyBar";
import { BarangayEvaluationPage } from "./components/BarangayEvaluationPage";
import { EmbeddedEvaluationWidget } from "./components/EmbeddedEvaluationWidget";
import { EvaluationAdminPage } from "./components/EvaluationAdminPage";
import { isEvaluationSubdomain } from "./evaluation/subdomain";
import { DownloadAllChecklistsButton, InteractiveChecklist } from "./components/InteractiveChecklist";
import {
  buildBarangayChecklistSections,
  buildDocumentGuideSections,
  buildSchoolChecklistSections,
  groupRequirementsIntoSections,
  slugifyFilename,
} from "./requirementTranslations";
import type { ChecklistPdfPacket } from "./utils/checklistPdf";
import {
  canonicalSubdomainRedirectUrl,
  resolveStandaloneMicrosite,
  type MicrositeHeaderContext,
} from "./micrositeContext";
import {
  BAC_2026_SOURCE,
  BAC_2026_VERIFIED_ON,
  bidRecords2026,
  type BidRecord,
} from "./bidRecords";
import type { BarangayBacSync } from "./bacSync";
import {
  DILG_DIRECTORY_INDEX_SOURCE,
  CITY_BARANGAY_DIRECTORY_SOURCE,
  SK_FUNCTIONALITY_ORDINANCE_SOURCE,
  getOfficialRoleScope,
  type BarangayOfficialRecord,
} from "./barangayOfficials";
import {
  type BarangayDisclosureCategory,
  type BarangayDisclosureItem,
} from "./barangayDisclosures";
import {
  cityProcurementArchiveSources,
  goodsServicesAwardRecords,
  GOODS_SERVICES_AWARDS_SOURCE,
  infrastructureAwardRecords,
  INFRASTRUCTURE_AWARDS_SOURCE,
  SMALL_VALUE_PROCUREMENT_SOURCE,
  type ProcurementAwardRecord,
} from "./procurementRecords";
import {
  betterGovServiceUrl,
  localServicePathways,
  serviceCategories,
  VERIFIED_SERVICE_PROVIDERS,
  getProvidersForCategory,
  getBarangayOriginCoordinates,
  sanitizeExternalServiceUrl,
  generateTransactionReference,
  type RankedServiceProvider,
  type ServiceTransactionOption,
  type ServiceProvider,
} from "./serviceCatalog";
import { MALAYBALAY_CENTROIDS } from "./malaybalayGisData";
import { civicRecordContext } from "./civicRecordContext";
import {
  DPWH_PROJECTS_REVIEWED_ON,
  DPWH_TRANSPARENCY_PORTAL_URL,
  dpwhMalaybalayProjects2026,
  dpwhProjectSourceUrl,
} from "./dpwhProjects";
import { searchPortal } from "./searchIndex";
import {
  documentGuides,
  educationOffices,
  educationInstitutionBySlug,
  educationInstitutions,
  resolveEducationInstitution,
  schoolSlugFromHostname,
  type EducationInstitution,
  type EducationLevel,
  type InstitutionType,
} from "./civicDirectories";
import { sitePageGroups, sitePages } from "./sitePages";
import { serviceProviderLogos } from "./serviceProviderLogos";
import WeatherPanel from "./WeatherPanel";
import CitywideWeatherBulletin from "./components/CitywideWeatherBulletin";
import MalaybalayGisMap from "./MalaybalayGisMap";
import DisasterMonitoringPage from "./components/DisasterMonitoringPage";
import TurnstileWidget from "./TurnstileWidget";

const PublicProjectsMapPage = lazy(() =>
  import("./components/PublicProjectsMapPage").then((m) => ({ default: m.PublicProjectsMapPage })),
);
const CivicIssueMapPage = lazy(() =>
  import("./components/CivicIssueMapPage").then((m) => ({ default: m.CivicIssueMapPage })),
);
import {
  feedbackSchema,
  requestTypeOptions,
  type RequestType,
} from "./feedback";

const navItems = [
  { label: "Services", to: "/services" },
  { label: "City Offices", to: "/offices" },
  { label: "Barangays", to: "/barangays" },
  { label: "Government", to: "/government" },
  { label: "Legislation", to: "/legislation" },
  { label: "Budget", to: "/budget" },
  { label: "Procurement", to: "/procurement/livestreams" },
  { label: "Transparency", to: "/transparency" },
];

function isSitePageCurrent(to: string, pathname: string, search: string): boolean {
  const isEmergencySector =
    new URLSearchParams(search).get("sector") === "Public Safety & Emergency";
  if (to.includes("?")) {
    return pathname === "/offices" && isEmergencySector;
  }
  if (to === "/") return pathname === "/";
  if (to === "/offices") {
    return (
      ((pathname === "/offices" || pathname.startsWith("/offices/")) &&
        !isEmergencySector) ||
      pathname.startsWith("/peso") ||
      pathname.startsWith("/jobs")
    );
  }
  if (to === "/procurement/livestreams") {
    return (
      pathname.startsWith("/procurement") &&
      pathname !== "/procurement/infrastructure-awards"
    );
  }
  return pathname === to || pathname.startsWith(`${to}/`);
}

const pageMetadata: Record<string, { title: string; description: string }> = {
  "/": {
    title: "BetterMC — Malaybalay public information",
    description: "Independent, source-linked civic information for Malaybalay City and its 46 barangays.",
  },
  "/transparency": {
    title: "Transparency records | BetterMC",
    description: "Browse source-linked Malaybalay disclosure, finance, procurement, and public-record context.",
  },
  "/projects": {
    title: "Interactive Public Projects Map | BetterMC",
    description: "Explore source-linked Malaybalay City BAC awards, 20% NTA projects, and 2026 DPWH contracts across all 46 barangays with anonymous community field check-ins.",
  },
  "/report": {
    title: "Civic Issue Map — Report a Neighborhood Concern | BetterMC",
    description: "Pin broken streetlights, potholes, clogged drainage, garbage, or water outages to your Malaybalay barangay and purok, and upvote shared street concerns.",
  },
  "/government": {
    title: "Government directory | BetterMC",
    description: "Find published Malaybalay officials, council members, and source-linked civic records.",
  },
  "/offices": {
    title: "City government offices & sector directory | BetterMC",
    description: `Browse all ${governmentOffices.length} Malaybalay City offices, Mayor's divisions, local special bodies, and partner agencies.`,
  },
  "/peso": {
    title: "PESO Malaybalay City — Employment & Livelihood Hub | BetterMC",
    description: "Public Employment Service Office (PESO) Malaybalay profile, 2026 Citizen's Charter services, SPES, TUPAD, and job opportunities.",
  },
  "/jobs": {
    title: "Malaybalay job vacancies, job fairs & programs | BetterMC",
    description: "Search active PESO Malaybalay programs, job fair details, and CSC Form No. 9 government vacancy archives.",
  },
  "/barangays": {
    title: "Malaybalay barangays | BetterMC",
    description: "Explore source-linked profiles for all 46 Malaybalay barangays.",
  },
  "/education": {
    title: "Education directory | BetterMC",
    description: "Source-linked Malaybalay education listings with clear record-verification status.",
  },
  "/documents": {
    title: "Document guide | BetterMC",
    description: "Source-linked starting points for Malaybalay document services and forms.",
  },
  "/services": {
    title: "Public services guide | BetterMC",
    description: "Find city and national public-service pathways, requirements, and verified provider links.",
  },
  "/participate": {
    title: "Participate and suggest corrections | BetterMC",
    description: "Help improve BetterMC with source-backed corrections, documents, and broken-link reports.",
  },
  "/about": {
    title: "About and methodology | BetterMC",
    description: "Learn how BetterMC verifies, attributes, and presents Malaybalay public information.",
  },
  "/budget": {
    title: "Budget transparency | BetterMC",
    description: "Explore Malaybalay City budget allocations by sector and program alongside BetterGov.PH FY 2027 HGAB references.",
  },
  "/hearings": {
    title: "Legislative hearings & sessions | BetterMC",
    description: "Review Malaybalay City Council sessions, committee hearings, agendas, and BetterGov.PH hearing references.",
  },
  "/procurement/livestreams": {
    title: "Procurement records and BAC recordings | BetterMC",
    description: "Browse Malaybalay bidding records, official BAC video sources, bid results, and downloadable reports.",
  },
};

function updateDocumentMeta(name: string, content: string, property = false) {
  const selector = property ? `meta[property="${name}"]` : `meta[name="${name}"]`;
  const element = document.head.querySelector<HTMLMetaElement>(selector);
  if (element) element.content = content;
}

const telephoneHref = (value?: string) =>
  value?.split(/\s*(?:\/|\|)\s*/)[0].replace(/[^+\d]/g, "") ?? "";

function FacebookIcon({
  size = 16,
  className,
}: {
  size?: number | string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      style={{ flexShrink: 0, display: "inline-block", verticalAlign: "middle" }}
    >
      <circle cx="12" cy="12" r="12" fill="#1877F2" />
      <path
        d="M13.861 23.854v-8.385h2.796l.532-3.47h-3.328V9.749c0-.949.465-1.874 1.956-1.874h1.724V4.922s-1.374-.235-2.686-.235c-2.741 0-4.533 1.662-4.533 4.669v2.569H7.078v3.47h3.047v8.385a12.09 12.09 0 0 0 3.736.074z"
        fill="#ffffff"
      />
    </svg>
  );
}

function Brand({
  title = "Better Malaybalay City",
  subtitle = "Independent public information",
  externalHref,
}: {
  title?: string;
  subtitle?: string;
  externalHref?: string;
}) {
  const inner = (
    <>
      <span className="brand-assets" aria-hidden="true">
        <span className="brand-main" />
        <span className="brand-wordmark" />
      </span>
      <span className="brand-title">
        <strong>{title}</strong>
        {subtitle ? <small>{subtitle}</small> : null}
      </span>
    </>
  );
  if (externalHref) {
    return (
      <a className="brand" href={externalHref} aria-label="BetterMC main platform">
        {inner}
      </a>
    );
  }
  return (
    <Link className="brand" to="/" aria-label="BetterMC home">
      {inner}
    </Link>
  );
}

function BetterGovMark() {
  return (
    <span className="bettergov-mark" aria-hidden="true">
      <span className="bettergov-mark-icon">
        <Landmark />
      </span>
      <span className="bettergov-mark-copy">
        <span>Better</span>
        <strong>Gov</strong>
      </span>
    </span>
  );
}

function MalaybalayClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const date = new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(now);
  const time = new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(now);
  return (
    <div
      className="city-clock"
      aria-label={`Malaybalay time: ${date}, ${time}`}
    >
      <Clock3 aria-hidden="true" />
      <span>
        <small>Malaybalay time · Asia/Manila</small>
        <strong>
          <time dateTime={now.toISOString()}>{time}</time>
          <em>{date}</em>
        </strong>
      </span>
    </div>
  );
}

function FinancialBreakdown() {
  const [selectedRow, setSelectedRow] = useState<{
    section: "income" | "spending";
    label: string;
    amount: number;
  } | null>(null);
  const currency = (value: number) =>
    new Intl.NumberFormat("en-PH", {
      style: "currency",
      currency: "PHP",
      minimumFractionDigits: 2,
    }).format(value);
  const incomeMax = financialSnapshot.incomeBreakdown[0].amount;
  const spendingMax = financialSnapshot.expenditureBreakdown[0].amount;
  return (
    <div className="financial-detail">
      <div className="breakdown-panel">
        <div className="breakdown-title">
          <h3>Operating income by source</h3>
          <strong>{currency(financialSnapshot.currentOperatingIncome)}</strong>
        </div>
        <div className="money-rows">
          {financialSnapshot.incomeBreakdown.map((row) => (
            <button
              className="money-row"
              type="button"
              key={row.label}
              aria-pressed={
                selectedRow?.section === "income" &&
                selectedRow.label === row.label
              }
              onClick={() => setSelectedRow({ section: "income", ...row })}
            >
              <span>
                <span>{row.label}</span>
                <strong>{currency(row.amount)}</strong>
              </span>
              <span className="amount-track" aria-hidden="true">
                <span
                  style={{
                    width: `${Math.max(1, (row.amount / incomeMax) * 100)}%`,
                  }}
                />
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="breakdown-panel">
        <div className="breakdown-title">
          <h3>Operating spending by service area</h3>
          <strong>
            {currency(financialSnapshot.currentOperatingExpenditures)}
          </strong>
        </div>
        <div className="money-rows">
          {financialSnapshot.expenditureBreakdown.map((row) => (
            <button
              className="money-row"
              type="button"
              key={row.label}
              aria-pressed={
                selectedRow?.section === "spending" &&
                selectedRow.label === row.label
              }
              onClick={() => setSelectedRow({ section: "spending", ...row })}
            >
              <span>
                <span>{row.label}</span>
                <strong>{currency(row.amount)}</strong>
              </span>
              <span className="amount-track" aria-hidden="true">
                <span
                  style={{
                    width: `${Math.max(1, (row.amount / spendingMax) * 100)}%`,
                  }}
                />
              </span>
            </button>
          ))}
        </div>
      </div>
      {selectedRow && (
        <div className="breakdown-insight" role="status">
          <div>
            <span>
              {selectedRow.section === "income"
                ? "Share of reported operating income"
                : "Share of reported operating expenditures"}
            </span>
            <strong>
              {(
                (selectedRow.amount /
                  (selectedRow.section === "income"
                    ? financialSnapshot.currentOperatingIncome
                    : financialSnapshot.currentOperatingExpenditures)) *
                100
              ).toFixed(2)}
              %
            </strong>
          </div>
          <p>
            <b>{selectedRow.label}</b> accounts for{" "}
            {currency(selectedRow.amount)} in the source statement. Select
            another row to compare its reported share.
          </p>
          <a
            href={financialSnapshot.source.url}
            target="_blank"
            rel="noreferrer"
          >
            Check the source PDF <ExternalLink />
          </a>
        </div>
      )}
      <div className="cash-panel">
        <div>
          <span>Beginning cash balance</span>
          <strong>{currency(financialSnapshot.beginningCashBalance)}</strong>
        </div>
        <ArrowRight aria-hidden="true" />
        <div>
          <span>Net increase in funds</span>
          <strong>{currency(financialSnapshot.netIncreaseInFunds)}</strong>
        </div>
        <ArrowRight aria-hidden="true" />
        <div>
          <span>Ending cash balance</span>
          <strong>{currency(financialSnapshot.endingCashBalance)}</strong>
        </div>
      </div>
      <div className="non-operating">
        <h3>Other reported financial movements</h3>
        <div>
          {financialSnapshot.nonOperatingBreakdown.map((row) => (
            <p key={row.label}>
              <span>{row.label}</span>
              <strong>{currency(row.amount)}</strong>
            </p>
          ))}
          <p>
            <span>Prior-year accounts payable paid</span>
            <strong>
              {currency(financialSnapshot.priorYearAccountsPayable)}
            </strong>
          </p>
          <p>
            <span>Continuing appropriation</span>
            <strong>
              {currency(financialSnapshot.continuingAppropriation)}
            </strong>
          </p>
        </div>
      </div>
      <p className="finance-method">
        <CircleAlert />
        Amounts are reported actuals for 2025 Q2. “Net operating balance,” “net
        increase in funds,” and “ending cash balance” are different accounting
        measures and are not interchangeable with savings.
      </p>
    </div>
  );
}

function isFromTransparencyState(state: unknown): boolean {
  return (
    typeof state === "object" &&
    state !== null &&
    "fromTransparency" in state &&
    (state as { fromTransparency?: unknown }).fromTransparency === true
  );
}

function Header() {
  const [open, setOpen] = useState(false);
  const [pagesOpen, setPagesOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const pageAccessRef = useRef<HTMLDivElement>(null);
  const { pathname, search } = useLocation();
  const { isHidden: isHeaderHidden, isScrolled: isHeaderScrolled } = useScrollRevealHeader({
    locked: open || pagesOpen,
    routeKey: `${pathname}${search}`,
  });

  useEffect(() => {
    if (!open && !pagesOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setPagesOpen(false);
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open, pagesOpen]);

  useEffect(() => {
    if (!pagesOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (!pageAccessRef.current?.contains(event.target as Node)) {
        setPagesOpen(false);
      }
    };
    window.addEventListener("pointerdown", closeOutside);
    return () => window.removeEventListener("pointerdown", closeOutside);
  }, [pagesOpen]);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("pointerdown", closeOutside);
    return () => window.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to main content
      </a>
      <div className="independence-bar">
        <div className="container independence-inner">
          <p>
            <span className="independence-label-desktop">
              Independent public information platform{" "}
              <span>Not an official City Government website</span>
            </span>
            <span className="independence-label-mobile">
              Independent civic platform
            </span>
          </p>
          <MalaybalayClock />
        </div>
      </div>
      <header
        ref={headerRef}
        className={`site-header${isHeaderScrolled ? " is-scrolled" : ""}${isHeaderHidden ? " is-scroll-hidden" : ""}`}
        data-scroll-hidden={isHeaderHidden ? "true" : "false"}
      >
        <div className="container header-inner">
          <Brand title="Uswag Malaybalay" subtitle="" />
          <nav className="desktop-nav" aria-label="Primary navigation">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  isActive ||
                  (item.to === "/offices" &&
                    (pathname.startsWith("/offices") ||
                      pathname.startsWith("/peso") ||
                      pathname.startsWith("/jobs"))) ||
                  (item.to === "/procurement/livestreams" &&
                    pathname.startsWith("/procurement"))
                    ? "active"
                    : undefined
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="page-access-menu" ref={pageAccessRef}>
              <button
                type="button"
                aria-expanded={pagesOpen}
                aria-controls="all-pages-menu"
                aria-label={`${pagesOpen ? "Close" : "Open"} BetterMC site directory`}
                onClick={() => setPagesOpen((value) => !value)}
              >
                <Compass aria-hidden="true" /> Explore <ChevronDown aria-hidden="true" />
              </button>
              <div
                id="all-pages-menu"
                className={`page-access-panel${pagesOpen ? " is-open" : ""}`}
                role="navigation"
                aria-label="BetterMC site directory"
                aria-hidden={!pagesOpen}
                inert={!pagesOpen}
              >
                <div className="page-access-heading">
                  <strong>Browse BetterMC</strong>
                  <small>Go directly to any key section of the public information portal.</small>
                </div>
                {sitePageGroups.map((group) => (
                  <Fragment key={group}>
                    <div className="page-access-group-label">{group}</div>
                    {sitePages
                      .filter((page) => page.group === group)
                      .map((page) => {
                        const isCurrent = isSitePageCurrent(page.to, pathname, search);
                        const exactCurrent = page.to.includes("?")
                          ? isCurrent
                          : pathname === page.to && !search;
                        return (
                          <Link
                            key={page.to}
                            className={isCurrent ? "is-active" : undefined}
                            aria-current={exactCurrent ? "page" : undefined}
                            to={page.to}
                            onClick={() => setPagesOpen(false)}
                          >
                            <span className="page-access-item-copy">
                              <strong>{page.label}</strong>
                              <small>{page.description}</small>
                            </span>
                            <ArrowRight aria-hidden="true" />
                          </Link>
                        );
                      })}
                  </Fragment>
                ))}
              </div>
            </div>
          </nav>
          <button
            className="menu-button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-navigation"
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
        <div
          id="mobile-navigation"
          className={`mobile-nav-shell ${open ? "is-open" : ""}`}
          aria-hidden={!open}
          inert={!open}
        >
          <nav className="mobile-nav" aria-label="Mobile navigation">
            <div className="mobile-nav-primary">
            {[sitePages[0], ...navItems].map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
              >
                {item.label}
                <ArrowRight />
              </NavLink>
            ))}
            </div>
            <details className="mobile-nav-more">
              <summary>More sections <ChevronDown aria-hidden="true" /></summary>
              <div>
                {sitePages.filter((item) => item.to !== "/" && !navItems.some((primary) => primary.to === item.to)).map((item) => (
                  <NavLink key={item.to} to={item.to} onClick={() => setOpen(false)}>{item.label}<ArrowRight aria-hidden="true" /></NavLink>
                ))}
              </div>
            </details>
          </nav>
        </div>
      </header>
    </>
  );
}

const FOOTER_PORTAL_LINKS = [
  { to: "/offices", label: "City Offices & Sectors" },
  { to: "/services", label: "Public Services Guide" },
  { to: "/barangays", label: "All 46 Barangays" },
  { to: "/evaluations", label: "SK & Barangay Evaluation" },
  { to: "/government", label: "Officials & Measures" },
  { to: "/transparency", label: "Transparency records" },
  { to: "/budget", label: "Budget transparency" },
  { to: "/hearings", label: "Legislative hearings" },
  { to: "/procurement/livestreams", label: "Procurement and BAC recordings" },
  { to: "/about", label: "About & methodology" },
  { to: "/participate", label: "Submit a correction" },
] as const;

function Footer({
  standaloneMicrosite = null,
}: {
  standaloneMicrosite?: MicrositeHeaderContext | null;
}) {
  return (
    <footer className="site-footer">
      <section className="container footer-transparency-promise" aria-labelledby="footer-transparency-title">
        <div>
          <span className="eyebrow">Independent civic commitment</span>
          <h2 id="footer-transparency-title">Transparent public information should be accessible to everyone.</h2>
          <p>Public information and better services should be done right. BetterMC is just doing it better.</p>
        </div>
        <dl aria-label="Website cost statement">
          <div>
            <dt>Cost to the People of Malaybalay</dt>
            <dd>₱0</dd>
          </div>
        </dl>
      </section>
      <div className="container footer-grid">
        <section className="footer-intro" aria-labelledby="footer-purpose">
          <Brand externalHref={standaloneMicrosite ? MAIN_BETTERMC_URL : undefined} />
          <div>
            <span id="footer-purpose">Public information, made useful</span>
            <p>
              Understand local government through records that keep their
              source, context, and verification date.
            </p>
          </div>
        </section>
        <nav
          className="footer-column footer-nav"
          aria-label="Footer navigation"
        >
          <h2>Explore BetterMC</h2>
          {FOOTER_PORTAL_LINKS.map((item) =>
            standaloneMicrosite ? (
              <a key={item.to} href={`${MAIN_BETTERMC_URL}${item.to}`}>
                {item.label}
              </a>
            ) : (
              <Link key={item.to} to={item.to}>
                {item.label}
              </Link>
            ),
          )}
          <a
            className="footer-icon-link"
            href="https://evaluate.bettermalaybalay.cloud"
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink aria-hidden="true" />
            evaluate.bettermalaybalay.cloud
          </a>
          <a
            className="footer-icon-link"
            href="mailto:bettermc.org@gmail.com"
          >
            <Mail aria-hidden="true" />
            bettermc.org@gmail.com
          </a>
          <a
            className="footer-icon-link"
            href="https://github.com/lordzxxxx/BetterMC"
            target="_blank"
            rel="noreferrer"
          >
            <Github aria-hidden="true" />
            Contribute on GitHub
          </a>
        </nav>
        <address className="footer-column footer-contact">
          <h2>Official city contact</h2>
          <a
            className="footer-action-card footer-contact-primary"
            href="tel:09171884225"
          >
            <Phone aria-hidden="true" />
            <span>
              <small>City Administrator’s Office</small>
              <strong>0917 188 4225</strong>
            </span>
          </a>
          <small className="footer-source-label">
            Published in the City Government contact directory
          </small>
        </address>
        <section
          className="footer-column footer-network"
          aria-labelledby="civic-network"
        >
          <h2 id="civic-network">Civic network</h2>
          <a
            className="bettergov-link"
            href="https://lgu.bettergov.ph/"
            target="_blank"
            rel="noreferrer"
          >
            <BetterGovMark />
            <span className="bettergov-link-label">Powered by BetterGov</span>
            <ExternalLink aria-hidden="true" />
          </a>
          <p>
            Source-linked local government information built for public
            participation.
          </p>
          <img
            className="bettergov-footer-logo"
            src="/bettergov-white.png"
            alt="BetterGov logo"
            width="78"
            height="78"
            loading="lazy"
            decoding="async"
          />
        </section>
      </div>
      <div className="container footer-bottom">
        <p className="disclaimer">
          <ShieldCheck aria-hidden="true" />
          <span>
            <strong>Independent civic platform.</strong> BetterMC is not
            affiliated with, endorsed by, or operated by the City Government of
            Malaybalay. Use the responsible government office for official
            transactions and certifications.
          </span>
        </p>
        <small>Sources reviewed {VERIFIED_ON}</small>
      </div>
    </footer>
  );
}

function MobileAppTabBar() {
  const { pathname } = useLocation();
  return (
    <nav className="mobile-bottom-app-bar" aria-label="Quick mobile app navigation">
      <NavLink to="/" end>
        <House aria-hidden="true" />
        <span>Home</span>
      </NavLink>
      <NavLink to="/services">
        <Compass aria-hidden="true" />
        <span>Services</span>
      </NavLink>
      <Link
        to="/offices"
        className={
          pathname.startsWith("/offices") ||
          pathname.startsWith("/peso") ||
          pathname.startsWith("/jobs")
            ? "active"
            : undefined
        }
        aria-current={
          pathname.startsWith("/offices") ||
          pathname.startsWith("/peso") ||
          pathname.startsWith("/jobs")
            ? "page"
            : undefined
        }
      >
        <Building2 aria-hidden="true" />
        <span>Offices</span>
      </Link>
      <Link
        to="/barangays"
        className={pathname.startsWith("/barangays") ? "active" : undefined}
        aria-current={pathname.startsWith("/barangays") ? "page" : undefined}
      >
        <MapPin aria-hidden="true" />
        <span>Barangays</span>
      </Link>
      <Link
        to="/procurement/livestreams"
        className={pathname.startsWith("/procurement") ? "active" : undefined}
        aria-current={pathname === "/procurement/livestreams" ? "page" : undefined}
      >
        <ReceiptText aria-hidden="true" />
        <span>Procurement</span>
      </Link>
    </nav>
  );
}

function EvaluationMicrositeBar() {
  const { pathname, search } = useLocation();
  const { isHidden, isScrolled } = useScrollRevealHeader({
    routeKey: `${pathname}${search}`,
  });

  const selectedBarangay = useMemo(() => {
    const raw = new URLSearchParams(search).get("barangay")?.trim().toLowerCase() ?? "";
    if (!raw) return null;
    const resolved = resolveBarangaySlug(raw) ?? raw;
    return barangayMicrosites.find((b) => b.slug === resolved) ?? null;
  }, [search]);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to main content
      </a>
      <header
        className={`eval-microsite-bar${isScrolled ? " is-scrolled" : ""}${isHidden ? " is-scroll-hidden" : ""}`}
        data-scroll-hidden={isHidden ? "true" : "false"}
      >
        <div className="container eval-microsite-bar-inner">
          <a
            className="eval-microsite-brand"
            href={MAIN_BETTERMC_URL}
            aria-label="BetterMC — Uswag Malaybalay"
          >
            <span className="microsite-brand-assets" aria-hidden="true">
              <span className="microsite-brand-main" />
              <span className="microsite-brand-wordmark" />
            </span>
            <span className="eval-microsite-brand-copy">
              <strong>Uswag Malaybalay</strong>
              <small>Barangay &amp; SK Evaluation Desk</small>
            </span>
          </a>

          <div className="eval-microsite-bar-actions">
            {selectedBarangay ? (
              <>
                <a
                  className="button secondary eval-cta-btn eval-microsite-btn"
                  href={`https://${selectedBarangay.subdomainHost}`}
                >
                  <ArrowLeft size={15} aria-hidden="true" />
                  Back to Barangay {selectedBarangay.name}
                </a>
                <a
                  className="button primary eval-cta-btn eval-microsite-btn"
                  href={`${MAIN_BETTERMC_URL}/barangays/${selectedBarangay.slug}`}
                >
                  <MapPin size={15} aria-hidden="true" />
                  Check Your Barangay
                </a>
              </>
            ) : (
              <>
                <a
                  className="button secondary eval-cta-btn eval-microsite-btn"
                  href={MAIN_BETTERMC_URL}
                >
                  <ArrowLeft size={15} aria-hidden="true" />
                  Back to BetterMC
                </a>
                <a
                  className="button primary eval-cta-btn eval-microsite-btn"
                  href={`${MAIN_BETTERMC_URL}/barangays`}
                >
                  <MapPin size={15} aria-hidden="true" />
                  Browse All Barangays
                </a>
              </>
            )}
          </div>
        </div>
      </header>
    </>
  );
}

function Layout({ children }: { children: ReactNode }) {
  const { pathname, search, hash } = useLocation();
  const navigationType = useNavigationType();
  const scrollPositions = useRef(new Map<string, number>());
  const locationKey = `${pathname}${search}`;

  useLayoutEffect(() => {
    const saveScrollPosition = () => {
      scrollPositions.current.set(locationKey, window.scrollY);
    };
    const saveBeforeLinkNavigation = (event: PointerEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent && event.key !== "Enter") return;
      if ((event.target as Element | null)?.closest("a[href]")) {
        saveScrollPosition();
      }
    };
    window.addEventListener("scroll", saveScrollPosition, { passive: true });
    window.addEventListener("pointerdown", saveBeforeLinkNavigation, true);
    window.addEventListener("keydown", saveBeforeLinkNavigation, true);
    return () => {
      saveScrollPosition();
      window.removeEventListener("scroll", saveScrollPosition);
      window.removeEventListener("pointerdown", saveBeforeLinkNavigation, true);
      window.removeEventListener("keydown", saveBeforeLinkNavigation, true);
    };
  }, [locationKey]);

  useLayoutEffect(() => {
    if (hash) {
      window.requestAnimationFrame(() =>
        document
          .getElementById(hash.slice(1))
          ?.scrollIntoView({ block: "start" }),
      );
      return;
    }
    const previousPosition = navigationType === "POP"
      ? scrollPositions.current.get(locationKey)
      : undefined;
    if (previousPosition !== undefined) {
      let secondFrame = 0;
      const firstFrame = window.requestAnimationFrame(() => {
        window.scrollTo({ top: previousPosition, left: 0, behavior: "instant" });
        secondFrame = window.requestAnimationFrame(() => {
          window.scrollTo({ top: previousPosition, left: 0, behavior: "instant" });
        });
      });
      return () => {
        window.cancelAnimationFrame(firstFrame);
        window.cancelAnimationFrame(secondFrame);
      };
    }
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [hash, locationKey, navigationType]);
  const standaloneMicrosite =
    typeof window === "undefined" ? null : resolveStandaloneMicrosite(window.location.hostname);
  const showProfileEmergencyBar =
    standaloneMicrosite?.kind === "office" ||
    standaloneMicrosite?.kind === "barangay" ||
    pathname === "/peso" ||
    pathname.startsWith("/offices/") ||
    pathname.startsWith("/barangays/");

  useEffect(() => {
    document.body.classList.toggle("is-microsite", Boolean(standaloneMicrosite));
    return () => {
      document.body.classList.remove("is-microsite");
    };
  }, [standaloneMicrosite]);

  useEffect(() => {
    const hostOfficeSlug =
      typeof window === "undefined"
        ? null
        : officeSlugFromHostname(window.location.hostname, search);
    const activeOfficeProfile = hostOfficeSlug
      ? governmentOfficeBySlug.get(hostOfficeSlug)
      : pathname.startsWith("/offices/")
        ? governmentOfficeBySlug.get(pathname.slice("/offices/".length))
        : undefined;
    const hostBarangaySlug =
      typeof window === "undefined"
        ? null
        : barangaySlugFromHostname(window.location.hostname, search);
    const barangayProfile = hostBarangaySlug
      ? barangayMicrositeBySlug.get(hostBarangaySlug)
      : pathname.startsWith("/barangays/")
        ? barangayMicrositeBySlug.get(pathname.slice("/barangays/".length))
        : undefined;
    const hostSchoolSlug =
      typeof window === "undefined"
        ? null
        : schoolSlugFromHostname(window.location.hostname, search);
    const jobDetailMatch =
      pathname.startsWith("/jobs/")
        ? INITIAL_PESO_OPPORTUNITIES.find((item) => pathname === `/jobs/${item.slug}`)
        : pathname.startsWith("/peso/jobs/")
          ? INITIAL_PESO_OPPORTUNITIES.find((item) => pathname === `/peso/jobs/${item.slug}`)
          : undefined;
    const educationProfile = hostSchoolSlug
      ? educationInstitutionBySlug.get(hostSchoolSlug)
      : pathname.startsWith("/education/")
        ? educationInstitutions.find((institution) => pathname === `/education/${institution.slug}`)
        : undefined;
    const recording = pathname.startsWith("/recordings/")
      ? civicRecordings.find((item) => pathname === `/recordings/${item.id}`)
      : undefined;
    const isEvalRoute =
      pathname === "/evaluations" ||
      pathname === "/evaluations/embed" ||
      (typeof window !== "undefined" &&
        isEvaluationSubdomain(window.location.hostname, search) &&
        pathname !== "/admin");
    const evalBarangayParam = isEvalRoute
      ? (new URLSearchParams(search).get("barangay") || "").trim().toLowerCase()
      : "";
    const resolvedEvalSlug = evalBarangayParam
      ? resolveBarangaySlug(evalBarangayParam) ?? evalBarangayParam
      : "";
    const evalBarangay = resolvedEvalSlug
      ? barangayMicrositeBySlug.get(resolvedEvalSlug)
      : undefined;
    const metadata = isEvalRoute
      ? evalBarangay
        ? {
            title: `Barangay ${evalBarangay.name} Office Evaluation · BetterMC`,
            description: `Anonymous SK and Barangay Government ratings and moderated community feedback for Barangay ${evalBarangay.name}, Malaybalay City.`,
          }
        : {
            title: "SK & Barangay Office Evaluation · BetterMC",
            description:
              "Choose your Malaybalay City barangay to view SK and Barangay Government ratings, read anonymous community feedback, and submit your evaluation.",
          }
      : pathname === "/evaluations/admin"
        ? {
            title: "Evaluation Moderation Queue · BetterMC",
            description: "Moderator review queue for SK & Barangay evaluations and office right-of-reply submissions.",
          }
        : recording
      ? { title: `${recording.title} | BetterMC`, description: `${recording.category} video published by ${recording.publisher}. Watch the source recording and check its original Facebook page.` }
      : jobDetailMatch
        ? { title: `${jobDetailMatch.title} | PESO Malaybalay · BetterMC`, description: `${jobDetailMatch.employer} — ${jobDetailMatch.location}` }
        : activeOfficeProfile
          ? { title: `${activeOfficeProfile.shortName} (${activeOfficeProfile.acronym}) | BetterMC`, description: activeOfficeProfile.overview }
          : barangayProfile
            ? { title: `Barangay ${barangayProfile.name} | BetterMC`, description: barangayProfile.description }
            : educationProfile
              ? { ...pageMetadata["/education"], title: `${educationProfile.name} | BetterMC` }
              : pageMetadata[pathname] ?? pageMetadata["/"];
    const canonical = `${window.location.origin}${pathname}`;
    document.title = metadata.title;
    updateDocumentMeta("description", metadata.description);
    updateDocumentMeta("og:title", metadata.title, true);
    updateDocumentMeta("og:description", metadata.description, true);
    updateDocumentMeta("og:url", canonical, true);
    document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.setAttribute("href", canonical);
  }, [pathname, search]);
  const evaluationMicrosite =
    typeof window !== "undefined" &&
    isEvaluationSubdomain(window.location.hostname, search);

  return (
    <>
      {evaluationMicrosite ? (
        <EvaluationMicrositeBar />
      ) : standaloneMicrosite ? (
        <MicrositeHeader context={standaloneMicrosite} />
      ) : (
        <Header />
      )}
      {showProfileEmergencyBar ? <ProfileEmergencyBar /> : null}
      <main id="main">
        <div key={pathname} className="page-route-stage">
          {children}
        </div>
      </main>
      <Footer standaloneMicrosite={standaloneMicrosite} />
      {standaloneMicrosite || evaluationMicrosite ? null : <MobileAppTabBar />}
    </>
  );
}

function SourceNote({
  url,
  label = "Official source",
  date = VERIFIED_ON,
}: {
  url: string;
  label?: string;
  date?: string;
}) {
  return (
    <div className="source-note">
      <ShieldCheck aria-hidden="true" />
      <span>
        <a href={url} target="_blank" rel="noreferrer">
          {label}
          <ExternalLink aria-hidden="true" />
        </a>
        <small>Last source check {date}</small>
      </span>
    </div>
  );
}

function SectionHeading({
  eyebrow,
  title,
  id,
  children,
}: {
  eyebrow?: string;
  title: string;
  id?: string;
  children?: ReactNode;
}) {
  return (
    <div className="section-heading">
      {eyebrow && <span>{eyebrow}</span>}
      <h2 id={id}>{title}</h2>
      {children && <p>{children}</p>}
    </div>
  );
}

function GlobalSearch() {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsId = useId();
  const results = useMemo(() => {
    return searchPortal(deferredQuery);
  }, [deferredQuery]);

  useEffect(() => {
    const focusSearch = (event: globalThis.KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
      if (event.key === "Escape" && document.activeElement === inputRef.current) {
        setQuery("");
        inputRef.current?.blur();
      }
    };
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  const visibleResults = results.slice(0, 10);
  const hasQuery = query.trim().length > 0;
  return (
    <div className="global-search" role="search">
      <span className="global-search-icon" aria-hidden="true">
        <Search />
      </span>
      <label htmlFor="site-search" className="sr-only">
        Search all BetterMC public information
      </label>
      <input
        ref={inputRef}
        id="site-search"
        type="search"
        role="combobox"
        aria-autocomplete="list"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search offices, barangays, services…"
        autoComplete="off"
        aria-controls={hasQuery ? resultsId : undefined}
        aria-expanded={hasQuery}
      />
      {hasQuery && (
        <div
          id={resultsId}
          className="search-results"
          role="region"
          aria-label="Search results"
        >
          {visibleResults.length ? (
            <>
              <p className="search-results-count" role="status">
                {results.length} {results.length === 1 ? "match" : "matches"}
                {results.length > visibleResults.length
                  ? ` · showing first ${visibleResults.length}`
                  : ""}
              </p>
              {visibleResults.map((result) => (
              <Link
                key={`${result.href}-${result.type}-${result.title}`}
                to={result.href}
                onClick={() => setQuery("")}
              >
                <small>{result.type}</small>
                <span>
                  {result.title}
                  <em>{result.detail}</em>
                </span>
                <ArrowRight />
              </Link>
              ))}
            </>
          ) : (
            <p>No matching page or indexed public record was found.</p>
          )}
        </div>
      )}
    </div>
  );
}

function ServiceCategoryIcon({ slug }: { slug: string }) {
  const icons: Record<string, ReactNode> = {
    "business-trade": <BriefcaseBusiness aria-hidden="true" />,
    "certificates-ids": <IdCard aria-hidden="true" />,
    contributions: <WalletCards aria-hidden="true" />,
    "disaster-weather": <CloudSun aria-hidden="true" />,
    education: <GraduationCap aria-hidden="true" />,
    employment: <Users aria-hidden="true" />,
    health: <HeartPulse aria-hidden="true" />,
    housing: <House aria-hidden="true" />,
    "passport-travel": <Plane aria-hidden="true" />,
    "social-services": <HandHeart aria-hidden="true" />,
    tax: <BadgeDollarSign aria-hidden="true" />,
    "transport-driving": <Car aria-hidden="true" />,
  };
  return <>{icons[slug] ?? <BookOpen aria-hidden="true" />}</>;
}

function DisclosureCategoryIcon({ category }: { category: Disclosure["category"] }) {
  const icons: Record<Disclosure["category"], ReactNode> = {
    Budget: <Landmark aria-hidden="true" />,
    Procurement: <BriefcaseBusiness aria-hidden="true" />,
    Financial: <ReceiptText aria-hidden="true" />,
    Utilization: <BarChart3 aria-hidden="true" />,
    Staffing: <Users aria-hidden="true" />,
    GAD: <HandHeart aria-hidden="true" />,
  };
  return <>{icons[category]}</>;
}

function LocalServiceIcon({ title }: { title: string }) {
  const icons: Record<string, ReactNode> = {
    "Business permits and local compliance": <BriefcaseBusiness aria-hidden="true" />,
    "Civil registry and certificates": <IdCard aria-hidden="true" />,
    "Health and dental assistance": <HeartPulse aria-hidden="true" />,
    "Social welfare and assistance": <HandHeart aria-hidden="true" />,
    "Building forms and permits": <Building2 aria-hidden="true" />,
    "Emergency and incident response": <ShieldAlert aria-hidden="true" />,
  };
  return <>{icons[title] ?? <BookOpen aria-hidden="true" />}</>;
}

function ServiceCategoryGrid({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`service-category-grid${compact ? " is-compact" : ""}`}>
      {serviceCategories.map((category) => (
        <article
          key={category.slug}
          className={`service-category-card cat-${category.slug}`}
        >
          <span className={`service-category-icon cat-icon-${category.slug}`}>
            <ServiceCategoryIcon slug={category.slug} />
          </span>
          <div className="category-card-body">
            <h3>
              <Link to={`/services/${category.slug}`}>{category.title}</Link>
            </h3>
            <p>{category.summary}</p>
          </div>
          <Link
            to={`/services/${category.slug}`}
            className="category-card-arrow-link"
            aria-label={`Open guide: ${category.title}`}
            title={`Open guide: ${category.title}`}
          >
            <ArrowRight aria-hidden="true" />
          </Link>
          {!compact && (
            <ul className="category-subcategories-list">
              {category.subcategories.map((subcategory) => (
                <li key={subcategory.slug}>
                  <a
                    href={betterGovServiceUrl(
                      category.slug,
                      subcategory.slug,
                    )}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <span>{subcategory.title}</span>
                    <ExternalLink aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </article>
      ))}
    </div>
  );
}

function LocalServicePathwayGrid() {
  return (
    <div className="service-category-grid is-compact">
      {localServicePathways.map((service) => {
        const content = (
          <>
            <span className="service-category-icon">
              <LocalServiceIcon title={service.title} />
            </span>
            <div className="category-card-body">
              <h3>{service.title}</h3>
              <p>{service.office}</p>
            </div>
            <span className="category-card-arrow-link" aria-hidden="true">
              {service.external ? <ExternalLink /> : <ArrowRight />}
            </span>
          </>
        );

        return service.external ? (
          <a
            key={service.title}
            className="service-category-card service-pathway-card"
            href={service.href}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open ${service.title}`}
          >
            {content}
          </a>
        ) : (
          <Link
            key={service.title}
            className="service-category-card service-pathway-card"
            to={service.href}
            aria-label={`Open ${service.title}`}
          >
            {content}
          </Link>
        );
      })}
    </div>
  );
}

type ServiceResourceTab = "city" | "gad" | "bodies";

function ServiceResourceGrid({ activeTab }: { activeTab: ServiceResourceTab }) {
  if (activeTab === "city") {
    return (
      <div className="service-category-grid is-compact service-resource-grid">
        {services.map((service) => (
          <a
            key={service.title}
            className="service-category-card service-pathway-card"
            href={service.url}
            target="_blank"
            rel="noreferrer"
          >
            <span className="service-category-icon"><BookOpen aria-hidden="true" /></span>
            <div className="category-card-body">
              <h3>{service.title}</h3>
              <p>{service.office} · checked {service.verifiedOn}</p>
            </div>
            <span className="category-card-arrow-link" aria-hidden="true"><ExternalLink /></span>
          </a>
        ))}
      </div>
    );
  }

  if (activeTab === "gad") {
    return (
      <div className="service-category-grid is-compact service-resource-grid">
        {gadResources.map((resource) => (
          <a
            key={resource.title}
            className="service-category-card service-pathway-card"
            href={resource.url}
            target="_blank"
            rel="noreferrer"
          >
            <span className="service-category-icon"><FileCheck2 aria-hidden="true" /></span>
            <div className="category-card-body">
              <h3>{resource.title}</h3>
              <p>{resource.kind} · PDF · checked {resource.verifiedOn}</p>
            </div>
            <span className="category-card-arrow-link" aria-hidden="true"><ExternalLink /></span>
          </a>
        ))}
      </div>
    );
  }

  return (
    <div className="service-category-grid is-compact service-resource-grid">
      {specialBodyOrders.map((body) => (
        <a
          key={`${body.number}-${body.title}`}
          className="service-category-card service-pathway-card"
          href={body.url}
          target="_blank"
          rel="noreferrer"
        >
          <span className="service-category-icon"><Scale aria-hidden="true" /></span>
          <div className="category-card-body">
            <h3>{body.title}</h3>
            <p>{body.number} · Constituting order</p>
          </div>
          <span className="category-card-arrow-link" aria-hidden="true"><ExternalLink /></span>
        </a>
      ))}
    </div>
  );
}

function HomeEmergencyHotlines() {
  return (
    <section
      className="section container home-hotlines-section"
      id="emergency-hotlines"
      aria-labelledby="home-emergency-title"
    >
      <div className="home-hotlines-shell">
        <div className="home-hotlines-header">
          <div className="home-hotlines-heading-copy">
            <span className="eyebrow">Emergency &amp; public safety · Verified active</span>
            <h2 id="home-emergency-title">Emergency hotlines</h2>
            <p>
              Direct one-click numbers for Malaybalay 24/7 rescue, fire, police, medical, road, crisis, and power response.
            </p>
          </div>
        </div>

        <div
          className="home-hotline-quickbar"
          aria-label="Universal and utility emergency hotlines"
        >
          {urgentEmergencyHotlines.map((item) => (
            <a
              key={item.id}
              href={`tel:${telephoneHref(item.phone)}`}
              className={`home-hotline-quick-btn${item.urgent ? " is-urgent" : ""}`}
              aria-label={`Call ${item.label} (${item.badge}): ${item.phone}`}
            >
              <span className="home-hotline-quick-badge">{item.badge}</span>
              <span className="home-hotline-quick-copy">
                <strong>{item.label}</strong>
                <small>{item.scope}</small>
              </span>
              <Phone aria-hidden="true" />
            </a>
          ))}
        </div>

        <div
          className="home-hotlines-grid"
          aria-label="City emergency response offices"
        >
          {cityEmergencyHotlines.map((office) => (
            <article key={office.id} className="home-hotline-card">
              <div className="home-hotline-card-top">
                <span className="home-hotline-category">{office.category}</span>
                <Link
                  to={office.officeTo}
                  className="home-hotline-office-link"
                  aria-label={`View ${office.name} profile`}
                >
                  Office <ArrowRight aria-hidden="true" />
                </Link>
              </div>
              <div className="home-hotline-card-body">
                <h3>{office.name}</h3>
                <p>{office.scope}</p>
              </div>
              <div className="home-hotline-card-actions">
                <a
                  className="home-hotline-call-primary"
                  href={`tel:${telephoneHref(office.primaryPhone)}`}
                  aria-label={`${office.name} ${office.primaryPhone}`}
                >
                  <Phone aria-hidden="true" />
                  <span>{office.primaryPhone}</span>
                </a>
                <a
                  className="home-hotline-call-secondary"
                  href={`tel:${telephoneHref(office.secondaryPhone)}`}
                  aria-label={`Alternate line for ${office.name}: ${office.secondaryPhone}`}
                >
                  <span>{office.secondaryPhone}</span>
                </a>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function civicRecordId(number: string) {
  return number
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function disclosureSlug(title: string) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function FirstTimeWelcomeCard() {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return typeof window !== "undefined" && window.localStorage.getItem("bettermc_welcome_dismissed_v1") === "1";
    } catch {
      return false;
    }
  });

  const handleDismiss = () => {
    setDismissed(true);
    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem("bettermc_welcome_dismissed_v1", "1");
      }
    } catch {
      // ignore storage errors
    }
  };

  if (dismissed) {
    return (
      <div className="container welcome-reopen-strip">
        <button
          type="button"
          className="welcome-reopen-btn"
          onClick={() => {
            setDismissed(false);
            try {
              window.localStorage.removeItem("bettermc_welcome_dismissed_v1");
            } catch {
              // ignore
            }
          }}
        >
          <Compass aria-hidden="true" />
          <span>Show first-time visitor guide</span>
        </button>
      </div>
    );
  }

  return (
    <section
      className="container first-time-welcome-section"
      aria-labelledby="welcome-guide-heading"
    >
      <div className="welcome-card">
        <div className="welcome-card-header">
          <div className="welcome-card-heading-copy">
            <span className="eyebrow">First-time visitor guide</span>
            <h2 id="welcome-guide-heading">
              How to navigate Malaybalay City&apos;s public records on BetterMC
            </h2>
            <p className="welcome-copy-desktop">
              BetterMC organizes verified public documents, legislative actions,
              procurement notices, and budget disclosures across all 46 barangays.
              Every record preserves its original government source and verification date.
            </p>
            <p className="welcome-copy-mobile">
              Browse verified public documents, hearings, bidding notices, and budget records across all 46 barangays.
            </p>
          </div>
          <button
            type="button"
            className="welcome-dismiss-btn"
            aria-label="Dismiss welcome guide"
            onClick={handleDismiss}
          >
            <X aria-hidden="true" />
            <span>Dismiss</span>
          </button>
        </div>
        <div className="welcome-pillars-grid">
          <Link to="/hearings" className="welcome-pillar-card">
            <span className="welcome-pillar-icon">
              <Scale aria-hidden="true" />
            </span>
            <div>
              <strong>Legislative Sessions &amp; Hearings</strong>
              <p>
                Track 10th Sangguniang Panlungsod sessions, committee agendas,
                public consultations, and BetterGov.PH hearing references.
              </p>
            </div>
            <ArrowRight aria-hidden="true" />
          </Link>
          <Link to="/procurement/livestreams" className="welcome-pillar-card">
            <span className="welcome-pillar-icon">
              <BriefcaseBusiness aria-hidden="true" />
            </span>
            <div>
              <strong>BAC Procurement &amp; Livestreams</strong>
              <p>
                Review BAC LGU Malaybalay livestream documentation (.docx &amp; .txt),
                indexed bid notices, and FDP Form 10a bidding outcomes.
              </p>
            </div>
            <ArrowRight aria-hidden="true" />
          </Link>
          <Link to="/budget" className="welcome-pillar-card">
            <span className="welcome-pillar-icon">
              <BarChart3 aria-hidden="true" />
            </span>
            <div>
              <strong>Budget Transparency</strong>
              <p>
                Explore sectoral spending, 20% NTA barangay projects, and
                BetterGov.PH FY 2027 HGAB budget comparisons.
              </p>
            </div>
            <ArrowRight aria-hidden="true" />
          </Link>
          <a href="#news-and-updates" className="welcome-pillar-card">
            <span className="welcome-pillar-icon">
              <FileText aria-hidden="true" />
            </span>
            <div>
              <strong>News, Ordinances &amp; Discussions</strong>
              <p>
                Read verified city announcements, newly enacted ordinances, and
                in-depth public discussion cards with source links.
              </p>
            </div>
            <ArrowRight aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}

const newsCategoryOptions: Array<"All" | NewsCardCategory> = [
  "All",
  "City Announcements",
  "Resolutions & Ordinances",
  "Council & Legislative",
  "Hearings & Sessions",
  "Procurement & Bidding",
  "Public Advisories",
];

const INITIAL_NEWS_CARD_COUNT = 10;

function HomeNewsAndDiscussionsSection() {
  const [selectedCategory, setSelectedCategory] = useState<"All" | NewsCardCategory>("All");
  const [showAllUpdates, setShowAllUpdates] = useState(false);
  const [openDiscussionId, setOpenDiscussionId] = useState<string | null>(null);
  const [cards, setCards] = useState<NewsletterUpdateCard[]>(() =>
    sortAnnouncementsNewestFirst(newsletterUpdates),
  );
  const [syncState, setSyncState] = useState<"idle" | "syncing" | "synced">("idle");

  const handleSyncAnnouncements = useCallback(async () => {
    setSyncState("syncing");
    try {
      const response = await fetch("/api/announcements", {
        headers: { Accept: "application/json" },
      });
      if (response.ok) {
        const payload = (await response.json()) as {
          ok?: boolean;
          announcements?: NewsletterUpdateCard[];
          liveDetected?: NewsletterUpdateCard[];
        };
        const incoming = payload.announcements ?? payload.liveDetected ?? [];
        if (incoming.length > 0) {
          const { merged } = mergeAnnouncementsWithLive(newsletterUpdates, incoming);
          setCards(merged);
        }
      }
    } catch {
      // Fall back gracefully to verified baseline
    } finally {
      setSyncState("synced");
    }
  }, []);

  useEffect(() => {
    if (import.meta.env.MODE === "test") return;
    let cancelled = false;
    fetch("/api/announcements", { headers: { Accept: "application/json" } })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          payload: {
            announcements?: NewsletterUpdateCard[];
            liveDetected?: NewsletterUpdateCard[];
          } | null,
        ) => {
          if (cancelled || !payload) return;
          const incoming = payload.announcements ?? payload.liveDetected ?? [];
          if (incoming.length > 0) {
            const { merged } = mergeAnnouncementsWithLive(
              newsletterUpdates,
              incoming,
            );
            setCards(merged);
          }
          setSyncState("synced");
        },
      )
      .catch(() => {
        if (!cancelled) setSyncState("synced");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeDiscussion = civicDiscussionCards.find((item) => item.id === openDiscussionId);
  const orderedCards = useMemo(() => sortAnnouncementsNewestFirst(cards), [cards]);
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: orderedCards.length };
    for (const item of orderedCards) {
      counts[item.category] = (counts[item.category] ?? 0) + 1;
    }
    return counts;
  }, [orderedCards]);

  const filteredNews = useMemo(
    () =>
      selectedCategory === "All"
        ? orderedCards
        : orderedCards.filter((item) => item.category === selectedCategory),
    [orderedCards, selectedCategory],
  );

  const visibleNews =
    selectedCategory === "All" && !showAllUpdates
      ? filteredNews.slice(0, INITIAL_NEWS_CARD_COUNT)
      : filteredNews;
  const hiddenCount = filteredNews.length - visibleNews.length;

  return (
    <section
      className="section container home-news-section"
      id="news-and-updates"
      aria-labelledby="home-news-heading"
    >
      <div className="home-news-header">
        <div className="home-news-heading-copy">
          <span className="eyebrow">Public information &amp; civic updates</span>
          <h2 id="home-news-heading">
            Latest news, ordinances, hearings, and procurement updates
          </h2>
          <p className="home-news-lead-desktop">
            Source-linked updates from the City Government of Malaybalay, the 10th
            Sangguniang Panlungsod, PESO Malaybalay, and the Bids and Awards
            Committee (BAC), ordered from newest to oldest. Social media posts are
            never treated as enacted law without an official publication record.
          </p>
          <p className="home-news-lead-mobile">
            Source-linked City Government, Council, PESO, and BAC updates ordered
            from newest to oldest.
          </p>
        </div>
        <div className="live-sync-status-bar">
          <button
            type="button"
            className="live-sync-btn"
            onClick={() => void handleSyncAnnouncements()}
            disabled={syncState === "syncing"}
            aria-label="Sync latest updates from City of Malaybalay Facebook and website feeds"
          >
            <RefreshCw
              aria-hidden="true"
              className={syncState === "syncing" ? "is-spinning" : ""}
            />
            <span>{syncState === "syncing" ? "Updating..." : "Refresh updates"}</span>
          </button>
        </div>
      </div>

      <div
        className="news-category-filter-bar"
        role="tablist"
        aria-label="Filter public information updates by category"
      >
        {newsCategoryOptions.map((category) => {
          const count = categoryCounts[category] ?? 0;
          return (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={selectedCategory === category}
              className={selectedCategory === category ? "is-active" : ""}
              onClick={() => {
                setSelectedCategory(category);
                setShowAllUpdates(false);
              }}
            >
              <span>{category}</span>
              <span className="news-category-count" aria-hidden="true">
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="newsletter-cards-grid">
        {visibleNews.map((card) => {
          const isVideoCard = card.internalRoute.startsWith("/recordings/");
          return (
            <article
              key={card.id}
              className={`newsletter-card${isVideoCard ? " is-video-update" : ""}`}
            >
              <div className="newsletter-card-meta">
                <div className="newsletter-card-badges">
                  <span
                    className="newsletter-category-tag"
                    data-category={card.category}
                  >
                    {card.category}
                  </span>
                  {isVideoCard ? (
                    <span className="newsletter-type-pill">Broadcast</span>
                  ) : null}
                </div>
                <time>{card.publishedDate}</time>
              </div>
              <h3 className="newsletter-card-title">{card.title}</h3>
              <p className="newsletter-card-summary">{card.description}</p>
              <div className="newsletter-card-bottom">
                <span className="newsletter-card-attribution">
                  {card.sourceAttribution}
                </span>
                <div className="newsletter-card-actions">
                  <Link to={card.internalRoute} className="newsletter-primary-link">
                    <span>{isVideoCard ? "Watch & view context" : "Read full context"}</span>
                    <ArrowRight aria-hidden="true" />
                  </Link>
                  <a
                    href={card.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="newsletter-source-link"
                  >
                    {card.sourceUrl.includes("facebook.com") ? (
                      <FacebookIcon size={14} />
                    ) : null}
                    <span>Official source</span>
                    <ExternalLink aria-hidden="true" />
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {selectedCategory === "All" && filteredNews.length > INITIAL_NEWS_CARD_COUNT ? (
        <div className="newsletter-grid-footer">
          <button
            type="button"
            className="newsletter-load-more-btn"
            aria-expanded={showAllUpdates}
            onClick={() => setShowAllUpdates((prev) => !prev)}
          >
            <span>
              {showAllUpdates
                ? "Show latest updates only"
                : `Show ${hiddenCount} earlier updates`}
            </span>
            <ChevronDown
              aria-hidden="true"
              className={showAllUpdates ? "is-rotated" : ""}
            />
          </button>
        </div>
      ) : null}

      <div className="discussion-cards-block" id="civic-discussions">
        <div className="discussion-cards-heading">
          <div>
            <span className="eyebrow">In-depth public context</span>
            <h3>Government discussions and policy context</h3>
            <p>
              Context briefs explaining the background, key points, public
              implications, and verification boundaries of major Malaybalay
              governance discussions.
            </p>
          </div>
          <div className="discussion-quick-links">
            <Link className="button secondary" to="/hearings">
              Legislative hearings <ArrowRight aria-hidden="true" />
            </Link>
            <Link className="button secondary" to="/procurement/livestreams">
              BAC records <ArrowRight aria-hidden="true" />
            </Link>
            <Link className="button secondary" to="/budget">
              Budget transparency <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="discussion-cards-grid">
          {civicDiscussionCards.map((discussion) => (
            <article key={discussion.id} className="discussion-card">
              <button type="button" className="record-card-open" onClick={() => setOpenDiscussionId(discussion.id)} aria-label={`Read discussion: ${discussion.title}`}>
                <span className="discussion-card-top"><span className="discussion-category">{discussion.category}</span><span className="discussion-date">{discussion.publishedDate}</span></span>
                <span className="record-card-title">{discussion.title}</span>
                <span className="discussion-preview">{discussion.background}</span>
                <span className="record-card-action">Read discussion <ArrowRight aria-hidden="true" /></span>
              </button>
              <div className="discussion-card-footer">
                <a className="newsletter-source-link" href={discussion.primarySource.url} target="_blank" rel="noopener noreferrer">View source <ExternalLink aria-hidden="true" /></a>
              </div>
            </article>
          ))}
        </div>
      </div>
      {activeDiscussion && <RecordDialog title={activeDiscussion.title} onClose={() => setOpenDiscussionId(null)}>
        <p className="record-dialog-meta">{activeDiscussion.category} · {activeDiscussion.publishedDate}</p>
        {activeDiscussion.id === "discussion-bac-livestream-reforms" && <FacebookVideo url={bacLivestreamSummary.verifiedVideoUrl} title="BAC meeting video, 18 November 2026" />}
        <h3>Background</h3><p>{activeDiscussion.background}</p>
        <h3>Key points</h3><ul>{activeDiscussion.keyPoints.map((point) => <li key={point}>{point}</li>)}</ul>
        <h3>What residents can check</h3><p>{activeDiscussion.implications}</p>
        <h3>Verification and sources</h3><p>{activeDiscussion.verificationNote}</p>
        <div className="record-dialog-links"><Link to={activeDiscussion.internalRoute} onClick={() => setOpenDiscussionId(null)}>Explore related records <ArrowRight aria-hidden="true" /></Link><a href={activeDiscussion.primarySource.url} target="_blank" rel="noopener noreferrer">Primary source <ExternalLink aria-hidden="true" /></a>{activeDiscussion.supportingSources.map((source) => <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">{source.label} <ExternalLink aria-hidden="true" /></a>)}</div>
        {activeDiscussion.id === "discussion-bac-livestream-reforms" && <p className="record-dialog-note">No reviewed verbatim transcript is available for this recording. The written points above summarize linked procurement disclosures and reporting; they are not a transcript of the video.</p>}
      </RecordDialog>}
    </section>
  );
}

function HomePage() {
  const [financeFocus, setFinanceFocus] = useState<
    "income" | "spending" | "balance" | "savings" | null
  >(null);
  const [recordsOpen, setRecordsOpen] = useState(false);
  const availableDisclosures = disclosures.filter(
    (item) => item.status === "Source listed",
  ).length;
  const money = (value: number) =>
    new Intl.NumberFormat("en-PH", {
      style: "currency",
      currency: "PHP",
      notation: "compact",
      maximumFractionDigits: 3,
    }).format(value);
  return (
    <div className="home-page">
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <h1>Welcome to BetterMC.</h1>
            <p className="hero-tagline">
              Your city. Your information. Your right to know.
            </p>
            <p className="hero-description">
              <span className="hero-description-desktop">
                BetterMC is an independent civic technology platform making
                Malaybalay City&apos;s public information more accessible and
                transparent. Explore government projects, track public funds,
                access public services, and discover local records across all 46
                barangays.
              </span>
              <span className="hero-description-mobile">
                An independent civic platform for source-linked projects,
                public funds, services, and local records across Malaybalay&apos;s
                46 barangays.
              </span>
            </p>
            <div className="hero-actions">
              <Link className="button primary" to="/offices">
                City Offices Directory <ArrowRight />
              </Link>
              <Link className="button secondary" to="/transparency">
                Explore transparency
              </Link>
            </div>
            <div className="hero-verification">
              <ShieldCheck />
              <span>
                <span className="hero-verification-desktop">
                  Records show their original source and verification date.
                  <strong>
                    Portal review: November 24, 2026 · offices, services,
                    schools, and disclosures rechecked
                  </strong>
                </span>
                <span className="hero-verification-mobile">
                  Source-linked records, reviewed regularly.
                </span>
              </span>
            </div>
          </div>
          <div className="hero-panel glass-panel">
            <div className="hero-brand">
              <span className="hero-brand-main" />
              <span className="hero-brand-wordmark" />
              <p>
                Better information. Better accountability. Better Malaybalay.
              </p>
            </div>
            <div className="panel-top">
              <span>Search public information</span>
              <kbd>⌘ K</kbd>
            </div>
            <GlobalSearch />
            <div className="quick-grid">
              <Link to="/offices">
                <Building2 />
                <span>
                  City Offices<small>{governmentOffices.length} offices, PESO &amp; charters</small>
                </span>
              </Link>
              <Link to="/services">
                <BookOpen />
                <span>
                  Public services<small>Charter &amp; forms</small>
                </span>
              </Link>
              <Link to="/barangays">
                <MapPin />
                <span>
                  46 Barangays<small>Profiles &amp; maps</small>
                </span>
              </Link>
              <Link to="/government">
                <Users />
                <span>
                  Government<small>Officials &amp; ordinances</small>
                </span>
              </Link>
              <Link to="/transparency">
                <FileText />
                <span>
                  Full disclosure<small>2022–2026 catalog</small>
                </span>
              </Link>
              <Link to="/offices?sector=Public%20Safety%20%26%20Emergency">
                <ShieldAlert />
                <span>
                  Emergency contacts<small>Tap to call</small>
                </span>
              </Link>
            </div>
          </div>
        </div>
      </section>
      <FirstTimeWelcomeCard />
      <WeatherPanel />
      <CitywideWeatherBulletin />
      <HomeEmergencyHotlines />
      <HomeNewsAndDiscussionsSection />
      <EmbeddedEvaluationWidget />
      <section className="section container city-overview" id="about-malaybalay">
        <div className="city-overview-copy">
          <span className="eyebrow">About Malaybalay City</span>
          <h2>A highland capital understood through public data.</h2>
          <p>
            Malaybalay is the provincial capital of Bukidnon and a first-class
            component city composed of 46 barangays. BetterMC connects its
            population, government, finance, legislative records, and service
            directories without replacing the responsible public offices.
          </p>
          <div className="city-overview-actions">
            <Link to="/government">Explore city government <ArrowRight /></Link>
            <Link to="/offices">Browse city offices <ArrowRight /></Link>
            <Link to="/barangays">Browse all barangays <ArrowRight /></Link>
          </div>
        </div>
        <dl className="city-overview-facts">
          <div><dt>Population · released 2026</dt><dd>195,046</dd></div>
          <div><dt>Barangays</dt><dd>46</dd></div>
          <div><dt>Urban residents · released 2026</dt><dd>140,782</dd></div>
          <div><dt>2020–2024 annual growth</dt><dd>0.54%</dd></div>
        </dl>
        <a
          className="city-overview-source"
          href="https://rsso10.psa.gov.ph/content/highlights-population-counts-malaybalay-city-bukidnon-based-2024-census-population"
          target="_blank"
          rel="noreferrer"
        >
          PSA 2024 POPCEN · city release dated January 15, 2026
          <ExternalLink />
        </a>
        <a
          className="city-overview-source city-overview-source-secondary"
          href="https://rsso10.psa.gov.ph/special-release/node/1684058515"
          target="_blank"
          rel="noreferrer"
        >
          PSA urban-population release dated November 4, 2026
          <ExternalLink />
        </a>
      </section>
      <section className="metrics-strip">
        <div className="container metrics-grid">
          <div>
            <strong>{availableDisclosures}</strong>
            <span>source-listed disclosure entries</span>
          </div>
          <div>
            <strong>{governmentOffices.length}</strong>
            <span>city offices &amp; partner agencies</span>
          </div>
          <div>
            <strong>{officials.length}</strong>
            <span>elected and sectoral officials</span>
          </div>
          <div>
            <strong>{barangayMicrosites.length}</strong>
            <span>barangays with DILG-listed leaders</span>
          </div>
        </div>
        <p className="metric-caption container">
          Counts reflect records in this portal, not a legal-compliance
          assessment.
        </p>
      </section>
      <section className="section container home-services" id="government-services">
        <div className="home-services-heading">
          <SectionHeading
            eyebrow="Government services"
            title="Find the right public service."
          >
            City transactions stay with the responsible Malaybalay office.
            National services open the corresponding BetterGov directory.
          </SectionHeading>
          <Link className="button secondary" to="/services">
            Open the complete service guide <ArrowRight />
          </Link>
        </div>
        <ServiceCategoryGrid compact />
      </section>
      <section
        className="section container finance-section"
        id="financial-snapshot"
      >
        <div className="finance-heading">
          <SectionHeading
            eyebrow="City finances · 2025 Q2"
            title="Where the money came from, where it went, and what remained."
          >
            These are reported actual amounts—not forecasts—from Malaybalay
            City’s Statement of Receipts and Expenditures for the quarter ending
            June 2025. Labels below follow the source record.
          </SectionHeading>
          <div className="finance-source">
            <FileCheck2 aria-hidden="true" />
            <div>
              <span>Primary financial record</span>
              <a
                href={financialSnapshot.source.url}
                target="_blank"
                rel="noreferrer"
              >
                2025 Q2 Statement of Receipts and Expenditures <ExternalLink />
              </a>
              <small>
                Reporting period: April–June 2025 · values transcribed from
                the cited statement · arithmetic checked · catalog last
                checked {VERIFIED_ON}
              </small>
              <a
                className="finance-catalog-link"
                href="https://sakata.malaybalaycity.gov.ph/full-disclosure/"
                target="_blank"
                rel="noreferrer"
              >
                Verify the official Full Disclosure catalog <ExternalLink />
              </a>
            </div>
          </div>
        </div>
        <div className="finance-grid">
          <button
            type="button"
            aria-expanded={financeFocus === "income"}
            onClick={() =>
              setFinanceFocus(financeFocus === "income" ? null : "income")
            }
          >
            <TrendingUp />
            <span>Current operating income</span>
            <strong>{money(financialSnapshot.currentOperatingIncome)}</strong>
            <small>{financialSnapshot.period} reported actual · inspect</small>
          </button>
          <button
            type="button"
            aria-expanded={financeFocus === "spending"}
            onClick={() =>
              setFinanceFocus(financeFocus === "spending" ? null : "spending")
            }
          >
            <ReceiptText />
            <span>Current operating expenditures</span>
            <strong>
              {money(financialSnapshot.currentOperatingExpenditures)}
            </strong>
            <small>{financialSnapshot.period} reported actual · inspect</small>
          </button>
          <button
            type="button"
            aria-expanded={financeFocus === "balance"}
            onClick={() =>
              setFinanceFocus(financeFocus === "balance" ? null : "balance")
            }
          >
            <BarChart3 />
            <span>Net operating balance</span>
            <strong>{money(financialSnapshot.netOperatingBalance)}</strong>
            <small>Income less operating expenditures · inspect</small>
          </button>
          <button
            type="button"
            className="savings-card"
            aria-expanded={financeFocus === "savings"}
            onClick={() =>
              setFinanceFocus(financeFocus === "savings" ? null : "savings")
            }
          >
            <ShieldCheck />
            <span>Reported procurement savings</span>
            <strong>₱361.87M</strong>
            <small>Reported for {reportedProcurementSavings.period} · inspect</small>
          </button>
        </div>
        {financeFocus && (
          <div className="finance-insight" role="region" aria-live="polite">
            <div>
              <span>What this figure means</span>
              <h3>
                {financeFocus === "income"
                  ? "Current operating income"
                  : financeFocus === "spending"
                    ? "Current operating expenditures"
                    : financeFocus === "balance"
                      ? "Net operating balance"
                      : "Reported procurement savings, through 2025"}
              </h3>
            </div>
            <p>
              {financeFocus === "income"
                ? "Revenue reported from operating sources during the period. It is not the same as the total cash available to the city."
                : financeFocus === "spending"
                  ? "Current operating costs reported for the period. Capital, debt-principal, and other non-operating movements are shown separately below."
                  : financeFocus === "balance"
                    ? `${money(financialSnapshot.currentOperatingIncome)} income less ${money(financialSnapshot.currentOperatingExpenditures)} operating expenditures equals ${money(financialSnapshot.netOperatingBalance)}. This is not automatically “savings.”`
                    : `The Philippine Daily Inquirer reports Mayor Jay Warren Pabillaran’s statement that procurement activities generated ₱${(reportedProcurementSavings.amount / 1_000_000).toFixed(2)} million in savings since 2022. Its breakdown is ₱${(reportedProcurementSavings.earlierPeriod / 1_000_000).toFixed(2)} million from mid-2022 through 2024 plus ₱${(reportedProcurementSavings.latestYear / 1_000_000).toFixed(2)} million for 2025; the figures add up to the reported total. This is a reported procurement figure, not a line item in the 2025 Q2 financial statement, cash on hand, or an independently audited savings calculation. The supplied first-half 2025 amount is not added separately to the full-year 2025 figure.`}
            </p>
            {financeFocus === "savings" ? (
              <a
                href={reportedProcurementSavings.source.url}
                target="_blank"
                rel="noreferrer"
              >
                Read the report and its breakdown <ExternalLink />
              </a>
            ) : (
              <a
                href={financialSnapshot.source.url}
                target="_blank"
                rel="noreferrer"
              >
                Verify in the official statement <ExternalLink />
              </a>
            )}
          </div>
        )}
        <div
          id="financial-detail"
          className="financial-breakdown-visible"
        >
          <FinancialBreakdown />
        </div>
      </section>
      <section className="section container records-preview-section">
        <SectionHeading
          eyebrow="Legislative record"
          title="Published measures, without invented attribution"
        >
          See ordinances and other measures from verified public listings. When
          an individual author or sponsor is not published, BetterMC says so.
        </SectionHeading>
        <div className={`records-preview ${recordsOpen ? "is-expanded" : ""}`}>
          {civicRecords.slice(0, 3).map((record) => (
            <article key={record.number}>
              <span>
                {record.kind} · {new Date(record.published).getFullYear()}
              </span>
              <h3>{record.number}</h3>
              <p>{record.title}</p>
              <small>{record.body}</small>
              <Link to={`/legislation/${civicRecordId(record.number)}`}>
                Read record context <ArrowRight />
              </Link>
            </article>
          ))}
        </div>
        <div className="home-section-actions">
          <button
            className="mobile-collection-toggle"
            type="button"
            aria-expanded={recordsOpen}
            onClick={() => setRecordsOpen((open) => !open)}
          >
            {recordsOpen ? "Show fewer measures" : "Show 2 more measures"}{" "}
            <ChevronDown aria-hidden="true" />
          </button>
          <Link className="button secondary" to="/legislation">
            View all published measures <ArrowRight />
          </Link>
        </div>
      </section>
      <section className="section container">
        <SectionHeading
          eyebrow="Transparency center"
          title="Start with the original record"
        >
          BetterMC organizes official listings without turning allocations into
          claims of spending or missing files into claims of noncompliance.
        </SectionHeading>
        <div className="transparency-actions">
          <Link className="disclosure-row" to="/transparency">
            <span className="disclosure-icon">
              <FileCheck2 />
            </span>
            <span className="disclosure-copy">
              <small>Full disclosure portal</small>
              <strong>Browse public documents</strong>
              <em>
                Filter financial, procurement, utilization, staffing, and GAD
                records by year and quarter.
              </em>
            </span>
            <span className="disclosure-meta">
              <b>{availableDisclosures} entries</b>
              <small>Source-listed in this portal</small>
            </span>
            <ArrowRight aria-hidden="true" />
          </Link>
          <div className="supporting-links">
            <a href="/#financial-snapshot">
              <BarChart3 />
              <span>
                <small>Financial breakdown</small>
                <strong>Read the 2025 Q2 figures with context</strong>
              </span>
              <ArrowRight />
            </a>
            <Link to="/participate">
              <Database />
              <span>
                <small>Correction desk</small>
                <strong>Submit a source-backed correction</strong>
              </span>
              <ArrowRight />
            </Link>
            <Link to="/barangays">
              <Landmark />
              <span>
                <small>{barangayMicrosites.length} barangays</small>
                <strong>
                  Find every barangay and its publicly listed leader
                </strong>
              </span>
              <ArrowRight />
            </Link>
          </div>
        </div>
      </section>
      <section className="section soft-section">
        <div className="container">
          <SectionHeading
            eyebrow="Public directory"
            title="The right office, without the runaround"
          >
            Direct contact details are reproduced from the City Government’s
            current contact directory and retain the original source.
          </SectionHeading>
          <div className="office-preview">
            {departments.slice(0, 6).map((office) => (
              <article key={office.name}>
                <Building2 />
                <h3>{office.name}</h3>
                <a href={`tel:${telephoneHref(office.phone)}`}>
                  <Phone />
                  {office.phone}
                </a>
                <a href={`mailto:${office.email}`}>
                  <Mail />
                  {office.email}
                </a>
              </article>
            ))}
          </div>
          <div className="home-section-actions office-directory-actions">
            <Link className="button secondary" to="/offices">
              View all {governmentOffices.length} offices <ArrowRight />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

function PageHero({
  eyebrow,
  title,
  description,
  children,
  compact = false,
  className = "",
}: {
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode;
  compact?: boolean;
  className?: string;
}) {
  return (
    <section className={`page-hero${compact ? " page-hero-compact" : ""}${className ? ` ${className}` : ""}`}>
      <div className="container">
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
        {children}
      </div>
    </section>
  );
}

function RecordDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key !== "Tab" || !panelRef.current) return;
      const items = [...panelRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled])')];
      if (!items.length) return;
      if (event.shiftKey && document.activeElement === items[0]) {
        event.preventDefault(); items.at(-1)?.focus();
      } else if (!event.shiftKey && document.activeElement === items.at(-1)) {
        event.preventDefault(); items[0].focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      previous?.focus();
    };
  }, [onClose]);

  return createPortal(
    <div className="record-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div ref={panelRef} className="record-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <div className="record-dialog-head"><h2 id={titleId}>{title}</h2><button type="button" onClick={onClose} aria-label="Close record"><X aria-hidden="true" /></button></div>
        <div className="record-dialog-body">{children}</div>
      </div>
    </div>, document.body,
  );
}

function FacebookVideo({
  url,
  title,
  poster,
  embedUrl,
}: {
  url: string;
  title: string;
  poster?: string;
  embedUrl?: string;
}) {
  const [loaded, setLoaded] = useState(false);
  const resolvedEmbedUrl = embedUrl ?? buildFacebookVideoEmbedUrl(url);
  return <div className="record-video">
    {loaded ? <iframe title={title} src={resolvedEmbedUrl} allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" allowFullScreen loading="lazy" /> :
      <button type="button" onClick={() => setLoaded(true)}>{poster && <img src={poster} alt="" loading="lazy" decoding="async" />}<span aria-hidden="true">▶</span><strong>Play original Facebook video</strong></button>}
    <p>Playback is supplied by Facebook. <a href={url} target="_blank" rel="noopener noreferrer">Open the original video <ExternalLink aria-hidden="true" /></a></p>
  </div>;
}

function recordingDateLabel(recording: CivicRecording) {
  if (recording.eventDate) return recording.eventDate;
  if (recording.publishedDate) return `Published ${recording.publishedDate}`;
  return "Date unavailable";
}

function CivicRecordingContent({ recording }: { recording: CivicRecording }) {
  return <>
    <p className="record-dialog-meta">{recording.category} · {recordingDateLabel(recording)}{recording.duration ? ` · ${recording.duration}` : ""}</p>
    <FacebookVideo url={recording.sourceUrl} title={recording.title} poster={recording.poster} embedUrl={recording.embedUrl} />
    <div className="recording-reading-grid">
      <section className="recording-reading-card" aria-labelledby={`context-${recording.id}`}>
        <span className="eyebrow">Recording guide</span>
        <h3 id={`context-${recording.id}`}>Purpose and source context</h3>
        <p>{recording.sourceContext}</p>
        <p className="recording-reading-note">This describes the publisher's post. It is not a summary of the spoken discussion.</p>
        <div className="recording-source-links">
          <a href={recording.sourceUrl} target="_blank" rel="noopener noreferrer">Original video <ExternalLink aria-hidden="true" /></a>
          {recording.relatedSource && <a href={recording.relatedSource.url} target="_blank" rel="noopener noreferrer">{recording.relatedSource.label} <ExternalLink aria-hidden="true" /></a>}
        </div>
      </section>
      <RecordingTranscript recording={recording} />
    </div>
  </>;
}

function RecordingTranscript({ recording }: { recording: CivicRecording }) {
  const [query, setQuery] = useState("");
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const transcript = recording.transcript;
  const transcriptText = transcript?.segments.map(({ time, speaker, text }) =>
    `${time}${speaker ? ` ${speaker}:` : ""} ${text}`,
  ).join("\n") ?? "";
  const matches = transcript?.segments.filter(({ speaker, text }) =>
    `${speaker ?? ""} ${text}`.toLowerCase().includes(query.trim().toLowerCase()),
  ) ?? [];

  function downloadTranscript() {
    if (!transcript) return;
    const text = `${recording.title}\nOriginal video: ${recording.sourceUrl}\nTranscript source: ${transcript.sourceUrl}\nLanguage: ${transcript.language}\nCoverage: ${transcript.coverage}\nReviewed: ${transcript.reviewedOn}\n\n${transcriptText}\n`;
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `bettermc-transcript-${recording.id}.txt`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function copyTranscript() {
    try {
      await navigator.clipboard.writeText(transcriptText);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  }

  return <section className="recording-reading-card recording-transcript" aria-labelledby={`transcript-${recording.id}`}>
    <span className="eyebrow">Spoken discussion</span>
    <h3 id={`transcript-${recording.id}`}>Transcript and key points</h3>
    {transcript ? <>
      <p className="recording-reading-note">{transcript.coverage === "partial" ? "Partial transcript" : "Complete transcript"} · {transcript.language} · Reviewed {transcript.reviewedOn}. Timestamps refer to the original recording. <a href={transcript.sourceUrl} target="_blank" rel="noopener noreferrer">Transcript source <ExternalLink aria-hidden="true" /></a></p>
      <div className="recording-transcript-controls">
        <label><span>Search transcript</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a word or speaker" /></label>
        <button type="button" onClick={copyTranscript}>{copyState === "copied" ? "Copied" : "Copy text"}</button>
        <button type="button" onClick={downloadTranscript}>Download TXT</button>
      </div>
      {copyState === "failed" && <p role="alert">Copy failed. Please select the text or download the transcript.</p>}
      <div className="recording-transcript-segments">{matches.length ? matches.map((segment, index) => <p key={`${segment.time}-${index}`}><time>{segment.time}</time><span>{segment.speaker && <strong>{segment.speaker} · </strong>}{segment.text}</span></p>) : <p role="status">No transcript lines match your search.</p>}</div>
    </> : <div className="recording-transcript-empty">
      <p>We have not verified what was said in this recording. The public post does not provide a full transcript, a discussion summary, or speaker-attributed key points.</p>
      <p>Watch the original recording for the discussion. BetterMC will publish readable English notes only when the speech can be checked against the video or an official transcript.</p>
    </div>}
  </section>;
}

function CivicRecordingCard({ recording, onOpen }: { recording: CivicRecording; onOpen: () => void }) {
  return <article className="civic-recording-card">
    <button type="button" onClick={onOpen} aria-label={`Open ${recording.title}`}>
      <span className="civic-recording-image">
        <img src={recording.poster} alt="" loading="lazy" decoding="async" />
        <span className="civic-recording-play" aria-hidden="true">▶</span>
        {recording.duration && <span className="civic-recording-duration">{recording.duration}</span>}
      </span>
      <span className="civic-recording-body">
        <small>{recording.category} · {recordingDateLabel(recording)}</small>
        <strong>{recording.title}</strong>
        <span>{recording.publisher}</span>
        <span className="civic-recording-action">Watch and read context <ArrowRight aria-hidden="true" /></span>
      </span>
    </button>
  </article>;
}

function CivicRecordingsSection({ category }: { category: "hearing" | "procurement" }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("All");
  const [allRecordings, setAllRecordings] = useState<CivicRecording[]>(civicRecordings);
  const [syncState, setSyncState] = useState<"idle" | "syncing" | "synced">("idle");
  const [syncMeta, setSyncMeta] = useState<{
    checkedChannelsCount: number;
    newlyAddedCount: number;
  }>({
    checkedChannelsCount: OFFICIAL_LIVESTREAM_VIDEO_SOURCES.length,
    newlyAddedCount: 0,
  });
  const location = useLocation();

  const handleSyncRecordings = useCallback(async () => {
    setSyncState("syncing");
    try {
      const response = await fetch("/api/announcements", {
        headers: { Accept: "application/json" },
      });
      if (response.ok) {
        const payload = (await response.json()) as {
          recordings?: CivicRecording[];
          liveRecordings?: CivicRecording[];
        };
        const incoming = payload.recordings ?? payload.liveRecordings ?? [];
        if (incoming.length > 0) {
          const { merged, addedCount } = mergeRecordingsWithLive(civicRecordings, incoming);
          setAllRecordings(merged);
          setSyncMeta({
            checkedChannelsCount: OFFICIAL_LIVESTREAM_VIDEO_SOURCES.length,
            newlyAddedCount: addedCount,
          });
        }
      }
    } catch {
      // Keep verified baseline recordings
    } finally {
      setSyncState("synced");
    }
  }, []);

  useEffect(() => {
    if (import.meta.env.MODE === "test") return;
    let cancelled = false;
    fetch("/api/announcements", { headers: { Accept: "application/json" } })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          payload: {
            recordings?: CivicRecording[];
            liveRecordings?: CivicRecording[];
          } | null,
        ) => {
          if (cancelled || !payload) return;
          const incoming = payload.recordings ?? payload.liveRecordings ?? [];
          if (incoming.length > 0) {
            const { merged, addedCount } = mergeRecordingsWithLive(civicRecordings, incoming);
            setAllRecordings(merged);
            setSyncMeta({
              checkedChannelsCount: OFFICIAL_LIVESTREAM_VIDEO_SOURCES.length,
              newlyAddedCount: addedCount,
            });
          }
          setSyncState("synced");
        },
      )
      .catch(() => {
        if (!cancelled) setSyncState("synced");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const records = allRecordings.filter((recording) =>
    category === "procurement" ? recording.category === "BAC meeting" : recording.category !== "BAC meeting",
  );
  const types = [...new Set(records.map((recording) => recording.category))];
  const filtered = records.filter((recording) =>
    (type === "All" || recording.category === type) &&
    `${recording.title} ${recording.publisher} ${recording.description}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const active = records.find((recording) => recording.id === openId);
  const channelNote =
    category === "procurement"
      ? "Auto-synced from City Government of Malaybalay & BAC LGU Malaybalay Facebook video pages"
      : "Auto-synced from Vice Mayor Estelito “Litoy” R. Marabe (SP Sessions) & City Government video pages";

  return <section className="civic-recordings" aria-labelledby={`${category}-recordings-heading`}>
    <div className="civic-recordings-heading">
      <div>
        <span className="eyebrow">Original recordings</span>
        <h2 id={`${category}-recordings-heading`}>{category === "procurement" ? "BAC meeting videos" : "Council sessions and city recordings"}</h2>
        <p>Watch recordings on their own BetterMC page or open the original publisher’s video. {channelNote}.</p>
      </div>
      <div className="civic-recordings-heading-actions">
        <strong>{filtered.length} videos</strong>
        <button
          type="button"
          className="live-sync-btn"
          onClick={() => void handleSyncRecordings()}
          disabled={syncState === "syncing"}
          aria-label={
            category === "procurement"
              ? "Sync latest BAC and bidding livestream videos from Facebook"
              : "Sync latest Sangguniang Panlungsod session livestreams from Vice Mayor Estelito Litoy Marabe Facebook page"
          }
        >
          <RefreshCw
            aria-hidden="true"
            className={syncState === "syncing" ? "is-spinning" : ""}
          />
          <span>
            {syncState === "syncing"
              ? "Syncing Videos..."
              : syncState === "synced" && syncMeta.newlyAddedCount > 0
                ? `Synced (+${syncMeta.newlyAddedCount} Live)`
                : "Sync Live Livestreams"}
          </span>
        </button>
      </div>
    </div>
    <div className="civic-recordings-filters"><label><span>Search videos</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search recording title" /></label>{types.length > 1 && <label><span>Type</span><select value={type} onChange={(event) => setType(event.target.value)}><option value="All">All recordings</option>{types.map((item) => <option key={item}>{item}</option>)}</select></label>}{(query || type !== "All") && <button type="button" onClick={() => { setQuery(""); setType("All"); }}>Clear</button>}</div>
    <div className="civic-recordings-grid">{filtered.map((recording) =>
      <CivicRecordingCard key={recording.id} recording={recording} onOpen={() => setOpenId(recording.id)} />,
    )}</div>
    {!filtered.length && <p className="empty-state" role="status">No recordings match these filters.</p>}
    {active && <RecordDialog title={active.title} onClose={() => setOpenId(null)}><CivicRecordingContent recording={active} /><div className="record-dialog-links"><Link to={`/recordings/${active.id}`} state={location.state} onClick={() => setOpenId(null)}>Open permanent page <ArrowRight aria-hidden="true" /></Link></div></RecordDialog>}
  </section>;
}

function CivicRecordingPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const recording = civicRecordings.find((item) => item.id === id);
  if (!recording) return <NotFoundPage />;
  const back = recording.category === "BAC meeting" ? "/procurement/livestreams" : "/hearings";
  return <><PageHero eyebrow={recording.category} title={recording.title} description={`Original recording published by ${recording.publisher}.`} compact><Link className="page-hero-backlink" to={back} state={location.state}><ArrowLeft aria-hidden="true" /> Return to recordings</Link></PageHero><section className="section container civic-recording-detail"><CivicRecordingContent recording={recording} /><p className="source-availability-note">Source link reviewed 18 November 2026. Playback availability is controlled by Facebook.</p></section></>;
}

type ProcurementDisplayRecord = {
  number: string;
  title: string;
  year: number;
  stage: string;
  url: string;
  barangays?: string[];
  openingAt?: string;
};

const awardRecordsForDisplay = (
  records: ProcurementAwardRecord[],
): ProcurementDisplayRecord[] =>
  records.map((record) => ({
    number: record.number,
    title: record.title,
    year: record.year,
    stage: "Award notice",
    url: record.sourceUrl,
  }));

const procurementPageContent = {
  "bidding-opportunities": {
    title: "2026 bidding opportunities",
    description:
      "Search the notices indexed from the City BAC page. Each entry opens its published procurement document for requirements, schedules, and approved-budget details.",
    records: bidRecords2026.map((record) => ({
      ...record,
      year: 2026,
    })),
    sourceUrl: BAC_2026_SOURCE,
    sourceLabel: "City BAC opportunity hub",
    scope: "Bidding notices",
    notice:
      "A bidding opportunity is not an award and does not establish payment, delivery, or project completion.",
  },
  "infrastructure-awards": {
    title: "Infrastructure award notices",
    description:
      "Browse a source-linked extract of the 2024 infrastructure entries currently leading the City BAC award page.",
    records: awardRecordsForDisplay(infrastructureAwardRecords),
    sourceUrl: INFRASTRUCTURE_AWARDS_SOURCE,
    sourceLabel: "City BAC infrastructure awards",
    scope: "Award notices",
    notice:
      "An award notice records a procurement-stage result. It does not by itself prove payment, delivery, construction progress, or project completion.",
  },
  "goods-services-awards": {
    title: "Goods and services award notices",
    description:
      "Review the source-linked 2024 entries currently leading the City BAC goods-and-services award page.",
    records: awardRecordsForDisplay(goodsServicesAwardRecords),
    sourceUrl: GOODS_SERVICES_AWARDS_SOURCE,
    sourceLabel: "City BAC goods and services awards",
    scope: "Award notices",
    notice:
      "The listed notice identifies an award-stage publication. Confirm supplier, amount, line item, and notice status in the linked PhilGEPS record.",
  },
  "small-value-procurement": {
    title: "Small-value procurement notices",
    description:
      "Search 2026 BAC entries explicitly labeled as small-value procurement, separated here from the broader mixed source page.",
    records: bidRecords2026
      .filter((record) => record.stage === "Small value procurement")
      .map((record) => ({ ...record, year: 2026 })),
    sourceUrl: SMALL_VALUE_PROCUREMENT_SOURCE,
    sourceLabel: "City BAC small-value procurement page",
    scope: "Method-filtered notices",
    notice:
      "The official source page also displays broader bidding opportunities. BetterMC includes only entries explicitly labeled as small-value procurement in this view.",
  },
} satisfies Record<
  string,
  {
    title: string;
    description: string;
    records: ProcurementDisplayRecord[];
    sourceUrl: string;
    sourceLabel: string;
    scope: string;
    notice: string;
  }
>;

function ProcurementRecordIndex({
  records,
  sourceUrl,
}: {
  records: ProcurementDisplayRecord[];
  sourceUrl: string;
}) {
  const cardTitle = (title: string, barangays: string[] = []) => {
    const text = title.replace(/^ITB-\d{4}-\d+\.?\s*/i, "");
    if (text !== text.toUpperCase()) return text;
    const readable = text.toLocaleLowerCase("en-PH")
      .replace(/^\p{L}/u, (letter) => letter.toLocaleUpperCase("en-PH"))
      .replace(/\b(malaybalay|malayabalay|bukidnon|brgy|ceemd|mcgwss|city|purok)\b/gi, (word) =>
        ({ malaybalay: "Malaybalay", malayabalay: "Malaybalay", bukidnon: "Bukidnon", brgy: "Brgy", ceemd: "CEEMD", mcgwss: "MCGWSS", city: "City", purok: "Purok" })[word.toLowerCase()] ?? word,
      );
    return [...new Set([...barangayMicrosites.map((item) => item.name), ...barangays])].reduce((result, barangay) => {
      const escaped = barangay.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return result.replace(new RegExp(`\\b${escaped}\\b`, "gi"), barangay);
    }, readable).replace(/\bcaburcanan\b/gi, "Caburacanan");
  };
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("All");
  const [visibleCount, setVisibleCount] = useState(9);
  const [openRecord, setOpenRecord] = useState<ProcurementDisplayRecord | null>(null);
  const normalizedQuery = query.trim().toLowerCase();
  const filtered = records.filter((record) =>
    (stage === "All" || record.stage === stage) && `${record.number} ${record.title} ${record.stage} ${record.year} ${(record.barangays ?? []).join(" ")}`
      .toLowerCase().includes(normalizedQuery),
  );
  const visible = filtered.slice(0, visibleCount);

  return (
    <div className="procurement-index">
      <div className="procurement-index-head">
        <div>
          <span className="eyebrow">Source-linked records</span>
          <h2>Find a bidding record</h2>
        </div>
      </div>
      <div className="procurement-index-filters">
        <label className="hearing-filter-field procurement-query-field"><span>Search records</span><span className="procurement-search">
          <Search aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => { setQuery(event.target.value); setVisibleCount(9); }}
            placeholder="Project, office, barangay, or ITB"
          />
        </span></label>
        <label className="hearing-filter-field"><span>Procurement stage</span><select value={stage} onChange={(event) => { setStage(event.target.value); setVisibleCount(9); }}><option value="All">All stages</option>{[...new Set(records.map((record) => record.stage))].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
        {(query || stage !== "All") && <button type="button" className="hearing-clear-filters" onClick={() => { setQuery(""); setStage("All"); setVisibleCount(9); }}>Clear filters</button>}
      </div>
      <div className="procurement-count" role="status">
        <strong>{filtered.length}</strong> matching records · source reviewed {BAC_2026_VERIFIED_ON}
      </div>
      <div className="bid-record-list">
        {visible.map((record, index) => (
          <button
            type="button"
            key={`${record.number}-${record.url}-${index}`}
            onClick={() => setOpenRecord(record)}
            aria-label={`Open procurement record ${record.number}`}
          >
            <span>{record.stage}</span>
            <strong>{record.number}</strong>
            <p>{cardTitle(record.title, record.barangays)}</p>
            <span className="bid-record-card-action">View record <ArrowRight aria-hidden="true" /></span>
          </button>
        ))}
      </div>
      {!filtered.length && <div className="empty-state" role="status">No procurement records match these filters.</div>}
      {filtered.length > visibleCount && (
        <button
          className="bid-record-toggle"
          type="button"
          onClick={() => setVisibleCount((count) => count + 9)}
        >
          Show more records · {filtered.length - visibleCount} remaining
          <ArrowRight aria-hidden="true" />
        </button>
      )}
      <a
        className="procurement-index-source"
        href={sourceUrl}
        target="_blank"
        rel="noreferrer"
      >
        Open the original City BAC page <ExternalLink aria-hidden="true" />
      </a>
      {openRecord && <RecordDialog title={openRecord.title.replace(/^ITB-\d{4}-\d+\.?\s*/i, "")} onClose={() => setOpenRecord(null)}>
        <p className="record-dialog-meta">{openRecord.number} · {openRecord.stage} · {openRecord.year}</p>
        <dl className="record-dialog-facts"><div><dt>Reference</dt><dd>{openRecord.number}</dd></div><div><dt>Barangay</dt><dd>{openRecord.barangays?.length ? openRecord.barangays.join(", ").replaceAll("-", " ") : "No barangay specified in this index"}</dd></div><div><dt>Bid opening</dt><dd>{openRecord.openingAt ?? "Check the official notice"}</dd></div></dl>
        <h3>Official bidding document</h3><p>Open the source document for complete eligibility requirements, submission instructions, schedule, and Approved Budget for the Contract. An invitation to bid does not establish an award or completed project.</p>
        {openRecord.url.includes("drive.google.com/") && <p className="record-dialog-note">This document is hosted on Google Drive and may require sign-in. Open the original file below to read its complete contents.</p>}
        <div className="record-dialog-links"><a href={openRecord.url} target="_blank" rel="noopener noreferrer">Open official document <ExternalLink aria-hidden="true" /></a><a href={sourceUrl} target="_blank" rel="noopener noreferrer">City BAC source index <ExternalLink aria-hidden="true" /></a></div>
        <p className="record-dialog-note">No video or reviewed transcript is linked to this individual bidding notice.</p>
      </RecordDialog>}
    </div>
  );
}

function BacLivestreamMonitoringPage() {
  const location = useLocation();
  const fromTransparency = isFromTransparencyState(location.state);
  const preservedState = fromTransparency ? { fromTransparency: true } : undefined;
  const [query, setQuery] = useState("");
  const [openEntryId, setOpenEntryId] = useState<string | null>(null);
  const activeEntry = bacLivestreamEntries.find((item) => item.id === openEntryId);
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());

  const filteredEntries = bacLivestreamEntries.filter((entry) => {
    const matchesQuery =
      !deferredQuery ||
      `${entry.referenceCode} ${entry.projectName} ${entry.participatingAgencyOrBarangay} ${entry.identifiedContractorOrBidder} ${entry.procurementStatus}`
        .toLowerCase()
        .includes(deferredQuery);
    return matchesQuery && !entry.videoUrl;
  });

  const formatBudget = (value: number | null) =>
    value === null
      ? "See linked packet / source"
      : new Intl.NumberFormat("en-PH", {
          style: "currency",
          currency: "PHP",
          minimumFractionDigits: 2,
        }).format(value);

  return (
    <>
      <PageHero
        eyebrow="BAC LGU Malaybalay · Procurement records"
        title="BAC bidding records and recordings"
        description="Review published bid documents and outcomes. Recordings appear here when a direct, playable source is verified."
        className="hearings-hero"
        compact
      >
        {fromTransparency && (
          <Link className="page-hero-backlink" to="/transparency">
            <ArrowLeft aria-hidden="true" /> Back to Transparency
          </Link>
        )}
      </PageHero>
      <section className="section container procurement-page bac-livestream-page">
        <nav className="procurement-page-nav" aria-label="Procurement record types">
          <NavLink to="/procurement/livestreams" state={preservedState}>
            BAC records &amp; recordings
          </NavLink>
          {procurementSources.map((source) => (
            <NavLink key={source.path} to={source.path}>
              {source.title}
            </NavLink>
          ))}
        </nav>

        <CivicRecordingsSection category="procurement" />

        <div className="bac-livestream-top-grid">
          <article className="bac-livestream-overview-card">
            <span className="eyebrow">Official sources &amp; downloadable reports</span>
            <h2>BAC sources and downloadable reports</h2>
            <p>
              Browse the linked BAC meeting recording and selected bid-result disclosures. The reports preserve earlier source notes; check the original documents for current procurement status.
            </p>
            <div className="bac-doc-downloads">
              <a
                className="button primary"
                href={bacLivestreamSummary.docxDownloadPath}
                download="BAC_LGU_MALAYBALAY_LIVESTREAM_DOCUMENTATION.docx"
              >
                <FileText aria-hidden="true" />
                <span>Download Word Report (.docx)</span>
              </a>
              <a
                className="button secondary"
                href={bacLivestreamSummary.txtDownloadPath}
                download="BAC_LGU_MALAYBALAY_LIVESTREAM_DOCUMENTATION.txt"
              >
                <FileCheck2 aria-hidden="true" />
                <span>Download Plain-Text Report (.txt)</span>
              </a>
            </div>
            <p className="bac-report-snapshot-note">These reports are an earlier source review. Their Facebook access note predates the verified video link shown here; no transcript has been added to them.</p>
          </article>

        </div>


        <div className="data-notice bac-limitation-notice">
          <CircleAlert aria-hidden="true" />
          <div>
            <strong>
              About the available recording
            </strong>
            <p>{bacLivestreamSummary.accessLimitationNotice}</p>
          </div>
        </div>

        <div className="legislation-toolbar bac-livestream-toolbar">
          <label className="directory-search">
            <span className="sr-only">Search BAC livestream and bidding records</span>
            <Search aria-hidden="true" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search project name, bidder, barangay, or reference code"
            />
          </label>
        </div>

        <div className="results-summary">
          <strong>{filteredEntries.length} documented BAC records</strong>
          <span>Reviewed {PUBLIC_INFO_REVIEWED_ON} · Legislative hearings kept separate</span>
        </div>

        <div className="bac-entries-table-wrap">
          <table className="bac-entries-table">
            <thead>
              <tr>
                <th scope="col">Reference &amp; Activity</th>
                <th scope="col">Project Name &amp; Participating Agency</th>
                <th scope="col">Contractor / Bidder</th>
                <th scope="col">Proposed Budget (ABC)</th>
                <th scope="col">Procurement Status &amp; Schedule</th>
                <th scope="col">Verification &amp; Source</th>
              </tr>
            </thead>
            <tbody>
              {filteredEntries.map((entry) => (
                <tr key={entry.id}>
                  <td data-label="Reference & Activity">
                    <strong>{entry.referenceCode}</strong>
                    <small>{entry.activityType}</small>
                    <button type="button" className="table-record-open" onClick={() => setOpenEntryId(entry.id)}>View record <ArrowRight aria-hidden="true" /></button>
                  </td>
                  <td data-label="Project Name & Agency">
                    <strong>{entry.projectName}</strong>
                    <small>{entry.participatingAgencyOrBarangay}</small>
                  </td>
                  <td data-label="Contractor / Bidder">{entry.identifiedContractorOrBidder}</td>
                  <td data-label="Proposed Budget (ABC)">
                    <strong>{formatBudget(entry.proposedBudgetAbc)}</strong>
                    <small>{entry.approvedAmountNote}</small>
                  </td>
                  <td data-label="Procurement Status">
                    <span>{entry.procurementStatus}</span>
                    <small>{entry.scheduleOrPeriod}</small>
                  </td>
                  <td data-label="Verification & Source">
                    <a
                      href={entry.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="table-source-link"
                    >
                      {entry.sourceLabel}<ExternalLink aria-hidden="true" />
                    </a>
                  </td>
                </tr>
              ))}
              {filteredEntries.length === 0 && (
                <tr className="table-empty-row">
                  <td colSpan={6} className="table-empty-state">
                    No documented BAC entries match the selected filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {activeEntry && <RecordDialog title={activeEntry.projectName} onClose={() => setOpenEntryId(null)}>
          <p className="record-dialog-meta">{activeEntry.activityType} · {activeEntry.scheduleOrPeriod}</p>
          {(activeEntry.videoUrl || activeEntry.relatedVideoUrl) && (
            <FacebookVideo
              url={activeEntry.videoUrl ?? activeEntry.relatedVideoUrl ?? ""}
              title={activeEntry.videoTitle ?? activeEntry.relatedVideoTitle ?? activeEntry.projectName}
              poster={activeEntry.videoPoster ?? activeEntry.relatedVideoPoster ?? "/images/bac-meeting-2026-11-18.jpg"}
            />
          )}
          <p>{activeEntry.procurementStatus}</p>
          <dl className="record-dialog-facts"><div><dt>Reference</dt><dd>{activeEntry.referenceCode}</dd></div><div><dt>Responsible offices</dt><dd>{activeEntry.participatingAgencyOrBarangay}</dd></div><div><dt>Bidder listed</dt><dd>{activeEntry.identifiedContractorOrBidder}</dd></div><div><dt>Approved Budget for the Contract</dt><dd>{formatBudget(activeEntry.proposedBudgetAbc)}</dd></div></dl>
          <p>{activeEntry.approvedAmountNote}</p>
          <p className="record-dialog-note">{activeEntry.videoUrl || activeEntry.relatedVideoUrl ? "The recording's spoken content has not been reviewed or transcribed. The procurement information above is based on separate published records." : "No video or reviewed verbatim transcript is attached to this procurement record."}</p>
          <div className="record-dialog-links"><Link to={`/procurement/livestreams/${activeEntry.id}`} state={location.state} onClick={() => setOpenEntryId(null)}>Open permanent page <ArrowRight aria-hidden="true" /></Link><a href={activeEntry.sourceUrl} target="_blank" rel="noopener noreferrer">{activeEntry.sourceLabel} <ExternalLink aria-hidden="true" /></a></div>
        </RecordDialog>}
      </section>
    </>
  );
}

function ProcurementPage() {
  const { category } = useParams<{ category: string }>();
  if (category === "livestreams") {
    return <BacLivestreamMonitoringPage />;
  }
  const page =
    category && category in procurementPageContent
      ? procurementPageContent[
          category as keyof typeof procurementPageContent
        ]
      : undefined;

  if (!page) return <NotFoundPage />;

  return (
    <>
      <PageHero
        eyebrow="Procurement records"
        title={page.title}
        description={page.description}
        className="procurement-index-hero"
        compact
      />
      <section className="section container procurement-page">
        <nav className="procurement-page-nav" aria-label="Procurement record types">
          <NavLink to="/procurement/livestreams">
            BAC records &amp; recordings
          </NavLink>
          {procurementSources.map((source) => (
            <NavLink key={source.path} to={source.path}>
              {source.title}
            </NavLink>
          ))}
        </nav>

        <div className="procurement-page-summary">
          <div>
            <span>Records in this view</span>
            <strong>{page.records.length}</strong>
          </div>
          <div>
            <span>Record scope</span>
            <strong>{page.scope}</strong>
          </div>
          <div>
            <span>Source reviewed</span>
            <strong>{BAC_2026_VERIFIED_ON}</strong>
          </div>
        </div>

        <div className="data-notice procurement-scope-notice">
          <CircleAlert aria-hidden="true" />
          <div>
            <strong>Read the record at the correct procurement stage</strong>
            <p>{page.notice}</p>
          </div>
        </div>

        <ProcurementRecordIndex
          key={category}
          records={page.records}
          sourceUrl={page.sourceUrl}
        />

        <section className="procurement-archive" aria-labelledby="procurement-archive-title">
          <div>
            <span className="eyebrow">Historical City archive</span>
            <h2 id="procurement-archive-title">Check the original 2023–2026 files</h2>
            <p>
              Use these official City disclosures to examine published procurement
              records across periods. Each file has its own scope; a title or
              bidder listing is not evidence that work started, was paid, or was
              completed.
            </p>
          </div>
          <div className="procurement-archive-links">
            {cityProcurementArchiveSources.map((source) => (
              <a key={source.url} href={source.url} target="_blank" rel="noreferrer">
                <span>{source.period}</span>
                <strong>{source.label}</strong>
                <ExternalLink aria-hidden="true" />
              </a>
            ))}
          </div>
        </section>

        <div className="procurement-source-ledger">
          <ShieldCheck aria-hidden="true" />
          <div>
            <strong>Source and coverage</strong>
            <p>
              Titles are transcribed for readability and retain their source
              notice. This is a navigable public-information index, not a
              substitute for the official procurement record or a claim that
              the source page is a complete archive.
            </p>
          </div>
          <a href={page.sourceUrl} target="_blank" rel="noreferrer">
            {page.sourceLabel} <ExternalLink aria-hidden="true" />
          </a>
        </div>
      </section>
    </>
  );
}

function DpwhInfrastructureLedger() {
  const activeContracts = dpwhMalaybalayProjects2026.filter(
    (project) => project.stage === "active-contract",
  );
  const procurementRecords = dpwhMalaybalayProjects2026.filter(
    (project) => project.stage === "for-procurement",
  );
  const publishedContractCost = activeContracts.reduce(
    (total, project) => total + (project.contractCost ?? 0),
    0,
  );

  return (
    <section className="dpwh-ledger" aria-labelledby="dpwh-ledger-title">
      <div className="dpwh-ledger-heading">
        <div>
          <span className="eyebrow">National infrastructure</span>
          <h2 id="dpwh-ledger-title">DPWH contracts naming Malaybalay barangays</h2>
          <p>
            These records come from the official DPWH Transparency Portal. A
            contract cost is not an amount paid or a final audited cost, while
            a “For Procurement” entry is not yet a contract award.
          </p>
        </div>
        <a href={DPWH_TRANSPARENCY_PORTAL_URL} target="_blank" rel="noreferrer">
          Open DPWH portal <ExternalLink aria-hidden="true" />
        </a>
      </div>
      <dl className="dpwh-ledger-summary">
        <div>
          <dt>Exact 2026 matches</dt>
          <dd>{dpwhMalaybalayProjects2026.length}</dd>
        </div>
        <div>
          <dt>On-going contracts</dt>
          <dd>{activeContracts.length}</dd>
        </div>
        <div>
          <dt>For procurement</dt>
          <dd>{procurementRecords.length}</dd>
        </div>
        <div>
          <dt>Published contract cost</dt>
          <dd>{formatPeso(publishedContractCost)}</dd>
        </div>
      </dl>
      <details className="dpwh-ledger-records">
        <summary>
          <span>Review all source-matched DPWH records</span>
          <small>Checked {DPWH_PROJECTS_REVIEWED_ON}</small>
          <ChevronDown aria-hidden="true" />
        </summary>
        <div className="dpwh-ledger-grid">
          {dpwhMalaybalayProjects2026.map((project) => (
            <article key={project.contractId}>
              <div className="dpwh-ledger-meta">
                <span>{project.contractId}</span>
                <span className={project.stage === "active-contract" ? "is-active" : "is-procurement"}>
                  {project.status}
                </span>
              </div>
              <h3>{project.title}</h3>
              <p>{project.barangayName} · {project.officialDescription}</p>
              <dl>
                <div>
                  <dt>Contract cost</dt>
                  <dd>{formatPublishedPeso(project.contractCost)}</dd>
                </div>
                <div>
                  <dt>Contractor</dt>
                  <dd>{project.contractor ?? "Not yet published"}</dd>
                </div>
                <div>
                  <dt>Portal start date</dt>
                  <dd>{project.startDate ?? "Not yet published"}</dd>
                </div>
                <div>
                  <dt>Accomplishment</dt>
                  <dd>
                    {project.accomplishmentPercent === null
                      ? "Not applicable"
                      : `${project.accomplishmentPercent.toLocaleString("en-PH", { maximumFractionDigits: 2 })}%`}
                  </dd>
                </div>
              </dl>
              <a href={dpwhProjectSourceUrl(project.contractId)} target="_blank" rel="noreferrer">
                Verify official record <ExternalLink aria-hidden="true" />
              </a>
            </article>
          ))}
        </div>
      </details>
      <p className="dpwh-ledger-audit-note">
        <ShieldCheck aria-hidden="true" /> COA reports are linked as independent
        audit context. BetterMC does not relabel DPWH contracts as “COA
        projects,” and it does not infer completion, payment, or barangay
        coverage beyond locations explicitly named by the source.
      </p>
    </section>
  );
}

function BudgetTransparencyPage() {
  const [fiscalYearFilter, setFiscalYearFilter] = useState<
    "All" | BudgetAllocationItem["fiscalYear"]
  >("All");
  const [scopeFilter, setScopeFilter] = useState<
    "All" | BudgetAllocationItem["scope"]
  >("All");
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());

  const filteredAllocations = budgetTransparencyAllocations.filter((item) => {
    const matchesFy =
      fiscalYearFilter === "All" || item.fiscalYear === fiscalYearFilter;
    const matchesScope = scopeFilter === "All" || item.scope === scopeFilter;
    const matchesQuery =
      !deferredQuery ||
      `${item.sectorOrDepartment} ${item.programOrProject} ${item.classification} ${item.fundingStage}`
        .toLowerCase()
        .includes(deferredQuery);
    return matchesFy && matchesScope && matchesQuery;
  });

  const formatMoney = (value: number | null) =>
    value === null
      ? "See linked source document"
      : new Intl.NumberFormat("en-PH", {
          style: "currency",
          currency: "PHP",
          minimumFractionDigits: 2,
        }).format(value);

  return (
    <>
      <PageHero
        eyebrow="Government budget transparency · Malaybalay City & BetterGov.PH reference"
        title="Understand where public funds come from and which programs receive funding."
        description="Explore verified Malaybalay City Government operating expenditures, 20% NTA Barangay Development Projects, civil-works allocations, and national FY 2027 HGAB (HB 10858) comparisons from BetterGov.PH."
        compact
      />
      <section className="section container budget-transparency-page">
        <nav className="procurement-page-nav" aria-label="Transparency and budget sections">
          <NavLink to="/transparency" end>Full Disclosure Catalog</NavLink>
          <NavLink to="/budget">Budget Transparency Hub</NavLink>
        </nav>

        <div className="data-notice budget-scope-notice">
          <CircleAlert aria-hidden="true" />
          <div>
            <strong>
              Fiscal year &amp; jurisdiction separation (Local City Budget vs. National HGAB 2027)
            </strong>
            <p>
              BetterMC strictly separates (1) <strong>Reported Actuals</strong>{" "}
              from the City of Malaybalay&apos;s 2025 Q2 Statement of Receipts and
              Expenditures, (2) <strong>Enacted / Active 2026 Local Allocations</strong>{" "}
              (such as the ₱46.0M 20% NTA Barangay Development Fund across 46
              barangays), (3) the <strong>Proposed FY 2027 City Budget</strong>{" "}
              currently in Sangguniang Panlungsod committee hearings, and (4)
              <strong> National Government FY 2027 HGAB (House Bill No. 10858)</strong>{" "}
              allocations tracked by{" "}
              <a
                href={BETTERGOV_HGAB_2027_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                BetterGov.PH Budget (hgab/2027/overview)<ExternalLink aria-hidden="true" />
              </a>
              . National line items are never presented as local City Hall appropriations.
            </p>
          </div>
        </div>

        <div className="budget-kpi-grid">
          <article className="budget-kpi-card">
            <span className="eyebrow">FY 2025 Q2 · Local Reported Actual</span>
            <strong>₱1,379,878,253.26</strong>
            <p>
              Current operating income reported in the 2025 Q2 Statement of
              Receipts and Expenditures (IRA/NTA: ₱1.188B; Local Taxes &amp;
              Enterprises: ₱191.37M).
            </p>
          </article>
          <article className="budget-kpi-card">
            <span className="eyebrow">FY 2025 Q2 · Local Operating Spending</span>
            <strong>₱744,884,067.15</strong>
            <p>
              Current operating expenditures across General Public Services
              (₱502.33M), Social Services (₱110.59M), Economic Services
              (₱87.15M), Health (₱32.94M), and Education (₱6.87M).
            </p>
          </article>
          <article className="budget-kpi-card">
            <span className="eyebrow">FY 2026 · 20% NTA Barangay Fund</span>
            <strong>₱46,000,000.00</strong>
            <p>
              Published in 2026 Q1 FDP Form 7: ₱1,000,000.00 allocated to each
              of Malaybalay City&apos;s 46 barangays for local development projects.
            </p>
          </article>
          <article className="budget-kpi-card">
            <span className="eyebrow">FY 2027 · BetterGov.PH HGAB Reference</span>
            <strong>HB 10858 vs. NEP</strong>
            <p>
              Independent national budget tracking for DPWH Bukidnon 2nd DEO
              infrastructure (including Brgy. 6 MPB ₱35.0M) and Bukidnon State
              University.
            </p>
          </article>
        </div>

        <div className="budget-visual-section">
          <SectionHeading
            eyebrow="Interactive sectoral breakdown · 2025 Q2 SRE"
            title="Malaybalay City Government operating income, sectoral expenditures, and cash position"
          >
            Select any income source or expenditure service area below to
            inspect its exact percentage share and verify the figure in the
            published PDF statement.
          </SectionHeading>
          <FinancialBreakdown />
        </div>

        <div className="budget-explorer-section" id="budget-allocations-explorer">
          <SectionHeading
            eyebrow="Programs, projects, and budget classifications"
            title="Explore funded sectors, departments, and infrastructure allocations"
          >
            Filter by fiscal year or government scope to compare local LGU
            Malaybalay records against national FY 2027 HGAB references.
          </SectionHeading>

          <div className="toolbar budget-explorer-toolbar">
            <label>
              <span>Search sector, department, or project</span>
              <div className="input-wrap">
                <Search aria-hidden="true" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search e.g. Health, Engineering, NTA, HGAB, Barangay 6"
                />
              </div>
            </label>
            <label>
              <span>Fiscal year</span>
              <select
                value={fiscalYearFilter}
                onChange={(event) =>
                  setFiscalYearFilter(
                    event.target.value as "All" | BudgetAllocationItem["fiscalYear"],
                  )
                }
              >
                <option value="All">All Fiscal Years (2025–2027)</option>
                <option value="FY 2025 (Reported Actuals)">
                  FY 2025 (Reported Actuals)
                </option>
                <option value="FY 2026 (Approved / Active)">
                  FY 2026 (Approved / Active)
                </option>
                <option value="FY 2027 (Proposed / HGAB Reference)">
                  FY 2027 (Proposed / HGAB Reference)
                </option>
              </select>
            </label>
            <label>
              <span>Government scope</span>
              <select
                value={scopeFilter}
                onChange={(event) =>
                  setScopeFilter(
                    event.target.value as "All" | BudgetAllocationItem["scope"],
                  )
                }
              >
                <option value="All">All Scopes (Local LGU &amp; National HGAB)</option>
                <option value="Malaybalay City Government (Local LGU)">
                  Malaybalay City Government (Local LGU)
                </option>
                <option value="National Government (BetterGov.PH HGAB / DPWH / SUC)">
                  National Government (BetterGov.PH HGAB / DPWH / SUC)
                </option>
              </select>
            </label>
          </div>

          <div className="results-summary">
            <strong>{filteredAllocations.length} budget &amp; program entries</strong>
            <span>Reviewed {PUBLIC_INFO_REVIEWED_ON}</span>
          </div>

          <div className="bac-entries-table-wrap">
            <table className="bac-entries-table budget-allocations-table">
              <colgroup>
                <col className="budget-col-year" />
                <col className="budget-col-scope" />
                <col className="budget-col-sector" />
                <col className="budget-col-program" />
                <col className="budget-col-amount" />
                <col className="budget-col-source" />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">Fiscal Year &amp; Stage</th>
                  <th scope="col">Scope &amp; Classification</th>
                  <th scope="col">Sector / Department</th>
                  <th scope="col">Program, Project, or Activity</th>
                  <th scope="col">Amount &amp; Context</th>
                  <th scope="col">Source Reference</th>
                </tr>
              </thead>
              <tbody>
                {filteredAllocations.map((item) => (
                  <tr key={item.id}>
                    <td data-label="Fiscal Year & Stage" className="budget-year-cell">
                      <strong>{item.fiscalYear}</strong>
                      <small>{item.fundingStage}</small>
                    </td>
                    <td data-label="Scope & Classification" className="budget-scope-cell">
                      <span
                        className={`budget-scope-badge ${
                          item.scope.startsWith("Malaybalay")
                            ? "is-local"
                            : "is-national"
                        }`}
                      >
                        {item.scope.startsWith("Malaybalay")
                          ? "Local LGU Malaybalay"
                          : "National HGAB / Agency"}
                      </span>
                      <small>{item.classification}</small>
                    </td>
                    <td data-label="Sector / Department">
                      <strong>{item.sectorOrDepartment}</strong>
                    </td>
                    <td data-label="Program, Project, or Activity">{item.programOrProject}</td>
                    <td data-label="Amount & Context" className="budget-amount-cell">
                      <strong>{formatMoney(item.amount)}</strong>
                      <small>{item.amountNote}</small>
                    </td>
                    <td data-label="Source Reference" className="budget-source-cell">
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="table-source-link"
                      >
                        {item.sourceLabel}<ExternalLink aria-hidden="true" />
                      </a>
                    </td>
                  </tr>
                ))}
                {filteredAllocations.length === 0 && (
                  <tr className="table-empty-row">
                    <td colSpan={6} className="table-empty-state">
                      No budget or allocation entries match the selected filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <DpwhInfrastructureLedger />
      </section>
    </>
  );
}

function TransparencyPage() {
  const [params, setParams] = useSearchParams();
  const year = Number(params.get("year") ?? 2026);
  const quarter = params.get("quarter") ?? "All";
  const category = params.get("category") ?? "All";
  const [query, setQuery] = useState("");
  const [activeRecordPopout, setActiveRecordPopout] =
    useState<Disclosure | null>(null);
  const deferredQuery = useDeferredValue(query);
  const rows = disclosures.filter(
    (item) =>
      item.year === year &&
      (quarter === "All" || item.quarter === quarter) &&
      (category === "All" || item.category === category) &&
      item.title.toLowerCase().includes(deferredQuery.toLowerCase()),
  );
  useEffect(() => {
    if (!activeRecordPopout) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActiveRecordPopout(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeRecordPopout]);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next);
  };
  return (
    <>
      <PageHero
        eyebrow="Transparency center"
        title="Public records, with their context intact."
        description="Browse the City Government’s Full Disclosure listings. Availability here means a record was listed by the official source; it is not a legal-compliance rating."
      />
      <section className="section container transparency-hub-page">
        <nav className="procurement-page-nav" aria-label="Transparency and budget sections">
          <NavLink to="/transparency" end>Full Disclosure Catalog</NavLink>
          <NavLink to="/budget">Budget Transparency Hub</NavLink>
        </nav>
        <section className="sk-disclosure-register" aria-labelledby="sk-disclosure-heading">
          <SectionHeading
            eyebrow="Sangguniang Kabataan · all 46 barangays"
            title="SK budget and financial disclosure register"
            id="sk-disclosure-heading"
          >
            A citywide index for approved SK budgets, supplemental budgets, youth plans, and quarterly financial reports. Each record must link to its source document; BetterMC does not estimate missing amounts.
          </SectionHeading>
          <article className="sk-ordinance-record">
            <div>
              <span>Official city ordinance · 2026</span>
              <h3>Ordinance No. 1118 — Annual SK Functionality Audit</h3>
              <p>Institutionalizes the annual SK Functionality Audit in Malaybalay and sets audit mechanisms, criteria, incentives, and funding. The ordinance is already cataloged in BetterMC’s legislation and city-government records.</p>
            </div>
            <div className="sk-ordinance-actions">
              <Link to="/legislation/ordinance-no-1118-series-of-2026">Read BetterMC record <ArrowRight aria-hidden="true" /></Link>
              <a href="https://drive.google.com/file/d/1zJ9EWLIgeAXmCJa88TAd2ni7R8epliHH/view?usp=sharing" target="_blank" rel="noreferrer">Open ordinance PDF <ExternalLink aria-hidden="true" /></a>
            </div>
          </article>
          <div className="data-notice">
            <CircleAlert aria-hidden="true" />
            <div>
              <strong>What is verified, and what is still missing</strong>
              <p>
                Ordinance 1118 is published and linked above. The City Full Disclosure catalog checked lists citywide budget and financial records, but does not identify individual SK budgets for each barangay. We have not verified the 2025 or 2026 SK amounts, supplemental budgets, or quarterly SK statements from a source file for each barangay. “Not found here” describes this search only; it is not evidence that an SK failed to prepare, submit, or post a record.
              </p>
              <div className="sk-register-sources">
                <a href="https://sakata.malaybalaycity.gov.ph/full-disclosure/" target="_blank" rel="noreferrer">City Full Disclosure Portal <ExternalLink aria-hidden="true" /></a>
                <a href="https://www.dbm.gov.ph/wp-content/uploads/Issuances/2025/Joint-Memorandum-Circular/DBM-DILG-NYC-JOINT-MEMORANDUM-CIRCULAR-%28JMC%29-NO.-1-DATED-MAY-23-2025.pdf" target="_blank" rel="noreferrer">2025 DBM–DILG–NYC SK budget circular <ExternalLink aria-hidden="true" /></a>
                <a href="https://sakata.malaybalaycity.gov.ph/ordinance-no-1118-series-of-2026/" target="_blank" rel="noreferrer">City announcement and source page <ExternalLink aria-hidden="true" /></a>
              </div>
            </div>
          </div>
          <div className="sk-register-contact">
            <strong>Request or submit source documents</strong>
            <span>City Budget Office · Local 112 · <a href="mailto:cbomlybly@gmail.com">cbomlybly@gmail.com</a></span>
            <a href="https://sakata.malaybalaycity.gov.ph/contact-us/" target="_blank" rel="noreferrer">Verify current contact details <ExternalLink aria-hidden="true" /></a>
          </div>
          <div className="sk-register-table-wrap">
            <table className="sk-register-table" aria-label="SK budget and financial disclosure register">
              <thead><tr><th scope="col">Barangay</th><th scope="col">Approved SK budget</th><th scope="col">Supplemental budget</th><th scope="col">Quarterly financial reports</th><th scope="col">Source / status</th></tr></thead>
              <tbody>
                {barangayMicrosites.map((item) => (
                  <tr key={item.code}>
                    <th scope="row"><Link to={`/barangays/${item.slug}`}>{item.name}</Link></th>
                    <td data-label="Approved SK budget">Not yet verified here</td>
                    <td data-label="Supplemental budget">Not yet verified here</td>
                    <td data-label="Quarterly financial reports">Not yet verified here</td>
                    <td data-label="Source / status"><a href={item.subdomainUrl} target="_blank" rel="noreferrer">Barangay public-information page <ExternalLink aria-hidden="true" /></a></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="sk-register-note">Register checked December 5, 2026. The public record is incomplete in BetterMC until source documents are located or provided. A figure or report will be shown only after its fiscal year, barangay, document type, approval or reporting status, and original source are verified. No budget amount is inferred from the general rule that 10% of the barangay general fund is set aside for SK.</p>
        </section>
        <div className="data-notice">
          <CircleAlert />
          <div>
            <strong>What this catalog can and cannot tell you</strong>
            <p>
              BetterMC links to the official disclosure source. It does not
              infer that an appropriation was spent, or that an unlisted record
              proves noncompliance.
            </p>
          </div>
        </div>
        <div id="full-disclosure-catalog" className="disclosure-catalog-section">
          <SectionHeading
            eyebrow="Full Disclosure Catalog"
            title="City Government public disclosure listings"
          >
            Browse FY 2022–2026 postings across budget, procurement, financial,
            utilization, staffing, and GAD records.
          </SectionHeading>
          <div className="toolbar">
            <label>
              <span>Search records</span>
              <div className="input-wrap">
                <Search />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search document titles"
                />
              </div>
            </label>
            <label>
              <span>Fiscal year</span>
              <select
                value={year}
                onChange={(event) => updateParam("year", event.target.value)}
              >
                {[2026, 2025, 2024, 2023, 2022].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            <label>
              <span>Quarter</span>
              <select
                value={quarter}
                onChange={(event) => updateParam("quarter", event.target.value)}
              >
                {["All", "Annual", "Q1", "Q2", "Q3", "Q4"].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            <label>
              <span>Category</span>
              <select
                value={category}
                onChange={(event) => updateParam("category", event.target.value)}
              >
                {[
                  "All",
                  "Budget",
                  "Procurement",
                  "Financial",
                  "Utilization",
                  "Staffing",
                  "GAD",
                ].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="results-summary">
            <strong>{rows.length} records</strong>
            <span>Source checked {VERIFIED_ON}</span>
          </div>
          <div className="records-list">
            {rows.length === 0 ? (
              <article className="record-empty-state">
                <strong>No disclosure records match your current filter.</strong>
                <p>
                  Try clearing the search query or selecting another Fiscal Year,
                  Quarter, or Category.
                </p>
              </article>
            ) : (
              rows.map((record) => (
                <article
                  key={`${record.year}-${record.quarter}-${record.title}`}
                  className="is-interactive-card"
                  onClick={() => setActiveRecordPopout(record)}
                >
                  <div className="record-icon" aria-hidden="true">
                    <DisclosureCategoryIcon category={record.category} />
                  </div>
                  <div className="record-main">
                    <div className="record-meta">
                      <span>{record.category}</span>
                      <span>{record.year}</span>
                      <span>{record.quarter}</span>
                    </div>
                    <h2>{record.title}</h2>
                    <p
                      className={
                        record.status.startsWith("Not")
                          ? "unavailable"
                          : "available"
                      }
                    >
                      {record.status.startsWith("Not") ? (
                        <CircleAlert />
                      ) : (
                        <Check />
                      )}
                      {record.status}
                    </p>
                  </div>
                  <Link
                    className="record-link"
                    to={`/transparency/${record.year}/${record.quarter.toLowerCase()}/${disclosureSlug(record.title)}`}
                    aria-label={`View context for ${record.title}`}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      setActiveRecordPopout(record);
                    }}
                  >
                    View record details <ArrowRight />
                  </Link>
                </article>
              ))
            )}
          </div>
        </div>
        <aside
          className="source-review-callout"
          aria-label="Source review and citation"
        >
          <div>
            <ShieldCheck aria-hidden="true" />
            <span>
              <strong>Source review and citation</strong>
              <p>
                The City Government’s Full Disclosure catalog was rechecked on{" "}
                {VERIFIED_ON}. “Source listed” means the title appears in that
                official catalog; it does not certify a payment, delivery,
                completion, or legal-compliance outcome.
              </p>
            </span>
          </div>
          <a
            href="https://sakata.malaybalaycity.gov.ph/full-disclosure/"
            target="_blank"
            rel="noreferrer"
          >
            Open official catalog <ExternalLink aria-hidden="true" />
          </a>
        </aside>
        <div className="procurement-sources">
          <SectionHeading
            eyebrow="Procurement records"
            title="Award notices and bidding opportunities, kept distinct"
          >
            The BAC pages below organize public procurement records by type. An
            invitation to bid is not an award, and an award notice does not by
            itself establish payment, delivery, or project completion.
          </SectionHeading>
          <div className="procurement-grid">
            {procurementSources.map((source) => (
              <Link
                key={source.title}
                to={source.path}
              >
                <span>{source.kind}</span>
                <h2>{source.title}</h2>
                <p>{source.description}</p>
                <small>{source.coverage}</small>
                <strong>
                  Browse BetterMC records <ArrowRight aria-hidden="true" />
                </strong>
              </Link>
            ))}
          </div>
          <p className="procurement-review">
            <ShieldCheck aria-hidden="true" /> Pages reviewed {VERIFIED_ON}. The
            general hub and SVP page currently mix bidding opportunities with
            other records; BetterMC does not relabel them as awarded projects.
          </p>
        </div>
        <DpwhInfrastructureLedger />
        {activeRecordPopout && (
          <div
            className="barangay-popout-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={`${activeRecordPopout.title} disclosure popout`}
            onClick={() => setActiveRecordPopout(null)}
          >
            <div
              className="barangay-popout-modal transparency-popout-modal"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="barangay-popout-header">
                <div className="barangay-popout-brand">
                  <span className="barangay-icon-tile">
                    <DisclosureCategoryIcon
                      category={activeRecordPopout.category}
                    />
                  </span>
                  <div>
                    <span className="eyebrow">
                      {activeRecordPopout.category} Disclosure ·{" "}
                      {activeRecordPopout.year} {activeRecordPopout.quarter}
                    </span>
                    <h3>{activeRecordPopout.title}</h3>
                  </div>
                </div>
                <button
                  type="button"
                  className="barangay-popout-close"
                  aria-label="Close record popout"
                  onClick={() => setActiveRecordPopout(null)}
                >
                  <X aria-hidden="true" />
                </button>
              </div>
              <div className="barangay-popout-body">
                <div className="popout-table-wrap">
                  <table className="popout-structured-table">
                    <tbody>
                      <tr>
                        <th scope="row">Document Title</th>
                        <td>
                          <strong>{activeRecordPopout.title}</strong>
                        </td>
                      </tr>
                      <tr>
                        <th scope="row">Disclosure Category</th>
                        <td>{activeRecordPopout.category}</td>
                      </tr>
                      <tr>
                        <th scope="row">Fiscal Year & Reporting Period</th>
                        <td>
                          FY {activeRecordPopout.year} ·{" "}
                          {activeRecordPopout.quarter}
                        </td>
                      </tr>
                      <tr>
                        <th scope="row">Catalog Availability Status</th>
                        <td>{activeRecordPopout.status}</td>
                      </tr>
                      <tr>
                        <th scope="row">Analytical & Reporting Context</th>
                        <td>
                          {disclosureContext[activeRecordPopout.category]}
                        </td>
                      </tr>
                      <tr>
                        <th scope="row">Official Catalog Publisher</th>
                        <td>{activeRecordPopout.source.label}</td>
                      </tr>
                      <tr>
                        <th scope="row">Source Review Date</th>
                        <td>{activeRecordPopout.source.verifiedOn}</td>
                      </tr>
                      <tr>
                        <th scope="row">Primary & Backup Source References</th>
                        <td>
                          <div className="popout-table-links">
                            <a
                              href={
                                activeRecordPopout.downloadUrl ??
                                activeRecordPopout.source.url
                              }
                              target="_blank"
                              rel="noreferrer"
                            >
                              {activeRecordPopout.downloadUrl
                                ? "Open Official Published PDF"
                                : "Open Official Full Disclosure Catalog"}{" "}
                              <ExternalLink aria-hidden="true" />
                            </a>
                            <a
                              href="https://sakata.malaybalaycity.gov.ph/full-disclosure/"
                              target="_blank"
                              rel="noreferrer"
                            >
                              City Government of Malaybalay Full Disclosure
                              Portal <ExternalLink aria-hidden="true" />
                            </a>
                            <a
                              href="https://fdpp.dilg.gov.ph/"
                              target="_blank"
                              rel="noreferrer"
                            >
                              DILG Full Disclosure Policy Portal (FDPP){" "}
                              <ExternalLink aria-hidden="true" />
                            </a>
                            <a
                              href="https://www.coa.gov.ph/reports/annual-audit-reports/aar-local-government-units/"
                              target="_blank"
                              rel="noreferrer"
                            >
                              Commission on Audit (COA) LGU Audit Archive{" "}
                              <ExternalLink aria-hidden="true" />
                            </a>
                          </div>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div className="noah-popout-actions">
                  <a
                    className="button primary"
                    href={
                      activeRecordPopout.downloadUrl ??
                      activeRecordPopout.source.url
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    {activeRecordPopout.downloadUrl
                      ? "Open official PDF"
                      : "Open official catalog"}{" "}
                    <ExternalLink aria-hidden="true" />
                  </a>
                  <Link
                    className="button secondary"
                    to={`/transparency/${activeRecordPopout.year}/${activeRecordPopout.quarter.toLowerCase()}/${disclosureSlug(activeRecordPopout.title)}`}
                    onClick={() => setActiveRecordPopout(null)}
                  >
                    Open standalone record page{" "}
                    <ArrowRight aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
        <SourceNote
          url="https://sakata.malaybalaycity.gov.ph/full-disclosure/"
          label="Malaybalay City Full Disclosure"
        />
      </section>
    </>
  );
}

const disclosureContext: Record<Disclosure["category"], string> = {
  Budget:
    "Budget records describe authorized financial plans. An appropriation is not, by itself, proof that the full amount was spent.",
  Procurement:
    "Procurement records can represent plans, invitations, bid results, or awards. Each stage has a different meaning and should not be treated as proof of payment or completion.",
  Financial:
    "Financial statements report specific accounting periods and measures. Compare like-for-like periods and use the document’s own definitions.",
  Utilization:
    "Utilization reports describe reported fund use for a stated period. They do not automatically establish physical project completion.",
  Staffing:
    "Staffing records describe the published manpower complement for a reporting period and may not represent real-time personnel status.",
  GAD:
    "Gender and Development records should be read with their stated plan, budget, accomplishment, and reporting period.",
};

function DisclosureDetailPage() {
  const { year: yearParam, quarter: quarterParam, slug } = useParams();
  const record = disclosures.find(
    (item) =>
      item.year === Number(yearParam) &&
      item.quarter.toLowerCase() === quarterParam?.toLowerCase() &&
      disclosureSlug(item.title) === slug,
  );

  if (!record) return <NotFoundPage />;

  return (
    <>
      <PageHero
        eyebrow={`${record.category} disclosure · ${record.year} ${record.quarter}`}
        title={record.title}
        description={disclosureContext[record.category]}
        compact
      />
      <section className="section container disclosure-detail-page">
        <div className="disclosure-detail-layout">
          <article className="disclosure-context-card">
            <span className="service-category-icon">
              <FileText aria-hidden="true" />
            </span>
            <div className="record-meta">
              <span>{record.category}</span>
              <span>{record.year}</span>
              <span>{record.quarter}</span>
            </div>
            <h2>Record availability</h2>
            <p className={record.status.startsWith("Not") ? "unavailable" : "available"}>
              {record.status.startsWith("Not") ? (
                <CircleAlert aria-hidden="true" />
              ) : (
                <Check aria-hidden="true" />
              )}
              {record.status}
            </p>
            <p>{disclosureContext[record.category]}</p>
            <dl>
              <div>
                <dt>Official catalog</dt>
                <dd>{record.source.label}</dd>
              </div>
              <div>
                <dt>Source review date</dt>
                <dd>{record.source.verifiedOn}</dd>
              </div>
            </dl>
          </article>
          <aside className="disclosure-action-card">
            <ShieldCheck aria-hidden="true" />
            <h2>Verify the original record</h2>
            <p>
              BetterMC provides context and a stable local page. The official
              file or catalog remains the authoritative publication.
            </p>
            <a
              className="button primary"
              href={record.downloadUrl ?? record.source.url}
              target="_blank"
              rel="noreferrer"
            >
              {record.downloadUrl ? "Open official PDF" : "Open official catalog"}
              <ExternalLink />
            </a>
            <Link className="button secondary" to={`/transparency?year=${record.year}&quarter=${record.quarter}`}>
              Return to disclosure records
            </Link>
          </aside>
        </div>
      </section>
    </>
  );
}

type LegislationFilter = "All" | CivicRecord["kind"];

const officialLegislationSlug = (name: string) =>
  name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const PARTNERSHIP_CATEGORY_ORDER = [
  "Health & Medical Partnerships",
  "Social Welfare Partnerships",
  "Institutional & Research Partnerships",
] as const;

function OfficialRecordCard({ record }: { record: OfficialRecord }) {
  const kindLabel =
    record.kind === "Partnership / MOA"
      ? record.kind
      : record.category
        ? `${record.kind} · ${record.category}`
        : record.kind;
  const description = record.summary
    ? `${record.summary}${record.status ? ` ${record.status}` : ""}`
    : `${record.attribution} ${record.status}`;

  return (
    <li>
      <a href={record.source.url} target="_blank" rel="noreferrer">
        <span>
          <strong>
            <span className="official-record-kind">{kindLabel}</span>
            {record.number}
          </strong>
          <span>{record.title}</span>
          {record.partner && <small>Partner: {record.partner}</small>}
          <small>{description}</small>
          <small>
            {record.source.label} · Reported {record.date} · Reviewed{" "}
            {record.source.verifiedOn}
          </small>
        </span>
        <ExternalLink aria-hidden="true" />
      </a>
    </li>
  );
}

function OfficialRecordGroups({
  official,
  includeOfficeRecords = true,
}: {
  official: Official;
  includeOfficeRecords?: boolean;
}) {
  const officeRecords =
    includeOfficeRecords && official.role === "City Mayor"
      ? civicRecords.filter((record) => record.attributionLevel === "office")
      : [];
  const individualRecords = officialRecords.filter(
    (record) => record.officialName === official.name,
  );
  const ordinances = individualRecords.filter(
    (record) => record.kind === "Ordinance",
  );
  const resolutions = individualRecords.filter(
    (record) => record.kind === "Resolution",
  );
  const houseBills = individualRecords.filter(
    (record) => record.kind === "House bill",
  );
  const partnerships = individualRecords.filter(
    (record) => record.kind === "Partnership / MOA",
  );
  const partnershipGroups = PARTNERSHIP_CATEGORY_ORDER.map((category) => ({
    category,
    items: partnerships.filter((record) => record.category === category),
  })).filter((group) => group.items.length > 0);

  const attributionNote =
    official.group === "National legislative"
      ? "Only bills and MOUs that name this district representative appear here."
      : official.group === "Executive"
        ? "Office-issued executive orders are listed separately from personally authored or signed records."
        : official.group === "Sectoral"
          ? "Sectoral officials are shown only when a public source names them as an author, sponsor, or signatory."
          : "City ordinances are enacted by the Sangguniang Panlungsod as a body. This profile lists only measures that name this councilor as an author or sponsor; it does not treat a collective vote as an individual accomplishment.";

  return (
    <div className="official-record-groups">
      <p className="official-record-intro">{attributionNote}</p>
      {houseBills.length > 0 && (
        <section>
          <h4>Records naming this official · {houseBills.length}</h4>
          <ul className="popout-measures-list">
            {houseBills.map((record) => (
              <OfficialRecordCard
                key={`${record.number}-${record.kind}-${record.title}`}
                record={record}
              />
            ))}
          </ul>
        </section>
      )}
      {ordinances.length > 0 && (
        <section>
          <h4>Ordinances · {ordinances.length}</h4>
          <ul className="popout-measures-list">
            {ordinances.map((record) => (
              <OfficialRecordCard
                key={`${record.number}-${record.kind}-${record.title}`}
                record={record}
              />
            ))}
          </ul>
        </section>
      )}
      {resolutions.length > 0 && (
        <section>
          <h4>Resolutions · {resolutions.length}</h4>
          <ul className="popout-measures-list">
            {resolutions.map((record) => (
              <OfficialRecordCard
                key={`${record.number}-${record.kind}-${record.title}`}
                record={record}
              />
            ))}
          </ul>
        </section>
      )}
      {partnershipGroups.length > 0 && (
        <section>
          <h4>Partnerships &amp; MOAs · {partnerships.length} agreements</h4>
          <p className="official-record-intro">
            Nine formal partnerships approved in 2025, spanning health delivery,
            child &amp; family welfare, and applied research. Resolution No.
            0041 (Mental Health Act) also underpins mental-health service
            partnerships in this category.
          </p>
          {partnershipGroups.map(({ category, items }) => (
            <section key={category}>
              <h4>
                {category} · {items.length}{" "}
                {items.length === 1 ? "agreement" : "agreements"}
              </h4>
              <ul className="popout-measures-list">
                {items.map((record) => (
                  <OfficialRecordCard
                    key={`${record.number}-${record.kind}-${record.title}`}
                    record={record}
                  />
                ))}
              </ul>
            </section>
          ))}
        </section>
      )}
      {officeRecords.length > 0 && (
        <section>
          <h4>City Mayor’s Office issuances · {officeRecords.length}</h4>
          <ul className="popout-measures-list">
            {officeRecords.map((record) => (
              <li key={record.number}>
                <a href={record.source.url} target="_blank" rel="noreferrer">
                  <span>
                    <strong>
                      <span className="official-record-kind">Executive order</span>
                      {record.number}
                    </strong>
                    <span>{record.title}</span>
                    <small>
                      Issued by the Office of the City Mayor; shown as an office
                      record.
                    </small>
                  </span>
                  <ExternalLink aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      {individualRecords.length === 0 && officeRecords.length === 0 && (
        <p className="popout-measures-note">
          No individually attributed records found in the sources reviewed.
        </p>
      )}
    </div>
  );
}

function LegislativeOfficialPage() {
  const { slug } = useParams<{ slug: string }>();
  const official = officials.find(
    (person) => officialLegislationSlug(person.name) === slug,
  );
  if (!official) return <NotFoundPage />;
  const portrait = officialPortraits[official.name];
  return (
    <>
      <PageHero
        eyebrow="Government directory"
        title={official.name}
        description={official.role}
        compact
      >
        <Link className="page-hero-backlink" to="/legislation">
          Return to legislative records <ArrowRight aria-hidden="true" />
        </Link>
      </PageHero>
      <section className="section container civic-detail-layout">
        <article className="civic-detail-main">
          <section className="education-profile-intro">
            <span className="eyebrow">Public profile</span>
            <h2>Government service</h2>
            <p>
              {official.name} is listed as {official.role.toLowerCase()} in
              the BetterMC government directory. The linked public source
              provides the position and available office information.
            </p>
          </section>
          <dl className="legislation-detail-facts">
            <div><dt>Position</dt><dd>{official.role}</dd></div>
            <div><dt>Office</dt><dd>{official.office.name}</dd></div>
            <div>
              <dt>Official Facebook page</dt>
              <dd>
                {official.facebookUrl ? (
                  <a
                    href={official.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="official-fb-inline-link"
                  >
                    <FacebookIcon size={15} />
                    <span>{official.facebookLabel ?? official.name}</span>
                    <ExternalLink aria-hidden="true" />
                  </a>
                ) : (
                  "Communicates through the Office of the Sangguniang Panlungsod"
                )}
              </dd>
            </div>
            <div>
              <dt>Legislative term</dt>
              <dd>Not established from the reviewed profile source</dd>
            </div>
          </dl>
          <section className="education-profile-section">
            <span className="eyebrow">Legislative research</span>
            <h2>City measure attribution</h2>
            <OfficialRecordGroups official={official} />
          </section>
        </article>
        <aside className="legislation-source-card">
          {portrait && (
            <img
              className="legislative-official-portrait"
              src={portrait.src}
              alt={`Portrait of ${official.name}`}
              loading="lazy"
              decoding="async"
            />
          )}
          <span className="eyebrow">Source ledger</span>
          <h2>Review the public listing</h2>
          <a
            className="button primary"
            href={official.source.url}
            target="_blank"
            rel="noreferrer"
          >
            Open official profile <ExternalLink aria-hidden="true" />
          </a>
          {official.facebookUrl && (
            <div className="detail-source-list">
              <a
                className="detail-source-link official-fb-inline-link"
                href={official.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <FacebookIcon size={15} />
                <span>{official.facebookLabel ?? "Official Facebook page"}</span>
                <ExternalLink aria-hidden="true" />
              </a>
            </div>
          )}
          <p className="source-availability-note">
            {official.source.label} · reviewed {official.source.verifiedOn}
          </p>
        </aside>
      </section>
    </>
  );
}

function educationSummary(item: EducationInstitution) {
  if (item.description) return item.description;
  const location = item.barangay ? (item.barangay.toLowerCase().startsWith("barangay ") ? item.barangay : `Barangay ${item.barangay}`) : item.address.startsWith("Address not published") ? "Malaybalay City" : item.address;
  const levelList = item.levels.map((entry) => entry.toLowerCase()).join(", ");
  return `${item.type} institution in ${location} offering ${levelList}.`;
}

function educationCardDistrict(item: EducationInstitution): string | undefined {
  if (!item.district) return undefined;
  return item.district
    .replace("Main Campus (Poblacion, Brgy. 3) · Lab Schools under Malaybalay City District I", "Main Campus (Brgy. 3)")
    .replace("Malaybalay City ", "");
}

function educationCardContact(item: EducationInstitution): string {
  if (item.leadership) {
    const primaryLeader = item.leadership.split(" · ")[0].trim();
    const directContact = item.contacts?.find((entry) => !entry.startsWith("http"));
    if (primaryLeader.startsWith("BukSU College of Education")) {
      return directContact
        ? `BukSU College of Education · ${directContact}`
        : "BukSU College of Education · Dr. Joy M. Mirasol";
    }
    return directContact ? `${primaryLeader} · ${directContact}` : primaryLeader;
  }
  const raw = item.contactPerson ?? "";
  if (raw.startsWith("Campus School Head (campus walk-in)")) {
    return "Campus School Head · DepEd Malaybalay (0907-688-9009)";
  }
  if (raw.startsWith("School Principal or Registrar at the campus")) {
    return "School Principal / Registrar · DepEd Malaybalay (0907-688-9009)";
  }
  return raw || "School Head / DepEd Malaybalay Division (0907-688-9009)";
}

function SchoolLogo({ item }: { item: EducationInstitution }) {
  if (item.logoUrl) {
    return <img className="education-school-logo" src={item.logoUrl} alt={`${item.name} logo`} loading="lazy" />;
  }
  return (
    <div className="education-school-logo education-school-logo-fallback" aria-label={`${item.name} logo unavailable`}>
      <GraduationCap aria-hidden="true" />
    </div>
  );
}

function EducationDirectoryPage() {
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());
  const type = params.get("type") ?? "all";
  const level = params.get("level") ?? "all";
  const barangay = params.get("barangay") ?? "all";
  const programme = params.get("programme") ?? "all";
  const sort = params.get("sort") ?? "name";
  const types = [...new Set(educationInstitutions.map((item) => item.type))] as InstitutionType[];
  const levels = [...new Set(educationInstitutions.flatMap((item) => item.levels))] as EducationLevel[];
  const programmes = [...new Set(educationInstitutions.flatMap((item) => item.programmes ?? []))].sort();
  const barangays = [...new Set(educationInstitutions.flatMap((item) => item.barangay ? [item.barangay] : []))].sort();
  const records = educationInstitutions.filter((item) => {
    const offeringText = (item.academicOfferings ?? []).flatMap((group) => [group.group, ...group.items]).join(" ");
    const matchesQuery = !deferredQuery || `${item.name} ${item.schoolId ?? ""} ${item.barangay ?? ""} ${item.address} ${item.district ?? ""} ${item.classification ?? ""} ${(item.programmes ?? []).join(" ")} ${offeringText}`.toLowerCase().includes(deferredQuery);
    return matchesQuery && (type === "all" || item.type === type) && (level === "all" || item.levels.includes(level as EducationLevel)) && (barangay === "all" || item.barangay === barangay) && (programme === "all" || item.programmes?.includes(programme));
  }).sort((left, right) => sort === "level" ? left.levels[0].localeCompare(right.levels[0]) || left.name.localeCompare(right.name) : left.name.localeCompare(right.name));
  const updateFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value === "all") next.delete(key); else next.set(key, value);
    setParams(next, { replace: true });
  };
  const clearFilters = () => { setQuery(""); setParams({}, { replace: true }); };
  const activeFilters = [type !== "all" ? type : null, level !== "all" ? level : null, barangay !== "all" ? barangay : null, programme !== "all" ? programme : null, query ? `“${query}”` : null].filter(Boolean);
  return <>
    <PageHero eyebrow="Education directory" title="Find schools and learning institutions." description="Search public, private, university, and technical schools in Malaybalay City. Open any school page for its enrollment count, location, grade levels, and who to contact." compact />
    <section className="section container civic-directory-page">
      <div className="civic-directory-toolbar">
        <label className="directory-search civic-directory-search"><span>Search</span><span className="directory-search-control"><Search aria-hidden="true" /><input value={query} onChange={(event) => { setQuery(event.target.value); const next = new URLSearchParams(params); if (event.target.value) next.set("q", event.target.value); else next.delete("q"); setParams(next, { replace: true }); }} placeholder="Search school name, ID, or address" /></span></label>
        <label>Institution type<select value={type} onChange={(event) => updateFilter("type", event.target.value)}><option value="all">All types</option>{types.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
        <label>Level<select value={level} onChange={(event) => updateFilter("level", event.target.value)}><option value="all">All levels</option>{levels.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
        <label>Barangay<select value={barangay} onChange={(event) => updateFilter("barangay", event.target.value)}><option value="all">All barangays</option>{barangays.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
        <label>Programme<select value={programme} onChange={(event) => updateFilter("programme", event.target.value)}><option value="all">All programmes</option>{programmes.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
        <label>Sort<select value={sort} onChange={(event) => updateFilter("sort", event.target.value)}><option value="name">A–Z</option><option value="level">Educational category</option></select></label>
      </div>
      <div className="results-summary"><strong>{records.length} matching institution{records.length === 1 ? "" : "s"}</strong><span>Last reviewed 22 November 2026</span>{activeFilters.length > 0 && <><span className="filter-summary">Filters: {activeFilters.join(" · ")}</span><button className="text-button" type="button" onClick={clearFilters}>Clear all</button></>}</div>
      <div className="civic-card-grid education-card-grid">
        {records.map((item) => {
          const cardDistrict = educationCardDistrict(item);
          return (
            <article className="civic-record-card education-directory-card" key={item.slug}>
              <header className="education-card-header">
                <SchoolLogo item={item} />
                <div className="education-card-heading">
                  <span className="education-card-submeta">
                    {item.type}{cardDistrict ? ` · ${cardDistrict}` : ""}
                  </span>
                  <h2>
                    <Link to={`/education/${item.slug}`}>{item.name}</Link>
                  </h2>
                </div>
              </header>
              <p className="education-card-intro">{educationSummary(item)}</p>
              <dl className="education-card-meta">
                <div><dt>Education offered</dt><dd>{item.levels.join(" · ")}</dd></div>
                <div><dt>Student population</dt><dd>{item.studentPopulation ?? "Confirm with campus / DepEd Division"}</dd></div>
                <div><dt>Location</dt><dd>{item.address}</dd></div>
                <div><dt>Who to reach out to</dt><dd>{educationCardContact(item)}</dd></div>
                <div><dt>School ID</dt><dd>{item.schoolId ?? (item.type === "Technical-vocational" ? "TESDA registry (see profile)" : "See school profile")}</dd></div>
              </dl>
              <div className="civic-card-actions">
                <Link to={`/education/${item.slug}`}>View school details <ArrowRight aria-hidden="true" /></Link>
                <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.transport.mapQuery)}`} target="_blank" rel="noreferrer">Directions <ExternalLink aria-hidden="true" /></a>
              </div>
            </article>
          );
        })}
      </div>
      {!records.length && <div className="empty-state" role="status"><Search aria-hidden="true" /><strong>No matching schools found</strong><p>Try searching another school name, ID, or barangay, or clear your current filters.</p><button className="button secondary" type="button" onClick={clearFilters}>Clear all filters</button></div>}
    </section>
  </>;
}

function EducationOfficesPage() {
  return <><PageHero eyebrow="Education administration" title="DepEd Schools Division Offices." description="Compare the DepEd Malaybalay City and DepEd Bukidnon divisions, including who leads each office, official contact details, and available public services." compact><Link className="page-hero-backlink" to="/education">Return to education directory <ArrowRight aria-hidden="true" /></Link></PageHero><section className="section container civic-card-grid">{educationOffices.map((office) => {
    const hasPublishedAddress = !office.address.startsWith("Address not published");
    return <article className="civic-record-card" key={office.slug}><div className="record-meta"><span>DepEd office</span><span>Source linked</span></div><h2>{office.name}</h2><p>{office.jurisdiction}</p><dl><div><dt>Address</dt><dd>{office.address}</dd></div><div><dt>Public contacts</dt><dd>{office.contacts.join(" · ")}</dd></div><div><dt>Published officials</dt><dd>{office.officials.map((official) => `${official.role}: ${official.name}`).join(" · ")}</dd></div></dl><h3>Available public information</h3><ul className="civic-steps">{office.services.map((service) => <li key={service}>{service}</li>)}</ul><div className="civic-card-actions"><a href={office.source.url} target="_blank" rel="noreferrer">Open official office source <ExternalLink aria-hidden="true" /></a>{hasPublishedAddress ? <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(office.address)}`} target="_blank" rel="noreferrer">Open map search <ExternalLink aria-hidden="true" /></a> : <span className="source-availability-note">Map awaiting a published office address</span>}</div></article>;
  })}</section></>;
}

function extractSchoolDialablePhone(contacts?: string[]): { display: string; href: string } | null {
  if (!contacts?.length) return null;
  for (const raw of contacts) {
    if (raw.startsWith("http") || raw.includes("@")) continue;
    const primarySegment = raw.split(/\s+to\s+|\/|;|·/i)[0]?.trim() ?? "";
    const digits = primarySegment.replace(/\D/g, "");
    if (digits.length >= 7 && digits.length <= 12) {
      const normalized = digits.startsWith("63") ? `+${digits}` : digits;
      return { display: primarySegment, href: `tel:${normalized}` };
    }
  }
  return null;
}

function EducationProfilePage({ slugOverride }: { slugOverride?: string } = {}) {
  const { slug } = useParams<{ slug: string }>();
  const item = resolveEducationInstitution(slugOverride ?? slug);
  if (!item) return <NotFoundPage />;
  const isHostSchoolSubdomain =
    typeof window !== "undefined" && Boolean(schoolSlugFromHostname(window.location.hostname, ""));
  const hasTeachers = item.teacherCount != null && item.teacherCount > 0;
  const hasClassrooms = item.classroomCount != null && item.classroomCount > 0;
  const staffingSummary = hasTeachers || hasClassrooms
    ? `${[hasTeachers ? `${item.teacherCount!.toLocaleString()} teachers` : null, hasClassrooms ? `${item.classroomCount!.toLocaleString()} classrooms` : null].filter(Boolean).join(" · ")} (SY 2024–25)`
    : null;
  const primaryChannelUrl = item.announcements.externalUrl ?? item.officialLinks?.[0]?.url;
  const primaryChannelLabel = item.announcements.externalUrl
    ? "Official Portal / Channel"
    : (item.officialLinks?.[0]?.label ?? "Official Website");
  const schoolPhone = extractSchoolDialablePhone(item.contacts);
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.transport.mapQuery)}`;
  const leadershipEntries = item.leadership
    ? item.leadership.split(" · ").map((entry) => {
        const colonIdx = entry.indexOf(":");
        if (colonIdx > 0 && colonIdx < 36) {
          return { role: entry.slice(0, colonIdx).trim(), name: entry.slice(colonIdx + 1).trim() };
        }
        return { role: "School Leadership", name: entry.trim() };
      })
    : [];

  return (
    <div className="school-landing-page">
      <section className="school-hero">
        <div className="school-hero-backdrop" aria-hidden="true" />
        <div className="container school-hero-content">
          <div className="school-brand-lockup">
            <div className={`school-logo-frame${item.logoUrl ? " has-logo" : ""}`}>
              {item.logoUrl ? (
                <img
                  className="education-school-logo"
                  src={item.logoUrl}
                  alt={`${item.name} logo`}
                  width="124"
                  height="124"
                  decoding="async"
                />
              ) : (
                <GraduationCap aria-hidden="true" />
              )}
            </div>
            {!isHostSchoolSubdomain ? (
              <div className="office-bettermc-mark">
                <img src="/bettermc1.png" alt="" aria-hidden="true" decoding="async" />
                <span>Independent profile by BetterMC</span>
              </div>
            ) : null}
          </div>

          <div className="school-hero-copy">
            {!isHostSchoolSubdomain ? (
              <nav className="microsite-home-nav" aria-label={`${item.name} portal`}>
                <Link className="microsite-home-button" to="/education">
                  <ArrowLeft aria-hidden="true" />
                  <span>Return to education directory</span>
                </Link>
              </nav>
            ) : null}

            <p className="school-hero-eyebrow">
              {item.type} · {item.levels.join(" · ")}
              {item.district ? ` · ${item.district}` : ""}
            </p>
            <h1>{item.name}</h1>
            <p className="school-hero-lead">{educationSummary(item)}</p>

            <div className="school-hero-actions" role="group" aria-label={`${item.name} quick actions`}>
              {primaryChannelUrl ? (
                <a
                  className="button hero-contrast-primary"
                  href={primaryChannelUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Globe aria-hidden="true" />
                  <span>{primaryChannelLabel}</span>
                </a>
              ) : (
                <a className="button hero-contrast-primary" href="#checklist">
                  <FileCheck2 aria-hidden="true" />
                  <span>Enrollment Checklist</span>
                </a>
              )}
              {item.academicOfferings?.length ? (
                <a className="button secondary" href="#programmes">
                  <BookOpen aria-hidden="true" />
                  <span>Academic Programmes</span>
                </a>
              ) : null}
              {schoolPhone ? (
                <a className="button secondary" href={schoolPhone.href}>
                  <Phone aria-hidden="true" />
                  <span>Call {schoolPhone.display}</span>
                </a>
              ) : null}
              <a className="button secondary" href={mapUrl} target="_blank" rel="noreferrer">
                <MapPin aria-hidden="true" />
                <span>Directions / Map</span>
              </a>
              {primaryChannelUrl ? (
                <a className="button secondary" href="#checklist">
                  <FileCheck2 aria-hidden="true" />
                  <span>Checklist</span>
                </a>
              ) : null}
            </div>
          </div>

          <dl className="school-hero-facts" aria-label="Verified school snapshot">
            <div>
              <dt>Student Population</dt>
              <dd>{item.studentPopulation ?? "Confirm with campus / DepEd"}</dd>
            </div>
            <div>
              <dt>{staffingSummary ? "Teachers & Classrooms" : "Education Offered"}</dt>
              <dd>{staffingSummary ?? item.levels.join(" · ")}</dd>
            </div>
            <div>
              <dt>Classification</dt>
              <dd>
                <strong>{item.classification ?? item.type}</strong>
                {staffingSummary ? <small>{item.levels.join(" · ")}</small> : null}
              </dd>
            </div>
            <div>
              <dt>
                {item.type === "State university" || item.type === "Technical-vocational"
                  ? "Campus & Oversight"
                  : "DepEd District & Location"}
              </dt>
              <dd>
                {item.district ?? item.type}
                {item.barangay ? <small>{item.barangay.toLowerCase().startsWith("barangay ") ? item.barangay : `Barangay ${item.barangay}`}</small> : null}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {!isHostSchoolSubdomain ? (
        <nav className="office-local-nav school-local-nav" aria-label={`${item.name} page sections`}>
          <div className="container">
            <a href="#overview">Overview</a>
            <a href="#facts">School Facts</a>
            {item.academicOfferings?.length ? <a href="#programmes">Programmes</a> : null}
            <a href="#channels">Channels &amp; Map</a>
            <a href="#checklist">Enrollment Checklist</a>
            <a href="#sources">Sources</a>
          </div>
        </nav>
      ) : null}

      <div className="section container school-content-sections">
        <section id="overview" tabIndex={-1} className="bettermc-surface-card school-section-card school-overview-card">
          <div className="school-section-head">
            <span className="office-section-eyebrow">About this school</span>
            <h2>At a glance</h2>
          </div>
          <p className="school-overview-copy">{educationSummary(item)}</p>
          {item.contactPerson ? (
            <div className="office-contact-guide" role="region" aria-label="Who to reach out to">
              <span className="office-contact-guide-eyebrow">Who to reach out to</span>
              <p>{item.contactPerson}</p>
            </div>
          ) : null}
          {leadershipEntries.length > 0 ? (
            <div className="school-leadership-block">
              <h3>School Head &amp; Key Officers</h3>
              <ul className="school-leadership-grid">
                {leadershipEntries.map((entry) => (
                  <li key={`${entry.role}-${entry.name}`} className="school-officer-card">
                    <span className="school-officer-role">{entry.role}</span>
                    <strong className="school-officer-name">{entry.name}</strong>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        <section id="facts" tabIndex={-1} className="bettermc-surface-card school-section-card">
          <div className="school-section-head">
            <span className="office-section-eyebrow">Institutional registry</span>
            <h2>Verified school facts</h2>
          </div>
          <dl className="school-facts-grid">
            <div><dt>School ID</dt><dd>{item.schoolId ?? "Not published in the reviewed source"}</dd></div>
            <div><dt>Classification</dt><dd>{item.classification ?? item.type}</dd></div>
            <div><dt>Address</dt><dd>{item.address}</dd></div>
            <div><dt>Barangay</dt><dd>{item.barangay ?? "Not published in the reviewed source"}</dd></div>
            {item.studentPopulation ? <div><dt>Student population</dt><dd>{item.studentPopulation}</dd></div> : null}
            {staffingSummary ? <div><dt>Staffing &amp; classrooms</dt><dd>{staffingSummary}</dd></div> : null}
            <div><dt>Who to reach out to</dt><dd>{item.contactPerson ?? item.leadership ?? "Campus School Head or DepEd Malaybalay Division (0907-688-9009)"}</dd></div>
            <div><dt>Programmes and grade levels</dt><dd>{item.programmes?.join(" · ") ?? item.levels.join(" · ")}</dd></div>
            <div><dt>Official communication</dt><dd>{item.contacts?.join(" · ") ?? "Walk-in at campus or via DepEd Malaybalay City Division (0907-688-9009 / malaybalay.city@deped.gov.ph)"}</dd></div>
            <div>
              <dt>School microsite URL</dt>
              <dd>
                {item.subdomainHost ? (
                  <a className="school-inline-url" href={`https://${item.subdomainHost}`} target="_blank" rel="noreferrer">
                    https://{item.subdomainHost}
                  </a>
                ) : (
                  "Generated after registry verification"
                )}
              </dd>
            </div>
          </dl>
        </section>

        {item.academicOfferings?.length ? (
          <section
            id="programmes"
            tabIndex={-1}
            className="bettermc-surface-card school-section-card education-offerings-section"
            aria-label="Academic programmes and offerings"
          >
            <div className="school-section-head">
              <span className="office-section-eyebrow">Verified academic directory</span>
              <h2>Academic programmes &amp; offerings</h2>
            </div>
            <div className="education-offerings-grid">
              {item.academicOfferings.map((group) => (
                <article className="education-offering-card" key={group.group}>
                  <h3>{group.group}</h3>
                  <ul>
                    {group.items.map((degree) => (
                      <li key={degree}>{degree}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        <section id="channels" tabIndex={-1} className="school-channels-grid" aria-label="Official channels and location">
          <article className="bettermc-surface-card school-channel-panel">
            <span className="office-section-eyebrow">Announcements &amp; official channels</span>
            <h2>{item.announcements.mode}</h2>
            <p>
              {item.announcements.mode === "Not configured"
                ? "This school does not have an external announcement page linked yet. For enrollment schedules and campus advisories, visit the school directly or contact DepEd Malaybalay City Division."
                : "Check the official school channel below for enrollment dates, class advisories, admissions, and announcements."}
            </p>
            {item.announcements.externalUrl ? (
              <a
                className="button secondary compact-action"
                href={item.announcements.externalUrl}
                target="_blank"
                rel="noreferrer"
              >
                Open official channel <ExternalLink aria-hidden="true" />
              </a>
            ) : null}
          </article>
          <article className="bettermc-surface-card school-channel-panel">
            <span className="office-section-eyebrow">Location &amp; directions</span>
            <h2>
              {item.transport.status === "Verified"
                ? "Published access information"
                : "Confirm travel routes before visiting"}
            </h2>
            <p>{item.transport.note}</p>
            <a className="button secondary compact-action" href={mapUrl} target="_blank" rel="noreferrer">
              Open map search <ExternalLink aria-hidden="true" />
            </a>
          </article>
        </section>

        <section
          id="checklist"
          tabIndex={-1}
          className="bettermc-surface-card school-section-card school-checklist-card"
          aria-label="Enrollment and school records checklist"
        >
          <InteractiveChecklist
            title="Enrollment & School Records Checklist"
            sections={buildSchoolChecklistSections(item)}
            steps={[
              "Gather student identity records (PSA Birth Certificate / Learner Reference Number / Valid ID).",
              "Prepare your latest academic report card (SF9 / Form 138) or transfer credentials (SF10 / Good Moral Certificate).",
              `Confirm enrollment dates, grade sectioning, or slot availability directly with ${item.contactPerson ?? item.leadership ?? "the School Head / Registrar"}.`,
              "Submit your complete packet on campus or through the institution's official announcement portal.",
            ]}
            guideNote={`School location: ${item.address}. Reach out to: ${item.contactPerson ?? item.leadership ?? "School Head or DepEd Malaybalay Division (0907-688-9009)"}.`}
            downloadTitle={`${item.name} — Enrollment & Records Checklist`}
            downloadSubtitle={`${item.type} · ${item.levels.join(" · ")}${item.barangay ? ` · Barangay ${item.barangay}` : ""}`}
            entityLabel={item.name}
            downloadFilename={`${item.slug}-enrollment-checklist.pdf`}
            metadata={[
              ...(item.schoolId ? [{ label: "School ID", value: item.schoolId }] : []),
              { label: "Location", value: item.address },
              ...(item.contactPerson ? [{ label: "Contact", value: item.contactPerson }] : []),
            ]}
            storageKey={`school-${item.slug}`}
          />
        </section>

        {(() => {
          const matchedBrgy = item.barangay
            ? barangayMicrosites.find(
                (b) => b.name.toLowerCase() === item.barangay!.toLowerCase(),
              )
            : undefined;
          const centroid = matchedBrgy ? MALAYBALAY_CENTROIDS[matchedBrgy.code] : undefined;
          return (
            <WeatherPanel
              locationName={
                item.barangay
                  ? /^barangay\b/i.test(item.barangay)
                    ? item.barangay
                    : `Barangay ${item.barangay}`
                  : item.name
              }
              latitude={centroid ? centroid[1] : undefined}
              longitude={centroid ? centroid[0] : undefined}
              compact
            />
          );
        })()}

        <section id="sources" tabIndex={-1} className="bettermc-surface-card school-section-card school-sources-card">
          <div className="school-section-head">
            <span className="office-section-eyebrow">Source ledger &amp; official links</span>
            <h2>Verify directly with published sources</h2>
            <p className="office-section-subtitle">
              Map links open a Google Maps search using the source-listed address. Confirm enrollment schedules and fees directly with the institution.
            </p>
          </div>
          <div className="school-sources-grid">
            <a className="office-platform-card is-fb" href={item.source.url} target="_blank" rel="noreferrer">
              <FileCheck2 aria-hidden="true" />
              <span className="office-channel-body">
                <strong>Open source listing</strong>
                <small>{item.source.label}</small>
              </span>
              <ExternalLink aria-hidden="true" />
            </a>
            {item.subdomainHost && !isHostSchoolSubdomain ? (
              <a className="office-platform-card" href={`https://${item.subdomainHost}`} target="_blank" rel="noreferrer">
                <Globe aria-hidden="true" />
                <span className="office-channel-body">
                  <strong>Open school subdomain</strong>
                  <small>{item.subdomainHost}</small>
                </span>
                <ExternalLink aria-hidden="true" />
              </a>
            ) : null}
            {isHostSchoolSubdomain ? (
              <a className="office-platform-card" href={`${MAIN_BETTERMC_URL}/education/${item.slug}`}>
                <Building2 aria-hidden="true" />
                <span className="office-channel-body">
                  <strong>View school profile on BetterMC</strong>
                  <small>www.bettermalaybalay.cloud/education/{item.slug}</small>
                </span>
                <ExternalLink aria-hidden="true" />
              </a>
            ) : null}
            {item.officialLinks?.map((link) => (
              <a className="office-platform-card" key={link.url} href={link.url} target="_blank" rel="noreferrer">
                <Globe aria-hidden="true" />
                <span className="office-channel-body">
                  <strong>{link.label}</strong>
                  <small>{link.url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0]}</small>
                </span>
                <ExternalLink aria-hidden="true" />
              </a>
            ))}
          </div>
          <div className="office-sources-footer">
            <p>
              {item.source.label} · {item.source.type} · reviewed {item.source.verifiedOn} · Logo:{" "}
              {item.logoStatus ?? "Unavailable"}
            </p>
            {isHostSchoolSubdomain ? (
              <a className="office-sources-report-link" href={`${MAIN_BETTERMC_URL}/participate`}>
                Submit an update or correction <ExternalLink aria-hidden="true" />
              </a>
            ) : (
              <Link className="office-sources-report-link" to="/participate">
                Submit an update or correction <ArrowRight aria-hidden="true" />
              </Link>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function DocumentGuidePage() {
  const [selected, setSelected] = useState<string[]>(() => documentGuides.map((g) => g.slug));
  const selectedGuides = documentGuides.filter((guide) => selected.includes(guide.slug));
  const checklistSections = buildDocumentGuideSections(selectedGuides);
  const selectedKey = selectedGuides.map((g) => g.slug).join("+") || "none";
  const allDocumentPackets: ChecklistPdfPacket[] = documentGuides.map((guide) => ({
    title: guide.title,
    subtitle: `${guide.office} · ${guide.scope} (${guide.status})`,
    metadata: [
      { label: "Fees", value: guide.fees },
      { label: "Processing time", value: guide.processingTime },
    ],
    sections: buildDocumentGuideSections([guide]),
    steps: guide.steps,
  }));
  return <><PageHero eyebrow="One-stop document guide" title="Build a verified starting checklist." description="Select services to combine their published starting requirements, or download all service guides in one printable PDF packet." compact />
    <section className="section container civic-directory-page">
      <div className="bmc-batch-guide-bar">
        <div className="bmc-batch-guide-copy">
          <strong>All-in-One Document Guide Packet</strong>
          <p>
            Select individual guides below or download every starting checklist and step-by-step instruction in one printable bilingual PDF.
          </p>
        </div>
        <div className="bmc-batch-guide-actions">
          {selected.length < documentGuides.length ? (
            <button
              type="button"
              className="bmc-expand-all-btn"
              onClick={() => setSelected(documentGuides.map((g) => g.slug))}
            >
              Select All ({documentGuides.length})
            </button>
          ) : null}
          <DownloadAllChecklistsButton
            label={`Download All Checklists (${documentGuides.length})`}
            count={documentGuides.length}
            title="BetterMC Complete Public Document Guide Packet"
            subtitle="All source-linked starting checklists, Bisaya guides, and step-by-step procedures"
            entityLabel="One-Stop Document Guide"
            packets={allDocumentPackets}
            filename="bettermc-all-document-checklists.pdf"
          />
        </div>
      </div>
      <div className="civic-card-grid">{documentGuides.map((guide) => { const active = selected.includes(guide.slug); return <article className="civic-record-card" key={guide.slug}><div className="record-meta"><span>{guide.scope}</span><span>{guide.status}</span></div><h2>{guide.title}</h2><p>{guide.office}</p><dl><div><dt>Fees</dt><dd>{guide.fees}</dd></div><div><dt>Processing time</dt><dd>{guide.processingTime}</dd></div></dl><ol className="civic-steps">{guide.steps.map((step) => <li key={step}>{step}</li>)}</ol><button className="button secondary" type="button" aria-pressed={active} onClick={() => setSelected((current) => active ? current.filter((value) => value !== guide.slug) : [...current, guide.slug])}>{active ? "Remove from checklist" : "Add to checklist"}</button><a className="civic-source-link" href={guide.source.url} target="_blank" rel="noreferrer">Open official reference <ExternalLink aria-hidden="true" /></a></article>; })}</div>
      <aside className="document-checklist" aria-live="polite">
        <div>
          <span className="eyebrow">Custom checklist</span>
          <h2>{selectedGuides.length ? `${selectedGuides.length} selected service${selectedGuides.length === 1 ? "" : "s"}` : "Select a service to begin"}</h2>
        </div>
        {checklistSections.length ? (
          <InteractiveChecklist
            title="Your Custom Starting Checklist"
            sections={checklistSections}
            steps={selectedGuides.flatMap((guide) => guide.steps.map((s) => `${guide.title}: ${s}`))}
            downloadTitle="My BetterMC Document Checklist"
            downloadSubtitle={`${selectedGuides.length} selected public service guide${selectedGuides.length === 1 ? "" : "s"}`}
            entityLabel="BetterMC Document Guide"
            downloadFilename={`bettermc-document-checklist-${slugifyFilename(selectedKey)}.pdf`}
            storageKey={`docguide-${selectedKey}`}
            extraActions={
              <button className="button secondary" type="button" onClick={() => window.print()}>
                <Printer aria-hidden="true" />
                <span>Print</span>
              </button>
            }
          />
        ) : (
          <p>Choose one or more services above; only source-published starting requirements are included.</p>
        )}
      </aside>
      <div className="data-notice"><CircleAlert aria-hidden="true" /><div><strong>All 46 barangay document pages are available through their existing profiles</strong><p>Each profile now links to a consistent document-service brief. Barangay-specific fees, forms, and release times are intentionally marked for confirmation unless published by that exact issuing office.</p></div></div>
    </section></>;
}

function BarangayDocumentPage() {
  const { slug } = useParams<{ slug: string }>();
  const profile = barangayMicrositeBySlug.get(slug ?? "");
  if (!profile) return <NotFoundPage />;
  const guide = documentGuides.find((item) => item.slug === "barangay-certificates-and-clearances");
  if (!guide) return <NotFoundPage />;
  return <><PageHero eyebrow="Barangay document service" title={`Barangay ${profile.name} document guide`} description="A source-led starting point; confirm requirements and fees with the issuing Barangay Hall." compact><Link className="page-hero-backlink" to={`/barangays/${profile.slug}`}>Return to barangay profile <ArrowRight aria-hidden="true" /></Link></PageHero><section className="section container civic-detail-layout"><article className="civic-detail-main"><h2>Certificates and clearances</h2><p>{guide.requirements[0]}</p><ol className="civic-steps">{guide.steps.map((step) => <li key={step}>{step}</li>)}</ol><InteractiveChecklist title={`Barangay ${profile.name} Clearance & Certificate Checklist`} sections={buildBarangayChecklistSections(profile.name)} steps={[`Visit or contact Barangay ${profile.name} Hall (${profile.phone ?? "see barangay directory"}) to confirm the exact form and ordinance fee.`, "Bring 1 valid government-issued ID, Cedula, and any local Purok/Sitio endorsement.", "State the clear purpose and recipient office of your clearance or certificate.", "Request an Official Receipt (or invoke RA 11261 First-Time Jobseeker exemption if eligible) upon release."]} guideNote={`Issuing office: Barangay ${profile.name} Hall. Punong Barangay: ${profile.punongBarangay}.`} downloadTitle={`Barangay ${profile.name} — Clearance & Certificate Checklist`} downloadSubtitle="Starting preparation checklist for Barangay Hall transactions" entityLabel={`Barangay ${profile.name}`} downloadFilename={`barangay-${profile.slug}-checklist.pdf`} metadata={[{ label: "Issuing office", value: `Barangay ${profile.name} Hall` }, ...(profile.phone ? [{ label: "Contact", value: profile.phone }] : [])]} storageKey={`barangay-doc-${profile.slug}`} /><dl className="legislation-detail-facts"><div><dt>Issuing office</dt><dd>Barangay {profile.name} Hall</dd></div><div><dt>Fee and processing time</dt><dd>Not published as a citywide standard; confirm directly with Barangay {profile.name}.</dd></div><div><dt>Official contact</dt><dd>{profile.phone ?? profile.email ?? "No direct contact was published in the reviewed directory."}</dd></div></dl></article><aside className="legislation-source-card"><FileCheck2 aria-hidden="true" /><span className="eyebrow">Official reference</span><h2>Confirm the local procedure</h2><p>BetterMC does not publish a template, fee, or release time for this barangay without a matching official source.</p><a className="button primary" href={guide.source.url} target="_blank" rel="noreferrer">Open barangay directory <ExternalLink aria-hidden="true" /></a></aside></section></>;
}

function PublicProceedingDetailPage({ kind }: { kind: "hearing" | "procurement" }) {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const hearing = kind === "hearing" ? legislativeHearingRecords.find((item) => item.id === id) : undefined;
  const procurement = kind === "procurement" ? bacLivestreamEntries.find((item) => item.id === id) : undefined;
  if (!hearing && !procurement) return <NotFoundPage />;

  const title = hearing?.title ?? procurement?.projectName ?? "";
  const sourceUrl = hearing?.sourceUrl ?? procurement?.sourceUrl ?? "";
  const sourceLabel = hearing?.sourceLabel ?? procurement?.sourceLabel ?? "Original source";
  const back = hearing ? "/hearings" : "/procurement/livestreams";
  const primaryVideoUrl = hearing?.videoUrl ?? procurement?.videoUrl ?? procurement?.relatedVideoUrl;
  const primaryVideoTitle =
    hearing?.videoTitle ??
    procurement?.videoTitle ??
    procurement?.relatedVideoTitle ??
    title;
  const primaryVideoPoster =
    hearing?.videoPoster ??
    procurement?.videoPoster ??
    procurement?.relatedVideoPoster ??
    "/images/bac-meeting-2026-11-18.jpg";

  return <>
    <PageHero eyebrow={hearing ? "Legislative record" : "BAC procurement record"} title={title} description="Review the available source, record context, and verification limits." compact>
      <Link className="page-hero-backlink" to={back} state={location.state}><ArrowLeft aria-hidden="true" /> Return to records</Link>
    </PageHero>
    <section className="section container proceeding-detail">
      <article className="proceeding-detail-main">
        <span className="eyebrow">{hearing?.sessionType ?? procurement?.activityType}</span>
        <h2>What the available record says</h2>
        {hearing ? <>
          <p>{hearing.statementsAndDecisions}</p>
          <h3>Topics recorded in the source summary</h3>
          <ul>{hearing.agendaItems.map((item) => <li key={item}>{item}</li>)}</ul>
          <p className="proceeding-note">{hearing.verificationNotes}</p>
        </> : <>
          <p>{procurement?.procurementStatus}</p>
          <dl className="legislation-detail-facts">
            <div><dt>Reference</dt><dd>{procurement?.referenceCode}</dd></div>
            <div><dt>Office or barangay</dt><dd>{procurement?.participatingAgencyOrBarangay}</dd></div>
            <div><dt>Schedule or period</dt><dd>{procurement?.scheduleOrPeriod}</dd></div>
            <div><dt>Approved Budget for the Contract</dt><dd>{procurement?.proposedBudgetAbc == null ? "Not available in this record" : new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(procurement.proposedBudgetAbc)}</dd></div>
          </dl>
          <p className="proceeding-note">{procurement?.approvedAmountNote}</p>
        </>}
        {primaryVideoUrl && (
          <FacebookVideo
            url={primaryVideoUrl}
            title={primaryVideoTitle}
            poster={primaryVideoPoster}
          />
        )}
        {hearing?.secondaryVideoUrl && (
          <FacebookVideo
            url={hearing.secondaryVideoUrl}
            title={hearing.secondaryVideoTitle ?? hearing.title}
            poster={hearing.secondaryVideoPoster}
          />
        )}
      </article>
      <aside className="proceeding-detail-source">
        <span className="eyebrow">Source and status</span>
        <h2>Check the original</h2>
        {hearing?.verificationNotes && <p className="proceeding-source-note">{hearing.verificationNotes}</p>}
        <div className="detail-source-list">
          <a className="detail-source-link" href={sourceUrl} target="_blank" rel="noopener noreferrer">
            <span>{sourceLabel}</span>
            <ExternalLink aria-hidden="true" />
          </a>
          {hearing?.recordingOrReferenceUrl && (
            <a className="detail-source-link" href={hearing.recordingOrReferenceUrl} target="_blank" rel="noopener noreferrer">
              <span>{hearing.recordingOrReferenceLabel ?? "Related reference"}</span>
              <ExternalLink aria-hidden="true" />
            </a>
          )}
        </div>
        <div className="proceeding-media-status">
          <CircleAlert aria-hidden="true" />
          <div>
            <h3>{primaryVideoUrl ? "Transcript status" : "Video and transcript"}</h3>
            <p>{primaryVideoUrl ? "The original Facebook video is linked beside this card. No reviewed verbatim transcript or verified timestamps have been published for this recording. The summary notes come from separately cited documents." : "No direct playable recording or reviewed transcript is attached to this record. Use the source link above to open the original publication."}</p>
            {sourceUrl.includes("facebook.com") && <a className="detail-source-link" href={sourceUrl} target="_blank" rel="noopener noreferrer">Open original Facebook post <ExternalLink aria-hidden="true" /></a>}
          </div>
        </div>
      </aside>
    </section>
  </>;
}

function LegislativeHearingsPage() {
  const location = useLocation();
  const fromTransparency = isFromTransparencyState(location.state);
  const [sessionFilter, setSessionFilter] = useState<
    "All" | LegislativeHearingRecord["sessionType"]
  >("All");
  const [query, setQuery] = useState("");
  const [openHearingId, setOpenHearingId] = useState<string | null>(null);
  const activeHearing = legislativeHearingRecords.find((item) => item.id === openHearingId);
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());

  const filteredHearings = legislativeHearingRecords.filter((hearing) => {
    const matchesType =
      sessionFilter === "All" || hearing.sessionType === sessionFilter;
    const matchesQuery =
      !deferredQuery ||
      `${hearing.title} ${hearing.committeeOrBody} ${hearing.presidingOrChair} ${hearing.agendaItems.join(" ")} ${hearing.ordinancesAndResolutions.join(" ")}`
        .toLowerCase()
        .includes(deferredQuery);
    return matchesType && matchesQuery;
  });

  return (
    <>
      <PageHero
        eyebrow="City Council & legislative records"
        title="Hearings and sessions"
        description="Watch Malaybalay City Council proceedings, committee deliberations, and public consultations."
        className="hearings-hero"
        compact
      >
        {fromTransparency && (
          <Link className="page-hero-backlink" to="/transparency">
            <ArrowLeft aria-hidden="true" /> Back to Transparency
          </Link>
        )}
      </PageHero>
      <section className="section container legislation-page hearings-page">
        <CivicRecordingsSection category="hearing" />

        <div className="legislation-toolbar hearings-toolbar">
          <label className="hearing-filter-field"><span>Search</span><span className="directory-search">
            <Search aria-hidden="true" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search hearings, topics, or measures"
            />
          </span></label>
          <label className="hearing-filter-field"><span>Proceeding type</span><select value={sessionFilter} onChange={(event) => setSessionFilter(event.target.value as typeof sessionFilter)}><option value="All">All types</option>{[...new Set(legislativeHearingRecords.map((item) => item.sessionType))].map((type) => <option key={type} value={type}>{type}</option>)}</select></label>
          {(query || sessionFilter !== "All") && <button type="button" className="hearing-clear-filters" onClick={() => { setQuery(""); setSessionFilter("All"); }}>Clear filters</button>}
        </div>

        <div className="results-summary">
          <strong>{filteredHearings.length} legislative sessions &amp; hearings</strong>
          <span>Sources reviewed {PUBLIC_INFO_REVIEWED_ON}</span>
        </div>

        <div className="hearings-cards-grid">
          {filteredHearings.map((hearing) => (
            <article key={hearing.id} className="hearing-detail-card">
              <button type="button" className="record-card-open" onClick={() => setOpenHearingId(hearing.id)} aria-label={`Open hearing: ${hearing.title}`}>
                <span className="record-card-meta"><span>{hearing.sessionType}</span><span>{hearing.sessionDate}</span></span>
                <span className="record-card-title">{hearing.title}</span>
                <span className="record-card-summary">{hearing.statementsAndDecisions}</span>
                <span className="record-card-action">Read full record <ArrowRight aria-hidden="true" /></span>
              </button>
            </article>
          ))}
        </div>
        {!filteredHearings.length && <div className="empty-state" role="status">No hearings match your search. Try another term or clear the filters.</div>}
        {activeHearing && <RecordDialog title={activeHearing.title} onClose={() => setOpenHearingId(null)}>
          <p className="record-dialog-meta">{activeHearing.sessionType} · {activeHearing.sessionDate}</p>
          {activeHearing.videoUrl && (
            <FacebookVideo
              url={activeHearing.videoUrl}
              title={activeHearing.videoTitle ?? activeHearing.title}
              poster={activeHearing.videoPoster}
            />
          )}
          {activeHearing.secondaryVideoUrl && (
            <FacebookVideo
              url={activeHearing.secondaryVideoUrl}
              title={activeHearing.secondaryVideoTitle ?? activeHearing.title}
              poster={activeHearing.secondaryVideoPoster}
            />
          )}
          <p>{activeHearing.statementsAndDecisions}</p>
          <dl className="record-dialog-facts"><div><dt>Legislative body</dt><dd>{activeHearing.committeeOrBody}</dd></div><div><dt>Presiding officer or lead</dt><dd>{activeHearing.presidingOrChair}</dd></div></dl>
          <h3>Topics discussed</h3><ul>{activeHearing.agendaItems.map((item) => <li key={item}>{item}</li>)}</ul>
          <h3>Measures mentioned</h3><ul>{activeHearing.ordinancesAndResolutions.map((item) => <li key={item}>{item}</li>)}</ul>
          <h3>Recording and transcript</h3>
          <p className="record-dialog-note">
            {activeHearing.videoUrl
              ? "Official SP Regular Session livestream recording(s) from Vice Mayor Estelito 'Litoy' R. Marabe's Facebook page are embedded above with their thumbnails. Spoken discussion has not yet been transcribed."
              : "No direct recording or reviewed verbatim transcript has been attached to this specific hearing. The listed source may be a publication or general archive rather than a video."}
          </p>
          <h3>Verification</h3><p>{activeHearing.verificationNotes}</p>
          <div className="record-dialog-links"><Link to={`/hearings/${activeHearing.id}`} state={location.state} onClick={() => setOpenHearingId(null)}>Open permanent page <ArrowRight aria-hidden="true" /></Link><a href={activeHearing.sourceUrl} target="_blank" rel="noopener noreferrer">{activeHearing.sourceLabel} <ExternalLink aria-hidden="true" /></a>{activeHearing.recordingOrReferenceUrl && <a href={activeHearing.recordingOrReferenceUrl} target="_blank" rel="noopener noreferrer">{activeHearing.recordingOrReferenceLabel ?? "Related reference"} <ExternalLink aria-hidden="true" /></a>}</div>
        </RecordDialog>}
      </section>
    </>
  );
}

function LegislationPage() {
  const [params, setParams] = useSearchParams();
  const requestedKind = params.get("kind");
  const kind: LegislationFilter =
    requestedKind === "Ordinance" ||
    requestedKind === "Executive order" ||
    requestedKind === "Memorandum circular"
      ? requestedKind
      : "All";
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query.toLowerCase());
  const records = civicRecords.filter(
    (record) =>
      (kind === "All" || record.kind === kind) &&
      `${record.number} ${record.title} ${record.body}`
        .toLowerCase()
        .includes(deferredQuery),
  );
  const visibleOfficials = officials.filter((person) =>
    `${person.name} ${person.role} ${person.office.name}`
      .toLowerCase()
      .includes(deferredQuery),
  );

  return (
    <>
      <PageHero
        eyebrow="Legislative and executive records"
        title="Published measures, readable inside BetterMC."
        description="Review ordinances, executive orders, and memorandum circulars with institutional attribution and source context before opening the official listing for verification."
        compact
      />
      <section className="section container legislation-page">
        <div className="legislation-summary" aria-label="Indexed record summary">
          {(["Ordinance", "Executive order", "Memorandum circular"] as const).map(
            (recordKind) => (
              <div key={recordKind}>
                <strong>
                  {civicRecords.filter((record) => record.kind === recordKind).length}
                </strong>
                <span>{recordKind}s indexed</span>
              </div>
            ),
          )}
        </div>
        <div className="legislation-toolbar">
          <label className="directory-search">
            <span className="sr-only">Search published measures and officials</span>
            <Search aria-hidden="true" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search measures or officials"
            />
          </label>
          <div className="legislation-filters" aria-label="Filter record type">
            {(
              [
                "All",
                "Ordinance",
                "Executive order",
                "Memorandum circular",
              ] as const
            ).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={kind === value}
                onClick={() =>
                  setParams(value === "All" ? {} : { kind: value })
                }
              >
                {value}
              </button>
            ))}
          </div>
        </div>
        <div className="results-summary">
          <strong>{records.length} published records</strong>
          <span>Sources reviewed {VERIFIED_ON}</span>
        </div>
        <div className="legislation-records">
          {records.map((record) => (
            <article id={civicRecordId(record.number)} key={record.number}>
              <div className="record-meta">
                <span>{record.kind}</span>
                <span>{record.published}</span>
                <span>{record.attributionLevel}</span>
              </div>
              <h2>{record.number}</h2>
              <p>{record.title}</p>
              <dl>
                <div>
                  <dt>Responsible institution</dt>
                  <dd>{record.body}</dd>
                </div>
                <div>
                  <dt>Attribution note</dt>
                  <dd>{record.attribution}</dd>
                </div>
              </dl>
              <Link to={`/legislation/${civicRecordId(record.number)}`}>
                Read BetterMC record page <ArrowRight />
              </Link>
            </article>
          ))}
        </div>
        <section className="legislative-roster" aria-labelledby="legislative-roster-title">
          <h2 id="legislative-roster-title">People in the government directory</h2>
          <p>
            Open an individual profile to review the published position and
            the current state of legislative attribution research.
          </p>
          <p role="status">{visibleOfficials.length} matching officials</p>
          <div className="legislative-roster-grid">
            {visibleOfficials.map((person) => (
              <Link
                key={person.name}
                to={`/legislation/officials/${officialLegislationSlug(person.name)}`}
              >
                <strong>{person.name}</strong>
                <span>{person.role}</span>
                <ArrowRight aria-hidden="true" />
              </Link>
            ))}
          </div>
          {!visibleOfficials.length && (
            <p>No matching official. Try another name or position.</p>
          )}
        </section>
        {!records.length && (
          <div className="empty-state" role="status">
            <Search aria-hidden="true" />
            <strong>No matching published measure</strong>
            <p>Try a broader number, title, or institution.</p>
          </div>
        )}
      </section>
    </>
  );
}

function LegislationDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const record = civicRecords.find(
    (item) => civicRecordId(item.number) === slug,
  );

  useEffect(() => {
    if (!record) return;
    const previousTitle = document.title;
    document.title = `${record.number} — BetterMC`;
    return () => {
      document.title = previousTitle;
    };
  }, [record]);

  if (!record) return <NotFoundPage />;

  const context = civicRecordContext[record.number];
  const publishedLabel = /^\d{4}-\d{2}-\d{2}$/.test(record.published)
    ? new Intl.DateTimeFormat("en-PH", {
        dateStyle: "long",
        timeZone: "Asia/Manila",
      }).format(new Date(`${record.published}T00:00:00+08:00`))
    : record.published;

  return (
    <>
      <PageHero
        eyebrow={record.kind}
        title={record.number}
        description={record.title}
        compact
      >
        <Link className="page-hero-backlink" to="/legislation">
          <ArrowLeft aria-hidden="true" /> Back to published measures
        </Link>
      </PageHero>
      <section className="section container legislation-detail-page">
        <article className="legislation-detail-main">
          <div className="record-meta">
            <span>{record.kind}</span>
            <span>{publishedLabel}</span>
            <span>{record.attributionLevel}</span>
          </div>

          <section>
            <span className="eyebrow">Plain-language summary</span>
            <h2>What this published measure does</h2>
            <p>{context.summary}</p>
          </section>

          {context.provisions && <section className="legislation-provisions" aria-label="Provisions in the published document">
            <h3>Inside the published ordinance</h3>
            <div className="legislation-provisions-grid">{context.provisions.map((item) => <article key={item.heading}><small>{item.section}</small><h4>{item.heading}</h4><p>{item.text}</p></article>)}</div>
          </section>}

          <div className="legislation-explanation-grid">
            <section>
              <Landmark aria-hidden="true" />
              <h3>Why it matters to the public</h3>
              <p>{context.publicRelevance}</p>
            </section>
            <section>
              <CircleAlert aria-hidden="true" />
              <h3>What this page does not claim</h3>
              <p>{context.limits}</p>
            </section>
          </div>

          <dl className="legislation-detail-facts">
            <div>
              <dt>Responsible institution</dt>
              <dd>{record.body}</dd>
            </div>
            <div>
              <dt>Publication date shown</dt>
              <dd>{publishedLabel}</dd>
            </div>
            <div>
              <dt>Attribution</dt>
              <dd>{record.attribution}</dd>
            </div>
          </dl>
        </article>

        <aside className="legislation-source-card">
          <ShieldCheck aria-hidden="true" />
          <span className="eyebrow">Source ledger</span>
          <h2>Verify the authoritative publication</h2>
          <p>
            BetterMC keeps the explanation and route available locally. The
            City Government listing remains the authoritative source for the
            complete legal text and attachments.
          </p>
          <dl>
            <div>
              <dt>Publisher</dt>
              <dd>{record.source.label}</dd>
            </div>
            <div>
              <dt>Source reviewed</dt>
              <dd>{record.source.verifiedOn}</dd>
            </div>
          </dl>
          <a
            className="button primary"
            href={record.source.url}
            target="_blank"
            rel="noreferrer"
          >
            Open official source <ExternalLink aria-hidden="true" />
          </a>
          {record.documentUrl && (
            <div className="detail-source-list">
              <a className="detail-source-link" href={record.documentUrl} target="_blank" rel="noreferrer">
                Read the ordinance scan <ExternalLink aria-hidden="true" />
              </a>
            </div>
          )}
          <p className="source-availability-note">
            If the official website is temporarily unavailable, this BetterMC
            summary remains accessible but does not replace the original text.
          </p>
        </aside>
      </section>
    </>
  );
}

type GovernmentTab = "officials" | "records";
function GovernmentPage() {
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [profileTab, setProfileTab] = useState<"overview" | "records" | "sources">("overview");
  const deferredQuery = useDeferredValue(query.toLowerCase());
  const requestedTab = params.get("tab");
  if (requestedTab === "offices") {
    return <Navigate to="/offices" replace />;
  }
  if (requestedTab === "hotlines") {
    return <Navigate to="/offices?sector=Public%20Safety%20%26%20Emergency" replace />;
  }
  const tab: GovernmentTab =
    requestedTab === "records" ? "records" : "officials";
  const visibleOfficials = officials.filter((item) =>
    `${item.name} ${item.role}`.toLowerCase().includes(deferredQuery),
  );
  const visibleRecords = civicRecords.filter((record) =>
    `${record.kind} ${record.number} ${record.title} ${record.body}`
      .toLowerCase()
      .includes(deferredQuery),
  );
  const openOfficial = params.get("official");
  const officialId = (name: string) =>
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
  const toggleOfficial = (name: string) => {
    const next = new URLSearchParams(params);
    next.set("tab", "officials");
    if (openOfficial === officialId(name)) next.delete("official");
    else next.set("official", officialId(name));
    setParams(next);
    setProfileTab("overview");
  };
  return (
    <>
      <PageHero
        eyebrow="Government directory"
        title="Know who serves and follow published city measures."
        description="Browse source-linked city leadership profiles, committee assignments, and published ordinances, executive orders, and circulars."
        compact
      />
      <section className="section container government-directory-section">
        <div className="directory-toolbar">
          <label className="directory-search">
            <span className="sr-only">Search directory</span>
            <Search />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={tab === "records" ? "Search published measures" : "Search officials"}
            />
          </label>
          <div
            className="tabs"
            role="tablist"
            aria-label="Government directory views"
          >
            {(
              [
                ["officials", "Officials"],
                ["records", "Published measures"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                role="tab"
                aria-selected={tab === value}
                onClick={() => setParams({ tab: value })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {tab === "records" ? (
          <>
            <SectionHeading
              eyebrow="Published measures"
              title="Ordinances, executive orders, and memorandum circulars"
            >
              Browse source-linked measures by issuing institution. Ordinances
              are collective acts of the Sangguniang Panlungsod; executive
              orders and memorandum circulars remain attributed to the office
              or authority named by the source.
            </SectionHeading>
            <div
              className="government-record-summary"
              aria-label="Published measure counts"
            >
              {(["Ordinance", "Executive order", "Memorandum circular"] as const).map(
                (recordKind) => (
                  <div key={recordKind}>
                    <strong>
                      {civicRecords.filter((record) => record.kind === recordKind).length}
                    </strong>
                    <span>
                      {recordKind === "Memorandum circular"
                        ? "memorandum circular"
                        : recordKind.toLowerCase()}
                      {civicRecords.filter((record) => record.kind === recordKind).length === 1 ? "" : "s"}
                    </span>
                  </div>
                ),
              )}
              <div className="government-record-summary-total">
                <strong>{visibleRecords.length}</strong>
                <span>matching records</span>
              </div>
            </div>
            <div className="civic-records">
              {visibleRecords.map((record) => (
                <article key={record.number}>
                  <div className="record-meta">
                    <span>{record.kind}</span>
                    <span>{record.published}</span>
                    <span>{record.attributionLevel}</span>
                  </div>
                  <h2>{record.number}</h2>
                  <p>{record.title}</p>
                  <strong>{record.body}</strong>
                  <small>{record.attribution}</small>
                  <Link
                    className="civic-record-link"
                    to={`/legislation/${civicRecordId(record.number)}`}
                  >
                    Open BetterMC record <ArrowRight aria-hidden="true" />
                  </Link>
                  <SourceNote
                    url={record.source.url}
                    date={record.source.verifiedOn}
                  />
                </article>
              ))}
            </div>
            <div className="records-subsection">
              <SectionHeading
                eyebrow="Projects and programs"
                title="Reported implementation status"
              >
                Progress and costs are reproduced from the 2025 Q1 consolidated
                trust-fund report. They are reporting-period values, not live
                completion claims or personal achievements.
              </SectionHeading>
              <div className="project-grid">
                {publicProjects.map((project) => (
                  <article key={project.title}>
                    <div className="project-progress">
                      <strong>{project.reportedProgress}</strong>
                      <span>reported progress</span>
                    </div>
                    <h2>{project.title}</h2>
                    <p>{project.location}</p>
                    <dl>
                      <div>
                        <dt>Total cost</dt>
                        <dd>
                          {new Intl.NumberFormat("en-PH", {
                            style: "currency",
                            currency: "PHP",
                          }).format(project.totalCost)}
                        </dd>
                      </div>
                      <div>
                        <dt>Cost incurred</dt>
                        <dd>
                          {new Intl.NumberFormat("en-PH", {
                            style: "currency",
                            currency: "PHP",
                          }).format(project.costIncurred)}
                        </dd>
                      </div>
                    </dl>
                    <small>
                      {project.status} · {project.period}
                    </small>
                    <SourceNote
                      url={project.source.url}
                      label="Official project report"
                      date={project.source.verifiedOn}
                    />
                  </article>
                ))}
              </div>
            </div>
            <div className="records-subsection">
              <SectionHeading
                eyebrow="Achievements and awards"
                title="Verified recognition, with the recipient scope preserved"
              >
                City-level recognition and institutional initiatives are not
                presented as personal awards for elected officials.
              </SectionHeading>
              <div className="highlight-grid">
                {governanceHighlights.map((item) => (
                  <article key={item.title}>
                    <Award />
                    <span>
                      {item.category} · {item.year}
                    </span>
                    <h2>{item.title}</h2>
                    <p>{item.description}</p>
                    <SourceNote
                      url={item.source.url}
                      label={item.source.label}
                      date={item.source.verifiedOn}
                    />
                  </article>
                ))}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="people-grid">
              {visibleOfficials.map((official, index) => {
                const id = officialId(official.name);
                const portrait = officialPortraits[official.name];
                const expanded = openOfficial === id;
                const startsGroup =
                  official.group !== visibleOfficials[index - 1]?.group;
                return (
                  <Fragment key={official.name}>
                  {startsGroup && (
                    <h2 className="official-group-heading">{official.group}</h2>
                  )}
                  <article
                    id={`official-${id}`}
                    className="is-interactive-card government-official-card"
                    role="button"
                    tabIndex={0}
                    aria-expanded={expanded}
                    aria-haspopup="dialog"
                    aria-label={`${official.name}, ${official.role} — open verified profile`}
                    onClick={() => toggleOfficial(official.name)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        toggleOfficial(official.name);
                      }
                    }}
                  >
                    <div className="official-summary">
                      <div className="avatar">
                        {portrait ? (
                          <img
                            src={portrait.src}
                            alt={`${official.name}, ${official.role}`}
                            loading="lazy"
                            decoding="async"
                            style={{ objectPosition: portrait.position }}
                          />
                        ) : (
                          <span aria-hidden="true">
                            {official.name
                              .split(" ")
                              .map((part) => part[0])
                              .slice(0, 2)
                              .join("")}
                          </span>
                        )}
                      </div>
                      <div className="official-card-copy">
                        <h3>{official.name}</h3>
                        <p className="official-role-title">{official.role}</p>
                        <small className="official-office-preview">
                          {official.office.phone}
                        </small>
                        {official.facebookUrl ? (
                          <a
                            href={official.facebookUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="official-card-fb-badge"
                            onClick={(event) => event.stopPropagation()}
                          >
                            <FacebookIcon size={13} />
                            <span>{official.facebookLabel ?? "Official Facebook"}</span>
                          </a>
                        ) : null}
                      </div>
                    </div>
                  </article>
                  </Fragment>
                );
              })}
            </div>
            {(() => {
              const selectedOfficial = officials.find(
                (item) => officialId(item.name) === openOfficial,
              );
              if (!selectedOfficial) return null;
              const portrait = officialPortraits[selectedOfficial.name];
              const sharedContact =
                selectedOfficial.office.scope ===
                "Shared legislative-office routing";
              const closeModal = () => {
                const next = new URLSearchParams(params);
                next.delete("official");
                setParams(next);
              };
              return (
                <div
                  className="barangay-popout-backdrop government-popout-backdrop"
                  onClick={closeModal}
                >
                  <article
                    className="expanded barangay-popout-modal government-popout-modal"
                    role="dialog"
                    aria-modal="true"
                    aria-label={`${selectedOfficial.name} verified profile details`}
                    onClick={(event) => event.stopPropagation()}
                  >
                    <div className="barangay-popout-header">
                      <div className="barangay-popout-brand">
                        <div className="avatar is-modal-avatar">
                          {portrait ? (
                            <img
                              src={portrait.src}
                              alt=""
                              aria-hidden="true"
                              style={{ objectPosition: portrait.position }}
                            />
                          ) : (
                            <span aria-hidden="true">
                              {selectedOfficial.name
                                .split(" ")
                                .map((part) => part[0])
                                .slice(0, 2)
                                .join("")}
                            </span>
                          )}
                        </div>
                        <div>
                          <span className="eyebrow">
                            {selectedOfficial.group} · Verified Leadership
                            Profile
                          </span>
                          <h3>
                            {selectedOfficial.name} — {selectedOfficial.role}
                          </h3>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="barangay-popout-close"
                        aria-label="Close official profile popup"
                        onClick={closeModal}
                      >
                        <X aria-hidden="true" />
                      </button>
                    </div>

                    <div className="barangay-popout-body">
                      <nav className="official-profile-tabs" aria-label="Profile sections">
                        {([['overview', 'Overview'], ['records', 'Public records'], ['sources', 'Sources']] as const).map(([value, label]) => (
                          <button key={value} type="button" className={profileTab === value ? "is-active" : ""} aria-current={profileTab === value ? "page" : undefined} onClick={() => setProfileTab(value)}>{label}</button>
                        ))}
                      </nav>
                      {sharedContact && (
                        <p className="contact-scope-note">
                          <CircleAlert aria-hidden="true" />
                          Inquiries for this office are routed through the
                          shared Sangguniang Panlungsod legislative office
                          contact listed below.
                        </p>
                      )}

                      <div className="official-profile-layout">
                        <section className="official-profile-section official-profile-contact" aria-labelledby="official-contact-heading">
                          <div className="official-profile-section-heading">
                            <div>
                              <span className="eyebrow">Contact & role</span>
                              <h4 id="official-contact-heading">{selectedOfficial.office.name}</h4>
                            </div>
                            <span className="popout-scope-badge">{selectedOfficial.office.scope}</span>
                          </div>
                          <p className="official-profile-role"><strong>{selectedOfficial.name}</strong><span>{selectedOfficial.role} · {selectedOfficial.group}</span></p>
                          <address className="official-profile-address">{selectedOfficial.office.address}</address>
                          <div className="official-profile-contact-links">
                            <a className="popout-inline-contact" href={`tel:${telephoneHref(selectedOfficial.office.phone)}`}>
                              <Phone aria-hidden="true" /><span>{selectedOfficial.office.phone}</span>
                            </a>
                            {selectedOfficial.office.email ? (
                              <a className="popout-inline-contact" href={`mailto:${selectedOfficial.office.email}`}>
                                <Mail aria-hidden="true" /><span>{selectedOfficial.office.email}</span>
                              </a>
                            ) : <span className="contact-unavailable">No direct email published</span>}
                            {selectedOfficial.facebookUrl ? (
                              <a
                                className="popout-inline-contact official-fb-contact-btn"
                                href={selectedOfficial.facebookUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <FacebookIcon size={16} />
                                <span>{selectedOfficial.facebookLabel ?? "Official Facebook page"}</span>
                                <ExternalLink aria-hidden="true" />
                              </a>
                            ) : null}
                          </div>
                        </section>

                        {profileTab === "overview" && (selectedOfficial.chairmanships?.length || selectedOfficial.committeeMemberships?.length) ? (
                          <section className="official-profile-section official-profile-committees" aria-labelledby="official-committees-heading">
                            <div className="official-profile-section-heading">
                              <div><span className="eyebrow">Legislative assignments</span><h4 id="official-committees-heading">Committee work</h4></div>
                            </div>
                            <div className="official-committee-columns">
                              {selectedOfficial.chairmanships?.length ? <div><h5>Chairperson</h5><ul className="popout-table-list">{selectedOfficial.chairmanships.map((committee) => <li key={committee}>{committee}</li>)}</ul></div> : null}
                              {selectedOfficial.committeeMemberships?.length ? <div><h5>Member</h5><ul className="popout-table-list">{selectedOfficial.committeeMemberships.map((committee) => <li key={committee}>{committee}</li>)}</ul></div> : null}
                            </div>
                          </section>
                        ) : null}

                        {profileTab !== "sources" && <section className="official-profile-section official-profile-records" aria-labelledby="official-records-heading">
                          <div className="official-profile-section-heading">
                            <div><span className="eyebrow">Source-linked activity</span><h4 id="official-records-heading">Public records</h4></div>
                            <Link className="official-records-browse" to="/government?tab=records" onClick={closeModal}>Browse city records <ArrowRight aria-hidden="true" /></Link>
                          </div>
                          <OfficialRecordGroups official={selectedOfficial} />
                        </section>}

                        {profileTab === "sources" && <section className="official-profile-sources" aria-label="Official sources">
                                <span className="eyebrow">Official sources · reviewed {VERIFIED_ON}</span>
                                <div className="popout-table-links">
                                  <a
                                    href={selectedOfficial.source.url}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    <span>Official profile · {selectedOfficial.source.label}</span>
                                    <ExternalLink aria-hidden="true" />
                                  </a>
                                  <a
                                    href={selectedOfficial.office.source.url}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    <span>Office contact · {selectedOfficial.office.source.label}</span>
                                    <ExternalLink aria-hidden="true" />
                                  </a>
                                </div>
                                {portrait ? <small className="popout-verified-date">{portrait.note}</small> : null}
                        </section>}
                      </div>
                    </div>
                  </article>
                </div>
              );
            })()}
          </>
        )}
      </section>
    </>
  );
}

function BarangaysPage() {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query.toLowerCase());
  const visible = barangayMicrosites.filter((item) =>
    `${item.name} ${item.slug} ${item.subdomainLabel} ${item.subdomainHost} ${item.subdomainAliases.join(" ")} ${item.punongBarangay} ${item.classification} ${item.officialRoster.officials.map((o) => o.name).join(" ")}`
      .toLowerCase()
      .includes(deferredQuery),
  );
  return (
    <>
      <PageHero
        eyebrow="Malaybalay barangay directory"
        title="Explore all 46 barangays."
        description="Search official population, DILG-verified barangay officials, public contacts, and full disclosure profiles."
        compact
      />
      <section className="section container government-directory-section">
        <div className="barangay-directory-tools"><label className="directory-search barangay-directory-search">
          <span className="sr-only">Search barangays</span>
          <Search />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by barangay, subdomain, or official name"
          />
        </label><span role="status">{visible.length} of {barangayMicrosites.length} barangays</span></div>
        <div className="data-notice barangay-contact-notice">
          <CircleAlert />
          <div>
            <strong>Verified public directory</strong>
            <p>
              Population counts follow the 2024 POPCEN (released 2026) and leadership records follow the DILG Barangay Officials Directory.
            </p>
          </div>
        </div>
        {visible.length === 0 && <div className="empty-state" role="status">No barangay matches this search. Try a barangay or official name.</div>}
        <div className="barangay-grid">
          {visible.map((barangay) => (
            <article key={barangay.name}>
              <div className="barangay-card-heading">
                <img
                  src={barangay.logo}
                  width="52"
                  height="52"
                  loading="lazy"
                  decoding="async"
                  alt={`${barangay.name} mark published by the City Government`}
                />
                <span className="barangay-card-context">
                  <strong>{barangay.classification} barangay</strong>
                  <small>PSGC {barangay.code}</small>
                </span>
              </div>
              <h2>{barangay.name}</h2>
              <div className="barangay-card-meta-lines">
                <p>
                  <span>Punong Barangay:</span>{" "}
                  <strong>{barangay.punongBarangay}</strong>
                </p>
                <p>
                  <span>Population:</span>{" "}
                  <strong>
                    {barangay.population.toLocaleString("en-PH")}
                  </strong>{" "}
                  <small>(2024 POPCEN)</small>
                </p>
              </div>
              <div className="barangay-contacts">
                {barangay.phone && (
                  <a href={`tel:${telephoneHref(barangay.phone)}`}>
                    <Phone />
                    {barangay.phone}
                  </a>
                )}
                {barangay.email && (
                  <a href={`mailto:${barangay.email}`}>
                    <Mail />
                    {barangay.email}
                  </a>
                )}
                {!barangay.phone && !barangay.email && (
                  <span>
                    <CircleAlert />
                    No public contact listed
                  </span>
                )}
              </div>
              <div className="barangay-card-actions">
                <Link
                  className="barangay-profile-link"
                  to={`/barangays/${barangay.slug}`}
                >
                  <span>Open profile</span>
                  <ArrowRight aria-hidden="true" />
                </Link>
                <a
                  className="office-microsite-link barangay-microsite-link"
                  href={barangay.subdomainUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Globe aria-hidden="true" />
                  <span className="office-url-text">
                    <span>{barangay.subdomainHost}</span>
                  </span>
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}

function BarangaySourceLink({
  source,
}: {
  source: BarangayMicrositeProfile["psgcSource"];
}) {
  return (
    <a href={source.url} target="_blank" rel="noreferrer">
      {source.label} <ExternalLink />
    </a>
  );
}

function BarangayServiceIcon({ title }: { title: string }) {
  const service = title.toLowerCase();

  if (service.includes("mediation")) return <Scale aria-hidden="true" />;
  if (service.includes("health")) return <HeartPulse aria-hidden="true" />;
  if (service.includes("social welfare")) return <HandHeart aria-hidden="true" />;
  if (service.includes("disaster")) return <ShieldAlert aria-hidden="true" />;
  if (service.includes("environment")) return <Leaf aria-hidden="true" />;
  return <FileCheck2 aria-hidden="true" />;
}

function BarangayMap({ profile }: { profile: BarangayMicrositeProfile }) {
  return <MalaybalayGisMap profile={profile} compactHeader />;
}

type BarangayPopoutState =
  | {
      kind: "official";
      official: BarangayOfficialRecord;
    }
  | {
      kind: "disclosure";
      item: BarangayDisclosureItem;
    }
  | {
      kind: "bid";
      bid: BidRecord;
    };

function formatPeso(amount: number | null) {
  if (amount === null) return "See PhilGEPS / Bid Abstract";
  return `₱${amount.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatMalaybalayDateTime(value: string) {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}

function formatPublishedPeso(amount: number | null) {
  return amount === null ? "Not published" : formatPeso(amount);
}

function disclosureAmountLabel(item: BarangayDisclosureItem) {
  if (item.sourceKind === "dpwh-contract") return "Portal accomplishment";
  if (item.sourceKind === "dpwh-procurement") return "Contract value";
  return item.category === "bids"
    ? "Published bid amount"
    : "Reported allocation / utilization";
}

function disclosureAmountValue(item: BarangayDisclosureItem) {
  if (item.sourceKind === "dpwh-contract") return item.completionRate;
  if (item.sourceKind === "dpwh-procurement") return "Not yet published";
  return formatPublishedPeso(item.utilizedAmount);
}

function disclosureBudgetLabel(item: BarangayDisclosureItem) {
  if (item.sourceKind === "dpwh-contract") return "DPWH contract cost";
  if (item.sourceKind === "dpwh-procurement") return "Contract cost";
  return "Published budget / ABC";
}

function disclosureEntityLabel(item: BarangayDisclosureItem) {
  if (item.sourceKind === "dpwh-contract") return "DPWH / contractor";
  if (item.sourceKind === "dpwh-procurement") return "Implementing agency / contractor";
  return item.category === "bids"
    ? "Published bidder outcome"
    : "Published implementing office";
}

function BarangayProfilePage({ slugOverride }: { slugOverride?: string }) {
  const { slug: routeSlug } = useParams();
  const profile = barangayMicrositeBySlug.get(slugOverride ?? routeSlug ?? "");
  const emergencyContacts = departments.filter((office) => office.emergency);
  const [bacSync, setBacSync] = useState<{ slug: string; data: BarangayBacSync | null; loading: boolean }>({ slug: "", data: null, loading: false });
  const [disclosureState, setDisclosureState] = useState<{
    slug?: string;
    filter: "all" | BarangayDisclosureCategory;
    query: string;
    popout: BarangayPopoutState | null;
  }>({
    slug: profile?.slug,
    filter: "all",
    query: "",
    popout: null,
  });

  const currentSlug = profile?.slug;
  const disclosureFilter =
    disclosureState.slug === currentSlug ? disclosureState.filter : "all";
  const disclosureQuery =
    disclosureState.slug === currentSlug ? disclosureState.query : "";
  const activePopout =
    disclosureState.slug === currentSlug ? disclosureState.popout : null;

  const setDisclosureFilter = useCallback(
    (filter: "all" | BarangayDisclosureCategory) => {
      setDisclosureState((prev) => ({
        slug: currentSlug,
        filter,
        query: prev.slug === currentSlug ? prev.query : "",
        popout: prev.slug === currentSlug ? prev.popout : null,
      }));
    },
    [currentSlug],
  );

  const setDisclosureQuery = useCallback(
    (query: string) => {
      setDisclosureState((prev) => ({
        slug: currentSlug,
        filter: prev.slug === currentSlug ? prev.filter : "all",
        query,
        popout: prev.slug === currentSlug ? prev.popout : null,
      }));
    },
    [currentSlug],
  );

  const setActivePopout = useCallback(
    (popout: BarangayPopoutState | null) => {
      setDisclosureState((prev) => ({
        slug: currentSlug,
        filter: prev.slug === currentSlug ? prev.filter : "all",
        query: prev.slug === currentSlug ? prev.query : "",
        popout,
      }));
    },
    [currentSlug],
  );

  useEffect(() => {
    if (!activePopout) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActivePopout(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activePopout, setActivePopout]);

  useEffect(() => {
    if (!profile) return;
    const previousTitle = document.title;
    document.title = `${profile.name} — BetterMC Barangay Profile`;
    return () => {
      document.title = previousTitle;
    };
  }, [profile]);

  useEffect(() => {
    if (!profile) return;
    const controller = new AbortController();
    fetch(`/api/barangay-procurement?slug=${encodeURIComponent(profile.slug)}`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json() as BarangayBacSync;
        if (!response.ok || !data.ok) throw new Error(data.error ?? `BAC source returned ${response.status}`);
        setBacSync({ slug: profile.slug, data, loading: false });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setBacSync({
          slug: profile.slug,
          data: { ok: false, checkedAt: new Date().toISOString(), sourceUrl: BAC_2026_SOURCE, records: [], error: error instanceof Error ? error.message : "BAC source unavailable" },
          loading: false,
        });
      });
    return () => controller.abort();
  }, [profile]);

  if (!profile) return <NotFoundPage />;

  const isHostBarangaySubdomain =
    typeof window !== "undefined" && Boolean(barangaySlugFromHostname(window.location.hostname, ""));
  const roster = profile.officialRoster;
  const disclosure = profile.fullDisclosure;
  const currentBacSync = bacSync.slug === profile.slug ? bacSync : null;
  const liveBids = currentBacSync?.data?.ok ? currentBacSync.data.records : [];
  const liveKeys = new Set(liveBids.map((record) => record.number));
  const visibleBids = [...liveBids, ...profile.bids.filter((record) => !liveKeys.has(record.number))];
  const normalizedDisclosureQuery = disclosureQuery.trim().toLowerCase();

  const categoryCounts = {
    all: disclosure.items.length,
    budget: disclosure.items.filter((item) => item.category === "budget").length,
    accomplishments: disclosure.items.filter(
      (item) => item.category === "accomplishments",
    ).length,
    bids: disclosure.items.filter((item) => item.category === "bids").length,
    projects: disclosure.items.filter((item) => item.category === "projects")
      .length,
  };

  const filteredDisclosureItems = disclosure.items.filter((item) => {
    if (disclosureFilter !== "all" && item.category !== disclosureFilter) {
      return false;
    }
    if (!normalizedDisclosureQuery) return true;
    return `${item.title} ${item.referenceNumber} ${item.subcategory} ${item.status} ${item.implementingOffice} ${item.summary}`
      .toLowerCase()
      .includes(normalizedDisclosureQuery);
  });

  return (
    <div className="barangay-site">
      <section className="barangay-hero" data-standalone={isHostBarangaySubdomain ? "true" : "false"}>
        <div
          className={`barangay-hero-image${profile.heroImage ? " has-photo" : ""}`}
          style={
            profile.heroImage
              ? ({
                  "--barangay-hero-url": `url("${profile.heroImage.url}")`,
                  "--barangay-hero-position":
                    profile.heroImage.position ?? "center",
                } as CSSProperties)
              : undefined
          }
          aria-hidden="true"
        >
          <span className="barangay-hero-image-blur" />
          <span className="barangay-hero-image-sharp" />
        </div>
        <div className="container barangay-hero-content">
          {!isHostBarangaySubdomain ? (
            <nav className="profile-hero-back-nav" aria-label={`${profile.name} profile navigation`}>
              <Link to="/barangays" className="profile-hero-back-link">
                <ArrowLeft aria-hidden="true" />
                <span>Back to barangays</span>
              </Link>
            </nav>
          ) : null}

          <div className="profile-hero-brand-group" role="group" aria-label={`BetterMC and Barangay ${profile.name}`}>
            <span className="profile-hero-brand-mark">
              <img src="/favicon-bettermc.png" alt="BetterMC logo" width="96" height="96" decoding="async" />
            </span>
            <div className="barangay-entity-lockup">
              <div className="barangay-logo-frame">
                <img
                  src={profile.logo}
                  width="124"
                  height="124"
                  decoding="async"
                  alt={`${profile.name} mark published by the City Government`}
                />
              </div>
            </div>
          </div>
          <div className="barangay-hero-copy">
            <span>Welcome to Barangay {profile.name}</span>
            <h1>{profile.name}</h1>
            <p>{profile.classification} barangay · Malaybalay City, Bukidnon</p>
            <p className="microsite-civic-note">Independent public-information profile by BetterMC. Not an official Barangay {profile.name} or City Government website.</p>
            <div className="barangay-hero-actions">
              {profile.phone && (
                <a
                  className="button hero-contrast-primary"
                  href={`tel:${telephoneHref(profile.phone)}`}
                >
                  <Phone aria-hidden="true" /> Call barangay
                </a>
              )}
              <a className="button secondary" href="#disclosure">
                <FileText aria-hidden="true" /> Full disclosure
              </a>
              <a className="button secondary" href="#emergency">
                <ShieldAlert aria-hidden="true" /> Emergency
              </a>
            </div>
          </div>
          <dl className="barangay-facts">
            <div>
              <dt>Population</dt>
              <dd>
                {profile.population.toLocaleString("en-PH")}
                <small>2024 POPCEN · released 2026</small>
              </dd>
            </div>
            <div>
              <dt>PSGC code</dt>
              <dd>{profile.code}</dd>
            </div>
            <div>
              <dt>Punong Barangay</dt>
              <dd>{profile.punongBarangay}</dd>
            </div>
          </dl>
          {profile.heroImage?.source && profile.heroImage.credit && (
            <a
              className="barangay-photo-credit"
              href={profile.heroImage.source.url}
              target="_blank"
              rel="noreferrer"
            >
              {profile.heroImage.credit}
              <ExternalLink aria-hidden="true" />
            </a>
          )}
        </div>
      </section>

      {!isHostBarangaySubdomain ? (
        <nav
          className="barangay-local-nav"
          aria-label={`${profile.name} page sections`}
        >
          <div className="container">
            <a href="#about">About</a>
            <a href="#leadership">Officials</a>
            <a href="#disclosure">Full disclosure</a>
            <a href="#projects">2026 BAC notices</a>
            <a href="#map">Map</a>
            <a href="#committees">Committees</a>
            <a href="#services">Services</a>
            <a href="#contacts">Contacts</a>
            <a href="#emergency">Emergency</a>
          </div>
        </nav>
      ) : null}

      <div className="barangay-profile-main container">
        <section id="about" tabIndex={-1} className="barangay-profile-section barangay-about">
          <div className="barangay-about-copy">
            <span className="eyebrow">About the barangay</span>
            <h2>Barangay overview</h2>
            <p>{profile.introduction}</p>
            <p className="barangay-about-detail">{profile.contextSummary}</p>
            <div className="barangay-about-stat-grid" aria-label="Barangay population context">
              <div>
                <span>Population rank</span>
                <strong>{profile.populationRank} of 46</strong>
              </div>
              <div>
                <span>Share of city population</span>
                <strong>{profile.cityPopulationShare.toFixed(2)}%</strong>
              </div>
            </div>
            <div className="barangay-about-scope">
              <span className="barangay-about-scope-icon">
                <ShieldCheck aria-hidden="true" />
              </span>
              <div>
                <strong>How to read this profile</strong>
                <span>{profile.recordScope}</span>
              </div>
            </div>
            <div className="barangay-eval-cta-strip">
              <Link
                className="button primary eval-cta-btn"
                to={`/evaluations?barangay=${profile.slug}`}
              >
                Rate {profile.name} SK &amp; Barangay Offices <ArrowRight aria-hidden="true" />
              </Link>
              <a
                className="button secondary eval-cta-btn"
                href={`https://evaluate.bettermalaybalay.cloud/?barangay=${encodeURIComponent(profile.slug)}`}
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink aria-hidden="true" />
                evaluate.bettermalaybalay.cloud
              </a>
            </div>
          </div>
          <aside className="barangay-source-card">
            <span className="barangay-icon-tile">
              <ShieldCheck aria-hidden="true" />
            </span>
            <strong>Where this information comes from</strong>
            <BarangaySourceLink source={profile.psgcSource} />
            <BarangaySourceLink source={profile.populationReleaseSource} />
            <BarangaySourceLink source={profile.leadershipSource} />
            <BarangaySourceLink source={profile.logoSource} />
            <small>
              Barangay sources reviewed through {BARANGAY_PROFILE_REVIEWED_ON}
            </small>
          </aside>
        </section>

        <section id="leadership" tabIndex={-1} className="barangay-profile-section">
          <SectionHeading
            title={`Barangay ${profile.name} officials`}
          >
            Published office contacts are shown where available. Open an
            official record for role details and the supporting public sources.
          </SectionHeading>

          <div className="barangay-official-table-wrap">
            <table className="barangay-official-table" aria-label={`Barangay ${profile.name} officials directory`}>
              <thead>
                <tr>
                  <th scope="col">Position</th>
                  <th scope="col">Official</th>
                  <th scope="col">Public contact</th>
                  <th scope="col"><span className="sr-only">Public record</span></th>
                </tr>
              </thead>
              <tbody>
                {[
                  roster.punongBarangay,
                  roster.barangaySecretary,
                  roster.skChairperson,
                  ...roster.sangguniangBarangayMembers.toSorted(
                    (a, b) => (a.kagawadOrder ?? 99) - (b.kagawadOrder ?? 99),
                  ),
                ].map((official) => (
                  <tr key={official.id}>
                    <td data-label="Position">{official.position}</td>
                    <td data-label="Official">
                      <strong className="barangay-official-name">{official.name}</strong>
                    </td>
                    <td data-label="Public contact">
                      <div className="barangay-official-contact-list">
                        {official.phone ? (
                          <a href={`tel:${telephoneHref(official.phone)}`}>{official.phone}</a>
                        ) : null}
                        {official.email ? (
                          <a href={`mailto:${official.email}`}>{official.email}</a>
                        ) : null}
                        {!official.phone && !official.email ? (
                          <span className="barangay-contact-muted">Contact not published</span>
                        ) : null}
                      </div>
                    </td>
                    <td data-label="Public record">
                      <button
                        type="button"
                        className="barangay-official-action"
                        onClick={() => setActivePopout({ kind: "official", official })}
                        aria-label={`Open ${official.name}'s public profile`}
                      >
                        View record
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section
          id="disclosure"
          tabIndex={-1}
          className="barangay-profile-section barangay-disclosure-section"
        >
          <SectionHeading
            eyebrow="Barangay full disclosure & audit trail"
            title={`Source-linked projects and funding in ${profile.name}`}
          >
            The archive below links the City’s 2023–2026 disclosure files.
            A record is assigned only when its cited source names this
            barangay. A procurement result is not treated as work started or
            completed unless a later source says so.
          </SectionHeading>

          <div
            className="barangay-disclosure-summary-strip"
            aria-label={`${profile.name} full disclosure summary`}
          >
            <div>
              <span>2026 City BDP entry</span>
              <strong>{formatPeso(disclosure.bdp2026Budget)}</strong>
              <small>
                Published in the City’s 2026 Q1 FDP Form 7
              </small>
            </div>
            <div>
              <span>Published project</span>
              <strong>{disclosure.bdp2026ProjectTitle}</strong>
              <small>
                City Barangay Development Projects section
              </small>
            </div>
            <div>
              <span>Published status</span>
              <strong>{disclosure.bdp2026Status}</strong>
              <small>
                Read as listed; not a completion confirmation
              </small>
            </div>
            <div>
              <span>Not published in this entry</span>
              <strong>Final cost, contractor & completion</strong>
              <small>
                Check later BAC, PhilGEPS, COA, or FDP records
              </small>
            </div>
          </div>

          <aside className="barangay-disclosure-archive" aria-label={`${profile.name} historical procurement archive and audit sources`}>
            <div>
              <span>Source archive</span>
              <strong>2023–2026 procurement and audit context</strong>
              <p>
                These City and COA documents are available for independent checking.
                A COA link provides city-wide audit context; it is not a per-project
                completion register. This archive is not presented as a complete
                register of every work item.
              </p>
            </div>
            <div className="barangay-disclosure-archive-links">
              {disclosure.historicalSources.map((source) => (
                <a
                  key={source.url}
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  <FileCheck2 aria-hidden="true" />
                  <span>{source.label.replace("City of Malaybalay — ", "")}</span>
                  <ExternalLink aria-hidden="true" />
                </a>
              ))}
            </div>
          </aside>

          <div className="barangay-disclosure-controls">
            <div
              className="barangay-disclosure-tabs"
              role="tablist"
              aria-label={`Filter ${profile.name} disclosure records by category`}
            >
              {(
                [
                  ["all", `All records (${categoryCounts.all})`],
                  ["budget", `Budget (${categoryCounts.budget})`],
                  [
                    "accomplishments",
                    `Accomplishments (${categoryCounts.accomplishments})`,
                  ],
                  ["bids", `Bids & awards (${categoryCounts.bids})`],
                  ["projects", `Projects (${categoryCounts.projects})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={disclosureFilter === key}
                  className={disclosureFilter === key ? "is-active" : ""}
                  onClick={() => setDisclosureFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="barangay-disclosure-search">
              <span className="sr-only">
                Search {profile.name} disclosure records
              </span>
              <Search aria-hidden="true" />
              <input
                value={disclosureQuery}
                onChange={(event) => setDisclosureQuery(event.target.value)}
                placeholder={`Filter ${profile.name} budget, accomplishments, bids, or contractors…`}
              />
            </label>
          </div>

          <div className="barangay-disclosure-grid">
            {filteredDisclosureItems.map((item) => (
              <article
                key={item.id}
                className="barangay-disclosure-card is-interactive-card"
                onClick={() => setActivePopout({ kind: "disclosure", item })}
              >
                <div className="barangay-disclosure-card-body">
                  <div className="barangay-record-meta">
                    <span className={`barangay-record-type is-${item.category}`}>
                      {item.sourceKind === "dpwh-contract" ||
                      item.sourceKind === "dpwh-procurement"
                        ? "DPWH infrastructure"
                        : item.category === "budget"
                        ? "Budget"
                        : item.category === "accomplishments"
                          ? "Accomplishment"
                          : item.category === "bids"
                            ? "Bid result"
                            : "Project"}
                    </span>
                    <span>{item.referenceNumber}</span>
                  </div>
                  <small className="barangay-disclosure-sub">
                    {item.subcategory} · {item.period}
                  </small>
                  <h3>{item.title}</h3>
                  <p>{item.summary}</p>
                  <dl className="barangay-disclosure-metrics">
                    <div>
                      <dt>{disclosureBudgetLabel(item)}</dt>
                      <dd>{formatPublishedPeso(item.approvedBudget)}</dd>
                    </div>
                    <div>
                      <dt>{disclosureAmountLabel(item)}</dt>
                      <dd>{disclosureAmountValue(item)}</dd>
                    </div>
                    <div>
                      <dt>Published status</dt>
                      <dd>{item.status}</dd>
                    </div>
                    <div>
                      <dt>{disclosureEntityLabel(item)}</dt>
                      <dd>{item.implementingOffice}</dd>
                    </div>
                  </dl>
                  <div
                    className="barangay-disclosure-citations"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <a
                      href={item.primarySource.url}
                      target="_blank"
                      rel="noreferrer"
                      className="barangay-primary-citation"
                    >
                      <FileCheck2 aria-hidden="true" />
                      {item.primarySource.label}
                      <ExternalLink aria-hidden="true" />
                    </a>
                    <div className="barangay-backup-citations">
                      <span>Backup references:</span>
                      {item.backupSources.map((backup) => (
                        <a
                          key={`${item.id}-${backup.url}`}
                          href={backup.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {backup.label.split("—")[0].trim()}{" "}
                          <ExternalLink aria-hidden="true" />
                        </a>
                      ))}
                    </div>
                  </div>
                  <div className="barangay-disclosure-card-footer">
                    <button
                      type="button"
                      className="barangay-popout-btn"
                      onClick={(event) => {
                        event.stopPropagation();
                        setActivePopout({ kind: "disclosure", item });
                      }}
                    >
                      Open full details & discussion{" "}
                      <ArrowRight aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <EmbeddedEvaluationWidget
          barangaySlug={profile.slug}
          barangayName={profile.name}
          compact
        />

        {(() => {
          const centroid = MALAYBALAY_CENTROIDS[profile.code];
          return (
            <WeatherPanel
              locationName={`Barangay ${profile.name}`}
              latitude={centroid ? centroid[1] : undefined}
              longitude={centroid ? centroid[0] : undefined}
              compact
            />
          );
        })()}
        <CitywideWeatherBulletin compact />

        <section
          id="map"
          tabIndex={-1}
          className="barangay-profile-section barangay-map-section"
        >
          <SectionHeading
            eyebrow="Map"
            title={`${profile.name} flood hazard and boundary map`}
          >
            View the selected barangay against UP Project NOAH return-period flood zones, mapped waterways, and public facilities. Flood zones are scenario-based hazard areas, not live flood observations; barangay geometry is indicative, not a legal survey.
          </SectionHeading>
          <BarangayMap profile={profile} />
          <div className="barangay-map-disclaimer">
            <CircleAlert aria-hidden="true" />
            <p>
              Indicative PSA/NAMRIA-derived geometry · PSGC {profile.code} · not
              a legal survey.
            </p>
            <a
              href={profile.boundarySource.url}
              target="_blank"
              rel="noreferrer"
            >
              Review boundary provenance <ExternalLink aria-hidden="true" />
            </a>
          </div>
        </section>

        <section id="projects" tabIndex={-1} className="barangay-profile-section">
          <SectionHeading
            eyebrow="2026 procurement"
            title={`City BAC notices naming ${profile.name}`}
          >
            These are published BAC notices naming this barangay. A notice is not an
            award, expenditure, completion report, or personal achievement.
            Opening dates may have passed; open the official file to check the
            current status.
          </SectionHeading>
          <p className="barangay-bac-sync-status" role="status">
            {!currentBacSync || currentBacSync.loading
              ? "Checking the official City BAC index…"
              : currentBacSync?.data?.ok
                ? `Official BAC index checked ${formatMalaybalayDateTime(currentBacSync.data.checkedAt)}. ${liveBids.length} current index match${liveBids.length === 1 ? "" : "es"}; older reviewed notices remain labeled by their source date.`
                : `Live BAC check unavailable. Showing the source-linked extract reviewed ${BAC_2026_VERIFIED_ON}.`}
          </p>
          {visibleBids.length ? (
            <div className="barangay-bid-list">
              {visibleBids.slice(0, 6).map((record, index) => (
                <div
                  key={`${record.url}-${index}`}
                  className="barangay-bid-item-card"
                >
                  <a
                    href={record.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <span>{record.stage}</span>
                    <strong>{record.number}</strong>
                    <p>{record.title.replace(/^ITB-2026-\d+\.?\s*/i, "")}</p>
                    {record.openingAt && (
                      <small>
                        Published opening: {formatMalaybalayDateTime(record.openingAt)}
                      </small>
                    )}
                    <ExternalLink aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    className="barangay-bid-popout-btn"
                    onClick={() =>
                      setActivePopout({ kind: "bid", bid: record })
                    }
                  >
                    Open record details <ArrowRight aria-hidden="true" />
                  </button>
                </div>
              ))}
              {visibleBids.length > 6 && (
                <details>
                  <summary>Show {visibleBids.length - 6} more records</summary>
                  <div>
                    {visibleBids.slice(6).map((record, index) => (
                      <div
                        key={`${record.url}-more-${index}`}
                        className="barangay-bid-item-card"
                      >
                        <a
                          href={record.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <span>{record.stage}</span>
                          <strong>{record.number}</strong>
                          <p>{record.title.replace(/^ITB-2026-\d+\.?\s*/i, "")}</p>
                          {record.openingAt && (
                            <small>
                              Published opening: {formatMalaybalayDateTime(record.openingAt)}
                            </small>
                          )}
                          <ExternalLink aria-hidden="true" />
                        </a>
                        <button
                          type="button"
                          className="barangay-bid-popout-btn"
                          onClick={() =>
                            setActivePopout({ kind: "bid", bid: record })
                          }
                        >
                          Open record details <ArrowRight aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </div>
          ) : (
            <div className="barangay-project-empty">
              <CircleAlert aria-hidden="true" />
              <p>
                No 2026 BAC notice on the reviewed source page explicitly
                matched this barangay. See the{" "}
                <a href="#disclosure">Full Disclosure section above</a> for{" "}
                {profile.name}’s {formatPeso(disclosure.bdp2026Budget)}
                {" "}source-listed City BDP entry. The absence of a matched BAC
                notice is not evidence that a project was not procured.
              </p>
              <a href={BAC_2026_SOURCE} target="_blank" rel="noreferrer">
                Check the official BAC page <ExternalLink aria-hidden="true" />
              </a>
            </div>
          )}
        </section>

        <section id="committees" tabIndex={-1} className="barangay-profile-section">
          <SectionHeading
            eyebrow="Committee transparency"
            title="Common committee areas"
          >
            While all 7 Sangguniang Barangay Members and the SK Chairperson are
            verified above from the DILG directory, the national directory table
            does not specify which Kagawad chairs each standing committee below.
          </SectionHeading>
          <div className="barangay-committee-grid">
            {profile.committeeAreas.map((committee) => (
              <article key={committee}>
                <span className="barangay-icon-tile is-compact">
                  <Check aria-hidden="true" />
                </span>
                <div>
                  <h3>{committee}</h3>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="services" tabIndex={-1} className="barangay-profile-section">
          <SectionHeading
            eyebrow="Resident guide"
            title="Services to ask about at the barangay hall"
          >
            Availability, documents, fees, and schedules can vary. Confirm
            directly with the barangay before travelling.
          </SectionHeading>
          {isHostBarangaySubdomain ? (
            <a
              className="button secondary barangay-document-link"
              href={`${MAIN_BETTERMC_PORTAL.url}/documents/barangays/${profile.slug}`}
            >
              Open Barangay {profile.name} document guide <ExternalLink aria-hidden="true" />
            </a>
          ) : (
            <Link className="button secondary barangay-document-link" to={`/documents/barangays/${profile.slug}`}>
              Open Barangay {profile.name} document guide <ArrowRight aria-hidden="true" />
            </Link>
          )}
          <div className="barangay-services-grid">
            {profile.serviceAreas.map((service) => (
              <article key={service.title}>
                <span className="barangay-icon-tile">
                  <BarangayServiceIcon title={service.title} />
                </span>
                <h3>{service.title}</h3>
                <p>{service.description}</p>
              </article>
            ))}
          </div>
          <div className="barangay-checklist-wrap">
            <InteractiveChecklist
              title={`Barangay ${profile.name} Clearance & Document Checklist`}
              sections={buildBarangayChecklistSections(profile.name)}
              steps={[
                `Confirm the specific Barangay ${profile.name} form, ordinance fee, and signatory hours at the Barangay Hall.`,
                "Bring 1 valid government-issued ID, current Cedula, and any required Purok/Sitio endorsement.",
                "Specify the exact purpose and recipient office for your Clearance, Indigency, or Residency request.",
                "Collect your Official Receipt (or claim RA 11261 First-Time Jobseeker exemption if eligible) upon release.",
              ]}
              guideNote={`Issuing office: Barangay ${profile.name} Hall · Punong Barangay: ${profile.punongBarangay}${profile.phone ? ` · Contact: ${profile.phone}` : ""}`}
              downloadTitle={`Barangay ${profile.name} — Resident Document Checklist`}
              downloadSubtitle={`PSGC ${profile.code} · Malaybalay City, Bukidnon`}
              entityLabel={`Barangay ${profile.name}`}
              downloadFilename={`barangay-${profile.slug}-checklist.pdf`}
              metadata={[
                { label: "Barangay", value: `Barangay ${profile.name}` },
                { label: "Punong Barangay", value: profile.punongBarangay },
                ...(profile.phone ? [{ label: "Contact", value: profile.phone }] : []),
              ]}
              storageKey={`barangay-${profile.slug}`}
            />
          </div>
        </section>

        <section
          id="contacts"
          tabIndex={-1}
          className="barangay-profile-section barangay-contact-section"
        >
          <div>
            <span className="eyebrow">Contact the barangay</span>
            <h2>Use the published public channels</h2>
            <p>
              These details are reproduced from the reviewed public directory.
              Personal or unverified numbers are not added.
            </p>
          </div>
          <div className="barangay-contact-card">
            <h3>{profile.name} barangay contact</h3>
            {profile.phone ? (
              <a href={`tel:${telephoneHref(profile.phone)}`}>
                <Phone />
                {profile.phone}
              </a>
            ) : (
              <span>
                <CircleAlert />
                No complete public phone listed
              </span>
            )}
            {profile.email ? (
              <a href={`mailto:${profile.email}`}>
                <Mail />
                {profile.email}
              </a>
            ) : (
              <span>
                <CircleAlert />
                No public email listed
              </span>
            )}
            <a
              href="https://www.facebook.com/profile.php?id=100063747444247"
              target="_blank"
              rel="noreferrer"
            >
              <FacebookIcon /> City Government official Facebook
            </a>
            <a
              href={`https://${profile.subdomainHost}`}
              target="_blank"
              rel="noreferrer"
            >
              <Globe aria-hidden="true" /> {profile.subdomainHost}
            </a>
            <BarangaySourceLink source={profile.leadershipSource} />
          </div>
        </section>

        <section
          id="emergency"
          tabIndex={-1}
          className="barangay-profile-section barangay-emergency-section"
        >
          <SectionHeading
            eyebrow="Citywide emergency contacts"
            title="Urgent help across Malaybalay"
          >
            Call the appropriate response office. For immediate danger, clearly
            state your barangay, landmark, and callback number.
          </SectionHeading>
          <div className="barangay-emergency-grid">
            {emergencyContacts.map((office) => (
              <article key={office.name}>
                <span className="barangay-icon-tile is-emergency">
                  <HeartPulse aria-hidden="true" />
                </span>
                <div>
                  <h3>{office.name}</h3>
                  <a href={`tel:${telephoneHref(office.phone)}`}>
                    {office.phone}
                  </a>
                  {office.email && (
                    <a href={`mailto:${office.email}`}>{office.email}</a>
                  )}
                </div>
              </article>
            ))}
          </div>
          <SourceNote
            url={emergencyContacts[0].source.url}
            label="Official City Government contact directory"
            date={VERIFIED_ON}
          />
        </section>
      </div>

      {activePopout && (
        <div
          className="barangay-popout-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`${profile.name} detail and discussion popout`}
          onClick={() => setActivePopout(null)}
        >
          <div
            className="barangay-popout-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="barangay-popout-header">
              <div className="barangay-popout-brand">
                <img
                  src={profile.logo}
                  width="44"
                  height="44"
                  alt=""
                  aria-hidden="true"
                />
                <div>
                  <span className="eyebrow">
                    Barangay {profile.name} · PSGC {profile.code}
                  </span>
                  <h3>
                    {activePopout.kind === "disclosure"
                      ? activePopout.item.title
                      : activePopout.kind === "official"
                        ? `${activePopout.official.name} (${activePopout.official.position})`
                        : `${activePopout.bid.number} — ${activePopout.bid.title.replace(/^ITB-2026-\d+\.?\s*/i, "")}`}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                className="barangay-popout-close"
                aria-label="Close popout details"
                onClick={() => setActivePopout(null)}
              >
                <X aria-hidden="true" />
              </button>
            </div>

            <div className="barangay-popout-body">
              {activePopout.kind === "disclosure" && (
                <>
                  <section
                    className="barangay-popout-evidence"
                    aria-label="Published record details"
                  >
                    <div className="barangay-popout-evidence-heading">
                      <span>Source-linked record</span>
                      <p>
                        The fields below reproduce only the amount, status, and
                        entity information supplied by the cited record.
                      </p>
                    </div>
                    <dl className="barangay-popout-grid">
                      <div>
                        <dt>Reference number</dt>
                        <dd>{activePopout.item.referenceNumber}</dd>
                      </div>
                      <div>
                        <dt>Disclosure category & period</dt>
                        <dd>
                          {activePopout.item.subcategory} ·{" "}
                          {activePopout.item.period}
                        </dd>
                      </div>
                      <div>
                        <dt>{disclosureBudgetLabel(activePopout.item)}</dt>
                        <dd>{formatPublishedPeso(activePopout.item.approvedBudget)}</dd>
                      </div>
                      <div>
                        <dt>{disclosureAmountLabel(activePopout.item)}</dt>
                        <dd>{disclosureAmountValue(activePopout.item)}</dd>
                      </div>
                      <div>
                      <dt>Published outcome / schedule</dt>
                        <dd>
                          {activePopout.item.status}
                          {activePopout.item.contractDuration
                            ? ` · ${activePopout.item.contractDuration}`
                            : ""}
                        </dd>
                      </div>
                      <div>
                        <dt>{disclosureEntityLabel(activePopout.item)}</dt>
                        <dd>{activePopout.item.implementingOffice}</dd>
                      </div>
                    </dl>
                    <p className="barangay-popout-evidence-note">
                      Estimated cost, final actual cost, change orders, start
                      dates, completion dates, and a contractor are shown only
                      when the cited record publishes them. An omitted field is
                      not inferred by BetterMC.
                    </p>
                  </section>
                  <div className="barangay-popout-discussion">
                    <h4>What this public record shows</h4>
                    <p>{activePopout.item.discussion.whatThisRecordShows}</p>
                    <details className="barangay-popout-details">
                      <summary>Audit context and independent verification</summary>
                      <p>{activePopout.item.discussion.budgetAndAuditContext}</p>
                      <p>{activePopout.item.discussion.howToVerify}</p>
                    </details>
                  </div>
                  <div className="barangay-popout-sources">
                    <h4>Primary & backup references</h4>
                    <a
                      href={activePopout.item.primarySource.url}
                      target="_blank"
                      rel="noreferrer"
                      className="barangay-popout-source-primary"
                    >
                      <FileCheck2 aria-hidden="true" />
                      <div>
                        <strong>
                          Primary source: {activePopout.item.primarySource.label}
                        </strong>
                        <small>
                          Verified on{" "}
                          {activePopout.item.primarySource.verifiedOn}
                        </small>
                      </div>
                      <ExternalLink aria-hidden="true" />
                    </a>
                    <div className="barangay-popout-backup-list">
                      {activePopout.item.backupSources.map((source) => (
                        <a
                          key={source.url}
                          href={source.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <span>Backup reference: {source.label}</span>
                          <ExternalLink aria-hidden="true" />
                        </a>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {activePopout.kind === "official" && (() => {
                const roleInfo = getOfficialRoleScope(
                  activePopout.official.position,
                  profile.name,
                );
                return (
                  <>
                    <dl className="barangay-popout-grid">
                      <div>
                        <dt>Official name</dt>
                        <dd>{activePopout.official.name}</dd>
                      </div>
                      <div>
                        <dt>DILG registry full name</dt>
                        <dd>{activePopout.official.fullRegistryName}</dd>
                      </div>
                      <div>
                        <dt>Position</dt>
                        <dd>{roleInfo.badge}</dd>
                      </div>
                      <div>
                        <dt>Barangay & DILG code</dt>
                        <dd>
                          Barangay {profile.name} (PSGC {profile.code} · DILG
                          Brgy Code {activePopout.official.dilgBarangayCode})
                        </dd>
                      </div>
                      <div>
                        <dt>Published telephone</dt>
                        <dd>
                          {activePopout.official.phone ? (
                            <a
                              href={`tel:${telephoneHref(activePopout.official.phone)}`}
                            >
                              {activePopout.official.phone}
                            </a>
                          ) : (
                            activePopout.official.phoneHygieneNote
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt>Published email</dt>
                        <dd>
                          {activePopout.official.email ? (
                            <a href={`mailto:${activePopout.official.email}`}>
                              {activePopout.official.email}
                            </a>
                          ) : (
                            "No individual email published in the DILG directory row"
                          )}
                        </dd>
                      </div>
                    </dl>
                    <div className="barangay-popout-discussion">
                      <h4>Statutory basis & role in Barangay {profile.name}</h4>
                      <p>
                        <strong>{roleInfo.statutoryBasis}:</strong>{" "}
                        {roleInfo.summary}
                      </p>
                      <h4>Editorial & governance context</h4>
                      <p>{roleInfo.governanceNote}</p>
                      <h4>Contact verification note</h4>
                      <p>{activePopout.official.phoneHygieneNote}</p>
                    </div>
                    <div className="barangay-popout-sources">
                      <h4>Primary & backup references</h4>
                      <a
                        href={DILG_DIRECTORY_INDEX_SOURCE.url}
                        target="_blank"
                        rel="noreferrer"
                        className="barangay-popout-source-primary"
                      >
                        <ShieldCheck aria-hidden="true" />
                        <div>
                          <strong>
                            Primary source: {DILG_DIRECTORY_INDEX_SOURCE.label}
                          </strong>
                          <small>
                            Verified on {DILG_DIRECTORY_INDEX_SOURCE.verifiedOn}
                          </small>
                        </div>
                        <ExternalLink aria-hidden="true" />
                      </a>
                      <div className="barangay-popout-backup-list">
                        <a
                          href={activePopout.official.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <span>
                            Backup reference: DILG BOPS Master Filter API —
                            Barangay {profile.name}
                          </span>
                          <ExternalLink aria-hidden="true" />
                        </a>
                        <a
                          href={CITY_BARANGAY_DIRECTORY_SOURCE.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <span>
                            Backup reference:{" "}
                            {CITY_BARANGAY_DIRECTORY_SOURCE.label}
                          </span>
                          <ExternalLink aria-hidden="true" />
                        </a>
                        {activePopout.official.position ===
                          "SK Chairperson" && (
                          <a
                            href={SK_FUNCTIONALITY_ORDINANCE_SOURCE.url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <span>
                              Related local measure:{" "}
                              {SK_FUNCTIONALITY_ORDINANCE_SOURCE.label}
                            </span>
                            <ExternalLink aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>
                  </>
                );
              })()}

              {activePopout.kind === "bid" && (
                <>
                  <dl className="barangay-popout-grid">
                    <div>
                      <dt>ITB / Notice number</dt>
                      <dd>{activePopout.bid.number}</dd>
                    </div>
                    <div>
                      <dt>Procurement stage</dt>
                      <dd>{activePopout.bid.stage}</dd>
                    </div>
                    <div>
                      <dt>Matched barangay</dt>
                      <dd>Barangay {profile.name}</dd>
                    </div>
                    <div>
                      <dt>{activePopout.bid.sourceCheckedAt ? "Index checked" : "Review date"}</dt>
                      <dd>{activePopout.bid.sourceCheckedAt ? formatMalaybalayDateTime(activePopout.bid.sourceCheckedAt) : BAC_2026_VERIFIED_ON}</dd>
                    </div>
                    {activePopout.bid.openingAt && (
                      <div>
                        <dt>Published opening</dt>
                        <dd>
                          {formatMalaybalayDateTime(activePopout.bid.openingAt)}
                        </dd>
                      </div>
                    )}
                  </dl>
                  <div className="barangay-popout-discussion">
                    <h4>What this 2026 BAC notice means</h4>
                    <p>
                      This Invitation to Bid / Request for Quotation (
                      <strong>{activePopout.bid.number}</strong>) was published
                      by the City Government of Malaybalay Bids and Awards
                      Committee (BAC) for 2026 procurement and explicitly names
                      Barangay {profile.name}.
                    </p>
                    {activePopout.bid.openingAt && (
                      <p>
                        The BAC index schedules the opening at{" "}
                        <strong>
                          {formatMalaybalayDateTime(activePopout.bid.openingAt)}
                        </strong>
                        . This is an opening schedule, not evidence of an award
                        or completed work.
                      </p>
                    )}
                    <h4>Why a bidding notice is distinct from an award</h4>
                    <p>
                      Under Republic Act No. 9184, an Invitation to Bid (ITB)
                      invites qualified contractors or suppliers to submit
                      sealed bids. To check whether this notice progressed to a
                      contract award or physical completion, compare it against
                      the 2026 Q1/Q2 Bid Results (FDP Form 10a) and 20% NTA
                      Utilization Reports in the Full Disclosure section above.
                    </p>
                  </div>
                  <div className="barangay-popout-sources">
                    <h4>Primary & backup references</h4>
                    <a
                      href={activePopout.bid.url}
                      target="_blank"
                      rel="noreferrer"
                      className="barangay-popout-source-primary"
                    >
                      <FileText aria-hidden="true" />
                      <div>
                        <strong>
                          Primary source: Official BAC Notice File (
                          {activePopout.bid.number})
                        </strong>
                        <small>{activePopout.bid.sourceCheckedAt ? `BAC index checked ${formatMalaybalayDateTime(activePopout.bid.sourceCheckedAt)}` : `Reviewed on ${BAC_2026_VERIFIED_ON}`}</small>
                      </div>
                      <ExternalLink aria-hidden="true" />
                    </a>
                    <div className="barangay-popout-backup-list">
                      <a
                        href={BAC_2026_SOURCE}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <span>
                          Backup reference: BAC Malaybalay 2026 Bidding
                          Opportunities Index
                        </span>
                        <ExternalLink aria-hidden="true" />
                      </a>
                      <a
                        href="https://sakata.malaybalaycity.gov.ph/wp-content/uploads/2026/09/BID-RESULTS-ON-CIVIL-WORKS-GOOD-AND-SERVICES-AND-CONSULTING-SERVICES2026-Q2.pdf"
                        target="_blank"
                        rel="noreferrer"
                      >
                        <span>
                          Backup reference: 2026 Q2 Official Bid Results (FDP
                          Form 10a)
                        </span>
                        <ExternalLink aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </>
              )}

            </div>
          </div>
        </div>
      )}
    </div>
  );
}

type ServiceSelectOption = {
  value: string;
  label: string;
  group?: string;
};

/**
 * Accessible single-select dropdown with grouped options and type-to-filter.
 * Replaces native <select> so long lists (46 barangays) stay compact, readable
 * and on-brand across desktop and mobile.
 */
function ServiceSelect({
  id,
  label,
  value,
  options,
  onChange,
  searchPlaceholder = "Search…",
  className = "",
}: {
  id: string;
  label: string;
  value: string;
  options: ServiceSelectOption[];
  onChange: (value: string) => void;
  searchPlaceholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listId = `${id}-listbox`;
  const searchable = options.length > 8;

  const selected = options.find((option) => option.value === value);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return options;
    return options.filter(
      (option) =>
        option.label.toLowerCase().includes(needle) ||
        option.group?.toLowerCase().includes(needle),
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const handlePointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handlePointer);
    return () => document.removeEventListener("mousedown", handlePointer);
  }, [open]);

  useEffect(() => {
    if (open && searchable) searchRef.current?.focus();
  }, [open, searchable]);

  useEffect(() => {
    if (!open) return;
    const activeOption = document.getElementById(`${id}-option-${activeIndex}`);
    activeOption?.scrollIntoView?.({ block: "nearest" });
  }, [activeIndex, id, open]);

  const openMenu = () => {
    setQuery("");
    setActiveIndex(Math.max(0, options.findIndex((option) => option.value === value)));
    setOpen(true);
  };

  const choose = (option: ServiceSelectOption) => {
    onChange(option.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (event: ReactKeyboardEvent) => {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
        event.preventDefault();
        openMenu();
      }
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => Math.min(filtered.length - 1, index + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(0, index - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const option = filtered[activeIndex];
      if (option) choose(option);
    }
  };

  return (
    <div
      className={`service-select ${className}`.trim()}
      ref={rootRef}
      onKeyDown={handleKeyDown}
    >
      <button
        ref={triggerRef}
        type="button"
        id={id}
        className="service-select-trigger"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && filtered[activeIndex] ? `${id}-option-${activeIndex}` : undefined}
        onClick={() => (open ? setOpen(false) : openMenu())}
      >
        <span>{selected?.label ?? "Select"}</span>
        <ChevronDown aria-hidden="true" />
      </button>
      {open && (
        <div className="service-select-menu">
          {searchable && (
            <input
              ref={searchRef}
              type="search"
              className="service-select-search"
              placeholder={searchPlaceholder}
              aria-label={`${label} search`}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActiveIndex(0);
              }}
            />
          )}
          <ul id={listId} role="listbox" aria-label={label} className="service-select-list">
            {filtered.length === 0 && (
              <li className="service-select-empty" role="presentation">
                No matches
              </li>
            )}
            {filtered.map((option, index) => {
              const showGroup = option.group && option.group !== filtered[index - 1]?.group;
              return (
                <Fragment key={option.value}>
                  {showGroup && (
                    <li className="service-select-group" role="presentation">
                      {option.group}
                    </li>
                  )}
                  <li
                    id={`${id}-option-${index}`}
                    role="option"
                    aria-selected={option.value === value}
                    className={`service-select-option${index === activeIndex ? " is-active" : ""}${
                      option.value === value ? " is-selected" : ""
                    }`}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => choose(option)}
                  >
                    <span>{option.label}</span>
                    {option.value === value && <Check aria-hidden="true" />}
                  </li>
                </Fragment>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function barangayOptions(): ServiceSelectOption[] {
  const toOption = (b: (typeof barangayMicrosites)[number], group: string) => ({
    value: b.slug,
    label: `Brgy. ${b.name}`,
    group,
  });
  return [
    { value: "city-center", label: "Malaybalay City Proper (Poblacion)" },
    ...barangayMicrosites.filter((b) => b.classification === "Urban").map((b) => toOption(b, "Urban barangays")),
    ...barangayMicrosites.filter((b) => b.classification === "Rural").map((b) => toOption(b, "Rural barangays")),
  ];
}

function BarangayOriginSelect({
  selectedSlug,
  onChange,
  onDetectLocation,
  isDetecting,
}: {
  selectedSlug: string;
  onChange: (slug: string) => void;
  onDetectLocation?: () => void;
  isDetecting?: boolean;
}) {
  return (
    <div className="service-origin-bar" aria-label="Select your location for nearest service providers">
      <div className="service-origin-info">
        <span className="service-origin-icon" aria-hidden="true">
          <MapPin />
        </span>
        <div>
          <span className="eyebrow">Your Location in Malaybalay City</span>
          <strong>Nearest providers calculated from your barangay</strong>
        </div>
      </div>
      <div className="service-origin-controls">
        <ServiceSelect
          id="service-origin-select"
          className="service-origin-select-wrap"
          label="Select Barangay origin"
          value={selectedSlug}
          options={barangayOptions()}
          onChange={onChange}
          searchPlaceholder="Search barangay…"
        />
        {onDetectLocation && (
          <button
            type="button"
            className="button secondary service-gps-btn"
            onClick={onDetectLocation}
            disabled={isDetecting}
            title="Detect nearest barangay via device GPS"
          >
            <Navigation aria-hidden="true" />
            <span>{isDetecting ? "Locating…" : "Use GPS"}</span>
          </button>
        )}
      </div>
    </div>
  );
}

function TransactionModal({
  provider,
  transaction,
  categoryTitle,
  categorySlug,
  userOriginLabel,
  onClose,
}: {
  provider: ServiceProvider;
  transaction: ServiceTransactionOption;
  categoryTitle: string;
  categorySlug: string;
  userOriginLabel: string;
  onClose: () => void;
}) {
  const [checkedReqs, setCheckedReqs] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);
  const txRef = useMemo(
    () => generateTransactionReference(categorySlug, provider.id, transaction.id),
    [categorySlug, provider.id, transaction.id],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const toggleReq = (req: string) => {
    setCheckedReqs((prev) => ({ ...prev, [req]: !prev[req] }));
  };

  const handleCopyRef = async () => {
    try {
      await navigator.clipboard.writeText(txRef);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      // fallback
    }
  };

  const completedCount = transaction.requirements.filter((r) => checkedReqs[r]).length;
  const totalCount = transaction.requirements.length;
  const isAllReady = totalCount > 0 && completedCount === totalCount;
  const sanitizedActionUrl = sanitizeExternalServiceUrl(transaction.actionUrl);

  return (
    <div
      className="barangay-popout-backdrop service-tx-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`${transaction.title} Transaction Guide & Checklist`}
      onClick={onClose}
    >
      <div
        className="barangay-popout-modal service-tx-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="barangay-popout-header">
          <div className="barangay-popout-brand">
            <span className="barangay-icon-tile">
              <ServiceCategoryIcon slug={categorySlug} />
            </span>
            <div>
              <span className="eyebrow">
                {categoryTitle} · {provider.jurisdiction}
              </span>
              <h3>{transaction.title}</h3>
            </div>
          </div>
          <button
            type="button"
            className="barangay-popout-close"
            aria-label="Close transaction guide"
            onClick={onClose}
          >
            <X aria-hidden="true" />
          </button>
        </div>

        <div className="barangay-popout-body service-tx-body">
          {/* Reference & Quick Facts Banner */}
          <div className="service-tx-ref-card">
            <div className="service-tx-ref-main">
              <span className="service-tx-ref-label">Official Tracking Reference:</span>
              <code className="service-tx-ref-code">{txRef}</code>
              <button
                type="button"
                className="button secondary service-copy-btn"
                onClick={handleCopyRef}
                title="Copy reference code to clipboard"
              >
                {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                <span>{copied ? "Copied!" : "Copy Code"}</span>
              </button>
            </div>
            <div className="service-tx-badges">
              <span className="service-stat-badge">
                <Clock3 aria-hidden="true" />
                <strong>Processing:</strong> {transaction.processingTime}
              </span>
              <span className="service-stat-badge">
                <ReceiptText aria-hidden="true" />
                <strong>Fees:</strong> {transaction.feeSchedule}
              </span>
              <span className="service-stat-badge is-origin">
                <MapPin aria-hidden="true" />
                <strong>For:</strong> {userOriginLabel}
              </span>
            </div>
          </div>

          {/* Provider Destination Info */}
          <div className="service-tx-facility-summary">
            <strong>Responsible Provider & Cashier:</strong>
            <p>
              {provider.name} · {provider.address} ({provider.hours})
            </p>
            <small>Accepted E-Payment Channels: {provider.epaymentChannel}</small>
          </div>

          {/* Interactive Requirements Checklist */}
          <section className="service-tx-section" aria-label="Requirements checklist">
            <div className="service-tx-section-head">
              <h4>
                <FileCheck2 aria-hidden="true" />
                Documentary Requirements Checklist
              </h4>
              <span className={`service-readiness-pill${isAllReady ? " is-ready" : ""}`}>
                {isAllReady ? (
                  <>
                    <Check aria-hidden="true" />
                    <span>{completedCount} of {totalCount} ready — Ready to file!</span>
                  </>
                ) : (
                  <span>{completedCount} of {totalCount} ready</span>
                )}
              </span>
            </div>
            <InteractiveChecklist
              title="Required Documents & Verification"
              sections={groupRequirementsIntoSections(
                transaction.requirements,
                `tx-${transaction.id}`,
              )}
              steps={transaction.steps}
              guideNote={`Provider: ${provider.name} · Address: ${provider.address} (${provider.hours}) · E-Payment: ${provider.epaymentChannel}`}
              downloadTitle={transaction.title}
              downloadSubtitle={`${provider.name} · ${provider.jurisdiction}`}
              entityLabel={categoryTitle}
              downloadFilename={`service-${slugifyFilename(transaction.id)}-checklist.pdf`}
              metadata={[
                { label: "Reference", value: txRef },
                { label: "Processing", value: transaction.processingTime },
                { label: "Fees", value: transaction.feeSchedule },
              ]}
              checkedMap={checkedReqs}
              controlledMatchBy="english"
              onToggleItem={(_itemKey, itemEnglish) => toggleReq(itemEnglish)}
              onResetChecks={() => setCheckedReqs({})}
              compact
            />
          </section>

          {/* Step-by-Step Procedure Guide */}
          <section className="service-tx-section" aria-label="Step-by-step procedures">
            <div className="service-tx-section-head">
              <h4>
                <Landmark aria-hidden="true" />
                Step-by-Step Transaction Walkthrough
              </h4>
            </div>
            <ol className="service-steps-list">
              {transaction.steps.map((step, idx) => (
                <li key={`step-${idx}`}>
                  <span className="service-step-number">{idx + 1}</span>
                  <div className="service-step-content">
                    <p>{step}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {/* Actions Bar */}
          <div className="noah-popout-actions service-tx-actions">
            <a
              className="button primary"
              href={sanitizedActionUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>{transaction.actionLabel}</span>
              <ExternalLink aria-hidden="true" />
            </a>
            <button
              type="button"
              className="button secondary"
              onClick={() => window.print()}
              title="Print checklist and transaction slip"
            >
              <Printer aria-hidden="true" />
              <span>Print Checklist</span>
            </button>
            <button
              type="button"
              className="button secondary"
              onClick={onClose}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ServiceProviderCard({
  provider,
  onStartTransaction,
}: {
  provider: RankedServiceProvider;
  onStartTransaction: (tx: ServiceTransactionOption) => void;
}) {
  const sanitizedPortalUrl = sanitizeExternalServiceUrl(provider.onlinePortalUrl);
  const logo = serviceProviderLogos[provider.id];
  const [mobileExpanded, setMobileExpanded] = useState(false);

  return (
    <article className={`provider-card${provider.isNearest ? " is-nearest-card" : ""}${mobileExpanded ? " is-mobile-expanded" : ""}`}>
      <header className="provider-card-head">
        <span
          className={`provider-logo${logo ? ` has-logo ${logo.aspect === "wide" ? "has-logo-wide" : "has-logo-seal"}` : ""}`}
          aria-hidden="true"
        >
          {logo ? <img src={logo.image} alt="" loading="lazy" decoding="async" /> : <Landmark />}
        </span>
        <div className="provider-card-identity">
        <div className="provider-card-meta">
          {provider.isNearest && (
            <span className="provider-nearest-badge">Nearest Provider</span>
          )}
          <span className="provider-distance-badge">
            {provider.distanceKm} km · ~{provider.estimatedDriveMinutes} min
          </span>
          <span className="provider-jurisdiction-badge">{provider.jurisdiction}</span>
        </div>
        <h3>{provider.name}</h3>
        <a
          className="provider-address provider-address-map"
          href={provider.googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={`Open pinned map for ${provider.name}`}
        >
          <MapPin aria-hidden="true" />
          <span>{provider.address}</span>
        </a>
        </div>
      </header>

      <button type="button" className="provider-mobile-toggle" aria-expanded={mobileExpanded} aria-controls={`provider-facts-${provider.id} provider-transactions-${provider.id} provider-footer-${provider.id}`} onClick={() => setMobileExpanded((value) => !value)}>
        {mobileExpanded ? "Hide details" : `View contacts and ${provider.transactions.length} services`}
        <ChevronDown aria-hidden="true" />
      </button>

      <dl className="provider-facts" id={`provider-facts-${provider.id}`}>
        <div>
          <dt>Hours</dt>
          <dd>{provider.hours}</dd>
        </div>
        {provider.phone && (
          <div>
            <dt>Phone</dt>
            <dd>
              <a href={`tel:${telephoneHref(provider.phone)}`}>{provider.phone}</a>
            </dd>
          </div>
        )}
        {provider.email && (
          <div>
            <dt>Email</dt>
            <dd>
              <a
                className="provider-email-link"
                href={`mailto:${provider.email}`}
                title={provider.email}
              >
                {provider.email}
              </a>
            </dd>
          </div>
        )}
        <div className="provider-facts-wide">
          <dt>Payment</dt>
          <dd>{provider.epaymentChannel}</dd>
        </div>
      </dl>

      <section className="provider-transactions-section" id={`provider-transactions-${provider.id}`} aria-label="Official transactions">
        <h4 className="provider-tx-heading">
          Transactions <span>{provider.transactions.length}</span>
        </h4>
        <ul className="provider-transactions-list">
          {provider.transactions.map((tx) => {
            const isFree =
              tx.feeSchedule.toLowerCase().includes("free") ||
              tx.feeSchedule.includes("₱0.00") ||
              tx.feeSchedule.includes("P0.00");

            return (
              <li key={tx.id} className="provider-tx-row">
                <div className="provider-tx-info">
                  <strong className="provider-tx-title">{tx.title}</strong>
                  <p className="provider-tx-detail">
                    <span>{tx.processingTime}</span>
                    <span className={isFree ? "is-free" : undefined}>{tx.feeSchedule}</span>
                  </p>
                </div>
                <button
                  type="button"
                  className="provider-tx-btn"
                  onClick={() => onStartTransaction(tx)}
                  aria-label={`Make Transaction & Checklist: ${tx.title}`}
                >
                  <span>Start</span>
                  <ArrowRight aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <footer className="provider-card-footer" id={`provider-footer-${provider.id}`}>
        <a
          className="provider-link"
          href={provider.googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={`View ${provider.name} on Google Maps`}
        >
          Open pinned map
        </a>
        <a
          className="provider-portal-btn"
          href={sanitizedPortalUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span>{provider.onlinePortalLabel}</span>
          <ExternalLink aria-hidden="true" />
        </a>
      </footer>
    </article>
  );
}

function ServicesQuickFinder() {
  const [selectedCategory, setSelectedCategory] = useState("certificates-ids");
  const [selectedBarangay, setSelectedBarangay] = useState("city-center");

  const originInfo = getBarangayOriginCoordinates(selectedBarangay);
  const ranked = getProvidersForCategory(selectedCategory, originInfo.coords, selectedBarangay);
  const topProvider = ranked[0];

  return (
    <section className="services-quick-finder-card" aria-label="Quick nearest service finder">
      <div className="quick-finder-header">
        <span className="service-category-icon">
          <Navigation aria-hidden="true" />
        </span>
        <div>
          <span className="eyebrow">Direct to Nearest Provider</span>
          <h2>Find the closest facility & start your transaction</h2>
          <p>
            Choose a service and barangay to compare listed providers, review published transaction details, and open the provider’s map listing.
          </p>
        </div>
      </div>
      <div className="quick-finder-controls">
        <div className="quick-finder-field">
          <span id="qf-category-label">I need a service in</span>
          <ServiceSelect
            id="qf-category"
            label="Service category"
            value={selectedCategory}
            options={serviceCategories.map((c) => ({ value: c.slug, label: c.title }))}
            onChange={setSelectedCategory}
          />
        </div>
        <div className="quick-finder-field">
          <span id="qf-barangay-label">My location</span>
          <ServiceSelect
            id="qf-barangay"
            label="My location or barangay"
            value={selectedBarangay}
            options={barangayOptions()}
            onChange={setSelectedBarangay}
            searchPlaceholder="Search barangay…"
          />
        </div>
      </div>
      {topProvider && (
        <div className="quick-finder-result">
          <div className="quick-finder-result-info">
            <span className="provider-nearest-badge">
              Nearest Match
            </span>
            <h3>{topProvider.name}</h3>
            <a
              className="quick-finder-address provider-address-map"
              href={topProvider.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={`Open pinned map for ${topProvider.name}`}
            >
              <MapPin aria-hidden="true" />
              <span>{topProvider.address} · {topProvider.hours}</span>
            </a>
            <div className="quick-finder-meta">
              <span className="quick-finder-meta-pill">
                <MapPin aria-hidden="true" />
                <span>{topProvider.distanceKm} km away (~{topProvider.estimatedDriveMinutes} mins drive)</span>
              </span>
              <span className="quick-finder-meta-pill">
                <FileCheck2 aria-hidden="true" />
                <span>{topProvider.transactions.length} verified transactions available</span>
              </span>
            </div>
          </div>
          <div className="quick-finder-result-actions">
            <Link className="button primary quick-finder-primary-btn" to={`/services/${selectedCategory}?origin=${selectedBarangay}`}>
              <span>Open Provider & Transactions</span>
              <ArrowRight aria-hidden="true" />
            </Link>
            <a
              className="button secondary quick-finder-secondary-btn"
              href={topProvider.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>Open pinned map</span>
              <ExternalLink aria-hidden="true" />
            </a>
          </div>
        </div>
      )}
    </section>
  );
}

function ServicesPage() {
  const [resourceTab, setResourceTab] = useState<ServiceResourceTab>("city");
  const guidedTransactionCount = VERIFIED_SERVICE_PROVIDERS.reduce(
    (total, provider) => total + provider.transactions.length,
    0,
  );
  return (
    <>
      <PageHero
        eyebrow="Public services & transactions"
        title="Start with the official service standard."
        description="Connect directly to nearest service providers across Malaybalay City, complete requirements checklists, and start official online/in-person transactions under the Citizen's Charter and ARTA RA 11032."
      />
      <section className="section container">
        <ServicesQuickFinder />

        <section className="service-resource-section service-directory-section">
          <SectionHeading
            eyebrow="Service directory"
            title="Find the right service"
          >
            Choose a category to see the nearest listed provider in Malaybalay,
            requirements, and official transaction channels. Confirm current
            requirements with the responsible office before travelling or paying.
          </SectionHeading>
          <div className="service-directory-summary" aria-label="Service directory coverage">
            <span>{VERIFIED_SERVICE_PROVIDERS.length} providers and service centers</span>
            <span>{guidedTransactionCount} resident guides</span>
            <a
              href="https://sakata.malaybalaycity.gov.ph/citizens-charter/"
              target="_blank"
              rel="noreferrer"
            >
              Citizen’s Charter <ExternalLink aria-hidden="true" />
            </a>
          </div>
          <ServiceCategoryGrid compact />
        </section>

        <div className="service-resource-section service-local-section">
          <SectionHeading
            eyebrow="Malaybalay City services"
            title="City office guides"
          >
            Start with the responsible city office for permits, records, health,
            assistance, construction, and emergencies.
          </SectionHeading>
          <LocalServicePathwayGrid />
        </div>
        <div className="service-resource-section service-resources-section">
          <SectionHeading
            eyebrow="Official records"
            title="Documents and local bodies"
          >
            Open published city resources, Gender and Development documents, and
            constituting orders from their listed sources.
          </SectionHeading>
          <div className="service-resource-tabs" role="tablist" aria-label="Official records">
            <button
              type="button"
              role="tab"
              aria-selected={resourceTab === "city"}
              onClick={() => setResourceTab("city")}
            >
              City resources
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={resourceTab === "gad"}
              onClick={() => setResourceTab("gad")}
            >
              GAD documents
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={resourceTab === "bodies"}
              onClick={() => setResourceTab("bodies")}
            >
              Local bodies
            </button>
          </div>
          <div role="tabpanel" className="service-resource-panel">
            <ServiceResourceGrid activeTab={resourceTab} />
          </div>
          <a
            className="section-source-link"
            href={resourceTab === "gad"
              ? "https://sakata.malaybalaycity.gov.ph/gad-corner/"
              : resourceTab === "bodies"
                ? "https://sakata.malaybalaycity.gov.ph/local-special-bodies-and-special-committees/"
                : "https://sakata.malaybalaycity.gov.ph/citizens-charter/"}
            target="_blank"
            rel="noreferrer"
          >
            View the official source <ExternalLink />
          </a>
        </div>
      </section>
    </>
  );
}

const safeGetLocalStorage = (key: string): string | null => {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage.getItem(key);
    }
  } catch {
    // fallback
  }
  return null;
};

const safeSetLocalStorage = (key: string, value: string): void => {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // fallback
  }
};

function ServiceCategoryPage() {
  const { category: categorySlug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const category = serviceCategories.find(
    (item) => item.slug === categorySlug,
  );

  const [selectedBarangay, setSelectedBarangay] = useState<string>(() => {
    return (
      searchParams.get("origin") ||
      safeGetLocalStorage("bettermc_origin_barangay") ||
      "city-center"
    );
  });
  const [isDetecting, setIsDetecting] = useState(false);
  const [activeTx, setActiveTx] = useState<{
    provider: ServiceProvider;
    transaction: ServiceTransactionOption;
  } | null>(null);

  const handleBarangayChange = (slug: string) => {
    setSelectedBarangay(slug);
    safeSetLocalStorage("bettermc_origin_barangay", slug);
    const next = new URLSearchParams(searchParams);
    if (slug === "city-center") next.delete("origin");
    else next.set("origin", slug);
    setSearchParams(next, { replace: true });
  };

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser.");
      return;
    }
    setIsDetecting(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsDetecting(false);
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        let closestSlug = "city-center";
        let closestDist = Infinity;
        for (const [code, [cLng, cLat]] of Object.entries(MALAYBALAY_CENTROIDS)) {
          const d = Math.hypot(lat - cLat, lng - cLng);
          if (d < closestDist) {
            closestDist = d;
            const b = barangayMicrosites.find((item) => item.code === code);
            if (b) closestSlug = b.slug;
          }
        }
        handleBarangayChange(closestSlug);
      },
      () => {
        setIsDetecting(false);
        alert("Could not retrieve GPS location. You can select your barangay manually from the list.");
      },
      { timeout: 8000 },
    );
  };

  if (!category) return <NotFoundPage />;

  const originInfo = getBarangayOriginCoordinates(selectedBarangay);
  const rankedProviders = getProvidersForCategory(category.slug, originInfo.coords, selectedBarangay);

  return (
    <>
      <PageHero
        eyebrow="Government service guide & fast transactions"
        title={category.title}
        description={category.localContext}
        compact
      />
      <section className="section container service-category-page">
        <Link className="page-hero-backlink service-category-back" to="/services"><ArrowLeft aria-hidden="true" /> All public services</Link>
        {category.slug === "employment" ? (
          <div className="offices-peso-spotlight bettermc-surface-card" style={{ marginBottom: 20 }}>
            <div className="offices-peso-spotlight-main">
              <img src="/images/offices/peso.png" alt="PESO Malaybalay official emblem" />
              <div>
                <h2>PESO Malaybalay &amp; Verified Job Opportunities</h2>
                <p>
                  Explore NSRP job matching, DOLE SPES &amp; TUPAD, Livelihood endorsements, OFW
                  DMW/OWWA support, and verified job opportunities at{" "}
                  <a href="https://peso.bettermalaybalay.cloud" target="_blank" rel="noopener noreferrer">
                    https://peso.bettermalaybalay.cloud
                  </a>
                  .
                </p>
              </div>
            </div>
            <div className="offices-peso-spotlight-actions">
              <Link className="button primary" to="/peso">
                Open PESO Hub &amp; Jobs <ArrowRight aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : null}
        {/* Origin Selector */}
        <BarangayOriginSelect
          selectedSlug={selectedBarangay}
          onChange={handleBarangayChange}
          onDetectLocation={handleDetectLocation}
          isDetecting={isDetecting}
        />

        <div className="service-category-layout">
          <div className="service-category-main-content">
            {/* Nearest Providers & Direct Transactions */}
            <SectionHeading
              eyebrow="Nearest service providers"
              title={`Where to transact in Malaybalay for ${category.title
                .toLowerCase()
                .replace(/\bids\b/g, "IDs")
                .replace(/\bofw\b/g, "OFW")}`}
            >
              Listed providers serving {originInfo.label}, ordered by approximate distance from barangay coordinates. Travel times are estimates; confirm the route and current requirements with the provider. Open a transaction for its checklist and published steps.
            </SectionHeading>

            <div className="bmc-batch-guide-bar" style={{ marginBottom: 18 }}>
              <div className="bmc-batch-guide-copy">
                <strong>Download All {category.title} Checklists</strong>
                <p>
                  Get every documentary requirement (English + Bisaya) and step-by-step transaction walkthrough across all {rankedProviders.length} providers in one printable PDF.
                </p>
              </div>
              <div className="bmc-batch-guide-actions">
                <DownloadAllChecklistsButton
                  label={`Download All Checklists (${rankedProviders.reduce((n, p) => n + p.transactions.length, 0)})`}
                  count={rankedProviders.reduce((n, p) => n + p.transactions.length, 0)}
                  title={`${category.title} — Complete Service Checklists & Walkthroughs`}
                  subtitle={`${rankedProviders.length} verified Malaybalay service providers (${originInfo.label})`}
                  entityLabel={category.title}
                  packets={rankedProviders.flatMap((provider) =>
                    provider.transactions.map((tx) => ({
                      title: `${provider.shortName} — ${tx.title}`,
                      subtitle: `${provider.name} · ${provider.address} (${provider.hours})`,
                      metadata: [
                        { label: "Processing", value: tx.processingTime },
                        { label: "Fees", value: tx.feeSchedule },
                      ],
                      sections: groupRequirementsIntoSections(tx.requirements, `cat-${provider.id}-${tx.id}`),
                      steps: tx.steps,
                    })),
                  )}
                  filename={`bettermc-${slugifyFilename(category.slug)}-all-checklists.pdf`}
                />
              </div>
            </div>

            <div className="service-providers-list">
              {rankedProviders.map((provider) => (
                <ServiceProviderCard
                  key={provider.id}
                  provider={provider}
                  onStartTransaction={(transaction) => setActiveTx({ provider, transaction })}
                />
              ))}
            </div>

            {/* National service paths via BetterGov */}
            <div className="service-subcategories-section">
              <SectionHeading
                eyebrow="National service paths"
                title={`Browse ${category.title.toLowerCase()} services`}
              >
                BetterGov organizes these national pathways. Each link opens the matching directory results and the responsible agency’s service entry where available.
              </SectionHeading>
              <div className="service-subcategory-list">
                {category.subcategories.map((subcategory) => (
                  <a
                    key={subcategory.slug}
                    href={betterGovServiceUrl(category.slug, subcategory.slug)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span className="service-category-icon">
                      <ServiceCategoryIcon slug={category.slug} />
                    </span>
                    <span>
                      <strong>{subcategory.title}</strong>
                      <small>BetterGov national service directory</small>
                    </span>
                    <ExternalLink aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          </div>

          <aside className="service-responsibility-note">
            <ShieldCheck aria-hidden="true" />
            <h2>Check who owns the transaction</h2>
            <p>
              City services, barangay services, and national government
              services have different requirements and offices. Confirm the
              responsible institution before submitting documents or making a
              payment.
            </p>
            <Link to="/services">
              Return to all service categories <ArrowRight />
            </Link>
            <Link to="/offices">
              Find a Malaybalay office <ArrowRight />
            </Link>
          </aside>
        </div>

        <div className="service-access-bar">
          <span className="service-category-icon is-emergency">
            <ShieldAlert aria-hidden="true" />
          </span>
          <div>
            <strong>Emergency contacts remain local and immediately accessible.</strong>
            <p>Open Public Safety &amp; Emergency offices for tap-to-call numbers.</p>
          </div>
          <Link to="/offices?sector=Public%20Safety%20%26%20Emergency">
            Open emergency contacts <ArrowRight />
          </Link>
        </div>
      </section>

      {/* Interactive Transaction Modal */}
      {activeTx && (
        <TransactionModal
          provider={activeTx.provider}
          transaction={activeTx.transaction}
          categorySlug={category.slug}
          categoryTitle={category.title}
          userOriginLabel={originInfo.label}
          onClose={() => setActiveTx(null)}
        />
      )}
    </>
  );
}

function RequestTypeSelect({
  value,
  onChange,
}: {
  value: RequestType;
  onChange: (value: RequestType) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const listboxId = useId();
  const selectedIndex = requestTypeOptions.findIndex(
    (option) => option.value === value,
  );

  useEffect(() => {
    if (!open) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    window.requestAnimationFrame(() => optionRefs.current[selectedIndex]?.focus());
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, [open, selectedIndex]);

  const moveFocus = (index: number) => {
    const normalized =
      (index + requestTypeOptions.length) % requestTypeOptions.length;
    optionRefs.current[normalized]?.focus();
  };
  const handleTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
      event.preventDefault();
      setOpen(true);
    }
  };
  const handleOptionKeyDown = (
    event: ReactKeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveFocus(index + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveFocus(index - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      moveFocus(0);
    } else if (event.key === "End") {
      event.preventDefault();
      moveFocus(requestTypeOptions.length - 1);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    }
  };

  return (
    <div className="request-select" ref={rootRef}>
      <input type="hidden" name="category" value={value} />
      <button
        ref={triggerRef}
        className="request-select-trigger"
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={`Request type: ${requestTypeOptions[selectedIndex].label}`}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={handleTriggerKeyDown}
      >
        {requestTypeOptions[selectedIndex].label}
        <ChevronDown aria-hidden="true" />
      </button>
      {open && (
        <div className="request-select-menu" id={listboxId} role="listbox">
          {requestTypeOptions.map((option, index) => (
            <button
              key={option.value}
              ref={(element) => {
                optionRefs.current[index] = element;
              }}
              type="button"
              role="option"
              aria-selected={option.value === value}
              onKeyDown={(event) => handleOptionKeyDown(event, index)}
              onClick={() => {
                onChange(option.value);
                setOpen(false);
                triggerRef.current?.focus();
              }}
            >
              <span>{option.label}</span>
              {option.value === value && <Check aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

type FeedbackState = "idle" | "submitting" | "success" | "error";
function ParticipatePage() {
  const [requestType, setRequestType] = useState<RequestType>("correction");
  const [state, setState] = useState<FeedbackState>("idle");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverMessage, setServerMessage] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim();
  const handleTurnstileToken = useCallback((token: string) => {
    setTurnstileToken(token);
  }, []);
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget ?? formRef.current;
    setErrors({});
    setServerMessage("");
    if (!formElement) return;
    const form = new FormData(formElement);
    const payload = Object.fromEntries(form.entries());
    const parsed = feedbackSchema.safeParse(payload);
    if (!parsed.success) {
      setErrors(
        Object.fromEntries(
          parsed.error.issues.map((issue) => [
            String(issue.path[0]),
            issue.message,
          ]),
        ),
      );
      setState("error");
      setServerMessage(
        parsed.error.issues[0]?.message ||
          "Please review the form fields and try again.",
      );
      return;
    }
    setState("submitting");
    try {
      const response = await fetch("/api/submissions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const result = (await response.json()) as { message?: string };
      if (!response.ok)
        throw new Error(result.message ?? "The submission could not be sent.");
      setState("success");
      setServerMessage(result.message ?? "Your submission was received.");
      setRequestType("correction");
      setTurnstileResetKey((current) => current + 1);

      try {
        formElement?.reset?.();
      } catch {
        (formElement ?? formRef.current)
          ?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
            "input, textarea",
          )
          ?.forEach((field) => {
            if (
              field.type !== "hidden" &&
              field.type !== "submit" &&
              field.type !== "button"
            ) {
              field.value = "";
            }
          });
      }
    } catch (error) {
      setState("error");
      setServerMessage(
        error instanceof Error
          ? error.message
          : "The submission could not be sent.",
      );
    }
  }
  return (
    <>
      <PageHero
        eyebrow="Community participation"
        title="Improve the public record with evidence."
        description="Suggest a correction, report a broken official link, or ask the BetterMC research team to locate a public document. Submissions are reviewed before publication."
      />
      <section className="section container participation-grid">
        <div>
          <SectionHeading
            eyebrow="How review works"
            title="Community input is not published automatically."
          />
          <ol className="process-list">
            <li>
              <span>1</span>
              <div>
                <strong>Submit context and a source</strong>
                <p>Give reviewers enough detail to reproduce the issue.</p>
              </div>
            </li>
            <li>
              <span>2</span>
              <div>
                <strong>Independent review</strong>
                <p>
                  A moderator checks the claim against an attributable public
                  source.
                </p>
              </div>
            </li>
            <li>
              <span>3</span>
              <div>
                <strong>Correction history</strong>
                <p>Accepted changes retain their source and review date.</p>
              </div>
            </li>
          </ol>
          <div className="participate-contact-box">
            <span className="participate-contact-label">
              Direct initiative contact
            </span>
            <p>
              For organizational communications, partnerships, or direct
              research inquiries, email the BetterMC volunteer initiative:
            </p>
            <div className="participate-contact-actions">
              <a
                href="mailto:bettermc.org@gmail.com"
                className="participate-contact-link"
              >
                <Mail aria-hidden="true" />
                <span>bettermc.org@gmail.com</span>
              </a>
              <a
                href="https://www.facebook.com/profile.php?id=61596547555480"
                target="_blank"
                rel="noreferrer"
                className="participate-contact-link"
              >
                <FacebookIcon />
                <span>BetterMC on Facebook</span>
              </a>
            </div>
          </div>
        </div>
        <form
          ref={formRef}
          className="feedback-form"
          onSubmit={handleSubmit}
          noValidate
        >
          <h2>Submit to the correction desk</h2>
          {serverMessage && (
            <div className={`form-message ${state}`} role="status">
              {state === "success" ? <Check /> : <CircleAlert />}
              {serverMessage}
            </div>
          )}
          <label>
            Request type
            <RequestTypeSelect value={requestType} onChange={setRequestType} />
          </label>
          <label>
            Subject
            <input
              name="subject"
              aria-invalid={Boolean(errors.subject)}
              aria-describedby={errors.subject ? "subject-error" : undefined}
            />
            {errors.subject && (
              <small id="subject-error" className="field-error">
                {errors.subject}
              </small>
            )}
          </label>
          <label>
            Details
            <textarea
              name="details"
              rows={6}
              aria-invalid={Boolean(errors.details)}
              aria-describedby={errors.details ? "details-error" : undefined}
            />
            {errors.details && (
              <small id="details-error" className="field-error">
                {errors.details}
              </small>
            )}
          </label>
          <label>
            Supporting source URL <span>(recommended)</span>
            <input
              name="sourceUrl"
              type="url"
              placeholder="https://…"
              aria-invalid={Boolean(errors.sourceUrl)}
            />
            {errors.sourceUrl && (
              <small className="field-error">{errors.sourceUrl}</small>
            )}
          </label>
          <label>
            Email <span>(optional, never published)</span>
            <input
              name="email"
              type="email"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
            />
            {errors.email && (
              <small className="field-error">{errors.email}</small>
            )}
          </label>
          <label className="honeypot" aria-hidden="true">
            Website
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
          {turnstileSiteKey && (
            <div className="verification-field">
              <span>Human verification</span>
              <input
                type="hidden"
                name="turnstileToken"
                value={turnstileToken}
              />
              <TurnstileWidget
                siteKey={turnstileSiteKey}
                resetKey={turnstileResetKey}
                onTokenChange={handleTurnstileToken}
              />
            </div>
          )}
          <button className="button primary" disabled={state === "submitting"}>
            {state === "submitting" ? "Sending…" : "Send for review"}
            <ArrowRight />
          </button>
          <p className="privacy-note">
            Do not submit confidential, sensitive, or private personal
            information.
          </p>
        </form>
      </section>
    </>
  );
}

function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="About BetterMC"
        title="Independent by design. Evidence-led by default."
        description="BetterMC helps residents navigate public information. It does not represent the City Government and does not make legal-compliance findings."
      />
      <section className="section container prose">
        <h2>Editorial and verification policy</h2>
        <p>
          Government-related factual records must identify an inspectable source
          and a review date. Official city sources are preferred, followed by
          national government sources such as COA, DBM, DILG, PSA, PhilGEPS and
          DPWH.
        </p>
        <h2>What “source listed” means</h2>
        <p>
          It means the official Full Disclosure page displayed a record title
          during the review. It does not confirm completeness of the file,
          validate every figure in a PDF, or establish legal compliance.
        </p>
        <h2>Reuse and attribution</h2>
        <p>
          The architecture was informed by the CC0 BetterLosBaños project and
          the BetterGov LGU ecosystem. Malaybalay-specific data is independently
          compiled from its cited sources.
        </p>
        <SourceNote
          url="https://github.com/BetterLosBanos/betterlb"
          label="BetterLosBaños technical reference"
        />
        <h2>Direct contact & editorial desk</h2>
        <p>
          For corrections, verification suggestions, or civic inquiries, reach the
          volunteer team directly at{" "}
          <a href="mailto:bettermc.org@gmail.com">bettermc.org@gmail.com</a>{" "}
          or follow updates on our official{" "}
          <a
            href="https://www.facebook.com/profile.php?id=61596547555480"
            target="_blank"
            rel="noreferrer"
          >
            BetterMC Facebook page
          </a>.
        </p>
      </section>
    </>
  );
}

function NotFoundPage() {
  return (
    <section className="empty-page container">
      <span>404</span>
      <h1>This page is not in the public record.</h1>
      <p>Return to the homepage or search the current directory.</p>
      <Link className="button primary" to="/">
        Return home
      </Link>
    </section>
  );
}

export default function App() {
  const location = useLocation();
  const hostname = typeof window === "undefined" ? "" : window.location.hostname;
  const officeSubdomainSlug = officeSlugFromHostname(hostname, location.search);
  const subdomainSlug = barangaySlugFromHostname(hostname, location.search);
  const schoolSubdomainSlug = schoolSlugFromHostname(hostname, location.search);
  const evaluationSubdomain = isEvaluationSubdomain(hostname, location.search);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const redirectTarget = canonicalSubdomainRedirectUrl(
      window.location.hostname,
      window.location.pathname,
      window.location.search,
      window.location.hash,
    );
    if (redirectTarget) {
      window.location.replace(redirectTarget);
    }
  }, [location.pathname, location.search, location.hash]);
  if (
    location.pathname === "/evaluations/embed" ||
    (evaluationSubdomain && location.pathname === "/embed")
  ) {
    return (
      <Routes>
        <Route path="/evaluations/embed" element={<BarangayEvaluationPage embedded />} />
        <Route path="/embed" element={<BarangayEvaluationPage embedded />} />
      </Routes>
    );
  }

  return (
    <Layout>
      <Routes>
        <Route
          path="/"
          element={
            evaluationSubdomain ? (
              <BarangayEvaluationPage standalone />
            ) : officeSubdomainSlug ? (
              officeSubdomainSlug === "peso" ? (
                <PesoPortalPage />
              ) : (
                <OfficeLandingPage slugOverride={officeSubdomainSlug} />
              )
            ) : subdomainSlug ? (
              <BarangayProfilePage slugOverride={subdomainSlug} />
            ) : schoolSubdomainSlug ? (
              <EducationProfilePage slugOverride={schoolSubdomainSlug} />
            ) : (
              <HomePage />
            )
          }
        />
        <Route
          path="/admin"
          element={evaluationSubdomain ? <EvaluationAdminPage /> : <NotFoundPage />}
        />
        <Route
          path="/transparency"
          element={
            officeSubdomainSlug === "sp" ? (
              <OfficeLandingPage slugOverride="sp" />
            ) : (
              <TransparencyPage />
            )
          }
        />
        <Route path="/budget" element={<BudgetTransparencyPage />} />
        <Route path="/hearings" element={<LegislativeHearingsPage />} />
        <Route path="/weather" element={<DisasterMonitoringPage />} />
        <Route path="/disaster-monitoring" element={<DisasterMonitoringPage />} />
        <Route path="/noah" element={<Navigate to="/disaster-monitoring" replace />} />
        <Route path="/recordings/:id" element={<CivicRecordingPage />} />
        <Route path="/hearings/:id" element={<PublicProceedingDetailPage kind="hearing" />} />
        <Route path="/procurement" element={<Navigate to="/procurement/livestreams" replace />} />
        <Route path="/procurement/livestreams" element={<BacLivestreamMonitoringPage />} />
        <Route path="/procurement/livestreams/:id" element={<PublicProceedingDetailPage kind="procurement" />} />
        <Route path="/procurement/:category" element={<ProcurementPage />} />
        <Route
          path="/transparency/:year/:quarter/:slug"
          element={<DisclosureDetailPage />}
        />
        <Route path="/legislation" element={<LegislationPage />} />
        <Route path="/legislation/officials/:slug" element={<LegislativeOfficialPage />} />
        <Route path="/legislation/:slug" element={<LegislationDetailPage />} />
        <Route path="/education" element={<EducationDirectoryPage />} />
        <Route path="/education/offices" element={<EducationOfficesPage />} />
        <Route path="/education/:slug" element={<EducationProfilePage />} />
        <Route path="/documents" element={<DocumentGuidePage />} />
        <Route path="/documents/barangays/:slug" element={<BarangayDocumentPage />} />
        <Route path="/government" element={<GovernmentPage />} />
        <Route path="/offices" element={<GovernmentOfficesDirectoryPage />} />
        <Route path="/offices/peso" element={<PesoPortalPage />} />
        <Route path="/offices/:slug" element={<OfficeLandingPage />} />
        <Route path="/peso" element={<PesoPortalPage />} />
        <Route path="/peso/jobs" element={<JobsDirectoryPage />} />
        <Route path="/peso/jobs/:slug" element={<JobDetailPage />} />
        <Route path="/jobs" element={<JobsDirectoryPage />} />
        <Route path="/jobs/:slug" element={<JobDetailPage />} />
        <Route path="/barangays" element={<BarangaysPage />} />
        <Route path="/barangays/:slug" element={<BarangayProfilePage />} />
        <Route path="/evaluations" element={<BarangayEvaluationPage />} />
        <Route path="/evaluations/embed" element={<BarangayEvaluationPage embedded />} />
        <Route path="/evaluations/admin" element={<EvaluationAdminPage />} />
        <Route
          path="/projects"
          element={
            <Suspense
              fallback={
                <div className="section container">
                  <div className="eval-skeleton" aria-label="Loading public projects map" />
                </div>
              }
            >
              <PublicProjectsMapPage />
            </Suspense>
          }
        />
        <Route
          path="/report"
          element={
            <Suspense
              fallback={
                <div className="section container">
                  <div className="eval-skeleton" aria-label="Loading civic issue map" />
                </div>
              }
            >
              <CivicIssueMapPage />
            </Suspense>
          }
        />
        <Route path="/sumbong" element={<Navigate to="/report" replace />} />
        <Route
          path="/admin"
          element={evaluationSubdomain ? <EvaluationAdminPage /> : <NotFoundPage />}
        />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/services/:category" element={<ServiceCategoryPage />} />
        <Route path="/participate" element={<ParticipatePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Layout>
  );
}
