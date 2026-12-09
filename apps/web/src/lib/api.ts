import { useAuthStore } from '@/store/auth';
import { handleMockRequest } from '@/lib/mockApi';

const BASE = '/api';

type RequestOptions = {
  method?: string;
  body?: unknown;
  raw?: boolean;
  _retried?: boolean;
};

async function tryRefreshToken(): Promise<string | null> {
  const { refreshToken, user, setSession, clearSession } = useAuthStore.getState();
  if (!refreshToken || !user || refreshToken.startsWith('mock_')) return null;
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
  const method = opts.method ?? 'GET';

  // If signed in via client-side mock session, serve from local mock store directly
  if (token?.startsWith('mock_') && !opts.raw) {
    return handleMockRequest<T>(path, method, opts.body);
  }

  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';

  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    if (!opts.raw) return handleMockRequest<T>(path, method, opts.body);
    throw new Error('Network error');
  }

  // Attempt one silent refresh if real access token expired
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
    // Backend unavailable (e.g. SPA HTML fallback or empty 404) -> use mock store
    return handleMockRequest<T>(path, method, opts.body);
  }

  // If route not found (API not deployed), fall back seamlessly to mock store
  if (res.status === 404 && !json?.error?.includes('not found')) {
    return handleMockRequest<T>(path, method, opts.body);
  }
  if (res.status === 404 && json?.error === 'API route not found') {
    return handleMockRequest<T>(path, method, opts.body);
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
