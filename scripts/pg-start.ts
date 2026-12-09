/**
 * Starts the local persistent PostgreSQL instance (embedded-postgres).
 * Data lives in .local-pg/ inside the workspace — it survives restarts.
 */
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

async function main() {
  const DATA_DIR = path.resolve('.local-pg');
  mkdirSync(path.dirname(DATA_DIR), { recursive: true });

  const isFresh = !existsSync(path.join(DATA_DIR, 'PG_VERSION'));

  const pg = new EmbeddedPostgres({
    database: 'mediconnect',
    user: 'postgres',
    password: 'postgres',
    port: 5433,
    dataDir: DATA_DIR,
    persistent: true,
    onLog: (msg: string) => console.log('[pg]', msg),
  });

  if (isFresh) {
    console.log('Initialising fresh database (first run)…');
    await pg.initialise();
    await pg.start();
    await pg.createDatabase('mediconnect');
  } else {
    console.log('Starting existing persistent database…');
    await pg.start();
  }

  console.log('PostgreSQL is up on port 5433 (db: mediconnect).');
  console.log('Keeping process alive. Press Ctrl+C to stop.');
  setInterval(() => {}, 1 << 30);
}

main().catch((err) => {
  console.error('Failed to start PostgreSQL:', err);
  process.exit(1);
});
