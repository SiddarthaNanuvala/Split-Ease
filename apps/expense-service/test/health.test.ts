import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app';

const healthyPool = { query: async () => ({ rows: [] }) } as never;

test('health endpoint responds without a database call', async () => {
  const response = await request(createApp(healthyPool)).get('/healthz');
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { status: 'ok' });
});

test('readiness endpoint returns 503 when the database is unavailable', async () => {
  const unavailablePool = { query: async () => { throw new Error('database unavailable'); } } as never;
  const response = await request(createApp(unavailablePool)).get('/readyz');
  assert.equal(response.status, 503);
  assert.deepEqual(response.body, { status: 'not ready' });
});
