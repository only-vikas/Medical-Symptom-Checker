const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../index');
const pool = require('../db/pool');

let server;
let baseUrl;
let symptomBySlug = new Map();
let createdCheckId = null;

async function jsonReq(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, headers: res.headers, data };
}

describe('Medical Symptom Checker API & Edge Cases', () => {
  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}/api`;
        resolve();
      });
    });

    const { data } = await jsonReq('/symptoms');
    symptomBySlug = new Map(data.symptoms.map((s) => [s.slug, s]));
  });

  after(async () => {
    if (createdCheckId) {
      await jsonReq(`/checks/${createdCheckId}`, { method: 'DELETE' }).catch(() => {});
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await pool.end();
  });

  it('returns health status, DB connectivity, ML metrics, and security headers', async () => {
    const { status, headers, data } = await jsonReq('/health');
    assert.equal(status, 200);
    assert.equal(data.status, 'ok');
    assert.equal(data.database, 'connected');
    assert.equal(data.model.modelType, 'bernoulli_naive_bayes');
    assert.equal(headers.get('x-content-type-options'), 'nosniff');
    assert.equal(headers.get('x-frame-options'), 'DENY');
    assert.equal(headers.get('x-powered-by'), null);
  });

  it('handles unknown routes, disallowed CORS origins, same-origin requests, and malformed JSON', async () => {
    const notFound = await jsonReq('/does-not-exist');
    assert.equal(notFound.status, 404);

    const corsBlocked = await jsonReq('/health', {
      headers: { Origin: 'https://evil-site.example.com' }
    });
    assert.equal(corsBlocked.status, 403);

    const sameHostOrigin = new URL(baseUrl).origin;
    const sameOriginOk = await jsonReq('/health', {
      headers: { Origin: sameHostOrigin }
    });
    assert.equal(sameOriginOk.status, 200);

    const rootRes = await fetch(sameHostOrigin + '/');
    assert.equal(rootRes.status, 200);
    const rootHtml = await rootRes.text();
    assert.ok(rootHtml.includes('<title>Medical Symptom Checker</title>'));

    const badJsonRes = await fetch(`${baseUrl}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad-json'
    });
    assert.equal(badJsonRes.status, 400);
  });

  it('reads and searches symptoms and diseases safely (including wildcard escaping)', async () => {
    const allSyms = await jsonReq('/symptoms');
    assert.equal(allSyms.status, 200);
    assert.equal(allSyms.data.symptoms.length, 36);

    const allDis = await jsonReq('/diseases');
    assert.equal(allDis.status, 200);
    assert.equal(allDis.data.diseases.length, 18);
    assert.ok(allDis.data.diseases[0].symptoms.length > 0);

    const feverSearch = await jsonReq('/symptoms?q=fever');
    assert.equal(feverSearch.status, 200);
    assert.ok(feverSearch.data.symptoms.some((s) => s.slug === 'fever'));

    const wildcardSearch = await jsonReq('/symptoms?q=%25');
    assert.equal(wildcardSearch.status, 200);
    assert.equal(wildcardSearch.data.symptoms.length, 0);

    const emptyDiseaseSearch = await jsonReq('/diseases?q=zzzznotarealcondition');
    assert.equal(emptyDiseaseSearch.status, 200);
    assert.equal(emptyDiseaseSearch.data.diseases.length, 0);
  });

  it('validates /predict edge cases and returns accurate ML predictions', async () => {
    const empty = await jsonReq('/predict', {
      method: 'POST',
      body: JSON.stringify({ symptomIds: [] })
    });
    assert.equal(empty.status, 200);
    assert.deepEqual(empty.data.predictions, []);

    for (const badPayload of [
      { symptomIds: 'not-an-array' },
      { symptomIds: [-1] },
      { symptomIds: [0] },
      { symptomIds: [1.5] }
    ]) {
      const res = await jsonReq('/predict', {
        method: 'POST',
        body: JSON.stringify(badPayload)
      });
      assert.equal(res.status, 400);
    }

    const unknownIds = await jsonReq('/predict', {
      method: 'POST',
      body: JSON.stringify({ symptomIds: [999999] })
    });
    assert.equal(unknownIds.status, 404);

    const fluIds = ['fever', 'fever', 'chills', 'body_aches', 'fatigue'].map(
      (slug) => symptomBySlug.get(slug).id
    );
    const pred = await jsonReq('/predict', {
      method: 'POST',
      body: JSON.stringify({ symptomIds: fluIds })
    });
    assert.equal(pred.status, 200);
    assert.equal(pred.data.predictions[0].slug, 'influenza');
    assert.ok(pred.data.predictions[0].confidence > 80);
    assert.ok(pred.data.predictions[0].precautions.length > 0);
  });

  it('runs full Create -> Read -> Update -> Delete lifecycle with validation', async () => {
    const badCreate = await jsonReq('/checks', {
      method: 'POST',
      body: JSON.stringify({ symptomIds: [] })
    });
    assert.equal(badCreate.status, 400);

    const fluIds = ['fever', 'chills', 'body_aches', 'fatigue'].map(
      (slug) => symptomBySlug.get(slug).id
    );
    const created = await jsonReq('/checks', {
      method: 'POST',
      body: JSON.stringify({
        symptomIds: fluIds,
        patientLabel: 'Edge Case Patient',
        notes: 'Initial flu symptoms'
      })
    });
    assert.equal(created.status, 201);
    assert.equal(created.data.check.predicted_disease_name, 'Influenza (Flu)');
    createdCheckId = created.data.check.id;

    // Invalid update cases
    assert.equal((await jsonReq('/checks/abc', { method: 'PUT', body: JSON.stringify({ symptomIds: fluIds }) })).status, 400);
    assert.equal((await jsonReq('/checks/-5', { method: 'PUT', body: JSON.stringify({ symptomIds: fluIds }) })).status, 400);
    assert.equal((await jsonReq('/checks/999999', { method: 'PUT', body: JSON.stringify({ symptomIds: fluIds }) })).status, 404);
    assert.equal((await jsonReq(`/checks/${createdCheckId}`, { method: 'PUT', body: JSON.stringify({ symptomIds: [] }) })).status, 400);

    // Valid update recalculates diagnosis
    const migraineIds = ['throbbing_unilateral_pain', 'light_sensitivity', 'nausea'].map(
      (slug) => symptomBySlug.get(slug).id
    );
    const updated = await jsonReq(`/checks/${createdCheckId}`, {
      method: 'PUT',
      body: JSON.stringify({
        symptomIds: migraineIds,
        patientLabel: 'Edge Case Patient Updated',
        notes: 'Switched to migraine symptoms'
      })
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.check.predicted_disease_name, 'Migraine');

    // Verify persisted in list
    const list = await jsonReq('/checks');
    assert.equal(list.status, 200);
    const found = list.data.checks.find((c) => c.id === createdCheckId);
    assert.ok(found);
    assert.equal(found.predicted_disease_name, 'Migraine');

    // Invalid delete cases
    assert.equal((await jsonReq('/checks/invalid', { method: 'DELETE' })).status, 400);
    assert.equal((await jsonReq('/checks/999999', { method: 'DELETE' })).status, 404);

    // Valid delete + idempotency check
    const deleted = await jsonReq(`/checks/${createdCheckId}`, { method: 'DELETE' });
    assert.equal(deleted.status, 200);
    assert.equal(deleted.data.deletedId, createdCheckId);

    const deletedAgain = await jsonReq(`/checks/${createdCheckId}`, { method: 'DELETE' });
    assert.equal(deletedAgain.status, 404);
    createdCheckId = null;
  });

  it('validates /chat inputs and streams NVIDIA Nemotron tokens', async () => {
    const emptyChat = await jsonReq('/chat', {
      method: 'POST',
      body: JSON.stringify({ messages: [] })
    });
    assert.equal(emptyChat.status, 400);

    const blankChat = await jsonReq('/chat', {
      method: 'POST',
      body: JSON.stringify({ messages: [{ role: 'user', content: '   ' }] })
    });
    assert.equal(blankChat.status, 400);

    const streamRes = await fetch(`${baseUrl}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'user', content: 'Reply with OK in one short line.' }],
        context: {
          selectedSymptoms: ['Fever'],
          predictions: [{ name: 'Influenza (Flu)', confidence: 95, severity: 'Moderate' }]
        }
      })
    });
    assert.equal(streamRes.status, 200);
    const bodyText = await streamRes.text();
    assert.ok(bodyText.includes('"token"'));
    assert.ok(bodyText.includes('"done":true'));
  });
});
