require('dotenv').config();

const { initializeDatabase, pool } = require('../server/db');
const { syncSource, expireMissingVacancies } = require('../server/careersSync');

const sourceEnvironment = {
  'careers-greenhouse': 'CAREERS_GREENHOUSE_BOARDS',
  'careers-lever': 'CAREERS_LEVER_SITES',
  'careers-ashby': 'CAREERS_ASHBY_BOARDS',
};

async function main() {
  await initializeDatabase({
    dataDir: pathFor('server/data'),
    uploadsDir: pathFor('server/uploads'),
  });

  let synced = 0;
  let expired = 0;
  for (const [sourceId, environmentKey] of Object.entries(sourceEnvironment)) {
    const identifiers = String(process.env[environmentKey] || '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);
    if (!identifiers.length) continue;

    const sourceResult = await pool.query(
      'SELECT * FROM careers_sources WHERE id = $1',
      [sourceId],
    );
    if (!sourceResult.rowCount) continue;
    const source = sourceResult.rows[0];
    try {
      await pool.query(
        'UPDATE careers_sources SET enabled = TRUE, last_error = NULL, updated_at = NOW() WHERE id = $1',
        [sourceId],
      );
      const result = await syncSource(pool, source, identifiers);
      expired += await expireMissingVacancies(pool, source, result.externalIds);
      synced += result.synced;
      await pool.query(
        'UPDATE careers_sources SET last_synced_at = NOW(), updated_at = NOW() WHERE id = $1',
        [sourceId],
      );
    } catch (error) {
      await pool.query(
        'UPDATE careers_sources SET enabled = FALSE, last_error = $2, updated_at = NOW() WHERE id = $1',
        [sourceId, error.message],
      );
      console.error(`${source.name} sync failed: ${error.message}`);
    }
  }

  console.log(JSON.stringify({ synced, expired }));
  await pool.end();
}

function pathFor(relativePath) {
  return require('path').resolve(process.cwd(), relativePath);
}

main().catch(async (error) => {
  console.error(error.message);
  await pool.end();
  process.exit(1);
});
