/**
 * Bundles apps/api/src/index.ts into a single ESM file at apps/api/dist/index.js
 * that Vercel can import as a serverless function.
 */
import { build } from 'esbuild';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

await build({
  entryPoints: [resolve(root, 'apps/api/src/index.ts')],
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  outfile: resolve(root, 'apps/api/dist/index.js'),
  // These packages must remain as runtime deps in node_modules (not bundled)
  external: [
    '@supabase/supabase-js',
    'stripe',
    'pdfmake',
    'express',
    'cors',
    'dotenv',
    'zod',
    'bcryptjs',
    'jsonwebtoken',
  ],
  define: { 'process.env.VERCEL': '"1"' },
  alias: {
    '@telemed/schemas': resolve(root, 'packages/schemas/src/index.ts'),
  },
});

console.log('API bundle written to apps/api/dist/index.js');
