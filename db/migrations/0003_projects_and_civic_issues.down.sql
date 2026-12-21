-- Rollback: 0003_projects_and_civic_issues.down.sql

DROP FUNCTION IF EXISTS public.prune_stale_evaluation_rate_limits(INTERVAL);
DROP FUNCTION IF EXISTS public.get_project_checkin_summary(TEXT, TEXT);
DROP FUNCTION IF EXISTS public.toggle_civic_issue_upvote(TEXT, TEXT);
DROP TRIGGER IF EXISTS trg_assign_sequential_civic_issue_label ON public.civic_issues;
DROP FUNCTION IF EXISTS public.assign_sequential_civic_issue_label();
DROP TABLE IF EXISTS public.civic_issue_upvotes;
DROP TABLE IF EXISTS public.civic_issues;
DROP SEQUENCE IF EXISTS public.civic_issue_seq;
DROP TABLE IF EXISTS public.project_field_checkins;
