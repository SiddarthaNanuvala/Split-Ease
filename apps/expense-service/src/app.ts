import express from 'express';
import type { Pool } from 'pg';

export function createApp(pool: Pool) {
  const app = express();
  app.use(express.json({ limit: '64kb' }));
  app.get('/healthz', (_req, res) => res.status(200).json({ status: 'ok' }));
  app.get('/readyz', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.status(200).json({ status: 'ready' });
    } catch {
      res.status(503).json({ status: 'not ready' });
    }
  });
  app.get('/api', (_req, res) => {
    res.json({ service: 'expense-service', endpoints: ['/api/groups'] });
  });
  return app;
}
