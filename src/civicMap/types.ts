import { z } from "zod";
import type { ScreeningFlag } from "../evaluation/types";

export const PROJECT_FIELD_STATUSES = [
  "not_started",
  "ongoing",
  "completed",
  "stalled",
] as const;

export type ProjectFieldStatus = (typeof PROJECT_FIELD_STATUSES)[number];

export const PROJECT_FIELD_STATUS_META: Record<
  ProjectFieldStatus,
  { label: string; shortLabel: string; tone: "neutral" | "info" | "good" | "danger" }
> = {
  not_started: { label: "Not started", shortLabel: "Not started", tone: "neutral" },
  ongoing: { label: "Ongoing", shortLabel: "Ongoing", tone: "info" },
  completed: { label: "Completed", shortLabel: "Completed", tone: "good" },
  stalled: { label: "Stalled / Delayed", shortLabel: "Stalled", tone: "danger" },
};

export type ProjectCheckinTally = {
  not_started: number;
  ongoing: number;
  completed: number;
  stalled: number;
  total: number;
};

export const CIVIC_ISSUE_CATEGORIES = [
  "streetlight",
  "road_pothole",
  "drainage_flood",
  "garbage_waste",
  "water_outage",
  "public_safety",
] as const;

export type CivicIssueCategory = (typeof CIVIC_ISSUE_CATEGORIES)[number];

export const CIVIC_ISSUE_CATEGORY_META: Record<
  CivicIssueCategory,
  { label: string; shortLabel: string; examplePlaceholder: string }
> = {
  streetlight: {
    label: "Broken streetlights",
    shortLabel: "Streetlights",
    examplePlaceholder: "e.g. 3 streetlights along main junction have been dark for 2 weeks",
  },
  road_pothole: {
    label: "Potholes & road damage",
    shortLabel: "Roads & Potholes",
    examplePlaceholder: "e.g. Deep pothole near elementary school crossing causes traffic hazard",
  },
  drainage_flood: {
    label: "Clogged drainage & flooding",
    shortLabel: "Drainage & Flood",
    examplePlaceholder: "e.g. Drainage canal overflows onto roadway during moderate afternoon rain",
  },
  garbage_waste: {
    label: "Uncollected garbage",
    shortLabel: "Garbage & Waste",
    examplePlaceholder: "e.g. Waste collection point has been uncollected for over 5 days",
  },
  water_outage: {
    label: "Water supply outage",
    shortLabel: "Water Outage",
    examplePlaceholder: "e.g. Low water pressure and daytime outages affecting households in Purok 4",
  },
  public_safety: {
    label: "Public safety & hazard",
    shortLabel: "Public Safety",
    examplePlaceholder: "e.g. Leaning utility pole or damaged footbridge railing needs urgent inspection",
  },
};

export const CIVIC_ISSUE_STATUSES = [
  "reported",
  "acknowledged",
  "in_progress",
  "resolved",
] as const;

export type CivicIssueStatus = (typeof CIVIC_ISSUE_STATUSES)[number];

export const CIVIC_ISSUE_STATUS_LABELS: Record<CivicIssueStatus, string> = {
  reported: "Reported by residents",
  acknowledged: "Acknowledged",
  in_progress: "Work in progress",
  resolved: "Resolved",
};

export type StoredProjectCheckin = {
  id: string;
  projectId: string;
  barangaySlug: string;
  fieldStatus: ProjectFieldStatus;
  deviceHash: string;
  ipHash: string;
  createdAt: string;
  updatedAt: string;
};

export type StoredCivicIssue = {
  id: string;
  issueLabel: string;
  barangaySlug: string;
  purokArea: string;
  category: CivicIssueCategory;
  title: string;
  description: string;
  status: CivicIssueStatus;
  moderationStatus: "pending" | "approved" | "rejected";
  screeningFlags: ScreeningFlag[];
  deviceHash: string;
  ipHash: string;
  upvoteCount: number;
  createdAt: string;
  updatedAt: string;
};

export type PublicCivicIssue = {
  id: string;
  issueLabel: string;
  barangaySlug: string;
  purokArea: string;
  category: CivicIssueCategory;
  title: string;
  description: string;
  status: CivicIssueStatus;
  upvoteCount: number;
  createdAt: string;
};

export const submitProjectCheckinSchema = z.object({
  projectId: z.string().trim().min(2).max(120),
  barangaySlug: z.string().trim().min(1).max(80),
  fieldStatus: z.enum(PROJECT_FIELD_STATUSES),
  website: z.string().max(0).optional(),
});

export const submitCivicIssueSchema = z.object({
  barangaySlug: z.string().trim().min(1, "Please select a barangay.").max(80),
  purokArea: z
    .string()
    .trim()
    .min(2, "Enter your Purok, Sitio, or Zone (at least 2 characters).")
    .max(60, "Purok / Sitio / Zone must be 60 characters or fewer.")
    .regex(
      /^[a-zA-Z0-9\s.,'/-]+$/,
      "Use letters, numbers, and basic punctuation for Purok / Sitio / Zone.",
    ),
  category: z.enum(CIVIC_ISSUE_CATEGORIES),
  title: z
    .string()
    .trim()
    .min(6, "Write a short issue summary (at least 6 characters).")
    .max(120, "Title must be 120 characters or fewer."),
  description: z
    .string()
    .trim()
    .min(15, "Describe the concern clearly (at least 15 characters).")
    .max(600, "Description must be 600 characters or fewer."),
  challengeToken: z.string().trim().min(16, "Security challenge expired. Please refresh."),
  challengeAnswer: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9]{6}$/, "Enter the 6-character security code shown."),
  website: z.string().max(0).optional(),
});

export const upvoteCivicIssueSchema = z.object({
  issueId: z.string().trim().min(4).max(120),
});

export function formatSequentialIssueLabel(sequenceNumber: number): string {
  const safe = Math.max(1, Math.floor(Number.isFinite(sequenceNumber) ? sequenceNumber : 1));
  return `Issue #${String(safe).padStart(4, "0")}`;
}
