const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const pool = new Pool(
  process.env.DATABASE_URL
    ? {
        connectionString: process.env.DATABASE_URL,
        ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
      }
    : {
        host: process.env.PGHOST || 'localhost',
        port: Number(process.env.PGPORT || 5432),
        database: process.env.PGDATABASE || 'nurse_prometric',
        user: process.env.PGUSER || 'postgres',
        password: process.env.PGPASSWORD,
      },
);

const schema = `
CREATE TABLE IF NOT EXISTS examination_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  short_name TEXT,
  subtitle TEXT,
  description TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE examination_categories
  ADD COLUMN IF NOT EXISTS subtitle TEXT,
  ADD COLUMN IF NOT EXISTS description TEXT;

CREATE TABLE IF NOT EXISTS examination_pathways (
  id TEXT PRIMARY KEY,
  examination_category TEXT NOT NULL REFERENCES examination_categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  duration_minutes INTEGER,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS examination_subjects (
  id TEXT PRIMARY KEY,
  examination_category TEXT NOT NULL REFERENCES examination_categories(id) ON DELETE CASCADE,
  pathway_id TEXT REFERENCES examination_pathways(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO examination_categories (id, name, short_name)
VALUES
  ('prometric', 'Nurse Prometric CBT', 'Prometric'),
  ('nclex', 'NCLEX-RN', 'NCLEX-RN'),
  ('usmle', 'United States Medical Licensing Examination', 'USMLE'),
  ('plab', 'Professional and Linguistic Assessments Board', 'PLAB'),
  ('ielts', 'International English Language Testing System', 'IELTS'),
  ('gre', 'Graduate Record Examination', 'GRE')
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  short_name = EXCLUDED.short_name;

UPDATE examination_categories SET
  subtitle = CASE id
    WHEN 'prometric' THEN 'UAE, Qatar and Saudi Arabia Nursing Licensing Examinations'
    WHEN 'nclex' THEN 'National Council Licensure Examination for Registered Nurses'
    WHEN 'usmle' THEN 'United States Medical Licensing Examination'
    WHEN 'plab' THEN 'Professional and Linguistic Assessments Board'
    WHEN 'ielts' THEN 'International English Language Testing System'
    WHEN 'gre' THEN 'Graduate Record Examination'
  END,
  description = CASE id
    WHEN 'prometric' THEN 'Prepare for international nursing licensing examinations with structured Computer-Based Testing practice.'
    WHEN 'nclex' THEN 'Prepare for registered nurse licensure with clinical judgment and NGN-style practice.'
    WHEN 'usmle' THEN 'Prepare for medical knowledge assessments, clinical reasoning, and examination simulations.'
    WHEN 'plab' THEN 'Prepare for applied medical knowledge and UK clinical practice scenarios.'
    WHEN 'ielts' THEN 'Prepare across Listening, Reading, Writing, and Speaking.'
    WHEN 'gre' THEN 'Prepare across Analytical Writing, Verbal Reasoning, and Quantitative Reasoning.'
  END;

INSERT INTO examination_pathways (id, examination_category, name, description, duration_minutes, sort_order)
VALUES
  ('prometric-main', 'prometric', 'UAE, Qatar and Saudi Arabia Prometric', 'International nursing licensing preparation', 195, 1),
  ('nclex-rn', 'nclex', 'NCLEX-RN', 'Registered nurse licensure preparation', NULL, 1),
  ('usmle-step-1', 'usmle', 'USMLE Step 1', 'Foundational medical sciences', NULL, 1),
  ('usmle-step-2-ck', 'usmle', 'USMLE Step 2 CK', 'Clinical knowledge and patient care', NULL, 2),
  ('usmle-step-3', 'usmle', 'USMLE Step 3', 'Clinical decision-making and patient management', NULL, 3),
  ('plab-1', 'plab', 'PLAB 1', 'Applied medical knowledge', NULL, 1),
  ('plab-2', 'plab', 'PLAB 2', 'Clinical and professional skills OSCE practice', NULL, 2),
  ('ielts-academic', 'ielts', 'IELTS Academic', 'Academic study and professional registration preparation', NULL, 1),
  ('ielts-general', 'ielts', 'IELTS General Training', 'Migration and general professional preparation', NULL, 2),
  ('gre-general', 'gre', 'GRE General Test', 'Graduate admissions preparation', NULL, 1)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  duration_minutes = EXCLUDED.duration_minutes,
  sort_order = EXCLUDED.sort_order;

INSERT INTO examination_subjects (id, examination_category, pathway_id, name, sort_order)
VALUES
  ('prometric-fundamentals', 'prometric', 'prometric-main', 'Nursing Fundamentals', 1),
  ('prometric-adult', 'prometric', 'prometric-main', 'Adult Nursing', 2),
  ('prometric-maternal-child', 'prometric', 'prometric-main', 'Maternal-Child Nursing', 3),
  ('prometric-leadership', 'prometric', 'prometric-main', 'Nursing Management and Leadership', 4),
  ('nclex-safe-care', 'nclex', 'nclex-rn', 'Safe and Effective Care Environment', 1),
  ('nclex-health-promotion', 'nclex', 'nclex-rn', 'Health Promotion and Maintenance', 2),
  ('nclex-psychosocial', 'nclex', 'nclex-rn', 'Psychosocial Integrity', 3),
  ('nclex-physiological', 'nclex', 'nclex-rn', 'Physiological Integrity', 4),
  ('nclex-ngn', 'nclex', 'nclex-rn', 'Clinical Judgment and Next Generation NCLEX', 5),
  ('usmle-s1-anatomy', 'usmle', 'usmle-step-1', 'Anatomy', 1),
  ('usmle-s1-physiology', 'usmle', 'usmle-step-1', 'Physiology', 2),
  ('usmle-s1-biochemistry', 'usmle', 'usmle-step-1', 'Biochemistry and Molecular Biology', 3),
  ('usmle-s1-pathology', 'usmle', 'usmle-step-1', 'Pathology', 4),
  ('usmle-s1-pharmacology', 'usmle', 'usmle-step-1', 'Pharmacology', 5),
  ('usmle-s1-microbiology', 'usmle', 'usmle-step-1', 'Microbiology and Immunology', 6),
  ('usmle-s1-behavioral', 'usmle', 'usmle-step-1', 'Behavioral Sciences', 7),
  ('usmle-s1-genetics', 'usmle', 'usmle-step-1', 'Genetics', 8),
  ('usmle-s1-epidemiology', 'usmle', 'usmle-step-1', 'Biostatistics and Epidemiology', 9),
  ('usmle-s1-multisystem', 'usmle', 'usmle-step-1', 'Multisystem Processes', 10),
  ('usmle-s2-internal', 'usmle', 'usmle-step-2-ck', 'Internal Medicine', 1),
  ('usmle-s2-surgery', 'usmle', 'usmle-step-2-ck', 'Surgery', 2),
  ('usmle-s2-pediatrics', 'usmle', 'usmle-step-2-ck', 'Pediatrics', 3),
  ('usmle-s2-obgyn', 'usmle', 'usmle-step-2-ck', 'Obstetrics and Gynecology', 4),
  ('usmle-s2-psychiatry', 'usmle', 'usmle-step-2-ck', 'Psychiatry', 5),
  ('usmle-s2-preventive', 'usmle', 'usmle-step-2-ck', 'Preventive Medicine', 6),
  ('usmle-s2-emergency', 'usmle', 'usmle-step-2-ck', 'Emergency Medicine', 7),
  ('usmle-s2-diagnosis', 'usmle', 'usmle-step-2-ck', 'Clinical Diagnosis', 8),
  ('usmle-s2-management', 'usmle', 'usmle-step-2-ck', 'Patient Management', 9),
  ('usmle-s2-ethics', 'usmle', 'usmle-step-2-ck', 'Ethics and Patient Safety', 10),
  ('usmle-s3-management', 'usmle', 'usmle-step-3', 'Clinical Management', 1),
  ('usmle-s3-diagnosis', 'usmle', 'usmle-step-3', 'Diagnosis and Prognosis', 2),
  ('usmle-s3-preventive', 'usmle', 'usmle-step-3', 'Preventive Medicine', 3),
  ('usmle-s3-biostatistics', 'usmle', 'usmle-step-3', 'Biostatistics', 4),
  ('usmle-s3-ethics', 'usmle', 'usmle-step-3', 'Ethics', 5),
  ('usmle-s3-safety', 'usmle', 'usmle-step-3', 'Patient Safety', 6),
  ('usmle-s3-multisystem', 'usmle', 'usmle-step-3', 'Multisystem Clinical Scenarios', 7),
  ('plab1-medicine', 'plab', 'plab-1', 'Medicine', 1),
  ('plab1-surgery', 'plab', 'plab-1', 'Surgery', 2),
  ('plab1-obgyn', 'plab', 'plab-1', 'Obstetrics and Gynaecology', 3),
  ('plab1-paediatrics', 'plab', 'plab-1', 'Paediatrics', 4),
  ('plab1-psychiatry', 'plab', 'plab-1', 'Psychiatry', 5),
  ('plab1-emergency', 'plab', 'plab-1', 'Emergency Medicine', 6),
  ('plab1-general-practice', 'plab', 'plab-1', 'General Practice', 7),
  ('plab1-pharmacology', 'plab', 'plab-1', 'Clinical Pharmacology', 8),
  ('plab1-ethics', 'plab', 'plab-1', 'Medical Ethics', 9),
  ('plab1-public-health', 'plab', 'plab-1', 'Public Health', 10),
  ('plab1-safety', 'plab', 'plab-1', 'Patient Safety', 11),
  ('plab2-history', 'plab', 'plab-2', 'History Taking', 1),
  ('plab2-examination', 'plab', 'plab-2', 'Physical Examination', 2),
  ('plab2-communication', 'plab', 'plab-2', 'Communication Skills', 3),
  ('plab2-bad-news', 'plab', 'plab-2', 'Breaking Bad News', 4),
  ('plab2-management', 'plab', 'plab-2', 'Clinical Management', 5),
  ('plab2-emergency', 'plab', 'plab-2', 'Emergency Scenarios', 6),
  ('plab2-counselling', 'plab', 'plab-2', 'Patient Counselling', 7),
  ('plab2-prescribing', 'plab', 'plab-2', 'Prescribing and Medication Safety', 8),
  ('plab2-professionalism', 'plab', 'plab-2', 'Professionalism and Ethics', 9),
  ('ielts-listening', 'ielts', NULL, 'Listening', 1),
  ('ielts-reading', 'ielts', NULL, 'Reading', 2),
  ('ielts-writing', 'ielts', NULL, 'Writing', 3),
  ('ielts-speaking', 'ielts', NULL, 'Speaking', 4),
  ('gre-writing', 'gre', 'gre-general', 'Analytical Writing', 1),
  ('gre-verbal', 'gre', 'gre-general', 'Verbal Reasoning', 2),
  ('gre-quantitative', 'gre', 'gre-general', 'Quantitative Reasoning', 3)
ON CONFLICT (id) DO UPDATE SET
  examination_category = EXCLUDED.examination_category,
  pathway_id = EXCLUDED.pathway_id,
  name = EXCLUDED.name,
  sort_order = EXCLUDED.sort_order;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('student', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS materials (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  filename TEXT NOT NULL,
  size BIGINT NOT NULL DEFAULT 0,
  uploaded_at TIMESTAMPTZ NOT NULL,
  page_count INTEGER NOT NULL DEFAULT 1,
  text_preview TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'ready',
  storage_path TEXT
);

CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  material_id TEXT REFERENCES materials(id) ON DELETE CASCADE,
  material TEXT NOT NULL DEFAULT 'Manual entry',
  category TEXT,
  study_topic TEXT,
  type TEXT NOT NULL DEFAULT 'multiple_choice',
  question TEXT NOT NULL,
  options JSONB NOT NULL,
  correct_index INTEGER NOT NULL,
  explanation TEXT NOT NULL DEFAULT '',
  source_evidence TEXT,
  ai_generated BOOLEAN NOT NULL DEFAULT FALSE,
  review_status TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS practice_question_responses (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  selected_index INTEGER NOT NULL,
  is_correct BOOLEAN NOT NULL,
  answered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, question_id)
);

CREATE TABLE IF NOT EXISTS exam_attempts (
  id TEXT PRIMARY KEY,
  attempt_id TEXT NOT NULL UNIQUE,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  material TEXT NOT NULL DEFAULT 'All materials',
  started_at TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ NOT NULL,
  duration_seconds INTEGER NOT NULL,
  elapsed_seconds INTEGER NOT NULL,
  score INTEGER NOT NULL,
  question_count INTEGER NOT NULL,
  answered_count INTEGER NOT NULL,
  flagged_count INTEGER NOT NULL,
  questions JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS exam_payments (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  request_key TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  product_id TEXT NOT NULL,
  package_id TEXT NOT NULL DEFAULT 'legacy-single',
  credits INTEGER NOT NULL DEFAULT 1 CHECK (credits >= 0),
  amount_minor INTEGER NOT NULL,
  currency TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'success', 'failed', 'abandoned')),
  authorization_url TEXT,
  question_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  provider_transaction_id TEXT UNIQUE,
  provider_status TEXT,
  failure_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_at TIMESTAMPTZ,
  UNIQUE (user_id, request_key)
);

CREATE TABLE IF NOT EXISTS exam_sessions (
  attempt_id TEXT PRIMARY KEY,
  payment_id TEXT NOT NULL REFERENCES exam_payments(id) ON DELETE RESTRICT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  status TEXT NOT NULL CHECK (status IN ('active', 'completed')),
  question_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  flagged_question_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  started_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS exam_credit_ledger (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  payment_id TEXT NOT NULL REFERENCES exam_payments(id) ON DELETE RESTRICT,
  exam_session_id TEXT REFERENCES exam_sessions(attempt_id) ON DELETE RESTRICT,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('purchase', 'deduction')),
  credits INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    (entry_type = 'purchase' AND credits > 0 AND exam_session_id IS NULL) OR
    (entry_type = 'deduction' AND credits = -1 AND exam_session_id IS NOT NULL)
  ),
  UNIQUE (exam_session_id, entry_type)
);

ALTER TABLE exam_payments
  ADD COLUMN IF NOT EXISTS package_id TEXT NOT NULL DEFAULT 'legacy-single';
ALTER TABLE exam_payments
  ADD COLUMN IF NOT EXISTS credits INTEGER NOT NULL DEFAULT 1 CHECK (credits >= 0);
ALTER TABLE exam_payments
  ADD COLUMN IF NOT EXISTS question_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE exam_attempts
  ADD COLUMN IF NOT EXISTS payment_id TEXT REFERENCES exam_payments(id) ON DELETE RESTRICT;
ALTER TABLE exam_attempts
  ADD COLUMN IF NOT EXISTS exam_session_id TEXT REFERENCES exam_sessions(attempt_id) ON DELETE RESTRICT;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS category TEXT;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS study_topic TEXT;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS examination_category TEXT NOT NULL DEFAULT 'prometric';
ALTER TABLE questions ADD COLUMN IF NOT EXISTS examination_pathway TEXT;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS subtopic TEXT;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS question_format TEXT NOT NULL DEFAULT 'single_answer';
ALTER TABLE questions ADD COLUMN IF NOT EXISTS media JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS difficulty TEXT;
ALTER TABLE exam_sessions
  ADD COLUMN IF NOT EXISTS question_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE exam_sessions
  ADD COLUMN IF NOT EXISTS question_ids JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE exam_sessions
  ADD COLUMN IF NOT EXISTS examination_category TEXT NOT NULL DEFAULT 'prometric';
ALTER TABLE exam_sessions
  ADD COLUMN IF NOT EXISTS examination_pathway TEXT;
ALTER TABLE exam_attempts
  ADD COLUMN IF NOT EXISTS examination_category TEXT NOT NULL DEFAULT 'prometric';
ALTER TABLE exam_attempts
  ADD COLUMN IF NOT EXISTS examination_pathway TEXT;
ALTER TABLE exam_payments
  ADD COLUMN IF NOT EXISTS examination_category TEXT NOT NULL DEFAULT 'prometric';
ALTER TABLE exam_payments
  ADD COLUMN IF NOT EXISTS examination_pathway TEXT;
ALTER TABLE questions DROP CONSTRAINT IF EXISTS questions_examination_category_check;
ALTER TABLE questions
  ADD CONSTRAINT questions_examination_category_check
  CHECK (examination_category IN ('prometric', 'nclex', 'usmle', 'plab', 'ielts', 'gre'))
  NOT VALID;
ALTER TABLE exam_sessions DROP CONSTRAINT IF EXISTS exam_sessions_payment_id_key;
ALTER TABLE exam_credit_ledger
  DROP CONSTRAINT IF EXISTS exam_credit_ledger_payment_id_entry_type_key;

CREATE TABLE IF NOT EXISTS app_migrations (
  migration_key TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nigrum_divisions (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO nigrum_divisions (id, slug, name)
VALUES
  ('education', 'education', 'Nigrum Education'),
  ('agriculture', 'agriculture', 'Nigrum Agriculture'),
  ('recruitment', 'recruitment', 'Nigrum Recruitment'),
  ('housing', 'housing', 'Nigrum Housing'),
  ('stores', 'stores', 'Nigrum Stores')
ON CONFLICT (id) DO UPDATE SET slug = EXCLUDED.slug, name = EXCLUDED.name;

CREATE TABLE IF NOT EXISTS nigrum_division_roles (
  id TEXT PRIMARY KEY,
  division_id TEXT NOT NULL REFERENCES nigrum_divisions(id) ON DELETE CASCADE,
  role_key TEXT NOT NULL,
  name TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (division_id, role_key)
);

CREATE TABLE IF NOT EXISTS nigrum_user_division_memberships (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  division_id TEXT NOT NULL REFERENCES nigrum_divisions(id) ON DELETE CASCADE,
  role_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'suspended', 'revoked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, division_id, role_key)
);

CREATE TABLE IF NOT EXISTS nigrum_governance_decisions (
  id TEXT PRIMARY KEY,
  register_type TEXT NOT NULL,
  entity_id TEXT,
  change_type TEXT NOT NULL,
  previous_decision_id TEXT REFERENCES nigrum_governance_decisions(id) ON DELETE RESTRICT,
  proposed_value JSONB NOT NULL DEFAULT '{}'::jsonb,
  reason TEXT NOT NULL DEFAULT '',
  evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
  requesting_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  reviewing_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  approving_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL
    CHECK (status IN (
      'draft', 'submitted', 'under_review', 'challenged', 'awaiting_evidence',
      'approved', 'rejected', 'active', 'suspended', 'expired', 'superseded',
      'revoked', 'archived'
    )),
  effective_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nigrum_governance_exceptions (
  id TEXT PRIMARY KEY,
  policy_or_control TEXT NOT NULL,
  reason TEXT NOT NULL,
  business_justification TEXT NOT NULL,
  risk_assessment JSONB NOT NULL DEFAULT '{}'::jsonb,
  compensating_controls JSONB NOT NULL DEFAULT '[]'::jsonb,
  requesting_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  approving_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL
    CHECK (status IN ('draft', 'active', 'expired', 'revoked', 'closed')),
  effective_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nigrum_audit_events (
  id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  division_id TEXT REFERENCES nigrum_divisions(id) ON DELETE SET NULL,
  entity_type TEXT,
  entity_id TEXT,
  action TEXT NOT NULL,
  reason TEXT,
  evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nigrum_source_approvals (
  id TEXT PRIMARY KEY,
  source_name TEXT NOT NULL,
  provider TEXT,
  division_id TEXT NOT NULL REFERENCES nigrum_divisions(id) ON DELETE RESTRICT,
  business_purpose TEXT NOT NULL,
  documentation_url TEXT,
  evidence_url TEXT,
  evidence_title TEXT,
  evidence_version TEXT,
  evidence_effective_at TIMESTAMPTZ,
  evidence_retrieved_at TIMESTAMPTZ,
  reviewer_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  approving_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  decision TEXT NOT NULL
    CHECK (decision IN ('approved', 'approved_with_restrictions', 'rejected')),
  permitted_uses JSONB NOT NULL DEFAULT '[]'::jsonb,
  prohibited_uses JSONB NOT NULL DEFAULT '[]'::jsonb,
  restrictions JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL
    CHECK (status IN (
      'draft', 'under_technical_review', 'under_legal_review', 'approved',
      'approved_with_restrictions', 'expiring_soon', 'expired', 'suspended',
      'rejected', 'retired'
    )),
  effective_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  next_review_at TIMESTAMPTZ,
  reconsideration_decision_id TEXT REFERENCES nigrum_governance_decisions(id) ON DELETE RESTRICT,
  rationale TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE nigrum_source_approvals
  DROP CONSTRAINT IF EXISTS nigrum_source_approvals_decision_check;
ALTER TABLE nigrum_source_approvals
  ADD CONSTRAINT nigrum_source_approvals_decision_check
  CHECK (decision IN ('pending_review', 'approved', 'approved_with_restrictions', 'rejected'));

CREATE TABLE IF NOT EXISTS ai_jobs (
  id TEXT PRIMARY KEY,
  function_name TEXT NOT NULL,
  division_id TEXT REFERENCES nigrum_divisions(id) ON DELETE RESTRICT,
  requested_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  model TEXT,
  status TEXT NOT NULL
    CHECK (status IN ('queued', 'running', 'succeeded', 'failed', 'cancelled', 'blocked')),
  input_hash TEXT,
  output JSONB,
  error_message TEXT,
  token_usage JSONB NOT NULL DEFAULT '{}'::jsonb,
  cost_minor INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS ai_prompt_versions (
  id TEXT PRIMARY KEY,
  function_name TEXT NOT NULL,
  version TEXT NOT NULL,
  prompt TEXT NOT NULL,
  model TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (function_name, version)
);

CREATE TABLE IF NOT EXISTS ai_usage_logs (
  id TEXT PRIMARY KEY,
  ai_job_id TEXT NOT NULL REFERENCES ai_jobs(id) ON DELETE CASCADE,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  estimated_cost_minor INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ag_lead_sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  source_type TEXT NOT NULL,
  documentation_url TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ag_lead_evidence (
  id TEXT PRIMARY KEY,
  lead_type TEXT NOT NULL
    CHECK (lead_type IN ('discovered_company', 'public_contact', 'pattern_email', 'verified_email', 'confirmed_buyer')),
  company_name TEXT,
  contact_name TEXT,
  contact_position TEXT,
  source_url TEXT,
  source_type TEXT,
  evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
  data_collection_method TEXT,
  permitted_purpose TEXT,
  restriction_summary TEXT,
  confidence NUMERIC(5,2),
  verification_status TEXT NOT NULL DEFAULT 'unverified'
    CHECK (verification_status IN ('unverified', 'publicly_found', 'independently_verified', 'rejected')),
  discovered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_verified_at TIMESTAMPTZ,
  retention_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ag_lead_suppressions (
  id TEXT PRIMARY KEY,
  subject_type TEXT NOT NULL
    CHECK (subject_type IN ('company', 'contact', 'email')),
  subject_value TEXT NOT NULL,
  reason TEXT NOT NULL,
  requested_by TEXT,
  suppressed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  UNIQUE (subject_type, subject_value)
);

CREATE TABLE IF NOT EXISTS ag_lead_discovery_runs (
  id TEXT PRIMARY KEY,
  source_id TEXT REFERENCES ag_lead_sources(id) ON DELETE RESTRICT,
  campaign_name TEXT NOT NULL,
  parameters JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'approved', 'running', 'completed', 'failed', 'suspended')),
  max_records INTEGER NOT NULL DEFAULT 100,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO nigrum_source_approvals
  (id, source_name, provider, division_id, business_purpose, documentation_url,
   decision, status, permitted_uses, prohibited_uses, restrictions, rationale)
VALUES
  ('source-openleads', 'OpenLeads', 'OpenLeads', 'agriculture',
   'Internal buyer and employer discovery', NULL, 'pending_review',
   'under_technical_review', '["internal_lead_discovery"]'::jsonb,
   '["automated_outreach","public_dependency"]'::jsonb,
   '{}'::jsonb, 'Repository, licence and integration method must be reviewed before production use.'),
  ('source-gemini', 'Google Gemini API', 'Google', 'agriculture',
   'Structured business and procurement intelligence', 'https://ai.google.dev/gemini-api/docs',
   'pending_review', 'under_technical_review', '["ai_processing"]'::jsonb,
   '["direct_verified_fact_generation","contract_or_payment_approval"]'::jsonb,
   '{}'::jsonb, 'Model availability and current pricing/terms require current review.'),
  ('source-un-comtrade', 'UN Comtrade', 'United Nations', 'agriculture',
   'International trade statistics', 'https://comtradeapi.un.org/', 'pending_review',
   'under_legal_review', '["internal_analytics"]'::jsonb,
   '["redistribution_without_review"]'::jsonb,
   '{}'::jsonb, 'Commercial-use terms and quotas require legal and technical validation.'),
  ('source-faostat', 'FAOSTAT', 'FAO', 'agriculture',
   'Agricultural production statistics', 'https://www.fao.org/faostat/',
   'pending_review', 'under_legal_review', '["internal_analytics"]'::jsonb,
   '["redistribution_without_attribution"]'::jsonb,
   '{}'::jsonb, 'Licence and attribution requirements require review.'),
  ('source-world-bank', 'World Bank Commodity Markets', 'World Bank', 'agriculture',
   'Commodity benchmark prices', 'https://www.worldbank.org/en/research/commodity-markets',
   'pending_review', 'under_legal_review', '["internal_analytics"]'::jsonb,
   '["guaranteed_transaction_price"]'::jsonb,
   '{}'::jsonb, 'Source terms and benchmark limitations require review.'),
  ('source-copernicus', 'Copernicus Data Space', 'European Union', 'agriculture',
   'Satellite and environmental observations', 'https://dataspace.copernicus.eu/',
   'pending_review', 'under_technical_review', '["environmental_observations"]'::jsonb,
   '["stock_quality_or_land_ownership_verification"]'::jsonb,
   '{}'::jsonb, 'Authentication, quota and processing cost require technical review.'),
  ('source-nasa-power', 'NASA POWER', 'NASA', 'agriculture',
   'Climate and environmental observations', 'https://power.larc.nasa.gov/',
   'pending_review', 'under_technical_review', '["environmental_observations"]'::jsonb,
   '["standalone_weather_verification"]'::jsonb,
   '{}'::jsonb, 'Terms and API reliability require review.'),
  ('source-openstreetmap', 'OpenStreetMap', 'OpenStreetMap Foundation', 'agriculture',
   'Supplier and logistics geographic data', 'https://www.openstreetmap.org/copyright',
   'pending_review', 'under_legal_review', '["geographic_data"]'::jsonb,
   '["unattributed_production_use"]'::jsonb,
   '{}'::jsonb, 'ODbL attribution and public endpoint usage policies require review.')
ON CONFLICT (id) DO NOTHING;

INSERT INTO ag_lead_sources (id, name, source_type, documentation_url, active)
VALUES ('openleads', 'OpenLeads', 'internal_discovery', NULL, FALSE)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS ag_commodity_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  parent_id TEXT REFERENCES ag_commodity_categories(id) ON DELETE SET NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ag_commodities (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES ag_commodity_categories(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  hs_code TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ag_suppliers (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  business_name TEXT NOT NULL,
  supplier_category TEXT NOT NULL,
  registration_number TEXT,
  country_code TEXT NOT NULL DEFAULT 'NG',
  state_name TEXT,
  lga_name TEXT,
  export_experience BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status TEXT NOT NULL DEFAULT 'submitted'
    CHECK (verification_status IN ('submitted', 'under_review', 'verified', 'rejected', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ag_supplier_locations (
  id TEXT PRIMARY KEY,
  supplier_id TEXT NOT NULL REFERENCES ag_suppliers(id) ON DELETE CASCADE,
  location_type TEXT NOT NULL
    CHECK (location_type IN ('production', 'warehouse', 'collection')),
  name TEXT NOT NULL,
  state_name TEXT,
  lga_name TEXT,
  address TEXT,
  latitude NUMERIC(9,6),
  longitude NUMERIC(9,6),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ag_buyers (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  country_code TEXT NOT NULL,
  business_registration TEXT,
  industry TEXT,
  website TEXT,
  public_description TEXT NOT NULL DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'submitted'
    CHECK (verification_status IN ('submitted', 'under_review', 'verified', 'rejected', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ag_buyer_contacts (
  id TEXT PRIMARY KEY,
  buyer_id TEXT NOT NULL REFERENCES ag_buyers(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  position TEXT,
  email TEXT,
  phone TEXT,
  primary_contact BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ag_product_listings (
  id TEXT PRIMARY KEY,
  supplier_id TEXT NOT NULL REFERENCES ag_suppliers(id) ON DELETE CASCADE,
  commodity_id TEXT NOT NULL REFERENCES ag_commodities(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  grade TEXT,
  available_quantity NUMERIC(18,3),
  quantity_unit TEXT,
  minimum_order_quantity NUMERIC(18,3),
  indicative_price NUMERIC(18,2),
  price_currency TEXT,
  origin_location TEXT,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'suspended', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ag_inventory_batches (
  id TEXT PRIMARY KEY,
  listing_id TEXT REFERENCES ag_product_listings(id) ON DELETE SET NULL,
  supplier_id TEXT NOT NULL REFERENCES ag_suppliers(id) ON DELETE CASCADE,
  commodity_id TEXT NOT NULL REFERENCES ag_commodities(id) ON DELETE RESTRICT,
  passport_code TEXT NOT NULL UNIQUE,
  quantity NUMERIC(18,3) NOT NULL,
  quantity_unit TEXT NOT NULL,
  origin_location TEXT,
  collection_date DATE,
  specifications JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'unverified'
    CHECK (status IN ('unverified', 'submitted', 'physically_inspected', 'laboratory_tested', 'export_reviewed', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ag_rfq (
  id TEXT PRIMARY KEY,
  buyer_id TEXT NOT NULL REFERENCES ag_buyers(id) ON DELETE RESTRICT,
  commodity_id TEXT NOT NULL REFERENCES ag_commodities(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  quantity NUMERIC(18,3) NOT NULL,
  quantity_unit TEXT NOT NULL,
  grade TEXT,
  specifications JSONB NOT NULL DEFAULT '{}'::jsonb,
  delivery_location TEXT,
  delivery_deadline DATE,
  incoterm TEXT,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN (
      'draft', 'under_review', 'published', 'closed', 'cancelled',
      'supplier_selected', 'purchase_order_created'
    )),
  published_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ag_rfq_requirements (
  id TEXT PRIMARY KEY,
  rfq_id TEXT NOT NULL REFERENCES ag_rfq(id) ON DELETE CASCADE,
  requirement_type TEXT NOT NULL,
  requirement_value TEXT NOT NULL,
  mandatory BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ag_supplier_bids (
  id TEXT PRIMARY KEY,
  rfq_id TEXT NOT NULL REFERENCES ag_rfq(id) ON DELETE CASCADE,
  supplier_id TEXT NOT NULL REFERENCES ag_suppliers(id) ON DELETE CASCADE,
  quantity NUMERIC(18,3) NOT NULL,
  quantity_unit TEXT NOT NULL,
  unit_price NUMERIC(18,2),
  price_currency TEXT,
  delivery_days INTEGER,
  terms JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'submitted'
    CHECK (status IN ('draft', 'submitted', 'withdrawn', 'clarification', 'rejected', 'accepted')),
  submitted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (rfq_id, supplier_id)
);

CREATE TABLE IF NOT EXISTS ag_supplier_matches (
  id TEXT PRIMARY KEY,
  rfq_id TEXT NOT NULL REFERENCES ag_rfq(id) ON DELETE CASCADE,
  supplier_id TEXT NOT NULL REFERENCES ag_suppliers(id) ON DELETE CASCADE,
  eligible BOOLEAN NOT NULL DEFAULT FALSE,
  score NUMERIC(5,2),
  score_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
  hard_gate_failures JSONB NOT NULL DEFAULT '[]'::jsonb,
  explanation TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (rfq_id, supplier_id)
);

CREATE TABLE IF NOT EXISTS ag_trade_orders (
  id TEXT PRIMARY KEY,
  rfq_id TEXT NOT NULL REFERENCES ag_rfq(id) ON DELETE RESTRICT,
  buyer_id TEXT NOT NULL REFERENCES ag_buyers(id) ON DELETE RESTRICT,
  supplier_id TEXT NOT NULL REFERENCES ag_suppliers(id) ON DELETE RESTRICT,
  bid_id TEXT NOT NULL UNIQUE REFERENCES ag_supplier_bids(id) ON DELETE RESTRICT,
  quantity NUMERIC(18,3) NOT NULL,
  quantity_unit TEXT NOT NULL,
  unit_price NUMERIC(18,2),
  price_currency TEXT,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN (
      'draft', 'buyer_approved', 'supplier_accepted', 'cancelled',
      'in_fulfilment', 'delivered', 'disputed', 'completed'
    )),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ag_inventory_assessments (
  id TEXT PRIMARY KEY,
  batch_id TEXT NOT NULL REFERENCES ag_inventory_batches(id) ON DELETE CASCADE,
  assessment_type TEXT NOT NULL
    CHECK (assessment_type IN ('quality_inspection', 'export_compliance')),
  status TEXT NOT NULL
    CHECK (status IN ('evidence_recorded', 'needs_follow_up', 'issue_found')),
  provider_name TEXT NOT NULL,
  reference_number TEXT,
  evidence_url TEXT,
  findings TEXT NOT NULL DEFAULT '',
  reviewed_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ag_trade_shipments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL UNIQUE REFERENCES ag_trade_orders(id) ON DELETE CASCADE,
  carrier_name TEXT,
  tracking_reference TEXT,
  origin_location TEXT,
  destination_location TEXT,
  estimated_delivery DATE,
  status TEXT NOT NULL DEFAULT 'planned'
    CHECK (status IN ('planned', 'dispatched', 'in_transit', 'delivered', 'exception', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ag_shipment_events (
  id TEXT PRIMARY KEY,
  shipment_id TEXT NOT NULL REFERENCES ag_trade_shipments(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  location TEXT,
  details TEXT NOT NULL DEFAULT '',
  recorded_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recruitment_employers (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  industry TEXT NOT NULL DEFAULT '',
  country_code TEXT NOT NULL,
  website TEXT,
  description TEXT NOT NULL DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'submitted'
    CHECK (verification_status IN ('submitted', 'under_review', 'verified', 'rejected', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recruitment_candidates (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  professional_summary TEXT NOT NULL DEFAULT '',
  skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  country_code TEXT,
  location TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recruitment_jobs (
  id TEXT PRIMARY KEY,
  employer_id TEXT NOT NULL REFERENCES recruitment_employers(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  country_code TEXT NOT NULL,
  employment_type TEXT NOT NULL
    CHECK (employment_type IN ('full_time', 'part_time', 'contract', 'temporary', 'internship')),
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'closed', 'archived')),
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recruitment_applications (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES recruitment_jobs(id) ON DELETE CASCADE,
  candidate_id TEXT NOT NULL REFERENCES recruitment_candidates(id) ON DELETE CASCADE,
  cover_letter TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'submitted'
    CHECK (status IN ('submitted', 'shortlisted', 'interview', 'offered', 'rejected', 'withdrawn')),
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (job_id, candidate_id)
);

CREATE TABLE IF NOT EXISTS recruitment_interviews (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES recruitment_applications(id) ON DELETE CASCADE,
  scheduled_at TIMESTAMPTZ NOT NULL,
  meeting_url TEXT,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled', 'completed', 'cancelled')),
  scheduled_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS careers_sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  provider_type TEXT NOT NULL
    CHECK (provider_type IN ('greenhouse', 'lever', 'ashby', 'openleads', 'public_feed', 'manual')),
  source_url TEXT,
  source_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  last_synced_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS careers_employers (
  id TEXT PRIMARY KEY,
  canonical_key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  official_url TEXT,
  career_url TEXT,
  industry TEXT NOT NULL DEFAULT '',
  country_code TEXT,
  location TEXT,
  verification_status TEXT NOT NULL DEFAULT 'discovered'
    CHECK (verification_status IN ('discovered', 'publicly_confirmed', 'independently_verified', 'partnered', 'rejected', 'suspended')),
  source_id TEXT REFERENCES careers_sources(id) ON DELETE SET NULL,
  source_url TEXT,
  provenance JSONB NOT NULL DEFAULT '{}'::jsonb,
  discovered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS careers_vacancies (
  id TEXT PRIMARY KEY,
  employer_id TEXT REFERENCES careers_employers(id) ON DELETE CASCADE,
  source_id TEXT NOT NULL REFERENCES careers_sources(id) ON DELETE RESTRICT,
  source_external_id TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  country_code TEXT,
  employment_type TEXT,
  remote BOOLEAN NOT NULL DEFAULT FALSE,
  profession TEXT,
  skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  salary_min NUMERIC,
  salary_max NUMERIC,
  salary_currency TEXT,
  visa_sponsorship BOOLEAN,
  canonical_url TEXT,
  application_url TEXT,
  source_url TEXT,
  provenance JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'unconfirmed'
    CHECK (status IN ('unconfirmed', 'source_confirmed', 'expired', 'removed', 'rejected')),
  published_at TIMESTAMPTZ,
  discovered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (source_id, source_external_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS careers_vacancies_fingerprint_uidx
  ON careers_vacancies(fingerprint);
CREATE INDEX IF NOT EXISTS careers_vacancies_status_published_idx
  ON careers_vacancies(status, published_at DESC);
CREATE INDEX IF NOT EXISTS careers_vacancies_location_idx
  ON careers_vacancies(country_code, location);
CREATE INDEX IF NOT EXISTS careers_employers_name_idx
  ON careers_employers(name);

CREATE TABLE IF NOT EXISTS careers_vacancy_status_history (
  id TEXT PRIMARY KEY,
  vacancy_id TEXT NOT NULL REFERENCES careers_vacancies(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS careers_saved_jobs (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vacancy_id TEXT NOT NULL REFERENCES careers_vacancies(id) ON DELETE CASCADE,
  saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, vacancy_id)
);

CREATE TABLE IF NOT EXISTS careers_application_tracker (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vacancy_id TEXT NOT NULL REFERENCES careers_vacancies(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'saved'
    CHECK (status IN ('saved', 'applied', 'screening', 'interview', 'offered', 'rejected', 'withdrawn')),
  applied_at TIMESTAMPTZ,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, vacancy_id)
);

CREATE TABLE IF NOT EXISTS housing_providers (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  provider_type TEXT NOT NULL CHECK (provider_type IN ('owner', 'agent')),
  display_name TEXT NOT NULL,
  agency_name TEXT,
  country_code TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'submitted'
    CHECK (verification_status IN ('submitted', 'under_review', 'verified', 'rejected', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS housing_seekers (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  country_code TEXT,
  preferred_location TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS housing_properties (
  id TEXT PRIMARY KEY,
  provider_id TEXT NOT NULL REFERENCES housing_providers(id) ON DELETE CASCADE,
  passport_code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  property_type TEXT NOT NULL,
  listing_type TEXT NOT NULL CHECK (listing_type IN ('rent', 'sale')),
  country_code TEXT NOT NULL,
  city TEXT NOT NULL,
  neighborhood TEXT,
  private_address TEXT,
  price NUMERIC(18,2),
  price_currency TEXT,
  bedrooms INTEGER,
  bathrooms INTEGER,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'closed', 'archived')),
  verification_status TEXT NOT NULL DEFAULT 'submitted'
    CHECK (verification_status IN ('submitted', 'under_review', 'verified', 'rejected', 'suspended')),
  verification_reference TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS housing_inquiries (
  id TEXT PRIMARY KEY,
  property_id TEXT NOT NULL REFERENCES housing_properties(id) ON DELETE CASCADE,
  seeker_id TEXT NOT NULL REFERENCES housing_seekers(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'submitted'
    CHECK (status IN ('submitted', 'responded', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS housing_property_assessments (
  id TEXT PRIMARY KEY,
  property_id TEXT NOT NULL REFERENCES housing_properties(id) ON DELETE CASCADE,
  assessment_type TEXT NOT NULL CHECK (assessment_type IN ('inspection', 'ownership_evidence')),
  status TEXT NOT NULL CHECK (status IN ('evidence_recorded', 'needs_follow_up', 'issue_found')),
  provider_name TEXT NOT NULL,
  reference_number TEXT,
  evidence_url TEXT,
  findings TEXT NOT NULL DEFAULT '',
  reviewed_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS store_vendors (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  business_name TEXT NOT NULL,
  country_code TEXT NOT NULL,
  website TEXT,
  description TEXT NOT NULL DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'submitted'
    CHECK (verification_status IN ('submitted', 'under_review', 'verified', 'rejected', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS store_customers (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  country_code TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS store_products (
  id TEXT PRIMARY KEY,
  vendor_id TEXT NOT NULL REFERENCES store_vendors(id) ON DELETE CASCADE,
  sku TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  price NUMERIC(18,2) NOT NULL CHECK (price >= 0),
  currency TEXT NOT NULL,
  inventory_quantity INTEGER NOT NULL DEFAULT 0 CHECK (inventory_quantity >= 0),
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (vendor_id, sku)
);

CREATE TABLE IF NOT EXISTS store_orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  customer_id TEXT NOT NULL REFERENCES store_customers(id) ON DELETE RESTRICT,
  vendor_id TEXT NOT NULL REFERENCES store_vendors(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'placed'
    CHECK (status IN ('placed', 'confirmed', 'processing', 'dispatched', 'delivered', 'cancelled')),
  currency TEXT NOT NULL,
  total_minor BIGINT NOT NULL CHECK (total_minor >= 0),
  delivery_address TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS store_order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES store_orders(id) ON DELETE CASCADE,
  product_id TEXT REFERENCES store_products(id) ON DELETE SET NULL,
  product_title TEXT NOT NULL,
  sku TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(18,2) NOT NULL CHECK (unit_price >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS store_inventory_events (
  id TEXT PRIMARY KEY,
  vendor_id TEXT NOT NULL REFERENCES store_vendors(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES store_products(id) ON DELETE CASCADE,
  change_quantity INTEGER NOT NULL,
  quantity_after INTEGER NOT NULL CHECK (quantity_after >= 0),
  reason TEXT NOT NULL,
  recorded_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS store_order_events (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES store_orders(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  location TEXT,
  details TEXT NOT NULL DEFAULT '',
  recorded_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO ag_commodity_categories (id, name, slug)
VALUES
  ('agriculture-crops', 'Agricultural Commodities', 'agricultural-commodities'),
  ('textile-materials', 'Textile Materials', 'textile-materials'),
  ('leather-materials', 'Leather', 'leather'),
  ('oils-ingredients', 'Oils and Industrial Ingredients', 'oils-industrial-ingredients'),
  ('timber-products', 'Timber', 'timber')
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, slug = EXCLUDED.slug;

INSERT INTO ag_commodities (id, category_id, name, slug)
VALUES
  ('commodity-cocoa', 'agriculture-crops', 'Cocoa', 'cocoa'),
  ('commodity-sesame', 'agriculture-crops', 'Sesame', 'sesame'),
  ('commodity-cashew', 'agriculture-crops', 'Cashew', 'cashew'),
  ('commodity-ginger', 'agriculture-crops', 'Ginger', 'ginger'),
  ('commodity-maize', 'agriculture-crops', 'Maize', 'maize'),
  ('commodity-rice', 'agriculture-crops', 'Rice', 'rice'),
  ('commodity-soybeans', 'agriculture-crops', 'Soybeans', 'soybeans'),
  ('commodity-shea-nuts', 'agriculture-crops', 'Shea Nuts', 'shea-nuts'),
  ('commodity-cotton', 'textile-materials', 'Raw Cotton', 'raw-cotton'),
  ('commodity-cotton-lint', 'textile-materials', 'Cotton Lint', 'cotton-lint'),
  ('commodity-natural-fibres', 'textile-materials', 'Natural Fibres', 'natural-fibres'),
  ('commodity-hides', 'leather-materials', 'Raw Hides', 'raw-hides'),
  ('commodity-skins', 'leather-materials', 'Skins', 'skins'),
  ('commodity-leather', 'leather-materials', 'Semi-Processed Leather', 'semi-processed-leather'),
  ('commodity-cpo', 'oils-ingredients', 'Crude Palm Oil', 'crude-palm-oil'),
  ('commodity-pko', 'oils-ingredients', 'Palm Kernel Oil', 'palm-kernel-oil'),
  ('commodity-shea-butter', 'oils-ingredients', 'Shea Butter', 'shea-butter'),
  ('commodity-timber', 'timber-products', 'Legally Sourced Timber', 'legally-sourced-timber'),
  ('commodity-sawn-wood', 'timber-products', 'Sawn Wood', 'sawn-wood')
ON CONFLICT (id) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug;

INSERT INTO nigrum_division_roles (id, division_id, role_key, name)
VALUES
  ('education-student', 'education', 'student', 'Student'),
  ('education-instructor', 'education', 'instructor', 'Instructor'),
  ('education-division-admin', 'education', 'division_admin', 'Division Administrator'),
  ('agriculture-supplier', 'agriculture', 'supplier', 'Supplier'),
  ('agriculture-buyer', 'agriculture', 'buyer', 'Buyer'),
  ('agriculture-division-admin', 'agriculture', 'division_admin', 'Division Administrator'),
  ('recruitment-candidate', 'recruitment', 'candidate', 'Candidate'),
  ('recruitment-employer', 'recruitment', 'employer', 'Employer'),
  ('housing-seeker', 'housing', 'property_seeker', 'Property Seeker'),
  ('housing-owner', 'housing', 'property_owner', 'Property Owner'),
  ('housing-agent', 'housing', 'housing_agent', 'Housing Agent'),
  ('stores-customer', 'stores', 'customer', 'Customer'),
  ('stores-vendor', 'stores', 'vendor', 'Store Vendor')
ON CONFLICT (division_id, role_key) DO UPDATE SET name = EXCLUDED.name;

INSERT INTO careers_sources (id, name, provider_type, source_url, enabled)
VALUES
  ('careers-greenhouse', 'Greenhouse', 'greenhouse', 'https://boards-api.greenhouse.io/', FALSE),
  ('careers-lever', 'Lever', 'lever', 'https://api.lever.co/', FALSE),
  ('careers-ashby', 'Ashby', 'ashby', 'https://api.ashbyhq.com/', FALSE),
  ('careers-openleads', 'OpenLeads', 'openleads', NULL, FALSE)
ON CONFLICT (id) DO NOTHING;

CREATE INDEX IF NOT EXISTS questions_material_id_idx ON questions(material_id);
CREATE INDEX IF NOT EXISTS questions_examination_category_idx
  ON questions(examination_category, category);
CREATE INDEX IF NOT EXISTS practice_question_responses_user_answered_idx
  ON practice_question_responses(user_id, answered_at DESC);
CREATE INDEX IF NOT EXISTS exam_attempts_user_completed_idx ON exam_attempts(user_id, completed_at DESC);
CREATE INDEX IF NOT EXISTS nigrum_user_division_memberships_user_idx
  ON nigrum_user_division_memberships(user_id, division_id, status);
CREATE INDEX IF NOT EXISTS nigrum_governance_decisions_status_idx
  ON nigrum_governance_decisions(status, expires_at);
CREATE INDEX IF NOT EXISTS nigrum_governance_exceptions_status_idx
  ON nigrum_governance_exceptions(status, expires_at);
CREATE INDEX IF NOT EXISTS nigrum_audit_events_entity_idx
  ON nigrum_audit_events(entity_type, entity_id, created_at DESC);
CREATE INDEX IF NOT EXISTS nigrum_source_approvals_status_idx
  ON nigrum_source_approvals(status, expires_at, next_review_at);
CREATE INDEX IF NOT EXISTS ag_commodities_category_idx
  ON ag_commodities(category_id, active);
CREATE INDEX IF NOT EXISTS ag_suppliers_country_state_idx
  ON ag_suppliers(country_code, state_name, verification_status);
CREATE INDEX IF NOT EXISTS ag_product_listings_search_idx
  ON ag_product_listings(commodity_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS ag_inventory_batches_supplier_idx
  ON ag_inventory_batches(supplier_id, commodity_id, status);
CREATE INDEX IF NOT EXISTS ag_rfq_buyer_status_idx
  ON ag_rfq(buyer_id, status, delivery_deadline);
CREATE INDEX IF NOT EXISTS ag_supplier_bids_rfq_status_idx
  ON ag_supplier_bids(rfq_id, status);
CREATE INDEX IF NOT EXISTS ag_supplier_matches_rfq_score_idx
  ON ag_supplier_matches(rfq_id, eligible DESC, score DESC);
CREATE INDEX IF NOT EXISTS ag_trade_orders_buyer_status_idx
  ON ag_trade_orders(buyer_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS ag_inventory_assessments_batch_idx
  ON ag_inventory_assessments(batch_id, created_at DESC);
CREATE INDEX IF NOT EXISTS ag_shipment_events_shipment_idx
  ON ag_shipment_events(shipment_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS recruitment_jobs_status_published_idx
  ON recruitment_jobs(status, published_at DESC);
CREATE INDEX IF NOT EXISTS recruitment_applications_candidate_idx
  ON recruitment_applications(candidate_id, applied_at DESC);
CREATE INDEX IF NOT EXISTS recruitment_applications_job_status_idx
  ON recruitment_applications(job_id, status, applied_at DESC);
CREATE INDEX IF NOT EXISTS recruitment_interviews_application_idx
  ON recruitment_interviews(application_id, scheduled_at);
CREATE INDEX IF NOT EXISTS housing_properties_status_idx
  ON housing_properties(status, verification_status, created_at DESC);
CREATE INDEX IF NOT EXISTS housing_inquiries_property_status_idx
  ON housing_inquiries(property_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS housing_property_assessments_idx
  ON housing_property_assessments(property_id, created_at DESC);
CREATE INDEX IF NOT EXISTS store_products_public_idx
  ON store_products(status, category, created_at DESC);
CREATE INDEX IF NOT EXISTS store_orders_customer_idx
  ON store_orders(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS store_orders_vendor_status_idx
  ON store_orders(vendor_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS store_order_items_order_idx
  ON store_order_items(order_id);
CREATE INDEX IF NOT EXISTS store_inventory_events_product_idx
  ON store_inventory_events(product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS store_order_events_order_idx
  ON store_order_events(order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS ai_jobs_division_status_idx
  ON ai_jobs(division_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS ai_usage_logs_job_idx
  ON ai_usage_logs(ai_job_id, created_at DESC);
CREATE INDEX IF NOT EXISTS ag_lead_evidence_company_idx
  ON ag_lead_evidence(company_name, verification_status);
CREATE INDEX IF NOT EXISTS ag_lead_discovery_runs_status_idx
  ON ag_lead_discovery_runs(status, created_at DESC);
CREATE INDEX IF NOT EXISTS exam_payments_user_created_idx ON exam_payments(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS exam_payments_status_created_idx ON exam_payments(status, created_at DESC);
CREATE INDEX IF NOT EXISTS exam_sessions_user_status_idx ON exam_sessions(user_id, status);
CREATE INDEX IF NOT EXISTS exam_credit_ledger_user_created_idx ON exam_credit_ledger(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS exam_credit_ledger_payment_idx ON exam_credit_ledger(payment_id, entry_type);
CREATE UNIQUE INDEX IF NOT EXISTS exam_credit_ledger_purchase_once_idx
  ON exam_credit_ledger(payment_id) WHERE entry_type = 'purchase';
CREATE INDEX IF NOT EXISTS exam_credit_ledger_deduction_idx ON exam_credit_ledger(exam_session_id)
  WHERE entry_type = 'deduction';
DROP INDEX IF EXISTS exam_payments_single_pending_user_idx;
DROP INDEX IF EXISTS exam_attempts_payment_id_idx;
CREATE UNIQUE INDEX IF NOT EXISTS exam_attempts_exam_session_id_idx ON exam_attempts(exam_session_id) WHERE exam_session_id IS NOT NULL;

UPDATE exam_sessions s
SET question_snapshot = COALESCE((
  SELECT jsonb_agg(jsonb_build_object(
    'id', q.id,
    'material', q.material,
    'category', q.category,
    'studyTopic', q.study_topic,
    'type', q.type,
    'question', q.question,
    'options', q.options,
    'correctIndex', q.correct_index,
    'explanation', q.explanation,
    'sourceEvidence', q.source_evidence,
    'aiGenerated', q.ai_generated
  ) ORDER BY selected.ordinality)
  FROM jsonb_array_elements_text(s.question_ids) WITH ORDINALITY AS selected(question_id, ordinality)
  JOIN questions q ON q.id = selected.question_id
), '[]'::jsonb)
WHERE s.question_snapshot = '[]'::jsonb AND jsonb_typeof(s.question_ids) = 'array';

INSERT INTO exam_credit_ledger (id, user_id, payment_id, entry_type, credits)
SELECT 'legacy-purchase:' || p.id, p.user_id, p.id, 'purchase', 1
FROM exam_payments p
WHERE p.status = 'success'
ON CONFLICT DO NOTHING;

INSERT INTO exam_credit_ledger (id, user_id, payment_id, exam_session_id, entry_type, credits)
SELECT 'legacy-deduction:' || s.attempt_id, s.user_id, s.payment_id, s.attempt_id, 'deduction', -1
FROM exam_sessions s
JOIN exam_payments p ON p.id = s.payment_id AND p.status = 'success'
ON CONFLICT (exam_session_id, entry_type) DO NOTHING;
`;

function readLegacyArray(filePath) {
  if (!fs.existsSync(filePath)) return [];
  const content = fs.readFileSync(filePath, 'utf8');
  const parsed = content ? JSON.parse(content) : [];
  if (!Array.isArray(parsed)) {
    throw new Error(`Legacy data file must contain a JSON array: ${filePath}`);
  }
  return parsed;
}

async function migrateLegacyJson({ dataDir, uploadsDir }) {
  const migrationKey = 'import-json-data-v1';
  const alreadyImported = await pool.query(
    'SELECT 1 FROM app_migrations WHERE migration_key = $1',
    [migrationKey],
  );
  if (alreadyImported.rowCount) return;

  const legacyMaterials = readLegacyArray(path.join(dataDir, 'materials.json'));
  const legacyQuestions = readLegacyArray(path.join(dataDir, 'questions.json'));
  const legacyAttempts = readLegacyArray(path.join(dataDir, 'attempts.json'));
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    for (const material of legacyMaterials) {
      const safeFilename = path.basename(material.filename || '').replace(/[^a-zA-Z0-9._-]/g, '_');
      const uploadName = safeFilename
        ? fs.readdirSync(uploadsDir).find((name) => name.endsWith(`-${safeFilename}`))
        : null;
      await client.query(
        `INSERT INTO materials
          (id, title, filename, size, uploaded_at, page_count, text_preview, status, storage_path)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (id) DO NOTHING`,
        [
          String(material.id),
          material.title || material.filename || 'Study material',
          material.filename || '',
          Number(material.size) || 0,
          material.uploadedAt || new Date().toISOString(),
          Number(material.pageCount) || 1,
          material.textPreview || '',
          material.status || 'ready',
          uploadName ? path.join(uploadsDir, uploadName) : null,
        ],
      );
    }

    const materialRows = await client.query('SELECT id, title FROM materials');
    const materialIdByTitle = new Map(materialRows.rows.map((row) => [row.title, row.id]));
    for (const question of legacyQuestions) {
      await client.query(
        `INSERT INTO questions
          (id, material_id, material, category, study_topic, type, question, options, correct_index,
           explanation, source_evidence, ai_generated, review_status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12, $13)
         ON CONFLICT (id) DO NOTHING`,
        [
          String(question.id),
          (question.materialId && materialRows.rows.some((material) => material.id === question.materialId)
            ? question.materialId
            : materialIdByTitle.get(question.material)) || null,
          question.material || 'Manual entry',
          question.category || null,
          question.studyTopic || null,
          question.type || 'multiple_choice',
          question.question || '',
          JSON.stringify(question.options || []),
          Number(question.correctIndex) || 0,
          question.explanation || '',
          question.sourceEvidence || null,
          Boolean(question.aiGenerated),
          question.reviewStatus || null,
        ],
      );
    }

    for (const attempt of legacyAttempts) {
      const completedAt = attempt.completedAt || new Date().toISOString();
      const startedAt = attempt.startedAt || completedAt;
      await client.query(
        `INSERT INTO exam_attempts
          (id, attempt_id, material, started_at, completed_at, duration_seconds,
           elapsed_seconds, score, question_count, answered_count, flagged_count, questions)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb)
         ON CONFLICT (attempt_id) DO NOTHING`,
        [
          String(attempt.id || attempt.attemptId),
          String(attempt.attemptId || attempt.id),
          attempt.material || 'All materials',
          startedAt,
          completedAt,
          Number(attempt.durationSeconds) || 60,
          Number(attempt.elapsedSeconds) || 0,
          Number(attempt.score) || 0,
          Number(attempt.questionCount) || (attempt.questions || []).length,
          Number(attempt.answeredCount) || 0,
          Number(attempt.flaggedCount) || 0,
          JSON.stringify(attempt.questions || []),
        ],
      );
    }

    await client.query(
      'INSERT INTO app_migrations (migration_key) VALUES ($1) ON CONFLICT DO NOTHING',
      [migrationKey],
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  console.log(`Imported legacy JSON data: ${legacyMaterials.length} materials, ${legacyQuestions.length} questions, ${legacyAttempts.length} exam attempts.`);
}

async function initializeDatabase(options) {
  await pool.query(schema);
  await migrateLegacyJson(options);
}

module.exports = { initializeDatabase, pool };
