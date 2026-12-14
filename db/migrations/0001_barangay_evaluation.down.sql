-- Rollback Migration: 0001_barangay_evaluation.down.sql
-- Reverses all tables and indexes created by 0001_barangay_evaluation.up.sql

DROP TABLE IF EXISTS evaluation_audit_logs;
DROP TABLE IF EXISTS office_right_of_reply;
DROP TABLE IF EXISTS evaluation_verification_tokens;
DROP TABLE IF EXISTS barangay_evaluations;
