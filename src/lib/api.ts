import axios from 'axios';

const rawOrigin = (import.meta.env.VITE_API_ORIGIN || '').trim().replace(/\/+$/, '');

export const API_ORIGIN = rawOrigin;
export const API_BASE_URL = rawOrigin ? `${rawOrigin}/api/v1` : '/api';
export const HEALTH_URL = rawOrigin ? `${rawOrigin}/api/health/` : '/api/health';

// Disable demonstration workspace and preview-only auth in production builds by default
export const DEMO_MODE_ENABLED =
  import.meta.env.VITE_ENABLE_DEMO_MODE === 'true' || !import.meta.env.PROD;

export const ACCESS_TOKEN_KEY = 'cp_access_token';
export const REFRESH_TOKEN_KEY = 'cp_refresh_token';

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  try {
    const token = localStorage.getItem(ACCESS_TOKEN_KEY);
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return config;
});

export function getApiErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { error?: string; detail?: string } | undefined;
    if (data?.error) return data.error;
    if (data?.detail) return data.detail;
    if (err.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
    return err.message || 'Network error while reaching the server.';
  }
  if (err instanceof Error) return err.message;
  return 'Something went wrong. Please try again.';
}
