import axios from 'axios';

const rawOrigin = (import.meta.env.VITE_API_ORIGIN || '').trim().replace(/\/+$/, '');

export const API_ORIGIN = rawOrigin;
export const IS_REMOTE_BACKEND = Boolean(rawOrigin);
export const API_BASE_URL = rawOrigin ? `${rawOrigin}/api/v1` : '/api';
export const HEALTH_URL = rawOrigin ? `${rawOrigin}/api/health/` : '/api/health';

// Disable demonstration workspace and preview-only auth in production builds by default
export const DEMO_MODE_ENABLED =
  import.meta.env.VITE_ENABLE_DEMO_MODE === 'true' || !import.meta.env.PROD;

export const ACCESS_TOKEN_KEY = 'cp_access_token';
export const REFRESH_TOKEN_KEY = 'cp_refresh_token';

export function getAccessToken(): string | null {
  try {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthTokens(access: string, refresh?: string): void {
  try {
    localStorage.setItem(ACCESS_TOKEN_KEY, access);
    if (refresh) localStorage.setItem(REFRESH_TOKEN_KEY, refresh);
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}

export function clearAuthTokens(): void {
  try {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (!IS_REMOTE_BACKEND) return null;
  let refresh: string | null = null;
  try {
    refresh = localStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
  if (!refresh) return null;

  try {
    const res = await axios.post<{ access: string; refresh?: string }>(
      `${API_BASE_URL}/auth/token/refresh/`,
      { refresh },
      { timeout: 20000, headers: { 'Content-Type': 'application/json' } }
    );
    if (res.data?.access) {
      setAuthTokens(res.data.access, res.data.refresh);
      return res.data.access;
    }
    return null;
  } catch {
    clearAuthTokens();
    return null;
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error?.config as (Record<string, unknown> & { _retry?: boolean; url?: string; headers?: Record<string, string> }) | undefined;
    const status = error?.response?.status;
    const url = String(original?.url || '');
    const isAuthRoute =
      url.includes('/auth/token/') || url.includes('/auth/register/') || url.includes('/auth/token/refresh/');

    if (IS_REMOTE_BACKEND && status === 401 && original && !original._retry && !isAuthRoute) {
      original._retry = true;
      if (!refreshPromise) {
        refreshPromise = refreshAccessToken().finally(() => {
          refreshPromise = null;
        });
      }
      const nextToken = await refreshPromise;
      if (nextToken) {
        original.headers = original.headers || {};
        original.headers.Authorization = `Bearer ${nextToken}`;
        return api.request(original);
      }
    }
    return Promise.reject(error);
  }
);

export function getApiErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { error?: string; detail?: string; [key: string]: unknown } | undefined;
    if (typeof data?.error === 'string' && data.error) return data.error;
    if (typeof data?.detail === 'string' && data.detail) return data.detail;
    if (data && typeof data === 'object') {
      const firstVal = Object.values(data).find((v) => Array.isArray(v) && typeof v[0] === 'string');
      if (Array.isArray(firstVal) && typeof firstVal[0] === 'string') return firstVal[0];
    }
    if (err.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
    return err.message || 'Network error while reaching the server.';
  }
  if (err instanceof Error) return err.message;
  return 'Something went wrong. Please try again.';
}
