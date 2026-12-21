-- Migration: 0003_projects_and_civic_issues.up.sql
-- Purpose: Interactive Public Projects Community Field Check-Ins &
--          Civic Issue Map (Sumbong / Report a Concern) with 1-per-device Upvotes.
-- Privacy: Complies with Philippines Data Privacy Act (RA 10173).
--          Only salted one-way SHA-256 device/IP hashes are stored; no names, emails, or phone numbers.

CREATE TABLE IF NOT EXISTS public.project_field_checkins (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  barangay_slug TEXT NOT NULL,
  field_status TEXT NOT NULL CHECK (field_status IN ('not_started', 'ongoing', 'completed', 'stalled')),
  device_hash TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_project_checkin_per_device
  ON public.project_field_checkins (project_id, device_hash);

CREATE INDEX IF NOT EXISTS idx_project_checkins_project
  ON public.project_field_checkins (project_id, field_status);

CREATE INDEX IF NOT EXISTS idx_project_checkins_barangay
  ON public.project_field_checkins (barangay_slug);

CREATE SEQUENCE IF NOT EXISTS public.civic_issue_seq
  AS BIGINT
  START WITH 1
  INCREMENT BY 1
  NO MAXVALUE
  CACHE 1;

CREATE TABLE IF NOT EXISTS public.civic_issues (
  id TEXT PRIMARY KEY,
  issue_label TEXT NOT NULL,
  barangay_slug TEXT NOT NULL,
  purok_area TEXT NOT NULL CHECK (char_length(purok_area) BETWEEN 2 AND 60),
  category TEXT NOT NULL CHECK (
    category IN (
      'streetlight',
      'road_pothole',
      'drainage_flood',
      'garbage_waste',
      'water_outage',
      'public_safety'
    )
  ),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 6 AND 120),
  description TEXT NOT NULL CHECK (char_length(description) BETWEEN 15 AND 600),
  status TEXT NOT NULL DEFAULT 'reported' CHECK (
    status IN ('reported', 'acknowledged', 'in_progress', 'resolved')
  ),
  moderation_status TEXT NOT NULL DEFAULT 'approved' CHECK (
    moderation_status IN ('pending', 'approved', 'rejected')
  ),
  screening_flags JSONB NOT NULL DEFAULT '[]'::jsonb,
  device_hash TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  upvote_count INTEGER NOT NULL DEFAULT 1 CHECK (upvote_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_civic_issues_public_feed
  ON public.civic_issues (moderation_status, barangay_slug, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_civic_issues_top_upvoted
  ON public.civic_issues (moderation_status, upvote_count DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS public.civic_issue_upvotes (
  issue_id TEXT NOT NULL REFERENCES public.civic_issues(id) ON DELETE CASCADE,
  device_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (issue_id, device_hash)
);

CREATE INDEX IF NOT EXISTS idx_civic_issue_upvotes_device
  ON public.civic_issue_upvotes (device_hash);

CREATE OR REPLACE FUNCTION public.assign_sequential_civic_issue_label()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_seq BIGINT;
BEGIN
  v_seq := nextval('public.civic_issue_seq');
  NEW.issue_label := 'Issue #' || lpad(v_seq::TEXT, 4, '0');
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_assign_sequential_civic_issue_label
  BEFORE INSERT ON public.civic_issues
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_sequential_civic_issue_label();

CREATE OR REPLACE FUNCTION public.toggle_civic_issue_upvote(
  p_issue_id TEXT,
  p_device_hash TEXT
)
RETURNS TABLE (
  upvoted BOOLEAN,
  upvote_count INTEGER
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_exists BOOLEAN;
  v_new_count INTEGER;
BEGIN
  PERFORM 1
    FROM public.civic_issues AS ci
   WHERE ci.id = p_issue_id
     AND ci.moderation_status = 'approved'
     FOR UPDATE;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT EXISTS(
    SELECT 1
      FROM public.civic_issue_upvotes AS u
     WHERE u.issue_id = p_issue_id
       AND u.device_hash = p_device_hash
  ) INTO v_exists;

  IF v_exists THEN
    DELETE FROM public.civic_issue_upvotes
     WHERE issue_id = p_issue_id
       AND device_hash = p_device_hash;

    UPDATE public.civic_issues
       SET upvote_count = GREATEST(0, civic_issues.upvote_count - 1),
           updated_at = NOW()
     WHERE id = p_issue_id
     RETURNING civic_issues.upvote_count INTO v_new_count;

    RETURN QUERY SELECT FALSE, v_new_count;
  ELSE
    INSERT INTO public.civic_issue_upvotes (issue_id, device_hash)
    VALUES (p_issue_id, p_device_hash)
    ON CONFLICT (issue_id, device_hash) DO NOTHING;

    UPDATE public.civic_issues
       SET upvote_count = civic_issues.upvote_count + 1,
           updated_at = NOW()
     WHERE id = p_issue_id
     RETURNING civic_issues.upvote_count INTO v_new_count;

    RETURN QUERY SELECT TRUE, v_new_count;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_project_checkin_summary(
  p_barangay_slug TEXT DEFAULT NULL,
  p_device_hash TEXT DEFAULT NULL
)
RETURNS TABLE (
  project_id TEXT,
  not_started BIGINT,
  ongoing BIGINT,
  completed BIGINT,
  stalled BIGINT,
  total BIGINT,
  my_status TEXT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    c.project_id,
    COUNT(*) FILTER (WHERE c.field_status = 'not_started') AS not_started,
    COUNT(*) FILTER (WHERE c.field_status = 'ongoing') AS ongoing,
    COUNT(*) FILTER (WHERE c.field_status = 'completed') AS completed,
    COUNT(*) FILTER (WHERE c.field_status = 'stalled') AS stalled,
    COUNT(*) AS total,
    MAX(CASE WHEN p_device_hash IS NOT NULL AND c.device_hash = p_device_hash THEN c.field_status ELSE NULL END) AS my_status
  FROM public.project_field_checkins AS c
  WHERE p_barangay_slug IS NULL OR c.barangay_slug = p_barangay_slug
  GROUP BY c.project_id;
$$;

CREATE OR REPLACE FUNCTION public.prune_stale_evaluation_rate_limits(
  p_older_than INTERVAL DEFAULT INTERVAL '2 hours'
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_deleted INTEGER;
BEGIN
  DELETE FROM public.evaluation_rate_limits
   WHERE updated_at < NOW() - p_older_than;
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

ALTER TABLE public.project_field_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.civic_issues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.civic_issue_upvotes ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.project_field_checkins FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.civic_issues FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.civic_issue_upvotes FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.project_field_checkins TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.civic_issues TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.civic_issue_upvotes TO service_role;

REVOKE ALL ON SEQUENCE public.civic_issue_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.civic_issue_seq TO service_role;

REVOKE ALL ON FUNCTION public.assign_sequential_civic_issue_label() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assign_sequential_civic_issue_label() TO service_role;

REVOKE ALL ON FUNCTION public.toggle_civic_issue_upvote(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_civic_issue_upvote(TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.get_project_checkin_summary(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_project_checkin_summary(TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.prune_stale_evaluation_rate_limits(INTERVAL) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prune_stale_evaluation_rate_limits(INTERVAL) TO service_role;
