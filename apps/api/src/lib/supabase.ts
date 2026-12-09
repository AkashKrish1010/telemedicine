import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { localDb, ensureSeeded } from './localdb.js';

export function isLocalMode(): boolean {
  const url = process.env.SUPABASE_URL ?? '';
  return !url.startsWith('https://') || url.includes('placeholder') || !url.includes('supabase.co');
}

let _client: SupabaseClient | null = null;

export function getSupabaseAdmin(): any {
  if (isLocalMode()) {
    ensureSeeded().catch(() => {});
    return localDb;
  }
  if (!_client) {
    const url = process.env.SUPABASE_URL!;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    _client = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  }
  return _client;
}

export const supabaseUrl = () => process.env.SUPABASE_URL ?? 'http://localhost:5434';
export const supabaseAnonKey = () => process.env.SUPABASE_ANON_KEY ?? 'local-anon-key';
