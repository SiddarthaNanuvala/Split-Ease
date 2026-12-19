import 'dotenv/config';
import { Pool } from 'pg';
import { createApp } from './app';

const port = Number(process.env.PORT ?? 4002);
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const app = createApp(pool);

const server = app.listen(port, '0.0.0.0', () => {
  console.log(`Expense service listening on ${port}`);
});

const shutdown = async () => {
  server.close();
  await pool.end();
};
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
