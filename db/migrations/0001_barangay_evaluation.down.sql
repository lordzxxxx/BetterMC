-- Rollback: 0001_barangay_evaluation.down.sql
DROP FUNCTION IF EXISTS public.check_evaluation_rate_limit(TEXT, BIGINT, INTEGER);
DROP TABLE IF EXISTS public.evaluation_rate_limits;
DROP TABLE IF EXISTS public.evaluation_audit_logs;
DROP TABLE IF EXISTS public.evaluation_challenges;
DROP TABLE IF EXISTS public.office_right_of_reply;
DROP TABLE IF EXISTS public.barangay_evaluations;
