/**
 * Automated Vercel deployment script.
 * Usage: npx tsx scripts/vercel-deploy.ts <VERCEL_TOKEN> <SUPABASE_URL> <SUPABASE_ANON_KEY> <SUPABASE_SERVICE_ROLE_KEY>
 */
import 'dotenv/config';

const [,, VERCEL_TOKEN, SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY] = process.argv;

if (!VERCEL_TOKEN) {
  console.error('Usage: npx tsx scripts/vercel-deploy.ts <VERCEL_TOKEN> <SUPABASE_URL> <SUPABASE_ANON_KEY> <SUPABASE_SERVICE_ROLE_KEY>');
  process.exit(1);
}

const BASE = 'https://api.vercel.com';
const headers = {
  Authorization: `Bearer ${VERCEL_TOKEN}`,
  'Content-Type': 'application/json',
};

async function api(method: string, path: string, body?: unknown) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status}: ${text.slice(0, 300)}`);
  return JSON.parse(text);
}

async function main() {
  // 1. Get Vercel team/user info
  const me = await api('GET', '/v2/user');
  console.log('Logged in as:', me.user?.username ?? me.user?.email);
  const teamId = me.user?.defaultTeamId ?? null;

  // 2. Create the Vercel project linked to the GitHub repo
  console.log('Creating Vercel project…');
  let project: any;
  try {
    project = await api('POST', `/v10/projects${teamId ? `?teamId=${teamId}` : ''}`, {
      name: 'telemedicine-ehr',
      framework: null,
      buildCommand: 'npm run vercel-build',
      outputDirectory: 'apps/web/dist',
      installCommand: 'npm install',
      gitRepository: {
        type: 'github',
        repo: 'Kavin200528/telemedicine-ehr',
      },
    });
    console.log('Project created:', project.name);
  } catch (err: any) {
    if (err.message.includes('already exists') || err.message.includes('409')) {
      console.log('Project already exists, fetching…');
      const list = await api('GET', `/v9/projects${teamId ? `?teamId=${teamId}` : ''}`);
      project = list.projects.find((p: any) => p.name === 'telemedicine-ehr');
      if (!project) throw new Error('Could not find existing project');
    } else throw err;
  }

  const pid = project.id;

  // 3. Set environment variables
  console.log('Setting environment variables…');
  const envVars = [
    { key: 'SUPABASE_URL',              value: SUPABASE_URL || 'https://placeholder.supabase.co', target: ['production','preview','development'] },
    { key: 'SUPABASE_ANON_KEY',         value: SUPABASE_ANON_KEY || 'placeholder-anon-key',      target: ['production','preview','development'] },
    { key: 'SUPABASE_SERVICE_ROLE_KEY', value: SUPABASE_SERVICE_ROLE_KEY || 'placeholder-svc',   target: ['production','preview','development'] },
    { key: 'CORS_ORIGIN',               value: 'https://telemedicine-ehr.vercel.app',             target: ['production','preview','development'] },
    { key: 'APP_URL',                   value: 'https://telemedicine-ehr.vercel.app',             target: ['production','preview','development'] },
    { key: 'NODE_ENV',                  value: 'production',                                       target: ['production'] },
  ];
  for (const env of envVars) {
    try {
      await api('POST', `/v10/projects/${pid}/env${teamId ? `?teamId=${teamId}` : ''}`, {
        key: env.key,
        value: env.value,
        type: 'plain',
        target: env.target,
      });
      console.log(' ✓', env.key);
    } catch (e: any) {
      if (e.message.includes('already exists') || e.message.includes('400')) {
        console.log(' ~ already set:', env.key);
      } else console.error(' ✗', env.key, e.message.slice(0, 100));
    }
  }

  // 4. Trigger a deployment
  console.log('Triggering deployment…');
  const deploy = await api('POST', `/v13/deployments${teamId ? `?teamId=${teamId}` : ''}`, {
    name: 'telemedicine-ehr',
    gitSource: {
      type: 'github',
      repoId: project.link?.repoId,
      ref: 'main',
    },
    projectId: pid,
    target: 'production',
  });

  console.log('Deployment URL:', `https://${deploy.url}`);
  console.log('Status:', deploy.readyState ?? deploy.status);

  // 5. Try to rename the domain
  console.log('\nRenaming project to get telemedicine-ehr.vercel.app…');
  try {
    await api('PATCH', `/v9/projects/${pid}${teamId ? `?teamId=${teamId}` : ''}`, {
      name: 'telemedicine-ehr',
    });
    console.log('Project name confirmed as: telemedicine-ehr');
    console.log('Your permanent URL: https://telemedicine-ehr.vercel.app');
  } catch (e: any) {
    console.log('Name already set or needs manual rename in Vercel dashboard');
  }

  console.log('\n✅ Done! Deployment triggered.');
  console.log('Watch build progress at: https://vercel.com/dashboard');
}

main().catch((err) => {
  console.error('Deploy failed:', err.message);
  process.exit(1);
});
