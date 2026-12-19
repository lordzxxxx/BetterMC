import { formatSequentialResidentLabel } from "../../src/evaluation/screening.js";
import {
  type AiModerationLabel,
  type EvaluationStatus,
  type OfficeType,
  type OfficeUnit,
  type ScreeningFlag,
  type StoredEvaluationRecord,
  type StoredRightOfReply,
} from "../../src/evaluation/types.js";
import { getSupabaseConfig, supabaseRest } from "./supabaseClient.js";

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

type EvaluationRow = {
  id: string;
  barangay_slug: string;
  office_type: OfficeType;
  office_unit: OfficeUnit;
  rating: number;
  comment_text: string;
  status: EvaluationStatus;
  anonymous_label: string;
  resident_hash: string;
  ip_hash: string;
  period_key: string;
  screening_flags: ScreeningFlag[] | null;
  ai_label: AiModerationLabel;
  ai_reason: string;
  rejection_reason: string | null;
  email_dispatched: boolean;
  moderated_by: string | null;
  moderated_at: string | null;
  created_at: string;
};

type ReplyRow = {
  id: string;
  barangay_slug: string;
  office_type: OfficeType;
  period_key: string;
  explanation: string;
  improvement_plan: string;
  status: EvaluationStatus;
  submitted_by_role: string;
  rejection_reason: string | null;
  moderated_by: string | null;
  moderated_at: string | null;
  created_at: string;
};

type ChallengeRow = {
  id: string;
  barangay_slug: string;
  resident_hash: string;
  code_hash: string;
  method: "resident_check";
  attempts: number;
  expires_at: string;
  used_at: string | null;
};

type AuditRow = {
  id: string;
  actor_hash: string;
  actor_role: string;
  action: string;
  target_type: "evaluation" | "reply" | "verification";
  target_id: string;
  detail: Record<string, unknown> | null;
  created_at: string;
};

function rowToEvaluation(row: EvaluationRow): StoredEvaluationRecord {
  return {
    id: row.id,
    barangaySlug: row.barangay_slug,
    officeType: row.office_type,
    officeUnit: row.office_unit,
    rating: Number(row.rating),
    comment: row.comment_text,
    status: row.status,
    anonymousLabel: row.anonymous_label,
    residentHash: row.resident_hash,
    ipHash: row.ip_hash,
    periodKey: row.period_key,
    screeningFlags: Array.isArray(row.screening_flags) ? row.screening_flags : [],
    aiLabel: row.ai_label,
    aiReason: row.ai_reason ?? "",
    rejectionReason: row.rejection_reason ?? null,
    emailDispatched: Boolean(row.email_dispatched),
    moderatedBy: row.moderated_by ?? null,
    moderatedAt: row.moderated_at ?? null,
    createdAt: row.created_at,
  };
}

function rowToReply(row: ReplyRow): StoredRightOfReply {
  return {
    id: row.id,
    barangaySlug: row.barangay_slug,
    officeType: row.office_type,
    periodKey: row.period_key,
    explanation: row.explanation,
    improvementPlan: row.improvement_plan,
    status: row.status,
    submittedByRole: row.submitted_by_role,
    rejectionReason: row.rejection_reason ?? null,
    moderatedBy: row.moderated_by ?? null,
    moderatedAt: row.moderated_at ?? null,
    createdAt: row.created_at,
  };
}

function rowToChallenge(row: ChallengeRow): VerificationChallenge {
  return {
    id: row.id,
    barangaySlug: row.barangay_slug,
    residentHash: row.resident_hash,
    codeHash: row.code_hash,
    method: "resident_check",
    attempts: Number(row.attempts ?? 0),
    expiresAt: new Date(row.expires_at).getTime(),
    usedAt: row.used_at ? new Date(row.used_at).getTime() : null,
  };
}

function rowToAudit(row: AuditRow): AuditLogEntry {
  return {
    id: row.id,
    actorHash: row.actor_hash,
    actorRole: row.actor_role,
    action: row.action,
    targetType: row.target_type,
    targetId: row.target_id,
    detail: row.detail ?? {},
    createdAt: row.created_at,
  };
}

/**
 * Dual-mode Evaluation Store:
 * - Production/Preview with SUPABASE_URL + SUPABASE_SECRET_KEY: persists permanently in Supabase Postgres.
 * - Local dev & automated unit/E2E tests without Supabase env vars: uses clean empty InMemory fallback.
 */
class EvaluationStore {
  evaluations: StoredEvaluationRecord[] = [];
  replies: StoredRightOfReply[] = [];
  verifications: Map<string, VerificationChallenge> = new Map();
  auditLogs: AuditLogEntry[] = [];
  private nextResidentNumber = 1;

  isPersistent(): boolean {
    return getSupabaseConfig() !== null;
  }

  reset(): void {
    this.evaluations = [];
    this.replies = [];
    this.verifications.clear();
    this.auditLogs = [];
    this.nextResidentNumber = 1;
  }

  async hasResidentRatedInPeriod(
    residentHash: string,
    barangaySlug: string,
    officeType: OfficeType,
    periodKey: string,
  ): Promise<boolean> {
    if (this.isPersistent()) {
      const qs = new URLSearchParams({
        select: "id",
        resident_hash: `eq.${residentHash}`,
        barangay_slug: `eq.${barangaySlug}`,
        office_type: `eq.${officeType}`,
        period_key: `eq.${periodKey}`,
        status: "neq.rejected",
        limit: "1",
      });
      const rows = await supabaseRest<Array<{ id: string }>>(
        `barangay_evaluations?${qs.toString()}`,
      );
      return rows.length > 0;
    }

    return this.evaluations.some(
      (e) =>
        e.residentHash === residentHash &&
        e.barangaySlug === barangaySlug &&
        e.officeType === officeType &&
        e.periodKey === periodKey &&
        e.status !== "rejected",
    );
  }

  async getRecentCommentsForBarangay(barangaySlug: string): Promise<string[]> {
    if (this.isPersistent()) {
      const qs = new URLSearchParams({
        select: "comment_text",
        barangay_slug: `eq.${barangaySlug}`,
        status: "neq.rejected",
        order: "created_at.desc",
        limit: "100",
      });
      const rows = await supabaseRest<Array<{ comment_text: string }>>(
        `barangay_evaluations?${qs.toString()}`,
      );
      return rows.map((r) => r.comment_text);
    }

    return this.evaluations
      .filter((e) => e.barangaySlug === barangaySlug && e.status !== "rejected")
      .map((e) => e.comment);
  }

  async addEvaluation(record: StoredEvaluationRecord): Promise<StoredEvaluationRecord> {
    if (this.isPersistent()) {
      const rows = await supabaseRest<EvaluationRow[] | null>("barangay_evaluations", {
        method: "POST",
        prefer: "return=representation",
        body: {
          id: record.id,
          barangay_slug: record.barangaySlug,
          office_type: record.officeType,
          office_unit: record.officeUnit,
          rating: record.rating,
          comment_text: record.comment,
          status: record.status,
          anonymous_label: record.anonymousLabel,
          resident_hash: record.residentHash,
          ip_hash: record.ipHash,
          period_key: record.periodKey,
          screening_flags: record.screeningFlags,
          ai_label: record.aiLabel,
          ai_reason: record.aiReason,
          rejection_reason: record.rejectionReason ?? null,
          email_dispatched: Boolean(record.emailDispatched),
          moderated_by: record.moderatedBy,
          moderated_at: record.moderatedAt,
          created_at: record.createdAt,
        },
      });
      if (Array.isArray(rows) && rows[0]) {
        return rowToEvaluation(rows[0]);
      }
      return record;
    }

    const assignedLabel =
      !record.anonymousLabel || record.anonymousLabel === "AUTO"
        ? formatSequentialResidentLabel(this.nextResidentNumber++)
        : record.anonymousLabel;
    const saved: StoredEvaluationRecord = { ...record, anonymousLabel: assignedLabel };
    this.evaluations.unshift(saved);
    return saved;
  }

  async updateEvaluation(
    id: string,
    updates: Partial<
      Pick<
        StoredEvaluationRecord,
        | "status"
        | "comment"
        | "moderatedBy"
        | "moderatedAt"
        | "aiReason"
        | "rejectionReason"
        | "emailDispatched"
      >
    >,
  ): Promise<StoredEvaluationRecord | null> {
    if (this.isPersistent()) {
      const payload: Record<string, unknown> = {};
      if (updates.status !== undefined) payload.status = updates.status;
      if (updates.comment !== undefined) payload.comment_text = updates.comment;
      if (updates.moderatedBy !== undefined) payload.moderated_by = updates.moderatedBy;
      if (updates.moderatedAt !== undefined) payload.moderated_at = updates.moderatedAt;
      if (updates.aiReason !== undefined) payload.ai_reason = updates.aiReason;
      if (updates.rejectionReason !== undefined) payload.rejection_reason = updates.rejectionReason;
      if (updates.emailDispatched !== undefined) payload.email_dispatched = updates.emailDispatched;

      const qs = new URLSearchParams({ id: `eq.${id}`, select: "*" });
      const rows = await supabaseRest<EvaluationRow[]>(
        `barangay_evaluations?${qs.toString()}`,
        {
          method: "PATCH",
          prefer: "return=representation",
          body: payload,
        },
      );
      return rows[0] ? rowToEvaluation(rows[0]) : null;
    }

    const idx = this.evaluations.findIndex((e) => e.id === id);
    if (idx === -1) return null;
    this.evaluations[idx] = { ...this.evaluations[idx], ...updates };
    return this.evaluations[idx];
  }

  async addReply(reply: StoredRightOfReply): Promise<void> {
    if (this.isPersistent()) {
      await supabaseRest("office_right_of_reply", {
        method: "POST",
        prefer: "return=minimal",
        body: {
          id: reply.id,
          barangay_slug: reply.barangaySlug,
          office_type: reply.officeType,
          period_key: reply.periodKey,
          explanation: reply.explanation,
          improvement_plan: reply.improvementPlan,
          status: reply.status,
          submitted_by_role: reply.submittedByRole,
          rejection_reason: reply.rejectionReason ?? null,
          moderated_by: reply.moderatedBy,
          moderated_at: reply.moderatedAt,
          created_at: reply.createdAt,
        },
      });
      return;
    }

    this.replies.unshift(reply);
  }

  async updateReply(
    id: string,
    updates: Partial<
      Pick<
        StoredRightOfReply,
        "status" | "explanation" | "improvementPlan" | "moderatedBy" | "moderatedAt" | "rejectionReason"
      >
    >,
  ): Promise<StoredRightOfReply | null> {
    if (this.isPersistent()) {
      const payload: Record<string, unknown> = {};
      if (updates.status !== undefined) payload.status = updates.status;
      if (updates.explanation !== undefined) payload.explanation = updates.explanation;
      if (updates.improvementPlan !== undefined) payload.improvement_plan = updates.improvementPlan;
      if (updates.moderatedBy !== undefined) payload.moderated_by = updates.moderatedBy;
      if (updates.moderatedAt !== undefined) payload.moderated_at = updates.moderatedAt;
      if (updates.rejectionReason !== undefined) payload.rejection_reason = updates.rejectionReason;

      const qs = new URLSearchParams({ id: `eq.${id}`, select: "*" });
      const rows = await supabaseRest<ReplyRow[]>(
        `office_right_of_reply?${qs.toString()}`,
        {
          method: "PATCH",
          prefer: "return=representation",
          body: payload,
        },
      );
      return rows[0] ? rowToReply(rows[0]) : null;
    }

    const idx = this.replies.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    this.replies[idx] = { ...this.replies[idx], ...updates };
    return this.replies[idx];
  }

  async listEvaluations(filter?: {
    status?: EvaluationStatus;
    barangaySlug?: string;
  }): Promise<StoredEvaluationRecord[]> {
    if (this.isPersistent()) {
      const qs = new URLSearchParams({
        select: "*",
        order: "created_at.desc",
        limit: "1000",
      });
      if (filter?.status) qs.set("status", `eq.${filter.status}`);
      if (filter?.barangaySlug) qs.set("barangay_slug", `eq.${filter.barangaySlug}`);
      const rows = await supabaseRest<EvaluationRow[]>(
        `barangay_evaluations?${qs.toString()}`,
      );
      return rows.map(rowToEvaluation);
    }

    return this.evaluations.filter((e) => {
      if (filter?.status && e.status !== filter.status) return false;
      if (filter?.barangaySlug && e.barangaySlug !== filter.barangaySlug) return false;
      return true;
    });
  }

  async listReplies(filter?: {
    status?: EvaluationStatus;
    barangaySlug?: string;
  }): Promise<StoredRightOfReply[]> {
    if (this.isPersistent()) {
      const qs = new URLSearchParams({
        select: "*",
        order: "created_at.desc",
        limit: "500",
      });
      if (filter?.status) qs.set("status", `eq.${filter.status}`);
      if (filter?.barangaySlug) qs.set("barangay_slug", `eq.${filter.barangaySlug}`);
      const rows = await supabaseRest<ReplyRow[]>(
        `office_right_of_reply?${qs.toString()}`,
      );
      return rows.map(rowToReply);
    }

    return this.replies.filter((r) => {
      if (filter?.status && r.status !== filter.status) return false;
      if (filter?.barangaySlug && r.barangaySlug !== filter.barangaySlug) return false;
      return true;
    });
  }

  async saveChallenge(challenge: VerificationChallenge): Promise<void> {
    if (this.isPersistent()) {
      await supabaseRest("evaluation_challenges", {
        method: "POST",
        prefer: "resolution=merge-duplicates,return=minimal",
        body: {
          id: challenge.id,
          barangay_slug: challenge.barangaySlug,
          resident_hash: challenge.residentHash,
          code_hash: challenge.codeHash,
          method: challenge.method,
          attempts: challenge.attempts,
          expires_at: new Date(challenge.expiresAt).toISOString(),
          used_at: challenge.usedAt ? new Date(challenge.usedAt).toISOString() : null,
        },
      });
      return;
    }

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

  async getChallenge(id: string): Promise<VerificationChallenge | undefined> {
    if (this.isPersistent()) {
      const qs = new URLSearchParams({ select: "*", id: `eq.${id}`, limit: "1" });
      const rows = await supabaseRest<ChallengeRow[]>(
        `evaluation_challenges?${qs.toString()}`,
      );
      return rows[0] ? rowToChallenge(rows[0]) : undefined;
    }

    return this.verifications.get(id);
  }

  async markChallengeUsed(id: string): Promise<void> {
    if (this.isPersistent()) {
      const qs = new URLSearchParams({ id: `eq.${id}` });
      await supabaseRest(`evaluation_challenges?${qs.toString()}`, {
        method: "PATCH",
        prefer: "return=minimal",
        body: { used_at: new Date().toISOString() },
      });
      return;
    }

    const existing = this.verifications.get(id);
    if (existing) {
      existing.usedAt = Date.now();
      this.verifications.set(id, existing);
    }
  }

  async incrementChallengeAttempts(id: string): Promise<number> {
    if (this.isPersistent()) {
      const current = await this.getChallenge(id);
      const nextAttempts = (current?.attempts ?? 0) + 1;
      const qs = new URLSearchParams({ id: `eq.${id}` });
      await supabaseRest(`evaluation_challenges?${qs.toString()}`, {
        method: "PATCH",
        prefer: "return=minimal",
        body: { attempts: nextAttempts },
      });
      return nextAttempts;
    }

    const existing = this.verifications.get(id);
    if (!existing) return 0;
    existing.attempts += 1;
    this.verifications.set(id, existing);
    return existing.attempts;
  }

  async logAudit(entry: AuditLogEntry): Promise<void> {
    if (this.isPersistent()) {
      await supabaseRest("evaluation_audit_logs", {
        method: "POST",
        prefer: "return=minimal",
        body: {
          id: entry.id,
          actor_hash: entry.actorHash,
          actor_role: entry.actorRole,
          action: entry.action,
          target_type: entry.targetType,
          target_id: entry.targetId,
          detail: entry.detail,
          created_at: entry.createdAt,
        },
      });
      return;
    }

    this.auditLogs.unshift(entry);
    if (this.auditLogs.length > 500) {
      this.auditLogs.length = 500;
    }
  }

  async listAuditLogs(limit = 50): Promise<AuditLogEntry[]> {
    if (this.isPersistent()) {
      const qs = new URLSearchParams({
        select: "*",
        order: "created_at.desc",
        limit: String(limit),
      });
      const rows = await supabaseRest<AuditRow[]>(
        `evaluation_audit_logs?${qs.toString()}`,
      );
      return rows.map(rowToAudit);
    }

    return this.auditLogs.slice(0, limit);
  }
}

// Keep a single shared store across Vite HMR & Edge/Node module evaluations in the same process
const globalKey = "__bettermc_evaluation_store_v2__";
const g = globalThis as Record<string, unknown>;
if (!g[globalKey]) {
  g[globalKey] = new EvaluationStore();
}

export const evaluationStore = g[globalKey] as EvaluationStore;
