-- Migration: 0002_sequential_resident_labels.up.sql
-- Purpose: Replace hex-hash Resident labels (e.g. Resident #6143) with
--          atomic citywide zero-padded sequential labels (Resident #0001, #0002, ...).

CREATE SEQUENCE IF NOT EXISTS public.barangay_evaluation_resident_seq
  AS BIGINT
  START WITH 1
  INCREMENT BY 1
  NO MAXVALUE
  CACHE 1;

-- Backfill existing rows in chronological order (created_at ASC, id ASC)
WITH ordered AS (
  SELECT
    id,
    ROW_NUMBER() OVER (ORDER BY created_at ASC, id ASC) AS seq_num
  FROM public.barangay_evaluations
)
UPDATE public.barangay_evaluations AS target
   SET anonymous_label = 'Resident #' || lpad(ordered.seq_num::TEXT, 4, '0')
  FROM ordered
 WHERE target.id = ordered.id;

-- Advance sequence to the current row count so the next insert gets count + 1
DO $$
DECLARE
  v_count BIGINT;
BEGIN
  SELECT COUNT(*) INTO v_count FROM public.barangay_evaluations;
  IF v_count > 0 THEN
    PERFORM setval('public.barangay_evaluation_resident_seq', v_count, true);
  ELSE
    PERFORM setval('public.barangay_evaluation_resident_seq', 1, false);
  END IF;
END;
$$;

-- Atomic BEFORE INSERT trigger: always assigns the next zero-padded citywide
-- Resident #0001, #0002, ... label on new rows (even if caller passes AUTO or a legacy hex label).
CREATE OR REPLACE FUNCTION public.assign_sequential_resident_label()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_seq BIGINT;
BEGIN
  v_seq := nextval('public.barangay_evaluation_resident_seq');
  NEW.anonymous_label := 'Resident #' || lpad(v_seq::TEXT, 4, '0');
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_assign_sequential_resident_label
  BEFORE INSERT ON public.barangay_evaluations
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_sequential_resident_label();

REVOKE ALL ON SEQUENCE public.barangay_evaluation_resident_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.barangay_evaluation_resident_seq TO service_role;

REVOKE ALL ON FUNCTION public.assign_sequential_resident_label() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assign_sequential_resident_label() TO service_role;
