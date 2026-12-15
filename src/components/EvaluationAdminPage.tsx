import { useCallback, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  Edit3,
  Lock,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  OFFICE_TYPE_LABELS,
  OFFICE_UNIT_META,
  type EvaluationStatus,
  type StoredEvaluationRecord,
  type StoredRightOfReply,
} from "../evaluation/types";

type AdminQueuePayload = {
  ok: boolean;
  autoApproveSafeEnabled: boolean;
  evaluations: StoredEvaluationRecord[];
  replies: StoredRightOfReply[];
};

export function EvaluationAdminPage() {
  const [searchParams] = useSearchParams();
  const highlightedId = searchParams.get("highlight");
  const [adminToken, setAdminToken] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<EvaluationStatus>("pending");
  const [queue, setQueue] = useState<AdminQueuePayload | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editedText, setEditedText] = useState("");
  const [rejectingTarget, setRejectingTarget] = useState<{
    targetType: "evaluation" | "reply";
    id: string;
  } | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const REJECT_PRESETS = [
    "Contains personal name / name-dropping",
    "Contains phone, email, or social link",
    "Spam, trolling, or off-topic",
    "Threatening or abusive language",
  ];

  const fetchQueue = useCallback(
    async (tokenOverride?: string) => {
      const token = (tokenOverride ?? adminToken).trim();
      if (!token) return;
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/evaluations/admin", {
          headers: { authorization: `Bearer ${token}` },
        });
        const json = (await res.json()) as AdminQueuePayload & { message?: string };
        if (!res.ok) {
          setAuthenticated(false);
          setError(json.message ?? "Authentication failed.");
          return;
        }
        setQueue(json);
        setAuthenticated(true);
      } catch {
        setError("Could not connect to admin moderation API.");
      } finally {
        setLoading(false);
      }
    },
    [adminToken],
  );

  async function handleLogin(event: React.FormEvent) {
    event.preventDefault();
    if (!adminToken.trim()) {
      setError("Enter the admin bearer token.");
      return;
    }
    await fetchQueue();
  }

  async function handleModerate(
    targetType: "evaluation" | "reply",
    id: string,
    action: "approve" | "reject" | "edit",
    reasonOverride?: string,
  ) {
    setError(null);
    setStatusMessage(null);
    const trimmedReason = (reasonOverride ?? rejectReason).trim();
    if (action === "reject" && trimmedReason.length < 5) {
      setError("Please enter a clear reason for rejection (at least 5 characters).");
      return;
    }
    if (action === "edit" && targetType === "evaluation") {
      const trimmed = editedText.trim();
      if (trimmed.length < 10 || trimmed.length > 800) {
        setError("Edited comment must be between 10 and 800 characters.");
        return;
      }
    }
    try {
      const res = await fetch("/api/evaluations/admin", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${adminToken.trim()}`,
        },
        body: JSON.stringify({
          targetType,
          id,
          action,
          ...(action === "edit" && targetType === "evaluation"
            ? { editedComment: editedText }
            : {}),
          ...(action === "reject" ? { reason: trimmedReason } : {}),
        }),
      });
      const json = (await res.json()) as { message?: string };
      if (!res.ok) {
        setError(json.message ?? "Moderation action failed.");
        return;
      }
      setEditingId(null);
      setEditedText("");
      setRejectingTarget(null);
      setRejectReason("");
      setStatusMessage(json.message ?? "Updated.");
      await fetchQueue();
    } catch {
      setError("Network error applying moderation action.");
    }
  }

  const visibleEvaluations = (queue?.evaluations ?? []).filter(
    (e) => e.status === statusFilter,
  );
  const visibleReplies = (queue?.replies ?? []).filter(
    (r) => r.status === statusFilter,
  );

  return (
    <div className="eval-page">
      <section className="page-hero page-hero-compact eval-hero">
        <div className="container">
          <Link className="eval-back-link" to="/evaluations">
            <ArrowLeft size={16} aria-hidden="true" /> Back to Barangay Evaluations
          </Link>
          <span className="eyebrow">Moderation Dashboard</span>
          <h1>Evaluation &amp; Right-of-Reply Review Queue</h1>
          <p>
            Every resident comment and official office reply enters as pending until reviewed.
          </p>
        </div>
      </section>

      <main className="section container eval-admin-main">
        {!authenticated ? (
          <section className="bettermc-surface-card eval-admin-login" aria-labelledby="admin-login-heading">
            <div className="eval-verify-head">
              <Lock size={18} aria-hidden="true" />
              <h2 id="admin-login-heading">Moderator Authentication</h2>
            </div>
            <p className="eval-helper-text">
              Enter the server-configured admin bearer token to review pending comments, AI
              moderation labels, and office replies.
            </p>
            <form onSubmit={handleLogin} className="eval-form-grid" noValidate>
              <label>
                <span>Admin Bearer Token</span>
                <input
                  type="password"
                  required
                  value={adminToken}
                  onChange={(e) => setAdminToken(e.target.value)}
                  placeholder="Enter admin token"
                />
              </label>
              {error ? (
                <p className="eval-inline-warning" role="alert">
                  {error}
                </p>
              ) : null}
              <button type="submit" className="button primary eval-cta-btn" disabled={loading}>
                {loading ? "Signing in..." : "Unlock Moderation Queue"}
              </button>
            </form>
          </section>
        ) : (
          <div className="eval-admin-workspace">
            <div className="eval-admin-toolbar bettermc-surface-card">
              <div className="eval-method-tabs" role="group" aria-label="Filter queue status">
                {(["pending", "approved", "rejected"] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    className={`eval-tab-btn${statusFilter === status ? " is-active" : ""}`}
                    onClick={() => setStatusFilter(status)}
                  >
                    {status.charAt(0).toUpperCase() + status.slice(1)} (
                    {(queue?.evaluations ?? []).filter((e) => e.status === status).length +
                      (queue?.replies ?? []).filter((r) => r.status === status).length}
                    )
                  </button>
                ))}
              </div>
              <div className="eval-admin-meta">
                <span className="eval-config-pill">
                  <ShieldCheck size={15} aria-hidden="true" />
                  Auto-approve safe:{" "}
                  <strong>{queue?.autoApproveSafeEnabled ? "ON" : "OFF (Default)"}</strong>
                </span>
                <button
                  type="button"
                  className="button secondary eval-cta-btn"
                  onClick={() => void fetchQueue()}
                >
                  <RefreshCw size={15} aria-hidden="true" /> Refresh
                </button>
              </div>
            </div>

            {statusMessage ? (
              <div className="eval-verified-pill" role="status">
                {statusMessage}
              </div>
            ) : null}
            {error ? (
              <div className="eval-inline-warning" role="alert">
                {error}
              </div>
            ) : null}

            <section className="bettermc-surface-card eval-queue-section" aria-labelledby="queue-evals-heading">
              <h2 id="queue-evals-heading">Resident Evaluations ({visibleEvaluations.length})</h2>
              {visibleEvaluations.length === 0 ? (
                <p className="eval-helper-text">No {statusFilter} resident evaluations.</p>
              ) : (
                <ul className="eval-admin-list">
                  {visibleEvaluations.map((item) => (
                    <li
                      key={item.id}
                      className={`eval-admin-card${highlightedId === item.id ? " is-highlighted" : ""}`}
                    >
                      <div className="eval-admin-card-head">
                        <div>
                          <strong>
                            {item.barangaySlug} · {OFFICE_UNIT_META[item.officeUnit].label}
                          </strong>{" "}
                          <span>
                            ({item.rating} ★ · {item.anonymousLabel})
                          </span>
                        </div>
                        <span className={`eval-ai-badge is-${item.aiLabel}`}>
                          AI: {item.aiLabel}
                        </span>
                      </div>

                      <p className="eval-ai-reason">
                        <strong>System Check:</strong> {item.aiReason}
                        {item.emailDispatched ? " · Sent to BetterMC inbox" : ""}
                      </p>
                      {item.rejectionReason ? (
                        <p className="eval-rejection-note">
                          <strong>Reason for Rejection:</strong> {item.rejectionReason}
                        </p>
                      ) : null}

                      {editingId === item.id ? (
                        <div className="eval-form-grid">
                          <textarea
                            rows={3}
                            value={editedText}
                            onChange={(e) => setEditedText(e.target.value)}
                            aria-label="Edit evaluation comment"
                          />
                          <div className="eval-admin-actions">
                            <button
                              type="button"
                              className="button primary eval-cta-btn"
                              onClick={() => void handleModerate("evaluation", item.id, "edit")}
                            >
                              Save Edit
                            </button>
                            <button
                              type="button"
                              className="button secondary eval-cta-btn"
                              onClick={() => setEditingId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="eval-comment-body">{item.comment}</p>
                      )}

                      <div className="eval-admin-actions">
                        <button
                          type="button"
                          className="button primary eval-cta-btn"
                          onClick={() => void handleModerate("evaluation", item.id, "approve")}
                        >
                          <Check size={15} aria-hidden="true" /> Approve
                        </button>
                        <button
                          type="button"
                          className="button secondary eval-cta-btn"
                          onClick={() => {
                            setEditingId(item.id);
                            setEditedText(item.comment);
                          }}
                        >
                          <Edit3 size={15} aria-hidden="true" /> Edit
                        </button>
                        <button
                          type="button"
                          className="button secondary eval-reject-btn eval-cta-btn"
                          onClick={() => {
                            setRejectingTarget({ targetType: "evaluation", id: item.id });
                            setRejectReason(item.rejectionReason ?? "");
                          }}
                        >
                          <X size={15} aria-hidden="true" /> Reject
                        </button>
                      </div>
                      {rejectingTarget?.targetType === "evaluation" &&
                      rejectingTarget.id === item.id ? (
                        <div className="eval-reject-box">
                          <label className="eval-form-grid">
                            <span>Reason for Rejection (required)</span>
                            <input
                              type="text"
                              value={rejectReason}
                              onChange={(e) => setRejectReason(e.target.value)}
                              placeholder="Explain why this feedback was rejected..."
                            />
                          </label>
                          <div className="eval-preset-chips">
                            {REJECT_PRESETS.map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                className="eval-preset-chip"
                                onClick={() => setRejectReason(preset)}
                              >
                                {preset}
                              </button>
                            ))}
                          </div>
                          <div className="eval-admin-actions">
                            <button
                              type="button"
                              className="button secondary eval-reject-btn eval-cta-btn"
                              onClick={() =>
                                void handleModerate("evaluation", item.id, "reject", rejectReason)
                              }
                            >
                              Confirm Rejection
                            </button>
                            <button
                              type="button"
                              className="button secondary eval-cta-btn"
                              onClick={() => {
                                setRejectingTarget(null);
                                setRejectReason("");
                              }}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="bettermc-surface-card eval-queue-section" aria-labelledby="queue-replies-heading">
              <h2 id="queue-replies-heading">Office Right-of-Reply Queue ({visibleReplies.length})</h2>
              {visibleReplies.length === 0 ? (
                <p className="eval-helper-text">No {statusFilter} office replies.</p>
              ) : (
                <ul className="eval-admin-list">
                  {visibleReplies.map((reply) => (
                    <li
                      key={reply.id}
                      className={`eval-admin-card${highlightedId === reply.id ? " is-highlighted" : ""}`}
                    >
                      <div className="eval-admin-card-head">
                        <strong>
                          {reply.barangaySlug} · {OFFICE_TYPE_LABELS[reply.officeType]}
                        </strong>
                        <span>{reply.periodKey}</span>
                      </div>
                      <p>
                        <strong>Explanation:</strong> {reply.explanation}
                      </p>
                      <p>
                        <strong>Improvement Plan:</strong> {reply.improvementPlan}
                      </p>
                      {reply.rejectionReason ? (
                        <p className="eval-rejection-note">
                          <strong>Reason for Rejection:</strong> {reply.rejectionReason}
                        </p>
                      ) : null}
                      <div className="eval-admin-actions">
                        <button
                          type="button"
                          className="button primary eval-cta-btn"
                          onClick={() => void handleModerate("reply", reply.id, "approve")}
                        >
                          <Check size={15} aria-hidden="true" /> Approve Reply
                        </button>
                        <button
                          type="button"
                          className="button secondary eval-reject-btn eval-cta-btn"
                          onClick={() => {
                            setRejectingTarget({ targetType: "reply", id: reply.id });
                            setRejectReason(reply.rejectionReason ?? "");
                          }}
                        >
                          <X size={15} aria-hidden="true" /> Reject Reply
                        </button>
                      </div>
                      {rejectingTarget?.targetType === "reply" &&
                      rejectingTarget.id === reply.id ? (
                        <div className="eval-reject-box">
                          <label className="eval-form-grid">
                            <span>Reason for Rejection (required)</span>
                            <input
                              type="text"
                              value={rejectReason}
                              onChange={(e) => setRejectReason(e.target.value)}
                              placeholder="Explain why this office reply was rejected..."
                            />
                          </label>
                          <div className="eval-admin-actions">
                            <button
                              type="button"
                              className="button secondary eval-reject-btn eval-cta-btn"
                              onClick={() =>
                                void handleModerate("reply", reply.id, "reject", rejectReason)
                              }
                            >
                              Confirm Rejection
                            </button>
                            <button
                              type="button"
                              className="button secondary eval-cta-btn"
                              onClick={() => {
                                setRejectingTarget(null);
                                setRejectReason("");
                              }}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
