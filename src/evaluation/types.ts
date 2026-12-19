import { z } from "zod";

export const officeTypeSchema = z.enum(["sk", "barangay_government"]);
export type OfficeType = z.infer<typeof officeTypeSchema>;

export const officeUnitSchema = z.enum([
  "sk_chairperson",
  "sk_kagawads",
  "barangay_captain",
  "barangay_kagawads",
]);
export type OfficeUnit = z.infer<typeof officeUnitSchema>;

export const evaluationStatusSchema = z.enum(["pending", "approved", "rejected"]);
export type EvaluationStatus = z.infer<typeof evaluationStatusSchema>;

export const aiModerationLabelSchema = z.enum([
  "approve",
  "reject",
  "needs_review",
]);
export type AiModerationLabel = z.infer<typeof aiModerationLabelSchema>;

export const OFFICE_UNIT_META: Record<
  OfficeUnit,
  { label: string; officeType: OfficeType; description: string }
> = {
  sk_chairperson: {
    label: "SK Chairperson",
    officeType: "sk",
    description: "Youth council leadership, KK assembly coordination, and SK budget execution",
  },
  sk_kagawads: {
    label: "SK Kagawads",
    officeType: "sk",
    description: "Sangguniang Kabataan committee projects, sports, education, and youth welfare",
  },
  barangay_captain: {
    label: "Barangay Captain",
    officeType: "barangay_government",
    description: "Punong Barangay executive office, hall operations, peace and order, and clearances",
  },
  barangay_kagawads: {
    label: "Barangay Kagawads",
    officeType: "barangay_government",
    description: "Sangguniang Barangay legislative committees, ordinances, and purok services",
  },
};

export const OFFICE_TYPE_LABELS: Record<OfficeType, string> = {
  sk: "Sangguniang Kabataan (SK)",
  barangay_government: "Barangay Government",
};

export function getOfficeTypeForUnit(unit: OfficeUnit): OfficeType {
  return OFFICE_UNIT_META[unit].officeType;
}

export function getCurrentPeriodKey(date: Date = new Date()): string {
  const manila = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);
  const year = Number(manila.find((p) => p.type === "year")?.value ?? "2026");
  const month = Number(manila.find((p) => p.type === "month")?.value ?? "12");
  const quarter = Math.ceil(month / 3);
  return `${year}-Q${quarter}`;
}

export const verificationRequestSchema = z.object({
  barangaySlug: z
    .string()
    .trim()
    .min(1, "Select a barangay.")
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Invalid barangay identifier."),
  method: z.literal("resident_check").default("resident_check"),
  purokArea: z
    .string()
    .trim()
    .transform((val) => val.replace(/\s+/g, " "))
    .refine((val) => val.length >= 2, "Enter your purok, sitio, or zone (at least 2 characters).")
    .refine((val) => val.length <= 60, "Purok or area must be 60 characters or fewer.")
    .refine(
      (val) => /^[a-zA-Z0-9\s.,'/-]+$/.test(val),
      "Use only letters, numbers, spaces, and basic punctuation for your purok or sitio.",
    )
    .refine(
      (val) =>
        !/@/.test(val) &&
        !/(?:\+?63|0)\s*9[\s.-]?\d{2}[\s.-]?\d{3}[\s.-]?\d{4}/.test(val),
      "Enter only your purok, sitio, or zone — do not include phone numbers or email addresses.",
    ),
  residencyConfirmed: z
    .boolean()
    .refine((val) => val === true, "Confirm that you live in this barangay to continue."),
  challengeToken: z
    .string()
    .trim()
    .min(16, "Security code expired. Refresh the code and try again."),
  challengeAnswer: z
    .string()
    .trim()
    .regex(
      /^[a-z0-9]{6}$/i,
      "Enter the 6-character security code (letters and numbers) shown in the image.",
    ),
  website: z.string().max(0, "Invalid submission.").optional().default(""),
});

export const submitEvaluationSchema = z.object({
  barangaySlug: z
    .string()
    .trim()
    .min(1, "Select a barangay.")
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Invalid barangay identifier."),
  officeUnit: officeUnitSchema,
  rating: z.number().int().min(1, "Select a rating from 1 to 5.").max(5),
  comment: z
    .string()
    .trim()
    .min(10, "Please share at least 10 characters about the office's service.")
    .max(800, "Comments are limited to 800 characters.")
    .refine(
      (val) => val.replace(/[^a-z0-9]/gi, "").length >= 6,
      "Please enter meaningful words describing the office's service.",
    ),
  verificationToken: z.string().trim().min(8, "Complete private resident verification first."),
  website: z.string().max(0, "Invalid submission.").optional().default(""),
});

export const submitRightOfReplySchema = z.object({
  barangaySlug: z
    .string()
    .trim()
    .min(1, "Select a barangay.")
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Invalid barangay identifier."),
  officeType: officeTypeSchema,
  explanation: z
    .string()
    .trim()
    .min(20, "Explanation must be at least 20 characters.")
    .max(1000, "Explanation must be under 1000 characters.")
    .refine((val) => !/<[^>]+>/.test(val), "HTML tags are not permitted."),
  improvementPlan: z
    .string()
    .trim()
    .min(20, "Improvement plan must be at least 20 characters.")
    .max(1000, "Improvement plan must be under 1000 characters.")
    .refine((val) => !/<[^>]+>/.test(val), "HTML tags are not permitted."),
  website: z.string().max(0, "Invalid submission.").optional().default(""),
});

export const adminModerationActionSchema = z
  .object({
    targetType: z.enum(["evaluation", "reply"]),
    id: z.string().trim().min(1).max(120),
    action: z.enum(["approve", "reject", "edit"]),
    editedComment: z.string().trim().min(10).max(800).optional(),
    editedExplanation: z.string().trim().min(20).max(1000).optional(),
    editedImprovementPlan: z.string().trim().min(20).max(1000).optional(),
    reason: z.string().trim().max(300).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.action === "reject" && (!data.reason || data.reason.trim().length < 5)) {
      ctx.addIssue({
        code: "custom",
        path: ["reason"],
        message: "Provide a clear reason for rejection (at least 5 characters).",
      });
    }
  });

export type ScreeningFlagCategory =
  | "personal_name"
  | "contact_detail"
  | "address"
  | "social_link"
  | "profanity"
  | "threat"
  | "trolling"
  | "spam"
  | "duplicate";

export type ScreeningFlag = {
  category: ScreeningFlagCategory;
  severity: "block" | "review";
  message: string;
};

export type PublicEvaluationComment = {
  id: string;
  barangaySlug: string;
  officeType: OfficeType;
  officeUnit: OfficeUnit;
  rating: number;
  comment: string;
  anonymousLabel: string;
  periodKey: string;
  createdAt: string;
};

export type PublicRightOfReply = {
  id: string;
  barangaySlug: string;
  officeType: OfficeType;
  periodKey: string;
  explanation: string;
  improvementPlan: string;
  createdAt: string;
  moderatedAt: string | null;
};

export type StoredEvaluationRecord = PublicEvaluationComment & {
  status: EvaluationStatus;
  residentHash: string;
  ipHash: string;
  screeningFlags: ScreeningFlag[];
  aiLabel: AiModerationLabel;
  aiReason: string;
  moderatedBy: string | null;
  moderatedAt: string | null;
  rejectionReason?: string | null;
  emailDispatched?: boolean;
};

export type StoredRightOfReply = PublicRightOfReply & {
  status: EvaluationStatus;
  submittedByRole: string;
  moderatedBy: string | null;
  rejectionReason?: string | null;
};

export type OfficePerformanceSummary = {
  barangaySlug: string;
  barangayName: string;
  officeType: OfficeType;
  averageRating: number | null;
  reviewCount: number;
  unitBreakdown: Record<OfficeUnit, { averageRating: number | null; count: number }>;
  performanceStatus: "top_performing" | "good" | "needs_attention" | "low_rated" | "inactive";
  canSubmitReply: boolean;
};

export const DATA_PRIVACY_ACT_NOTICE = {
  law: "Republic Act No. 10173 (Philippines Data Privacy Act of 2012)",
  whatWeStore:
    "Salted one-way SHA-256 verification hash, anonymous label (e.g. Resident #0001), office rating (1–5), and moderated feedback.",
  whyWeStoreIt:
    "To confirm barangay residency, enforce one rating per resident per office per quarter, and protect public accountability without exposing identities.",
  neverStoredOrShown:
    "No names, emails, phone numbers, street addresses, or government ID numbers are collected or shown on the portal.",
} as const;
