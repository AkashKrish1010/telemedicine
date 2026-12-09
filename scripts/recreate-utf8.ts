/** Recreate the mediconnect database with UTF-8 encoding (Windows initdb defaults to WIN1252). */
import { Client } from 'pg';

async function main() {
  const c = new Client({ host: '127.0.0.1', port: 5433, user: 'postgres', password: 'postgres', database: 'postgres' });
  await c.connect();
  await c.query('DROP DATABASE IF EXISTS mediconnect_utf8');
  await c.query(`CREATE DATABASE mediconnect_utf8 ENCODING 'UTF8' LOCALE 'C' TEMPLATE template0`);
  await c.query('DROP DATABASE IF EXISTS mediconnect');
  await c.query('ALTER DATABASE mediconnect_utf8 RENAME TO mediconnect');
  const { rows } = await c.query('select datname, pg_encoding_to_char(encoding) as enc from pg_database where datname = \'mediconnect\'');
  console.log(rows);
  await c.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
