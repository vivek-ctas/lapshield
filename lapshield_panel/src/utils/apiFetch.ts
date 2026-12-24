import { API_BASE_URL } from './api';

const ACCESS_TOKEN_KEY = 'ls_panel_access_token';
const REFRESH_TOKEN_KEY = 'ls_panel_refresh_token';

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setTokens(access: string, refresh: string): void {
  localStorage.setItem(ACCESS_TOKEN_KEY, access);
  localStorage.setItem(REFRESH_TOKEN_KEY, refresh);
}

export function clearTokens(): void {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

export class ApiClientError extends Error {
  status: number;
  details?: Record<string, string>;

  constructor(message: string, status: number, details?: Record<string, string>) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.details = details;
  }
}

let refreshPromise: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;

  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh-tokens`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (!res.ok) {
        clearTokens();
        return false;
      }
      const json = await res.json();
      const tokens = json?.data?.tokens || json?.tokens;
      const access = tokens?.access_token || tokens?.access?.token;
      const refresh = tokens?.refresh_token || tokens?.refresh?.token;
      if (access && refresh) {
        setTokens(access, refresh);
        return true;
      }
      clearTokens();
      return false;
    } catch {
      clearTokens();
      return false;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit & { skipAuth?: boolean } = {},
): Promise<T> {
  const { skipAuth, headers: customHeaders, body, ...rest } = options;
  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;

  const buildHeaders = (): HeadersInit => {
    const h: Record<string, string> = {};
    if (!(body instanceof FormData)) {
      h['Content-Type'] = 'application/json';
    }
    const token = getAccessToken();
    if (!skipAuth && token) {
      h.Authorization = `Bearer ${token}`;
    }
    return { ...h, ...(customHeaders as Record<string, string> | undefined) };
  };

  let res = await fetch(url, {
    ...rest,
    body,
    headers: buildHeaders(),
  });

  if (res.status === 401 && !skipAuth) {
    const refreshed = await refreshSession();
    if (refreshed) {
      // Refresh rotates the refresh token; keep request bodies like /auth/logout in sync.
      let retryBody = body;
      if (typeof body === 'string') {
        try {
          const parsed = JSON.parse(body) as Record<string, unknown>;
          if ('refresh_token' in parsed) {
            const latestRefresh = getRefreshToken();
            if (latestRefresh) {
              parsed.refresh_token = latestRefresh;
              retryBody = JSON.stringify(parsed);
            }
          }
        } catch {
          // Non-JSON body — send as-is.
        }
      }
      res = await fetch(url, {
        ...rest,
        body: retryBody,
        headers: buildHeaders(),
      });
    } else {
      window.dispatchEvent(new CustomEvent('lapshield:unauthorized'));
    }
  }

  const text = await res.text();
  const data = text ? JSON.parse(text) : {};

  if (!res.ok) {
    throw new ApiClientError(
      data?.message || `Request failed (${res.status})`,
      res.status,
      data?.details,
    );
  }

  return data as T;
}
