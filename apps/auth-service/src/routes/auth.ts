import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { readFileSync } from 'node:fs';
import type { Pool } from 'pg';

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
}

export function createAuthRouter(pool: Pool): Router {
  const router = Router();
  const privateKeyPath = process.env.JWT_PRIVATE_KEY_PATH;
  const publicKeyPath = process.env.JWT_PUBLIC_KEY_PATH;

  router.post('/register', async (req, res, next) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!email || !/^\S+@\S+\.\S+$/.test(email) || password.length < 12 || password.length > 72) {
        res.status(400).json({ error: 'Provide a valid email and a password of 12–72 characters.' });
        return;
      }

      const passwordHash = await bcrypt.hash(password, 12);
      const result = await pool.query<UserRow>(
        'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email, password_hash',
        [email, passwordHash]
      );
      res.status(201).json({ id: result.rows[0].id, email: result.rows[0].email });
    } catch (error) {
      if ((error as { code?: string }).code === '23505') {
        res.status(409).json({ error: 'An account with that email already exists.' });
        return;
      }
      next(error);
    }
  });

  router.post('/login', async (req, res, next) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const result = await pool.query<UserRow>(
        'SELECT id, email, password_hash FROM users WHERE email = $1',
        [email]
      );
      const user = result.rows[0];
      if (!user || !(await bcrypt.compare(password, user.password_hash))) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      if (!privateKeyPath || !publicKeyPath) {
        res.status(503).json({ error: 'Authentication signing keys are not configured.' });
        return;
      }
      const token = jwt.sign({ sub: user.id }, readFileSync(privateKeyPath), {
        algorithm: 'RS256',
        expiresIn: '1h',
        keyid: 'splitease-v1'
      });
      res.json({ token });
    } catch (error) {
      next(error);
    }
  });

  router.get('/me', (req, res) => {
    const authorization = req.header('authorization');
    if (!authorization?.startsWith('Bearer ') || !publicKeyPath) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    try {
      const claims = jwt.verify(authorization.slice(7), readFileSync(publicKeyPath), {
        algorithms: ['RS256']
      });
      res.json({ id: typeof claims === 'string' ? undefined : claims.sub });
    } catch {
      res.status(401).json({ error: 'Invalid or expired token.' });
    }
  });

  return router;
}
