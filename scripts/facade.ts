/**
 * Supabase-compatible facade on :5434
 *   /rest/v1/** → PostgREST (:5435, run separately with full DLL set)
 *   /auth/v1/** → auth-shim (:5436, spawned here)
 */
import 'dotenv/config';
import { spawn } from 'node:child_process';
import http from 'node:http';
import httpProxy from 'http-proxy';
import path from 'node:path';

const PGRST_PORT = Number(process.env.PGRST_PORT ?? 5435);
const AUTH_PORT = Number(process.env.AUTH_SHIM_PORT ?? 5436);
const FACADE_PORT = 5434;

async function main() {
  const shim = spawn(process.execPath, ['--import', 'tsx', path.resolve('scripts/auth-shim.ts')], {
    stdio: 'inherit',
    env: process.env,
  });
  shim.on('exit', (code) => {
    console.error('[facade] auth shim exited with', code);
    process.exit(1);
  });

  const waitFor = async (port: number, name: string, timeoutMs = 20000) => {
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
        console.log(`[facade] ${name} up on :${port}`);
        return;
      }
      await new Promise((r) => setTimeout(r, 300));
    }
    throw new Error(`${name} not reachable on :${port}`);
  };
  await waitFor(AUTH_PORT, 'auth-shim');

  const restProxy = httpProxy.createProxyServer({ target: `http://127.0.0.1:${PGRST_PORT}` });
  const authProxy = httpProxy.createProxyServer({ target: `http://127.0.0.1:${AUTH_PORT}` });

  const server = http.createServer((req, res) => {
    res.setHeader('access-control-allow-origin', '*');
    res.setHeader('access-control-allow-headers', '*');
    res.setHeader('access-control-allow-methods', 'GET,POST,PUT,DELETE,OPTIONS,PATCH');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }
    if (req.url?.startsWith('/rest/v1')) {
      req.url = req.url.replace(/^\/rest\/v1/, '');
      restProxy.web(req, res);
    } else if (req.url?.startsWith('/auth/v1')) {
      authProxy.web(req, res);
    } else {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ name: 'local-supabase-facade', version: '1.0' }));
    }
  });

  server.listen(FACADE_PORT, '127.0.0.1', () => {
    console.log(`[facade] SUPABASE_URL → http://127.0.0.1:${FACADE_PORT}`);
  });

  const shutdown = () => { shim.kill(); process.exit(0); };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[facade] fatal:', err);
  process.exit(1);
});
