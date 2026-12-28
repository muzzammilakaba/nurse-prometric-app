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

CREATE INDEX IF NOT EXISTS questions_material_id_idx ON questions(material_id);
CREATE INDEX IF NOT EXISTS questions_examination_category_idx
  ON questions(examination_category, category);
CREATE INDEX IF NOT EXISTS practice_question_responses_user_answered_idx
  ON practice_question_responses(user_id, answered_at DESC);
CREATE INDEX IF NOT EXISTS exam_attempts_user_completed_idx ON exam_attempts(user_id, completed_at DESC);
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
