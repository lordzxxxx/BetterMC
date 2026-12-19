-- Migration: 0001_barangay_evaluation.up.sql
-- Purpose: SK & Barangay Official Evaluation, Anonymous Community Feedback,
--          CAPTCHA Challenges, Right of Reply, Audit Log, and Distributed Rate Limits.
-- Privacy: Complies with Philippines Data Privacy Act (RA 10173).
--          Only salted one-way SHA-256 hashes are stored; no raw names, phones, or IDs.

CREATE TABLE IF NOT EXISTS public.barangay_evaluations (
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
  rejection_reason TEXT,
  email_dispatched BOOLEAN NOT NULL DEFAULT FALSE,
  moderated_by TEXT,
  moderated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_one_active_rating_per_resident_office_period
  ON public.barangay_evaluations (resident_hash, barangay_slug, office_type, period_key)
  WHERE status <> 'rejected';

CREATE INDEX IF NOT EXISTS idx_eval_barangay_status
  ON public.barangay_evaluations (barangay_slug, office_type, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_eval_moderation_queue
  ON public.barangay_evaluations (status, ai_label, created_at ASC);

CREATE TABLE IF NOT EXISTS public.office_right_of_reply (
  id TEXT PRIMARY KEY,
  barangay_slug TEXT NOT NULL,
  office_type TEXT NOT NULL CHECK (office_type IN ('sk', 'barangay_government')),
  period_key TEXT NOT NULL,
  explanation TEXT NOT NULL CHECK (char_length(explanation) BETWEEN 20 AND 1000),
  improvement_plan TEXT NOT NULL CHECK (char_length(improvement_plan) BETWEEN 20 AND 1000),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  submitted_by_role TEXT NOT NULL,
  rejection_reason TEXT,
  moderated_by TEXT,
  moderated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reply_barangay_status
  ON public.office_right_of_reply (barangay_slug, office_type, status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.evaluation_challenges (
  id TEXT PRIMARY KEY,
  barangay_slug TEXT NOT NULL,
  resident_hash TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  method TEXT NOT NULL DEFAULT 'resident_check',
  attempts SMALLINT NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_eval_challenges_expires
  ON public.evaluation_challenges (expires_at);

CREATE TABLE IF NOT EXISTS public.evaluation_audit_logs (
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
  ON public.evaluation_audit_logs (created_at DESC);

CREATE TABLE IF NOT EXISTS public.evaluation_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  timestamps BIGINT[] NOT NULL DEFAULT '{}'::bigint[],
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_eval_rate_limits_updated
  ON public.evaluation_rate_limits (updated_at);

CREATE OR REPLACE FUNCTION public.check_evaluation_rate_limit(
  p_bucket_key TEXT,
  p_window_ms BIGINT,
  p_max_requests INTEGER
)
RETURNS TABLE (
  allowed BOOLEAN,
  retry_after_sec INTEGER,
  remaining INTEGER
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_now_ms BIGINT := (EXTRACT(EPOCH FROM clock_timestamp()) * 1000)::BIGINT;
  v_cutoff BIGINT := v_now_ms - p_window_ms;
  v_existing BIGINT[];
  v_fresh BIGINT[];
  v_count INTEGER;
  v_oldest BIGINT;
  v_retry_ms BIGINT;
BEGIN
  INSERT INTO public.evaluation_rate_limits (bucket_key, timestamps, updated_at)
  VALUES (p_bucket_key, '{}'::bigint[], NOW())
  ON CONFLICT (bucket_key) DO NOTHING;

  SELECT rl.timestamps
    INTO v_existing
    FROM public.evaluation_rate_limits AS rl
   WHERE rl.bucket_key = p_bucket_key
     FOR UPDATE;

  SELECT COALESCE(array_agg(ts ORDER BY ts ASC), '{}'::bigint[])
    INTO v_fresh
    FROM unnest(COALESCE(v_existing, '{}'::bigint[])) AS ts
   WHERE ts > v_cutoff;

  v_count := COALESCE(array_length(v_fresh, 1), 0);

  IF v_count >= p_max_requests THEN
    UPDATE public.evaluation_rate_limits
       SET timestamps = v_fresh,
           updated_at = NOW()
     WHERE bucket_key = p_bucket_key;

    v_oldest := v_fresh[1];
    v_retry_ms := GREATEST(1000, p_window_ms - (v_now_ms - v_oldest));

    RETURN QUERY SELECT FALSE, CEIL(v_retry_ms / 1000.0)::INTEGER, 0;
    RETURN;
  END IF;

  v_fresh := array_append(v_fresh, v_now_ms);

  UPDATE public.evaluation_rate_limits
     SET timestamps = v_fresh,
         updated_at = NOW()
   WHERE bucket_key = p_bucket_key;

  RETURN QUERY SELECT TRUE, 0, GREATEST(0, p_max_requests - (v_count + 1));
END;
$$;

ALTER TABLE public.barangay_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.office_right_of_reply ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evaluation_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evaluation_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evaluation_rate_limits ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.barangay_evaluations FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.office_right_of_reply FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.evaluation_challenges FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.evaluation_audit_logs FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.evaluation_rate_limits FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.barangay_evaluations TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.office_right_of_reply TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.evaluation_challenges TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.evaluation_audit_logs TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.evaluation_rate_limits TO service_role;

REVOKE ALL ON FUNCTION public.check_evaluation_rate_limit(TEXT, BIGINT, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_evaluation_rate_limit(TEXT, BIGINT, INTEGER) TO service_role;
