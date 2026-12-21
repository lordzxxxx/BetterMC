import {
  formatSequentialIssueLabel,
  type CivicIssueCategory,
  type CivicIssueStatus,
  type ProjectCheckinTally,
  type ProjectFieldStatus,
  type StoredCivicIssue,
  type StoredProjectCheckin,
} from "../../src/civicMap/types.js";
import type { ScreeningFlag } from "../../src/evaluation/types.js";
import { getSupabaseConfig, supabaseRest } from "../_evaluation/supabaseClient.js";

type CheckinRow = {
  id: string;
  project_id: string;
  barangay_slug: string;
  field_status: ProjectFieldStatus;
  device_hash: string;
  ip_hash: string;
  created_at: string;
  updated_at: string;
};

type IssueRow = {
  id: string;
  issue_label: string;
  barangay_slug: string;
  purok_area: string;
  category: CivicIssueCategory;
  title: string;
  description: string;
  status: CivicIssueStatus;
  moderation_status: "pending" | "approved" | "rejected";
  screening_flags: ScreeningFlag[] | null;
  device_hash: string;
  ip_hash: string;
  upvote_count: number;
  created_at: string;
  updated_at: string;
};

function rowToCheckin(row: CheckinRow): StoredProjectCheckin {
  return {
    id: row.id,
    projectId: row.project_id,
    barangaySlug: row.barangay_slug,
    fieldStatus: row.field_status,
    deviceHash: row.device_hash,
    ipHash: row.ip_hash,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function rowToIssue(row: IssueRow): StoredCivicIssue {
  return {
    id: row.id,
    issueLabel: row.issue_label,
    barangaySlug: row.barangay_slug,
    purokArea: row.purok_area,
    category: row.category,
    title: row.title,
    description: row.description,
    status: row.status,
    moderationStatus: row.moderation_status,
    screeningFlags: Array.isArray(row.screening_flags) ? row.screening_flags : [],
    deviceHash: row.device_hash,
    ipHash: row.ip_hash,
    upvoteCount: Number(row.upvote_count ?? 1),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function emptyTally(): ProjectCheckinTally {
  return { not_started: 0, ongoing: 0, completed: 0, stalled: 0, total: 0 };
}

class CivicMapStore {
  checkins: StoredProjectCheckin[] = [];
  issues: StoredCivicIssue[] = [];
  upvotes: Set<string> = new Set(); // `${issueId}:${deviceHash}`
  usedChallengeIds: Map<string, number> = new Map();
  private nextIssueSeq = 1;

  isPersistent(): boolean {
    return getSupabaseConfig() !== null;
  }

  reset(): void {
    this.checkins = [];
    this.issues = [];
    this.upvotes.clear();
    this.usedChallengeIds.clear();
    this.nextIssueSeq = 1;
  }

  consumeChallengeId(id: string, expiresAt: number): boolean {
    const now = Date.now();
    for (const [k, exp] of this.usedChallengeIds.entries()) {
      if (exp < now) this.usedChallengeIds.delete(k);
    }
    if (this.usedChallengeIds.has(id)) return false;
    this.usedChallengeIds.set(id, expiresAt);
    return true;
  }

  async getProjectCheckinSummary(
    barangaySlug?: string,
    currentDeviceHash?: string,
  ): Promise<{
    tallies: Record<string, ProjectCheckinTally>;
    myVotes: Record<string, ProjectFieldStatus>;
    totalCheckins: number;
  }> {
    if (this.isPersistent()) {
      const rows = await supabaseRest<
        Array<{
          project_id: string;
          not_started: number | string;
          ongoing: number | string;
          completed: number | string;
          stalled: number | string;
          total: number | string;
          my_status: ProjectFieldStatus | null;
        }>
      >("rpc/get_project_checkin_summary", {
        method: "POST",
        body: {
          p_barangay_slug: barangaySlug ?? null,
          p_device_hash: currentDeviceHash ?? null,
        },
      });
      const tallies: Record<string, ProjectCheckinTally> = {};
      const myVotes: Record<string, ProjectFieldStatus> = {};
      let totalCheckins = 0;
      for (const row of rows) {
        const total = Number(row.total ?? 0);
        tallies[row.project_id] = {
          not_started: Number(row.not_started ?? 0),
          ongoing: Number(row.ongoing ?? 0),
          completed: Number(row.completed ?? 0),
          stalled: Number(row.stalled ?? 0),
          total,
        };
        totalCheckins += total;
        if (row.my_status) {
          myVotes[row.project_id] = row.my_status;
        }
      }
      return { tallies, myVotes, totalCheckins };
    }

    const checkins = await this.listProjectCheckins(barangaySlug);
    return this.aggregateCheckins(checkins, currentDeviceHash);
  }

  async listProjectCheckins(barangaySlug?: string): Promise<StoredProjectCheckin[]> {
    if (this.isPersistent()) {
      const qs = new URLSearchParams({
        select: "*",
        order: "updated_at.desc",
        limit: "5000",
      });
      if (barangaySlug) qs.set("barangay_slug", `eq.${barangaySlug}`);
      const rows = await supabaseRest<CheckinRow[]>(`project_field_checkins?${qs.toString()}`);
      return rows.map(rowToCheckin);
    }

    return barangaySlug
      ? this.checkins.filter((c) => c.barangaySlug === barangaySlug)
      : [...this.checkins];
  }

  async upsertProjectCheckin(record: StoredProjectCheckin): Promise<StoredProjectCheckin> {
    if (this.isPersistent()) {
      const rows = await supabaseRest<CheckinRow[]>(
        "project_field_checkins?on_conflict=project_id,device_hash",
        {
          method: "POST",
          prefer: "resolution=merge-duplicates,return=representation",
          body: {
            id: record.id,
            project_id: record.projectId,
            barangay_slug: record.barangaySlug,
            field_status: record.fieldStatus,
            device_hash: record.deviceHash,
            ip_hash: record.ipHash,
            created_at: record.createdAt,
            updated_at: record.updatedAt,
          },
        },
      );
      return rows[0] ? rowToCheckin(rows[0]) : record;
    }

    const idx = this.checkins.findIndex(
      (c) => c.projectId === record.projectId && c.deviceHash === record.deviceHash,
    );
    if (idx !== -1) {
      const updated: StoredProjectCheckin = {
        ...this.checkins[idx],
        fieldStatus: record.fieldStatus,
        updatedAt: record.updatedAt,
      };
      this.checkins[idx] = updated;
      return updated;
    }
    this.checkins.unshift(record);
    return record;
  }

  aggregateCheckins(
    checkins: StoredProjectCheckin[],
    currentDeviceHash?: string,
  ): {
    tallies: Record<string, ProjectCheckinTally>;
    myVotes: Record<string, ProjectFieldStatus>;
    totalCheckins: number;
  } {
    const tallies: Record<string, ProjectCheckinTally> = {};
    const myVotes: Record<string, ProjectFieldStatus> = {};
    for (const c of checkins) {
      const t = tallies[c.projectId] ?? emptyTally();
      t[c.fieldStatus] += 1;
      t.total += 1;
      tallies[c.projectId] = t;
      if (currentDeviceHash && c.deviceHash === currentDeviceHash) {
        myVotes[c.projectId] = c.fieldStatus;
      }
    }
    return { tallies, myVotes, totalCheckins: checkins.length };
  }

  async listApprovedIssues(filter?: {
    barangaySlug?: string;
    category?: CivicIssueCategory;
  }): Promise<StoredCivicIssue[]> {
    if (this.isPersistent()) {
      const qs = new URLSearchParams({
        select: "*",
        moderation_status: "eq.approved",
        order: "upvote_count.desc,created_at.desc",
        limit: "500",
      });
      if (filter?.barangaySlug) qs.set("barangay_slug", `eq.${filter.barangaySlug}`);
      if (filter?.category) qs.set("category", `eq.${filter.category}`);
      const rows = await supabaseRest<IssueRow[]>(`civic_issues?${qs.toString()}`);
      return rows.map(rowToIssue);
    }

    return this.issues
      .filter((i) => {
        if (i.moderationStatus !== "approved") return false;
        if (filter?.barangaySlug && i.barangaySlug !== filter.barangaySlug) return false;
        if (filter?.category && i.category !== filter.category) return false;
        return true;
      })
      .sort((a, b) => {
        if (b.upvoteCount !== a.upvoteCount) return b.upvoteCount - a.upvoteCount;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }

  async getRecentIssueDescriptionsForBarangay(barangaySlug: string): Promise<string[]> {
    if (this.isPersistent()) {
      const qs = new URLSearchParams({
        select: "description",
        barangay_slug: `eq.${barangaySlug}`,
        moderation_status: "neq.rejected",
        order: "created_at.desc",
        limit: "80",
      });
      const rows = await supabaseRest<Array<{ description: string }>>(
        `civic_issues?${qs.toString()}`,
      );
      return rows.map((r) => r.description);
    }

    return this.issues
      .filter((i) => i.barangaySlug === barangaySlug && i.moderationStatus !== "rejected")
      .map((i) => i.description);
  }

  async listDeviceUpvotedIssueIds(deviceHash: string): Promise<string[]> {
    if (this.isPersistent()) {
      const qs = new URLSearchParams({
        select: "issue_id",
        device_hash: `eq.${deviceHash}`,
        limit: "500",
      });
      const rows = await supabaseRest<Array<{ issue_id: string }>>(
        `civic_issue_upvotes?${qs.toString()}`,
      );
      return rows.map((r) => r.issue_id);
    }

    const ids: string[] = [];
    for (const key of this.upvotes) {
      const sep = key.lastIndexOf(":");
      if (sep !== -1 && key.slice(sep + 1) === deviceHash) {
        ids.push(key.slice(0, sep));
      }
    }
    return ids;
  }

  async addCivicIssue(record: StoredCivicIssue): Promise<StoredCivicIssue> {
    if (this.isPersistent()) {
      const rows = await supabaseRest<IssueRow[]>("civic_issues", {
        method: "POST",
        prefer: "return=representation",
        body: {
          id: record.id,
          issue_label: record.issueLabel,
          barangay_slug: record.barangaySlug,
          purok_area: record.purokArea,
          category: record.category,
          title: record.title,
          description: record.description,
          status: record.status,
          moderation_status: record.moderationStatus,
          screening_flags: record.screeningFlags,
          device_hash: record.deviceHash,
          ip_hash: record.ipHash,
          upvote_count: 1,
          created_at: record.createdAt,
          updated_at: record.updatedAt,
        },
      });
      const saved = rows[0] ? rowToIssue(rows[0]) : record;
      // Record initial reporter's upvote so they can't double-upvote their own issue
      await supabaseRest("civic_issue_upvotes", {
        method: "POST",
        prefer: "resolution=ignore-duplicates,return=minimal",
        body: {
          issue_id: saved.id,
          device_hash: record.deviceHash,
        },
      }).catch(() => {});
      return saved;
    }

    const assignedLabel =
      !record.issueLabel || record.issueLabel === "AUTO"
        ? formatSequentialIssueLabel(this.nextIssueSeq++)
        : record.issueLabel;
    const saved: StoredCivicIssue = {
      ...record,
      issueLabel: assignedLabel,
      upvoteCount: 1,
    };
    this.issues.unshift(saved);
    this.upvotes.add(`${saved.id}:${record.deviceHash}`);
    return saved;
  }

  async toggleIssueUpvote(
    issueId: string,
    deviceHash: string,
  ): Promise<{ upvoted: boolean; upvoteCount: number } | null> {
    if (this.isPersistent()) {
      const rows = await supabaseRest<Array<{ upvoted: boolean; upvote_count: number }>>(
        "rpc/toggle_civic_issue_upvote",
        {
          method: "POST",
          body: {
            p_issue_id: issueId,
            p_device_hash: deviceHash,
          },
        },
      );
      if (!rows[0]) return null;
      return {
        upvoted: Boolean(rows[0].upvoted),
        upvoteCount: Number(rows[0].upvote_count ?? 0),
      };
    }

    const issue = this.issues.find(
      (i) => i.id === issueId && i.moderationStatus === "approved",
    );
    if (!issue) return null;

    const key = `${issueId}:${deviceHash}`;
    if (this.upvotes.has(key)) {
      this.upvotes.delete(key);
      issue.upvoteCount = Math.max(0, issue.upvoteCount - 1);
      issue.updatedAt = new Date().toISOString();
      return { upvoted: false, upvoteCount: issue.upvoteCount };
    }
    this.upvotes.add(key);
    issue.upvoteCount += 1;
    issue.updatedAt = new Date().toISOString();
    return { upvoted: true, upvoteCount: issue.upvoteCount };
  }
}

export const civicMapStore = new CivicMapStore();
