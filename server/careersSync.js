const { randomUUID } = require('crypto');
const crypto = require('crypto');

function safeUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(String(value));
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
}

function canonicalKey(name, officialUrl) {
  const normalizedName = String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  if (officialUrl) {
    try {
      return `domain:${new URL(officialUrl).hostname.toLowerCase().replace(/^www\./, '')}`;
    } catch {
      return `name:${normalizedName}`;
    }
  }
  return `name:${normalizedName}`;
}

function fingerprintValue(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function parseEmploymentType(value) {
  const text = String(value || '').toLowerCase();
  if (text.includes('part')) return 'part_time';
  if (text.includes('contract')) return 'contract';
  if (text.includes('temporary')) return 'temporary';
  if (text.includes('intern')) return 'internship';
  return 'full_time';
}

function parseCountryAndLocation(location) {
  const text = String(location || '').trim();
  const countryMatch = text.match(/\b([A-Z]{2})\b/);
  return {
    location: text,
    countryCode: countryMatch ? countryMatch[1] : null,
  };
}

async function fetchJson(url, timeoutMs = 15000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      headers: { accept: 'application/json', 'user-agent': 'Nigrum-Careers/1.0' },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Provider returned HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

async function loadGreenhouse(pool, board) {
  const data = await fetchJson(
    `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}/jobs?content=true`,
  );
  return (data.jobs || []).map((job) => {
    const location = job.location?.name || '';
    const parsedLocation = parseCountryAndLocation(location);
    return {
      sourceExternalId: String(job.id),
      employerName: board,
      officialUrl: null,
      careerUrl: `https://boards.greenhouse.io/${encodeURIComponent(board)}`,
      title: String(job.title || '').trim(),
      description: String(job.content || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(),
      ...parsedLocation,
      employmentType: parseEmploymentType(job.metadata?.[0]?.value),
      remote: /remote/i.test(location),
      canonicalUrl: safeUrl(job.absolute_url),
      applicationUrl: safeUrl(job.absolute_url),
      publishedAt: job.updated_at || null,
      raw: job,
    };
  });
}

async function loadLever(pool, site) {
  const data = await fetchJson(`https://api.lever.co/v0/postings/${encodeURIComponent(site)}?mode=json`);
  return data.map((job) => {
    const location = job.categories?.location || job.additional || '';
    const parsedLocation = parseCountryAndLocation(location);
    return {
      sourceExternalId: String(job.id || job.lever_id || job.text),
      employerName: site,
      officialUrl: safeUrl(job.hostedUrl ? new URL(job.hostedUrl).origin : null),
      careerUrl: `https://jobs.lever.co/${encodeURIComponent(site)}`,
      title: String(job.text || '').trim(),
      description: String(job.descriptionPlain || job.description || '').trim(),
      ...parsedLocation,
      employmentType: parseEmploymentType(job.categories?.commitment),
      remote: /remote/i.test(location),
      canonicalUrl: safeUrl(job.hostedUrl),
      applicationUrl: safeUrl(job.applyUrl || job.hostedUrl),
      publishedAt: job.createdAt ? new Date(job.createdAt).toISOString() : null,
      raw: job,
    };
  });
}

async function loadAshby(pool, board) {
  const data = await fetchJson(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(board)}?includeCompensation=true`);
  return (data.jobs || []).map((job) => {
    const location = job.location?.name || job.location || '';
    const parsedLocation = parseCountryAndLocation(location);
    return {
      sourceExternalId: String(job.id),
      employerName: board,
      officialUrl: null,
      careerUrl: `https://jobs.ashbyhq.com/${encodeURIComponent(board)}`,
      title: String(job.title || '').trim(),
      description: String(job.descriptionPlain || job.descriptionHtml || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(),
      ...parsedLocation,
      employmentType: parseEmploymentType(job.employmentType),
      remote: /remote/i.test(location) || job.isRemote === true,
      canonicalUrl: safeUrl(job.jobUrl),
      applicationUrl: safeUrl(job.applyUrl || job.jobUrl),
      publishedAt: job.publishedAt || null,
      raw: job,
    };
  });
}

async function syncSource(pool, source, identifiers) {
  const loader = source.provider_type === 'greenhouse'
    ? loadGreenhouse
    : source.provider_type === 'lever'
      ? loadLever
      : source.provider_type === 'ashby'
        ? loadAshby
        : null;
  if (!loader) return { synced: 0, externalIds: [] };

  let synced = 0;
  const externalIds = [];
  for (const identifier of identifiers) {
    const jobs = await loader(pool, identifier);
    for (const job of jobs) {
      if (!job.title || (!job.canonicalUrl && !job.applicationUrl)) continue;
      const employerKey = canonicalKey(job.employerName, job.officialUrl);
      const employerResult = await pool.query(
        `INSERT INTO careers_employers
          (id, canonical_key, name, official_url, career_url, country_code, location, verification_status, source_id, source_url, provenance)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'publicly_confirmed', $8, $9, $10::jsonb)
         ON CONFLICT (canonical_key) DO UPDATE SET
           name = EXCLUDED.name,
           official_url = COALESCE(EXCLUDED.official_url, careers_employers.official_url),
           career_url = COALESCE(EXCLUDED.career_url, careers_employers.career_url),
           country_code = COALESCE(EXCLUDED.country_code, careers_employers.country_code),
           location = COALESCE(EXCLUDED.location, careers_employers.location),
           source_url = COALESCE(EXCLUDED.source_url, careers_employers.source_url),
           updated_at = NOW()
         RETURNING id`,
        [
          randomUUID(),
          employerKey,
          job.employerName,
          job.officialUrl,
          job.careerUrl,
          job.countryCode,
          job.location,
          source.id,
          job.careerUrl,
          JSON.stringify({ source: source.name, externalIdentifier: identifier, collectedAt: new Date().toISOString() }),
        ],
      );

      const sourceExternalId = `${identifier}:${job.sourceExternalId}`;
      externalIds.push(sourceExternalId);
      const fingerprint = fingerprintValue(
        `${source.id}|${job.title.toLowerCase()}|${job.location.toLowerCase()}|${job.canonicalUrl || job.applicationUrl}`,
      );
      await pool.query(
        `INSERT INTO careers_vacancies
          (id, employer_id, source_id, source_external_id, fingerprint, title, description,
           location, country_code, employment_type, remote, canonical_url, application_url,
           source_url, provenance, status, published_at, last_checked_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15::jsonb, 'source_confirmed', $16, NOW())
         ON CONFLICT (source_id, source_external_id) DO UPDATE SET
           employer_id = EXCLUDED.employer_id,
           title = EXCLUDED.title,
           description = EXCLUDED.description,
           location = EXCLUDED.location,
           country_code = COALESCE(EXCLUDED.country_code, careers_vacancies.country_code),
           employment_type = EXCLUDED.employment_type,
           remote = EXCLUDED.remote,
           canonical_url = EXCLUDED.canonical_url,
           application_url = EXCLUDED.application_url,
           source_url = EXCLUDED.source_url,
           provenance = EXCLUDED.provenance,
           status = 'source_confirmed',
           published_at = COALESCE(EXCLUDED.published_at, careers_vacancies.published_at),
           last_checked_at = NOW(),
           updated_at = NOW()`,
        [
          randomUUID(),
          employerResult.rows[0].id,
          source.id,
          sourceExternalId,
          fingerprint,
          job.title,
          job.description,
          job.location,
          job.countryCode,
          job.employmentType,
          job.remote,
          job.canonicalUrl,
          job.applicationUrl,
          job.canonicalUrl || job.applicationUrl,
          JSON.stringify({ source: source.name, externalIdentifier: identifier, collectedAt: new Date().toISOString(), rawAvailable: true }),
          job.publishedAt ? new Date(job.publishedAt) : null,
        ],
      );
      synced += 1;
    }
  }
  return { synced, externalIds };
}

async function expireMissingVacancies(pool, source, externalIds) {
  if (!externalIds.length) return 0;
  const result = await pool.query(
    `UPDATE careers_vacancies
     SET status = 'removed', updated_at = NOW(), last_checked_at = NOW()
     WHERE source_id = $1
       AND status = 'source_confirmed'
       AND source_external_id NOT IN (SELECT * FROM unnest($2::text[]))
     RETURNING id`,
    [source.id, externalIds],
  );
  for (const row of result.rows) {
    await pool.query(
      `INSERT INTO careers_vacancy_status_history
        (id, vacancy_id, status, reason)
       VALUES ($1, $2, 'removed', 'No longer returned by the source')`,
      [randomUUID(), row.id],
    );
  }
  return result.rowCount;
}

module.exports = {
  canonicalKey,
  safeUrl,
  fingerprintValue,
  syncSource,
  expireMissingVacancies,
};
