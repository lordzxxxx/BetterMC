-- Migration: 0001_barangay_evaluation.up.sql
-- Purpose: SK & Barangay Official Evaluation, Anonymous Community Feedback,
--          Private Resident Verification, Right of Reply, and Moderation Audit Log.
-- Privacy: Complies with Philippines Data Privacy Act (RA 10173).
--          Only salted one-way SHA-256 hashes are stored; no raw names, phones, or IDs.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS barangay_evaluations (
  id TEXT PRIMARY KEY,
  barangay_slug TEXT NOT NULL,
  office_type TEXT NOT NULL CHECK (office_type IN ('sk', 'barangay_government')),
  office_unit TEXT NOT NULL CHECK (
    office_unit IN (
      'sk_chairperson',
      'sk_kagawads',
      'barangay_captain',
      'barangay_kagawads'
    )
  ),
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment_text TEXT NOT NULL CHECK (char_length(comment_text) BETWEEN 10 AND 800),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  anonymous_label TEXT NOT NULL,
  resident_hash TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  period_key TEXT NOT NULL,
  screening_flags JSONB NOT NULL DEFAULT '[]'::jsonb,
  ai_label TEXT NOT NULL DEFAULT 'needs_review' CHECK (ai_label IN ('approve', 'reject', 'needs_review')),
  ai_reason TEXT NOT NULL DEFAULT '',
  moderated_by TEXT,
  moderated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_one_rating_per_resident_office_period
    UNIQUE (resident_hash, barangay_slug, office_type, period_key)
);

CREATE INDEX IF NOT EXISTS idx_eval_barangay_status
  ON barangay_evaluations (barangay_slug, office_type, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_eval_moderation_queue
  ON barangay_evaluations (status, ai_label, created_at ASC);

CREATE TABLE IF NOT EXISTS evaluation_verification_tokens (
  id TEXT PRIMARY KEY,
  barangay_slug TEXT NOT NULL,
  resident_hash TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  verification_method TEXT NOT NULL CHECK (verification_method IN ('otp_code', 'barangay_id_check')),
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_eval_verify_lookup
  ON evaluation_verification_tokens (barangay_slug, resident_hash, expires_at DESC);

CREATE TABLE IF NOT EXISTS office_right_of_reply (
  id TEXT PRIMARY KEY,
  barangay_slug TEXT NOT NULL,
  office_type TEXT NOT NULL CHECK (office_type IN ('sk', 'barangay_government')),
  period_key TEXT NOT NULL,
  explanation TEXT NOT NULL CHECK (char_length(explanation) BETWEEN 20 AND 1000),
  improvement_plan TEXT NOT NULL CHECK (char_length(improvement_plan) BETWEEN 20 AND 1000),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  submitted_by_role TEXT NOT NULL,
  moderated_by TEXT,
  moderated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reply_barangay_status
  ON office_right_of_reply (barangay_slug, office_type, status, created_at DESC);

CREATE TABLE IF NOT EXISTS evaluation_audit_logs (
  id TEXT PRIMARY KEY,
  actor_hash TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('evaluation', 'reply', 'verification')),
  target_id TEXT NOT NULL,
  detail JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_eval_audit_created
  ON evaluation_audit_logs (created_at DESC);
