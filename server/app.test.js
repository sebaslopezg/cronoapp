import test from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from './app.js';

test('GET /api/health returns 200 ok with security headers', async () => {
  const app = buildApp();

  const response = await app.inject({
    method: 'GET',
    url: '/api/health',
  });

  assert.equal(response.statusCode, 200);
  assert.equal(response.headers['x-content-type-options'], 'nosniff');
  assert.equal(response.headers['x-frame-options'], 'DENY');

  const body = response.json();
  assert.equal(body.status, 'ok');
  assert.equal(body.service, 'cronoapp-api');
  assert.ok(body.timestamp);

  await app.close();
});
