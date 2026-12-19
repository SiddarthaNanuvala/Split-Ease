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

test('readiness endpoint reports database availability', async () => {
  const response = await request(createApp(healthyPool)).get('/readyz');
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { status: 'ready' });
});
