/**
 * Local Supabase-compatible stack:
 *   - PostgREST (external exe) on :5435  (REST gateway to PostgreSQL)
 *   - auth-shim (in-process)      on :5436  (GoTrue-compatible auth)
 *   - reverse proxy                on :5434  (the "SUPABASE_URL" facade)
 * The proxy routes:
 *   /rest/v1/**  → PostgREST
 *   /auth/v1/**  → auth shim
 */
import 'dotenv/config';
import { spawn } from 'node:child_process';
import http from 'node:http';
import httpProxy from 'http-proxy';
import path from 'node:path';

const PGRST_PORT = Number(process.env.PGRST_PORT ?? 5435);
const AUTH_PORT = Number(process.env.AUTH_SHIM_PORT ?? 5436);
const FACADE_PORT = 5434;
const JWT_SECRET = process.env.LOCAL_JWT_SECRET!;

async function main() {
  // 1. Start auth shim (child process — keeps its own clean state)
  const shim = spawn(process.execPath, [
    '--import', 'tsx', path.resolve('scripts/auth-shim.ts'),
  ], { stdio: 'inherit', env: process.env });
  shim.on('exit', (code) => {
    console.error('[stack] auth shim exited with', code);
    process.exit(1);
  });

  // 2. Start PostgREST
  const postgrest = spawn(path.resolve('.local-bin/postgrest.exe'), [], {
    stdio: 'inherit',
    env: {
      ...process.env,
      PGRST_DB_URI: 'postgres://postgres:postgres@127.0.0.1:5433/mediconnect',
      PGRST_DB_SCHEMAS: 'public',
      PGRST_DB_ANON_ROLE: 'anon',
      PGRST_DB_MAX_ROWS: '1000',
      PGRST_JWT_SECRET: JWT_SECRET,
      PGRST_SERVER_PORT: String(PGRST_PORT),
      PGRST_SERVER_HOST: '127.0.0.1',
    },
  });
  postgrest.on('exit', (code) => {
    console.error('[stack] PostgREST exited with', code);
    process.exit(1);
  });

  // 3. Wait for both to be reachable
  const waitFor = async (port: number, name: string, timeoutMs = 30000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const ok = await new Promise<boolean>((resolve) => {
        const req = http.get({ host: '127.0.0.1', port, path: '/' }, (res) => {
          res.resume();
          resolve(true);
        });
        req.on('error', () => resolve(false));
        req.setTimeout(1000, () => { req.destroy(); resolve(false); });
      });
      if (ok) {
        console.log(`[stack] ${name} is up on :${port}`);
        return;
      }
      await new Promise((r) => setTimeout(r, 300));
    }
    throw new Error(`${name} did not start on :${port}`);
  };

  await waitFor(AUTH_PORT, 'auth-shim');
  // PostgREST returns 404 on /; that still proves it is listening (any response counts)
  await waitFor(PGRST_PORT, 'PostgREST');

  // 4. Facade proxy
  const restProxy = httpProxy.createProxyServer({ target: `http://127.0.0.1:${PGRST_PORT}` });
  const authProxy = httpProxy.createProxyServer({ target: `http://127.0.0.1:${AUTH_PORT}` });

  const server = http.createServer((req, res) => {
    res.setHeader('access-control-allow-origin', '*');
    res.setHeader('access-control-allow-headers', '*');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }
    if (req.url?.startsWith('/rest/v1')) {
      // strip /rest prefix? PostgREST expects table paths at root
      req.url = req.url.replace(/^\/rest\/v1/, '');
      restProxy.web(req, res);
    } else if (req.url?.startsWith('/auth/v1')) {
      authProxy.web(req, res);
    } else if (req.url === '/' || req.url.startsWith('/rest')) {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ name: 'local-supabase-facade', version: '1.0' }));
    } else {
      res.writeHead(404);
      res.end();
    }
  });

  restProxy.on('error', (_err, _req, res) => (res as http.ServerResponse).writeHead?.(502) as never);
  authProxy.on('error', (_err, _req, res) => (res as http.ServerResponse).writeHead?.(502) as never);

  server.listen(FACADE_PORT, '127.0.0.1', () => {
    console.log(`[stack] Supabase-compatible facade: http://127.0.0.1:${FACADE_PORT}`);
    console.log('[stack] Point SUPABASE_URL at this address. All components running.');
  });

  const shutdown = () => {
    console.log('[stack] shutting down…');
    postgrest.kill();
    shim.kill();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[stack] fatal:', err);
  process.exit(1);
});
