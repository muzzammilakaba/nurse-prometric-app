const assert = require('node:assert/strict');
const test = require('node:test');
const signature = require('cookie-signature');
const bcrypt = require('bcryptjs');

process.env.SESSION_SECRET = 'agriculture-test-secret-at-least-32-characters';
process.env.NODE_ENV = 'test';

const { app } = require('./index');
const { pool } = require('./db');

test('published Agriculture data is browseable and user actions pass through to role checks', async () => {
  const originalQuery = pool.query;
  const originalServiceToken = process.env.OPENLEADS_SERVICE_TOKEN;
  process.env.OPENLEADS_SERVICE_TOKEN = 'test-service-token-at-least-32-characters';
  let role = 'student';
  let agricultureMemberships = [];
  let educationAccess = true;
  const queries = [];
  pool.query = async (sql, params) => {
    queries.push({ sql, params });
    if (sql.startsWith('SELECT to_regclass')) {
      return { rows: [{ to_regclass: 'user_sessions' }] };
    }
    if (sql.startsWith('SELECT sess FROM')) {
      return {
        rows: [{
          sess: {
            cookie: { originalMaxAge: 86400000, expires: new Date(Date.now() + 86400000).toISOString() },
            user: { id: 'test-user', role },
          },
        }],
      };
    }
    if (sql.includes('SELECT status FROM nigrum_user_division_memberships')) {
      return { rows: agricultureMemberships };
    }
    if (sql.includes('role_key = ANY($3::text[])')) {
      const hasRole = params[1] === 'education' && educationAccess;
      return { rows: hasRole ? [{}] : [], rowCount: hasRole ? 1 : 0 };
    }
    if (sql.includes('SELECT 1 FROM nigrum_user_division_memberships')) {
      return { rows: educationAccess ? [{}] : [], rowCount: educationAccess ? 1 : 0 };
    }
    if (sql.includes('FROM ag_product_listings')) {
      return { rows: [{ id: 'published-listing', status: 'published' }] };
    }
    if (sql.includes('FROM ag_suppliers')) return { rows: [] };
    if (sql.includes('FROM ag_rfq')) return { rows: [] };
    if (sql.includes('FROM ag_buyers')) return { rows: [] };
    if (sql.includes('FROM recruitment_jobs')) return { rows: [] };
    if (sql.startsWith('INSERT INTO recruitment_candidates')) {
      return { rows: [{ id: 'candidate-1', verification_status: 'active' }], rowCount: 1 };
    }
    if (sql.includes('FROM housing_properties')) return { rows: [] };
    if (sql.includes('FROM housing_providers')) return { rows: [] };
    if (sql.startsWith('INSERT INTO housing_seekers')) {
      return { rows: [{ id: 'seeker-1' }], rowCount: 1 };
    }
    if (sql.startsWith('INSERT INTO ag_suppliers')) {
      return { rows: [{ id: 'supplier-1', verification_status: 'submitted' }], rowCount: 1 };
    }
    if (sql.startsWith('INSERT INTO ag_buyers')) {
      return { rows: [{ id: 'buyer-1', verification_status: 'submitted' }], rowCount: 1 };
    }
    if (sql.startsWith('INSERT INTO nigrum_user_division_memberships') ||
        sql.startsWith('INSERT INTO nigrum_audit_events')) {
      return { rows: [], rowCount: 1 };
    }
    if (sql.startsWith('UPDATE "user_sessions"')) return { rows: [], rowCount: 1 };
    throw new Error(`Unexpected database query: ${sql}`);
  };

  const server = app.listen(0);
  try {
    await new Promise((resolve) => server.once('listening', resolve));
    const cookie = `connect.sid=${encodeURIComponent(`s:${signature.sign('test-session', process.env.SESSION_SECRET)}`)}`;
    const base = `http://127.0.0.1:${server.address().port}`;
    const headers = { cookie };

    for (const status of ['draft', 'suspended', 'archived']) {
      const response = await fetch(`${base}/api/agriculture/listings?status=${status}`, { headers });
      assert.equal(response.status, 403);
    }
    assert.equal(queries.filter(({ sql }) => sql.includes('FROM ag_product_listings')).length, 0);

    const published = await fetch(`${base}/api/agriculture/listings`, { headers });
    assert.equal(published.status, 200);
    assert.deepEqual((await published.json()).listings, [{ id: 'published-listing', status: 'published' }]);
    assert.deepEqual(queries.find(({ sql }) => sql.includes('FROM ag_product_listings')).params, ['published']);
    assert.equal((await fetch(`${base}/api/agriculture/listings?status=draft`, { headers })).status, 403);
    assert.equal((await fetch(`${base}/api/agriculture/suppliers`, { headers })).status, 200);
    assert.equal((await fetch(`${base}/api/agriculture/buyers`, { headers })).status, 200);
    assert.equal((await fetch(`${base}/api/agriculture/rfqs`, { headers })).status, 200);
    assert.equal((await fetch(`${base}/api/agriculture/rfqs`)).status, 401);
    assert.equal((await fetch(`${base}/api/agriculture/listings?mine=true`, { headers })).status, 200);
    assert.deepEqual(
      queries.filter(({ sql }) => sql.includes('FROM ag_product_listings')).at(-1).params,
      ['test-user'],
    );
    assert.equal((await fetch(`${base}/api/agriculture/rfqs?mine=true`, { headers })).status, 200);
    assert.deepEqual(
      queries.filter(({ sql }) => sql.includes('FROM ag_rfq')).at(-1).params,
      ['test-user'],
    );
    const supplierProfile = await fetch(`${base}/api/agriculture/suppliers`, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ businessName: 'Sample Farm', supplierCategory: 'Farm' }),
    });
    assert.equal(supplierProfile.status, 201);
    const buyerProfile = await fetch(`${base}/api/agriculture/buyers`, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ companyName: 'Sample Buyer', countryCode: 'NG' }),
    });
    assert.equal(buyerProfile.status, 201);
    assert.equal((await fetch(`${base}/api/agriculture/rfqs`, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({}),
    })).status, 403);
    assert.equal((await fetch(`${base}/api/recruitment/jobs`)).status, 401);
    assert.equal((await fetch(`${base}/api/recruitment/jobs`, { headers })).status, 200);
    assert.equal((await fetch(`${base}/api/recruitment/jobs`, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({}),
    })).status, 403);
    const candidateProfile = await fetch(`${base}/api/recruitment/candidates`, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ skills: ['triage', 'triage', 'case management'] }),
    });
    assert.equal(candidateProfile.status, 201);
    assert.equal((await fetch(`${base}/api/admin/recruitment/employers`, { headers })).status, 403);
    assert.equal((await fetch(`${base}/api/housing/properties`)).status, 401);
    assert.equal((await fetch(`${base}/api/housing/properties`, { headers })).status, 200);
    const housingSeeker = await fetch(`${base}/api/housing/seekers`, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ displayName: 'Test Seeker', countryCode: 'NG' }),
    });
    assert.equal(housingSeeker.status, 201);
    assert.equal((await fetch(`${base}/api/admin/housing/providers`, { headers })).status, 403);
    assert.equal((await fetch(`${base}/api/stores/products`)).status, 401);
    for (const [path, body] of [
      ['/api/stores/products', { sku: 'sku-1', title: 'Product', category: 'General', price: 10, currency: 'NGN', inventoryQuantity: 2 }],
      ['/api/stores/orders', { items: [{ productId: 'product-1', quantity: 1 }], deliveryAddress: '123 Example Road, Lagos' }],
    ]) {
      const response = await fetch(`${base}${path}`, {
        method: 'POST',
        headers: { ...headers, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      assert.equal(response.status, 403);
    }
    assert.equal((await fetch(`${base}/api/platform/divisions/education/access`, { headers })).status, 200);
    educationAccess = false;
    assert.equal((await fetch(`${base}/api/platform/divisions/education/access`, { headers })).status, 403);
    assert.equal((await fetch(`${base}/api/questions`, { headers })).status, 403);
    agricultureMemberships = [{ status: 'suspended' }];
    assert.equal((await fetch(`${base}/api/platform/divisions/agriculture/access`, { headers })).status, 403);
    assert.equal((await fetch(`${base}/api/agriculture/listings`, { headers })).status, 403);
    agricultureMemberships = [];
    assert.equal((await fetch(`${base}/api/platform/divisions/housing/access`)).status, 401);
    assert.equal((await fetch(`${base}/api/platform/divisions/unknown/access`, { headers })).status, 404);

    for (const [path, method] of [
      ['/api/agriculture/listings', 'POST'],
      ['/api/agriculture/rfqs/example/matches', 'POST'],
      ['/api/agriculture/rfqs/example/orders', 'POST'],
    ]) {
      const response = await fetch(`${base}${path}`, { headers, method });
      assert.equal(response.status, 403);
    }

    const sourceUrl = `${base}/api/governance/source-approvals`;
    assert.equal((await fetch(sourceUrl, { headers, method: 'POST' })).status, 403);
    role = 'admin';
    assert.equal((await fetch(sourceUrl, { headers, method: 'POST' })).status, 503);
    const campaignUrl = `${base}/api/internal/openleads/campaigns`;
    assert.equal((await fetch(campaignUrl, { method: 'POST' })).status, 401);
    assert.equal((await fetch(campaignUrl, {
      method: 'POST',
      headers: { 'x-nigrum-service-token': process.env.OPENLEADS_SERVICE_TOKEN },
    })).status, 503);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    pool.query = originalQuery;
    if (originalServiceToken === undefined) delete process.env.OPENLEADS_SERVICE_TOKEN;
    else process.env.OPENLEADS_SERVICE_TOKEN = originalServiceToken;
  }
});

test('signing in does not reactivate a suspended division membership', async () => {
  const originalQuery = pool.query;
  const password = 'test-password-for-login';
  const passwordHash = await bcrypt.hash(password, 4);
  let membershipStatus = 'suspended';
  pool.query = async (sql) => {
    if (sql.startsWith('SELECT to_regclass')) {
      return { rows: [{ to_regclass: 'user_sessions' }] };
    }
    if (sql.startsWith('SELECT id, email, display_name, password_hash, role FROM users')) {
      return {
        rowCount: 1,
        rows: [{ id: 'test-user', email: 'user@example.test', display_name: 'Test', password_hash: passwordHash, role: 'student' }],
      };
    }
    if (sql.includes('INSERT INTO nigrum_user_division_memberships')) {
      if (sql.includes('DO UPDATE')) membershipStatus = 'active';
      return { rows: [], rowCount: 0 };
    }
    if (sql.startsWith('DELETE FROM "user_sessions"') || sql.startsWith('INSERT INTO "user_sessions"')) {
      return { rows: [{ sid: 'test-session' }], rowCount: 1 };
    }
    throw new Error(`Unexpected database query: ${sql}`);
  };

  const server = app.listen(0);
  try {
    await new Promise((resolve) => server.once('listening', resolve));
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'user@example.test', password }),
    });
    assert.equal(response.status, 200);
    assert.equal(membershipStatus, 'suspended');
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    pool.query = originalQuery;
  }
});
