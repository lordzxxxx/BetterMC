import {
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
  method: "resident_check";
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

/**
 * Starts completely empty (0 ratings, 0 comments, 0 replies) so live production
 * displays only authentic, verified, moderator-approved resident evaluations.
 */
class InMemoryEvaluationStore {
  evaluations: StoredEvaluationRecord[] = [];
  replies: StoredRightOfReply[] = [];
  verifications: Map<string, VerificationChallenge> = new Map();
  auditLogs: AuditLogEntry[] = [];

  reset(): void {
    this.evaluations = [];
    this.replies = [];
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
    updates: Partial<
      Pick<
        StoredEvaluationRecord,
        "status" | "comment" | "moderatedBy" | "moderatedAt" | "aiReason" | "rejectionReason"
      >
    >,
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
        "status" | "explanation" | "improvementPlan" | "moderatedBy" | "moderatedAt" | "rejectionReason"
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
    const now = Date.now();
    if (this.verifications.size >= 1_500) {
      for (const [id, entry] of this.verifications.entries()) {
        if (entry.expiresAt < now || entry.usedAt !== null) {
          this.verifications.delete(id);
        }
      }
      if (this.verifications.size >= 2_000) {
        const overflow = this.verifications.size - 1_500;
        let removed = 0;
        for (const id of this.verifications.keys()) {
          this.verifications.delete(id);
          removed += 1;
          if (removed >= overflow) break;
        }
      }
    }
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
    if (this.auditLogs.length > 500) {
      this.auditLogs.length = 500;
    }
  }
}

// Keep a single shared store across Vite HMR & Edge/Node module evaluations in the same process
const globalKey = "__bettermc_evaluation_store__";
const g = globalThis as Record<string, unknown>;
if (!g[globalKey]) {
  g[globalKey] = new InMemoryEvaluationStore();
}

export const evaluationStore = g[globalKey] as InMemoryEvaluationStore;
