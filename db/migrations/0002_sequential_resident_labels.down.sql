-- Rollback: 0002_sequential_resident_labels.down.sql
-- Removes the sequential Resident #0001 trigger and sequence.

DROP TRIGGER IF EXISTS trg_assign_sequential_resident_label ON public.barangay_evaluations;
DROP FUNCTION IF EXISTS public.assign_sequential_resident_label();
DROP SEQUENCE IF EXISTS public.barangay_evaluation_resident_seq;
