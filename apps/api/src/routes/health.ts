import { Router } from 'express';
import { getSupabaseAdmin } from '../lib/supabase.js';

export const healthRouter = Router();

healthRouter.get('/health', async (_req, res) => {
  const result: Record<string, string> = { status: 'ok', service: 'telemed-api' };
  try {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('profiles').select('id').limit(1);
    result.database = error ? `error: ${error.message}` : 'connected';
  } catch (err) {
    result.database = err instanceof Error ? `error: ${err.message}` : 'error';
  }
  res.json(result);
});
