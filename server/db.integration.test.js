const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const test = require('node:test');
const { Pool } = require('pg');
const { initializeDatabase, pool } = require('./db');

test('initializes a fresh schema and seeds source approvals safely', {
  skip: !process.env.TEST_DATABASE_URL && 'TEST_DATABASE_URL is not configured',
}, async () => {
  const originalQuery = pool.query;
  const captured = new Error('schema captured');
  let schema;
  pool.query = async (sql) => {
    schema = sql;
    throw captured;
  };
  try {
    await assert.rejects(initializeDatabase({}), (error) => error === captured);
  } finally {
    pool.query = originalQuery;
    await pool.end();
  }

  const testPool = new Pool({ connectionString: process.env.TEST_DATABASE_URL });
  let client;
  try {
    client = await testPool.connect();
    await client.query('BEGIN');
    const schemaName = `nigrum_test_${randomUUID().replace(/-/g, '')}`;
    await client.query(`CREATE SCHEMA "${schemaName}"`);
    await client.query(`SET LOCAL search_path TO "${schemaName}"`);
    await client.query(schema);
    await client.query(schema);
    const result = await client.query(`
      SELECT s.id
      FROM nigrum_source_approvals s
      JOIN nigrum_divisions d ON d.id = s.division_id
      WHERE s.id = 'source-openleads' AND d.id = 'agriculture'
    `);
    assert.equal(result.rowCount, 1);
    const agricultureTables = await client.query(`
      SELECT to_regclass('ag_inventory_assessments') AS assessments,
             to_regclass('ag_trade_shipments') AS shipments,
             to_regclass('ag_shipment_events') AS shipment_events,
             to_regclass('recruitment_employers') AS employers,
             to_regclass('recruitment_jobs') AS recruitment_jobs,
             to_regclass('recruitment_applications') AS applications,
             to_regclass('recruitment_interviews') AS interviews,
             to_regclass('housing_providers') AS housing_providers,
             to_regclass('housing_properties') AS housing_properties,
             to_regclass('housing_inquiries') AS housing_inquiries,
             to_regclass('housing_property_assessments') AS housing_assessments,
             to_regclass('store_vendors') AS store_vendors,
             to_regclass('store_products') AS store_products,
             to_regclass('store_orders') AS store_orders,
             to_regclass('store_order_items') AS store_order_items,
             to_regclass('store_inventory_events') AS store_inventory_events,
             to_regclass('store_order_events') AS store_order_events
    `);
    assert.ok(agricultureTables.rows[0].assessments);
    assert.ok(agricultureTables.rows[0].shipments);
    assert.ok(agricultureTables.rows[0].shipment_events);
    assert.ok(agricultureTables.rows[0].employers);
    assert.ok(agricultureTables.rows[0].recruitment_jobs);
    assert.ok(agricultureTables.rows[0].applications);
    assert.ok(agricultureTables.rows[0].interviews);
    assert.ok(agricultureTables.rows[0].housing_providers);
    assert.ok(agricultureTables.rows[0].housing_properties);
    assert.ok(agricultureTables.rows[0].housing_inquiries);
    assert.ok(agricultureTables.rows[0].housing_assessments);
    assert.ok(agricultureTables.rows[0].store_vendors);
    assert.ok(agricultureTables.rows[0].store_products);
    assert.ok(agricultureTables.rows[0].store_orders);
    assert.ok(agricultureTables.rows[0].store_order_items);
    assert.ok(agricultureTables.rows[0].store_inventory_events);
    assert.ok(agricultureTables.rows[0].store_order_events);
  } finally {
    if (client) {
      await client.query('ROLLBACK');
      client.release();
    }
    await testPool.end();
  }
});
