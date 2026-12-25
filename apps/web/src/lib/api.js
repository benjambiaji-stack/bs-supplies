const BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

let accessToken = null;
let onAuthLost = null;

export function setAccessToken(t) { accessToken = t; }
export function getAccessToken() { return accessToken; }
export function setOnAuthLost(fn) { onAuthLost = fn; }

let refreshPromise = null;

function doRefresh() {
  return fetch(`${BASE}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
  }).then(async (r) => {
    if (!r.ok) throw new Error('refresh failed');
    const body = await r.json();
    accessToken = body.data?.token ?? null;
    return accessToken;
  });
}

export function refreshAccessToken() {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      return await doRefresh();
    } catch (firstErr) {
      try {
        return await doRefresh();
      } catch (secondErr) {
        accessToken = null;
        throw secondErr;
      }
    }
  })();
  refreshPromise.finally(() => {
    setTimeout(() => { refreshPromise = null; }, 2000);
  });
  return refreshPromise;
}

export async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60000);

  try {
    let res = await fetch(`${BASE}${path}`, {
      credentials: 'include',
      cache: 'no-store',
      ...options,
      headers,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (res.status === 401 && !options._retry) {
      try {
        await refreshAccessToken();
        return api(path, { ...options, _retry: true });
      } catch {
        if (onAuthLost) onAuthLost();
        throw new Error('unauthorized');
      }
    }

    // 304 Not Modified is still a successful response — the browser serves
    // the cached body. Treat it as OK.
    if (!res.ok && res.status !== 304) {
      const body = await res.json().catch(() => ({}));
      throw Object.assign(new Error(body?.message || 'request failed'), { status: res.status, body });
    }

    if (res.status === 304) { const t = await res.text(); return t ? JSON.parse(t) : {}; }
    return res.json();
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') throw new Error('Server is waking up. Please try again.');
    throw err;
  }
}

