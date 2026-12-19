import express from 'express';
import type { Pool } from 'pg';
import { createAuthRouter } from './routes/auth';

export function createApp(pool: Pool) {
  const app = express();
  app.use(express.json({ limit: '32kb' }));
  app.get('/healthz', (_req, res) => res.status(200).json({ status: 'ok' }));
  app.get('/readyz', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.status(200).json({ status: 'ready' });
    } catch {
      res.status(503).json({ status: 'not ready' });
    }
  });
  app.use('/api/auth', createAuthRouter(pool));
  return app;
}
