import {
  getCurrentPeriodKey,
  type EvaluationStatus,
  type OfficeType,
  type StoredEvaluationRecord,
  type StoredRightOfReply,
} from "../../src/evaluation/types.js";

export type VerificationChallenge = {
  id: string;
  barangaySlug: string;
  residentHash: string;
  codeHash: string;
  method: "otp_code" | "barangay_id_check";
  expiresAt: number;
  usedAt: number | null;
  attempts: number;
};

export type AuditLogEntry = {
  id: string;
  actorHash: string;
  actorRole: string;
  action: string;
  targetType: "evaluation" | "reply" | "verification";
  targetId: string;
  detail: Record<string, unknown>;
  createdAt: string;
};

function buildInitialSeedEvaluations(): StoredEvaluationRecord[] {
  const periodKey = getCurrentPeriodKey();
  return [
    {
      id: "eval-seed-casisang-bg-1",
      barangaySlug: "casisang",
      officeType: "barangay_government",
      officeUnit: "barangay_captain",
      rating: 5,
      comment:
        "Clearance processing at the Barangay Hall was orderly and staff explained every requirement clearly.",
      status: "approved",
      anonymousLabel: "Resident #a3f9",
      residentHash: "seed_hash_casisang_1",
      ipHash: "seed_ip_1",
      periodKey,
      screeningFlags: [],
      aiLabel: "approve",
      aiReason: "Constructive service feedback targeting the office with no PII or names.",
      moderatedBy: "admin",
      moderatedAt: "2026-12-10T08:00:00.000Z",
      createdAt: "2026-12-09T10:15:00.000Z",
    },
    {
      id: "eval-seed-casisang-sk-1",
      barangaySlug: "casisang",
      officeType: "sk",
      officeUnit: "sk_chairperson",
      rating: 5,
      comment:
        "Youth sports clinic and study hub schedule were posted early and open to all puroks.",
      status: "approved",
      anonymousLabel: "Resident #c41b",
      residentHash: "seed_hash_casisang_2",
      ipHash: "seed_ip_2",
      periodKey,
      screeningFlags: [],
      aiLabel: "approve",
      aiReason: "Specific, respectful feedback about SK youth programming.",
      moderatedBy: "admin",
      moderatedAt: "2026-12-10T09:00:00.000Z",
      createdAt: "2026-12-09T14:20:00.000Z",
    },
    {
      id: "eval-seed-aglayan-bg-1",
      barangaySlug: "aglayan",
      officeType: "barangay_government",
      officeUnit: "barangay_kagawads",
      rating: 4,
      comment:
        "Streetlight repairs along the main road were acted on within the week after the purok assembly.",
      status: "approved",
      anonymousLabel: "Resident #7d20",
      residentHash: "seed_hash_aglayan_1",
      ipHash: "seed_ip_3",
      periodKey,
      screeningFlags: [],
      aiLabel: "approve",
      aiReason: "Feedback focuses on public infrastructure service delivery.",
      moderatedBy: "admin",
      moderatedAt: "2026-12-11T08:00:00.000Z",
      createdAt: "2026-12-10T11:00:00.000Z",
    },
    {
      id: "eval-seed-kalasungay-bg-1",
      barangaySlug: "kalasungay",
      officeType: "barangay_government",
      officeUnit: "barangay_kagawads",
      rating: 3,
      comment:
        "Main highway garbage pickup stayed on schedule, though inner purok collection was delayed twice this month.",
      status: "approved",
      anonymousLabel: "Resident #5f12",
      residentHash: "seed_hash_kalasungay_1",
      ipHash: "seed_ip_7",
      periodKey,
      screeningFlags: [],
      aiLabel: "approve",
      aiReason: "Balanced service delivery feedback with no personal names or contacts.",
      moderatedBy: "admin",
      moderatedAt: "2026-12-11T08:30:00.000Z",
      createdAt: "2026-12-10T13:15:00.000Z",
    },
    {
      id: "eval-seed-sumpong-bg-1",
      barangaySlug: "sumpong",
      officeType: "barangay_government",
      officeUnit: "barangay_captain",
      rating: 2,
      comment:
        "Drainage declogging requests took over a month without clear schedule updates at the hall.",
      status: "approved",
      anonymousLabel: "Resident #91e4",
      residentHash: "seed_hash_sumpong_1",
      ipHash: "seed_ip_4",
      periodKey,
      screeningFlags: [],
      aiLabel: "approve",
      aiReason: "Critical but civil service feedback without personal attacks or names.",
      moderatedBy: "admin",
      moderatedAt: "2026-12-11T09:00:00.000Z",
      createdAt: "2026-12-10T15:30:00.000Z",
    },
    {
      id: "eval-seed-sumpong-bg-2",
      barangaySlug: "sumpong",
      officeType: "barangay_government",
      officeUnit: "barangay_kagawads",
      rating: 2,
      comment:
        "Committee office hours are not posted clearly on the bulletin board for evening walk-ins.",
      status: "approved",
      anonymousLabel: "Resident #4b82",
      residentHash: "seed_hash_sumpong_2",
      ipHash: "seed_ip_5",
      periodKey,
      screeningFlags: [],
      aiLabel: "approve",
      aiReason: "Actionable feedback regarding office hours visibility.",
      moderatedBy: "admin",
      moderatedAt: "2026-12-11T10:00:00.000Z",
      createdAt: "2026-12-10T18:00:00.000Z",
    },
    {
      id: "eval-seed-pending-1",
      barangaySlug: "bangcud",
      officeType: "sk",
      officeUnit: "sk_kagawads",
      rating: 4,
      comment:
        "Reading corner supplies arrived for elementary students; hoping for weekend hours next quarter.",
      status: "pending",
      anonymousLabel: "Resident #e812",
      residentHash: "seed_hash_bangcud_1",
      ipHash: "seed_ip_6",
      periodKey,
      screeningFlags: [],
      aiLabel: "approve",
      aiReason: "Constructive feedback on SK education support with no PII.",
      moderatedBy: null,
      moderatedAt: null,
      createdAt: "2026-12-14T16:00:00.000Z",
    },
  ];
}

function buildInitialSeedReplies(): StoredRightOfReply[] {
  const periodKey = getCurrentPeriodKey();
  return [
    {
      id: "reply-seed-sumpong-bg-1",
      barangaySlug: "sumpong",
      officeType: "barangay_government",
      periodKey,
      explanation:
        "Heavy rains in late November delayed scheduled canal clearing due to equipment sharing across two puroks.",
      improvementPlan:
        "Starting January, the Barangay Engineering Committee will post weekly drainage schedules at the hall and prioritize flood-prone zones first.",
      status: "approved",
      submittedByRole: "barangay_government",
      moderatedBy: "admin",
      moderatedAt: "2026-12-12T10:00:00.000Z",
      createdAt: "2026-12-12T08:00:00.000Z",
    },
  ];
}

class InMemoryEvaluationStore {
  evaluations: StoredEvaluationRecord[] = buildInitialSeedEvaluations();
  replies: StoredRightOfReply[] = buildInitialSeedReplies();
  verifications: Map<string, VerificationChallenge> = new Map();
  auditLogs: AuditLogEntry[] = [];

  reset(): void {
    this.evaluations = buildInitialSeedEvaluations();
    this.replies = buildInitialSeedReplies();
    this.verifications.clear();
    this.auditLogs = [];
  }

  hasResidentRatedInPeriod(
    residentHash: string,
    barangaySlug: string,
    officeType: OfficeType,
    periodKey: string,
  ): boolean {
    return this.evaluations.some(
      (e) =>
        e.residentHash === residentHash &&
        e.barangaySlug === barangaySlug &&
        e.officeType === officeType &&
        e.periodKey === periodKey &&
        e.status !== "rejected",
    );
  }

  getRecentCommentsForBarangay(barangaySlug: string): string[] {
    return this.evaluations
      .filter((e) => e.barangaySlug === barangaySlug && e.status !== "rejected")
      .map((e) => e.comment);
  }

  addEvaluation(record: StoredEvaluationRecord): void {
    this.evaluations.unshift(record);
  }

  updateEvaluation(
    id: string,
    updates: Partial<Pick<StoredEvaluationRecord, "status" | "comment" | "moderatedBy" | "moderatedAt" | "aiReason">>,
  ): StoredEvaluationRecord | null {
    const idx = this.evaluations.findIndex((e) => e.id === id);
    if (idx === -1) return null;
    this.evaluations[idx] = { ...this.evaluations[idx], ...updates };
    return this.evaluations[idx];
  }

  addReply(reply: StoredRightOfReply): void {
    this.replies.unshift(reply);
  }

  updateReply(
    id: string,
    updates: Partial<
      Pick<
        StoredRightOfReply,
        "status" | "explanation" | "improvementPlan" | "moderatedBy" | "moderatedAt"
      >
    >,
  ): StoredRightOfReply | null {
    const idx = this.replies.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    this.replies[idx] = { ...this.replies[idx], ...updates };
    return this.replies[idx];
  }

  listEvaluations(filter?: { status?: EvaluationStatus; barangaySlug?: string }): StoredEvaluationRecord[] {
    return this.evaluations.filter((e) => {
      if (filter?.status && e.status !== filter.status) return false;
      if (filter?.barangaySlug && e.barangaySlug !== filter.barangaySlug) return false;
      return true;
    });
  }

  listReplies(filter?: { status?: EvaluationStatus; barangaySlug?: string }): StoredRightOfReply[] {
    return this.replies.filter((r) => {
      if (filter?.status && r.status !== filter.status) return false;
      if (filter?.barangaySlug && r.barangaySlug !== filter.barangaySlug) return false;
      return true;
    });
  }

  saveChallenge(challenge: VerificationChallenge): void {
    this.verifications.set(challenge.id, challenge);
  }

  getChallenge(id: string): VerificationChallenge | undefined {
    return this.verifications.get(id);
  }

  markChallengeUsed(id: string): void {
    const existing = this.verifications.get(id);
    if (existing) {
      existing.usedAt = Date.now();
      this.verifications.set(id, existing);
    }
  }

  incrementChallengeAttempts(id: string): number {
    const existing = this.verifications.get(id);
    if (!existing) return 0;
    existing.attempts += 1;
    this.verifications.set(id, existing);
    return existing.attempts;
  }

  logAudit(entry: AuditLogEntry): void {
    this.auditLogs.unshift(entry);
  }
}

// Keep a single shared store across Vite HMR & Edge/Node module evaluations in the same process
const globalKey = "__bettermc_evaluation_store__";
const g = globalThis as Record<string, unknown>;
if (!g[globalKey]) {
  g[globalKey] = new InMemoryEvaluationStore();
}

export const evaluationStore = g[globalKey] as InMemoryEvaluationStore;
