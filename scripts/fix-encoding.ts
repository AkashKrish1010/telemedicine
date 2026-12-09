import { Client } from 'pg';

async function main() {
  const c = new Client({ host: '127.0.0.1', port: 5433, user: 'postgres', password: 'postgres', database: 'mediconnect' });
  await c.connect();
  await c.query(`ALTER DATABASE mediconnect SET client_encoding = 'UTF8'`);
  const r = await c.query('show server_encoding');
  console.log('server encoding:', r.rows[0].server_encoding);
  await c.end();
}
main();
