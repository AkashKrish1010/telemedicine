import { useAuthStore } from '@/store/auth';

const BASE = '/api';

type RequestOptions = {
  method?: string;
  body?: unknown;
  raw?: boolean;
  _retried?: boolean;
};

async function tryRefreshToken(): Promise<string | null> {
  const { refreshToken, user, setSession, clearSession } = useAuthStore.getState();
  if (!refreshToken || !user) return null;
  try {
    const res = await fetch(`${BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) {
      clearSession();
      return null;
    }
    const data = await res.json();
    if (data?.accessToken && data?.refreshToken) {
      setSession(user, data.accessToken, data.refreshToken);
      return data.accessToken as string;
    }
  } catch {
    // ignore network failure during refresh
  }
  return null;
}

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

  // Attempt one silent refresh if access token expired
  if (res.status === 401 && !opts._retried && !path.startsWith('/auth/')) {
    const freshToken = await tryRefreshToken();
    if (freshToken) {
      return request<T>(path, { ...opts, _retried: true });
    }
  }

  if (opts.raw) return res as unknown as T;

  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  if (!res.ok) {
    throw new Error(json?.error ?? `Request failed (${res.status})`);
  }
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
