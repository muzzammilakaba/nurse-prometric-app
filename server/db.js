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
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO examination_categories (id, name, short_name)
VALUES
  ('prometric', 'Nurse Prometric CBT', 'Prometric'),
  ('nclex', 'NCLEX-RN', 'NCLEX-RN')
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  short_name = EXCLUDED.short_name;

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
ALTER TABLE exam_sessions
  ADD COLUMN IF NOT EXISTS question_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE exam_sessions
  ADD COLUMN IF NOT EXISTS question_ids JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE exam_sessions
  ADD COLUMN IF NOT EXISTS examination_category TEXT NOT NULL DEFAULT 'prometric';
ALTER TABLE exam_attempts
  ADD COLUMN IF NOT EXISTS examination_category TEXT NOT NULL DEFAULT 'prometric';
ALTER TABLE exam_payments
  ADD COLUMN IF NOT EXISTS examination_category TEXT NOT NULL DEFAULT 'prometric';
ALTER TABLE questions DROP CONSTRAINT IF EXISTS questions_examination_category_check;
ALTER TABLE questions
  ADD CONSTRAINT questions_examination_category_check
  CHECK (examination_category IN ('prometric', 'nclex'))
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
