const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Pool } = require('pg');

const expectedQuestionCount = 2083;

function writeJson(filePath, value) {
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

async function tableExists(pool, tableName) {
  const result = await pool.query(
    'SELECT to_regclass($1) IS NOT NULL AS exists',
    [`public.${tableName}`],
  );
  return result.rows[0].exists;
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('Set DATABASE_URL to the Render PostgreSQL connection string before running this read-only protection script.');
  }

  const pool = new Pool({
    connectionString,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  });
  const outputDir = path.resolve(process.env.PROTECTION_OUTPUT_DIR || path.join(process.cwd(), '.nigrum-protection'));

  try {
    await pool.query('BEGIN READ ONLY');

    const questionResult = await pool.query(`
      SELECT
        COUNT(*)::int AS count,
        COUNT(DISTINCT id)::int AS unique_ids,
        COALESCE(jsonb_agg(id ORDER BY id) FILTER (WHERE id IS NOT NULL), '[]'::jsonb) AS ids
      FROM questions
    `);
    const questionData = questionResult.rows[0];
    const ids = questionData.ids.map((id) => String(id));

    const snapshotResult = await pool.query(`
      SELECT id, material_id, material, examination_category, examination_pathway,
             subtopic, category, study_topic, type, question_format, media, difficulty,
             question, options, correct_index, explanation, source_evidence,
             ai_generated, review_status, created_at
      FROM questions
      ORDER BY id
    `);

    const criticalTables = [
      'users',
      'materials',
      'questions',
      'practice_question_responses',
      'exam_attempts',
      'exam_sessions',
      'exam_credit_ledger',
      'exam_payments',
      'recruitment_employers',
      'recruitment_candidates',
      'recruitment_jobs',
      'recruitment_applications',
      'recruitment_interviews',
    ];
    const tableCounts = {};
    for (const tableName of criticalTables) {
      if (await tableExists(pool, tableName)) {
        const countResult = await pool.query(`SELECT COUNT(*)::int AS count FROM ${tableName}`);
        tableCounts[tableName] = countResult.rows[0].count;
      } else {
        tableCounts[tableName] = null;
      }
    }

    await pool.query('COMMIT');

    if (questionData.count !== expectedQuestionCount ||
        questionData.unique_ids !== expectedQuestionCount ||
        ids.length !== expectedQuestionCount) {
      throw new Error(
        `Protection stopped: expected ${expectedQuestionCount} questions and unique IDs, found ${questionData.count} rows and ${questionData.unique_ids} unique IDs.`,
      );
    }

    fs.mkdirSync(outputDir, { recursive: true });
    const idsText = `${ids.join('\n')}\n`;
    fs.writeFileSync(path.join(outputDir, 'question-ids.txt'), idsText, 'utf8');

    writeJson(path.join(outputDir, 'question-snapshot.json'), snapshotResult.rows);
    writeJson(path.join(outputDir, 'critical-table-counts.json'), tableCounts);
    writeJson(path.join(outputDir, 'question-manifest.json'), {
      expectedCount: expectedQuestionCount,
      actualCount: questionData.count,
      uniqueIdCount: questionData.unique_ids,
      idSha256: crypto.createHash('sha256').update(idsText).digest('hex'),
      snapshotSha256: crypto
        .createHash('sha256')
        .update(JSON.stringify(snapshotResult.rows))
        .digest('hex'),
      generatedAt: new Date().toISOString(),
    });

    console.log(JSON.stringify({
      protectionStatus: 'verified',
      questionCount: questionData.count,
      uniqueQuestionIds: questionData.unique_ids,
      outputDir,
      criticalTableCounts: tableCounts,
    }, null, 2));
  } finally {
    await pool.query('ROLLBACK').catch(() => {});
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
