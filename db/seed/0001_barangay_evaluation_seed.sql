-- Seed: 0001_barangay_evaluation_seed.sql
-- Test & preview seed records for Malaybalay City SK & Barangay Evaluation.
-- All resident hashes are synthetic salted SHA-256 placeholders (no PII).

INSERT INTO barangay_evaluations (
  id, barangay_slug, office_type, office_unit, rating, comment_text,
  status, anonymous_label, resident_hash, ip_hash, period_key,
  screening_flags, ai_label, ai_reason, moderated_by, moderated_at, created_at
) VALUES
  (
    'eval-seed-casisang-bg-1', 'casisang', 'barangay_government', 'barangay_captain', 5,
    'Clearance processing at the Barangay Hall was orderly and staff explained every requirement clearly.',
    'approved', 'Resident #a3f9', 'seed_hash_casisang_1', 'seed_ip_1', '2026-Q4',
    '[]'::jsonb, 'approve', 'Constructive service feedback targeting the office with no PII or names.', 'admin', NOW() - INTERVAL '5 days', NOW() - INTERVAL '6 days'
  ),
  (
    'eval-seed-casisang-sk-1', 'casisang', 'sk', 'sk_chairperson', 5,
    'Youth sports clinic and study hub schedule were posted early and open to all puroks.',
    'approved', 'Resident #c41b', 'seed_hash_casisang_2', 'seed_ip_2', '2026-Q4',
    '[]'::jsonb, 'approve', 'Specific, respectful feedback about SK youth programming.', 'admin', NOW() - INTERVAL '4 days', NOW() - INTERVAL '5 days'
  ),
  (
    'eval-seed-aglayan-bg-1', 'aglayan', 'barangay_government', 'barangay_kagawads', 4,
    'Streetlight repairs along the main road were acted on within the week after the purok assembly.',
    'approved', 'Resident #7d20', 'seed_hash_aglayan_1', 'seed_ip_3', '2026-Q4',
    '[]'::jsonb, 'approve', 'Feedback focuses on public infrastructure service delivery.', 'admin', NOW() - INTERVAL '3 days', NOW() - INTERVAL '4 days'
  ),
  (
    'eval-seed-sumpong-bg-1', 'sumpong', 'barangay_government', 'barangay_captain', 2,
    'Drainage declogging requests took over a month without clear schedule updates at the hall.',
    'approved', 'Resident #91e4', 'seed_hash_sumpong_1', 'seed_ip_4', '2026-Q4',
    '[]'::jsonb, 'approve', 'Critical but civil service feedback without personal attacks or names.', 'admin', NOW() - INTERVAL '3 days', NOW() - INTERVAL '4 days'
  ),
  (
    'eval-seed-sumpong-bg-2', 'sumpong', 'barangay_government', 'barangay_kagawads', 2,
    'Committee office hours are not posted clearly on the bulletin board for evening walk-ins.',
    'approved', 'Resident #4b82', 'seed_hash_sumpong_2', 'seed_ip_5', '2026-Q4',
    '[]'::jsonb, 'approve', 'Actionable feedback regarding office hours visibility.', 'admin', NOW() - INTERVAL '2 days', NOW() - INTERVAL '3 days'
  ),
  (
    'eval-seed-pending-1', 'bangcud', 'sk', 'sk_kagawads', 4,
    'Reading corner supplies arrived for elementary students; hoping for weekend hours next quarter.',
    'pending', 'Resident #e812', 'seed_hash_bangcud_1', 'seed_ip_6', '2026-Q4',
    '[]'::jsonb, 'approve', 'Constructive feedback on SK education support with no PII.', NULL, NULL, NOW() - INTERVAL '2 hours'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO office_right_of_reply (
  id, barangay_slug, office_type, period_key, explanation, improvement_plan,
  status, submitted_by_role, moderated_by, moderated_at, created_at
) VALUES
  (
    'reply-seed-sumpong-bg-1', 'sumpong', 'barangay_government', '2026-Q4',
    'Heavy rains in late November delayed scheduled canal clearing due to equipment sharing across two puroks.',
    'Starting January, the Barangay Engineering Committee will post weekly drainage schedules at the hall and prioritize flood-prone zones first.',
    'approved', 'barangay_government', 'admin', NOW() - INTERVAL '1 day', NOW() - INTERVAL '2 days'
  )
ON CONFLICT (id) DO NOTHING;
