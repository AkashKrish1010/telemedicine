import { useAuthStore } from '@/store/auth';

const BASE = '/api';

type RequestOptions = {
  method?: string;
  body?: unknown;
  raw?: boolean; // return raw Response instead of parsed JSON
};

async function request<T = unknown>(path: string, opts: RequestOptions = {}): Promise<T> {
  const token = useAuthStore.getState().accessToken;
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${BASE}${path}`, {
    method: opts.method ?? 'GET',
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });

  if (opts.raw) return res as unknown as T;

  const json = await res.json();
  if (!res.ok) throw new Error(json?.error ?? `Request failed with status ${res.status}`);
  return json as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body: unknown) => request<T>(path, { method: 'POST', body }),
  put: <T>(path: string, body: unknown) => request<T>(path, { method: 'PUT', body }),
  del: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
  raw: (path: string, opts: RequestOptions = {}) =>
    request<Response>(path, { ...opts, raw: true }),
};
