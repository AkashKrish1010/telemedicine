/**
 * GoTrue-compatible local auth service (Supabase Auth stand-in).
 * Implements the subset of /auth/v1 used by this application:
 *   POST /auth/v1/token?grant_type=password      (sign in)
 *   POST /auth/v1/token?grant_type=refresh_token (refresh)
 *   GET  /auth/v1/user                            (get user from JWT)
 *   POST /auth/v1/admin/users                     (create user, service key)
 *   DELETE /auth/v1/admin/users/:id                (delete user, service key)
 *   POST /auth/v1/recover                         (password reset email stub)
 *   POST /auth/v1/logout                          (no-op success)
 *   GET  /auth/v1/health
 * Users live in the shared Postgres `auth.users` table (bcrypt hashes).
 */
import 'dotenv/config';
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Client } from 'pg';
import { randomUUID } from 'node:crypto';

const PORT = Number(process.env.AUTH_SHIM_PORT ?? 5436);
const JWT_SECRET = process.env.LOCAL_JWT_SECRET ?? 'local-dev-secret-change-me';
const SERVICE_KEY = process.env.LOCAL_SERVICE_KEY ?? '';

const ACCESS_TTL = 3600; // seconds

const client = new Client({
  host: '127.0.0.1', port: 5433, user: 'postgres', password: 'postgres', database: 'mediconnect',
});

function signAccessToken(userId: string, email: string, role: 'authenticated' | 'service_role' | 'anon' = 'authenticated') {
  return jwt.sign({ sub: userId, email, role, aud: 'authenticated' }, JWT_SECRET, { expiresIn: ACCESS_TTL });
}

function signRefreshToken(userId: string, email: string) {
  return jwt.sign({ sub: userId, email, type: 'refresh' }, JWT_SECRET, { expiresIn: 60 * 60 * 24 * 7 });
}

function anonKey() {
  return jwt.sign({ role: 'anon' }, JWT_SECRET, { noTimestamp: false, expiresIn: '100y' });
}
function serviceKeyToken() {
  return jwt.sign({ role: 'service_role' }, JWT_SECRET, { expiresIn: '100y' });
}

async function findUserById(id: string) {
  const { rows } = await client.query('select * from auth.users where id = $1', [id]);
  return rows[0] ?? null;
}
async function findUserByEmail(email: string) {
  const { rows } = await client.query('select * from auth.users where lower(email) = lower($1)', [email]);
  return rows[0] ?? null;
}

function publicUser(u: any) {
  return {
    id: u.id,
    email: u.email,
    email_confirmed_at: u.email_confirmed_at,
    created_at: u.created_at,
    updated_at: u.updated_at,
    user_metadata: u.raw_user_meta_data ?? {},
    app_metadata: u.raw_app_meta_data ?? {},
    aud: 'authenticated',
    role: 'authenticated',
  };
}

async function main() {
  await client.connect();
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    res.setHeader('access-control-allow-origin', '*');
    res.setHeader('access-control-allow-headers', '*');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  const isService = (req: express.Request) => {
    const auth = req.headers.authorization ?? '';
    const key = auth.startsWith('Bearer ') ? auth.slice(7) : (req.headers.apikey as string);
    if (!key) return false;
    try {
      const payload: any = jwt.verify(key, JWT_SECRET);
      return payload.role === 'service_role';
    } catch {
      return false;
    }
  };

  const accessTokenFrom = (req: express.Request) => {
    const auth = req.headers.authorization ?? '';
    return auth.startsWith('Bearer ') ? auth.slice(7) : '';
  };

  app.get('/auth/v1/health', (_req, res) => res.json({ name: 'local-gotrue-shim', version: '1.0.0' }));

  // ── Sign in ──
  app.post('/auth/v1/token', async (req, res) => {
    const grant = req.query.grant_type ?? 'password';
    try {
      if (grant === 'password') {
        const { email, password } = req.body ?? {};
        const user = email ? await findUserByEmail(email) : null;
        if (!user || !user.encrypted_password) {
          return res.status(400).json({ error: 'invalid_grant', error_description: 'Invalid login credentials' });
        }
        const ok = await bcrypt.compare(String(password ?? ''), user.encrypted_password);
        if (!ok) {
          return res.status(400).json({ error: 'invalid_grant', error_description: 'Invalid login credentials' });
        }
        const access = signAccessToken(user.id, user.email);
        const refresh = signRefreshToken(user.id, user.email);
        return res.json({
          access_token: access,
          token_type: 'bearer',
          expires_in: ACCESS_TTL,
          expires_at: Math.floor(Date.now() / 1000) + ACCESS_TTL,
          refresh_token: refresh,
          user: publicUser(user),
        });
      }
      if (grant === 'refresh_token') {
        const { refresh_token } = req.body ?? {};
        try {
          const payload: any = jwt.verify(refresh_token, JWT_SECRET);
          if (payload.type !== 'refresh') throw new Error('wrong type');
          const user = await findUserById(payload.sub);
          if (!user) throw new Error('no user');
          const access = signAccessToken(user.id, user.email);
          const newRefresh = signRefreshToken(user.id, user.email);
          return res.json({
            access_token: access,
            token_type: 'bearer',
            expires_in: ACCESS_TTL,
            expires_at: Math.floor(Date.now() / 1000) + ACCESS_TTL,
            refresh_token: newRefresh,
            user: publicUser(user),
          });
        } catch {
          return res.status(400).json({ error: 'invalid_grant', error_description: 'Invalid Refresh Token' });
        }
      }
      return res.status(400).json({ error: 'unsupported_grant_type' });
    } catch (err) {
      console.error('[auth-shim] token error', err);
      return res.status(500).json({ error: 'unexpected' });
    }
  });

  // ── Get user from JWT ──
  app.get('/auth/v1/user', async (req, res) => {
    const token = accessTokenFrom(req);
    try {
      const payload: any = jwt.verify(token, JWT_SECRET);
      const user = await findUserById(payload.sub);
      if (!user) return res.status(403).json({ message: 'Invalid token' });
      return res.json(publicUser(user));
    } catch {
      return res.status(401).json({ message: 'Invalid token' });
    }
  });

  // ── Admin: create user ──
  app.post('/auth/v1/admin/users', async (req, res) => {
    if (!isService(req)) return res.status(401).json({ message: 'Invalid service key' });
    const { email, password, email_confirm, user_metadata } = req.body ?? {};
    if (!email || !password) return res.status(400).json({ message: 'email and password are required' });
    try {
      const existing = await findUserByEmail(email);
      if (existing) {
        return res.status(422).json({ message: 'A user with this email address has already been registered' });
      }
      const hash = await bcrypt.hash(password, 10);
      const id = randomUUID();
      const { rows } = await client.query(
        `insert into auth.users (id, email, encrypted_password, email_confirmed_at, raw_user_meta_data, raw_app_meta_data)
         values ($1, $2, $3, $4, $5::jsonb, $6::jsonb) returning *`,
        [
          id,
          String(email).trim().toLowerCase(),
          hash,
          email_confirm === false ? null : new Date().toISOString(),
          JSON.stringify(user_metadata ?? {}),
          JSON.stringify({ provider: 'email', providers: ['email'] }),
        ],
      );
      return res.status(201).json(publicUser(rows[0]));
    } catch (err) {
      console.error('[auth-shim] create user error', err);
      return res.status(500).json({ message: 'unexpected' });
    }
  });

  // ── Admin: get user by id (auth-js calls this before deleteUser) ──
  app.get('/auth/v1/admin/users/:id', async (req, res) => {
    if (!isService(req)) return res.status(401).json({ message: 'Invalid service key' });
    const user = await findUserById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    return res.json(publicUser(user));
  });

  // ── Admin: delete user ──
  app.delete('/auth/v1/admin/users/:id', async (req, res) => {
    if (!isService(req)) return res.status(401).json({ message: 'Invalid service key' });
    await client.query('delete from auth.users where id = $1', [req.params.id]);
    res.json({});
  });

  // ── Admin: list users (supabase-js may call) ──
  app.get('/auth/v1/admin/users', async (req, res) => {
    if (!isService(req)) return res.status(401).json({ message: 'Invalid service key' });
    const { rows } = await client.query('select * from auth.users order by created_at desc limit 1000');
    res.json({ users: rows.map(publicUser), total: rows.length });
  });

  // ── Signup (anon) ──
  app.post('/auth/v1/signup', async (req, res) => {
    const { email, password, data: metadata } = req.body ?? {};
    const existing = await findUserByEmail(email);
    if (existing) return res.status(422).json({ msg: 'User already registered' });
    const hash = await bcrypt.hash(password ?? '', 10);
    const id = randomUUID();
    const { rows } = await client.query(
      `insert into auth.users (id, email, encrypted_password, email_confirmed_at, raw_user_meta_data)
       values ($1, $2, $3, now(), $4::jsonb) returning *`,
      [id, String(email).trim().toLowerCase(), hash, JSON.stringify(metadata ?? {})],
    );
    const user = rows[0];
    res.status(201).json({
      ...publicUser(user),
      access_token: signAccessToken(user.id, user.email),
      token_type: 'bearer',
      expires_in: ACCESS_TTL,
      refresh_token: signRefreshToken(user.id, user.email),
    });
  });

  // ── Recover ──
  app.post('/auth/v1/recover', async (req, res) => {
    // Local stub: log the request, always succeed (no mail server in local stack)
    console.log('[auth-shim] password recovery requested for', req.body?.email);
    res.json({});
  });

  app.post('/auth/v1/logout', (_req, res) => res.json({}));

  app.use((req, res) => res.status(404).json({ message: `auth-shim: no route ${req.method} ${req.path}` }));

  app.listen(PORT, '127.0.0.1', () => {
    console.log(`[auth-shim] GoTrue-compatible auth listening on http://127.0.0.1:${PORT}`);
    if (!SERVICE_KEY) {
      console.log('[auth-shim] generated keys:');
      console.log('  ANON_KEY:     ', anonKey());
      console.log('  SERVICE_KEY:  ', serviceKeyToken());
    }
  });
}

main().catch((err) => {
  console.error('[auth-shim] fatal:', err);
  process.exit(1);
});
