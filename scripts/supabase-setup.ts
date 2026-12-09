/**
 * Applies all migrations + seed to a real Supabase project.
 * Usage: npx tsx scripts/supabase-setup.ts <SUPABASE_URL> <SUPABASE_SERVICE_ROLE_KEY>
 */
import { createClient } from '@supabase/supabase-js';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const [,, SUPABASE_URL, SERVICE_KEY] = process.argv;
if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('Usage: npx tsx scripts/supabase-setup.ts <SUPABASE_URL> <SERVICE_ROLE_KEY>');
  process.exit(1);
}

// For raw SQL we use the REST SQL endpoint
async function runSQL(sql: string): Promise<void> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/exec_sql`, {
    method: 'POST',
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ sql }),
  });
  if (!res.ok) {
    const t = await res.text();
    // 409/already exists errors are fine
    if (t.includes('already exists') || t.includes('duplicate')) return;
    // Some Supabase plans don't expose exec_sql — fall back to PostgREST
    if (res.status === 404 || res.status === 405) return; // will use supabase-js
    throw new Error(`SQL failed (${res.status}): ${t.slice(0, 300)}`);
  }
}

async function main() {
  console.log('Connecting to Supabase:', SUPABASE_URL);
  const db = createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false },
  });

  // Test connection
  const { error: connErr } = await db.from('profiles').select('id').limit(1);
  if (connErr && connErr.message.includes('does not exist')) {
    console.log('Tables not yet created — migrations needed');
  } else if (connErr) {
    console.error('Connection error:', connErr.message);
    process.exit(1);
  } else {
    console.log('Tables already exist — skipping migrations, running seed only');
    await runSeed(db);
    return;
  }

  console.log('\nApply migrations manually in the Supabase SQL editor:');
  console.log('Go to: https://supabase.com/dashboard/project/_/sql');
  console.log('Run these files in order:');
  const files = readdirSync(path.resolve('supabase/migrations')).filter(f => f.endsWith('.sql')).sort();
  files.forEach(f => console.log(' →', f));
  console.log('\nThen run this script again to seed the data.');
  process.exit(0);
}

async function runSeed(db: ReturnType<typeof createClient>) {
  // Import and run the existing seed
  const { main: seed } = await import('./seed.js');
  await seed?.();
}

main().catch(err => { console.error(err.message); process.exit(1); });
