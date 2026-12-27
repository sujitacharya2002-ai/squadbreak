/**
 * Unified multiplayer backend URL resolver.
 *
 * - HTTP API (`/api/*`):
 *   - Uses explicit `VITE_API_URL` if set.
 *   - Otherwise uses same-origin `/api/*` (hits local `server.ts` on localhost/AI Studio/Render,
 *     and hits the zero-CORS Vercel rewrite proxy to `https://squadbreak.onrender.com/api/*` on Vercel).
 * - WebSocket (`/ws`):
 *   - Uses explicit `VITE_WS_URL` or `VITE_API_URL` if set.
 *   - Uses same-origin `/ws` on localhost, AI Studio / Cloud Run (`*.run.app`), and Render (`*.onrender.com`).
 *   - Defaults to `wss://squadbreak.onrender.com/ws` on static production hosts such as Vercel.
 */

export const DEFAULT_MULTIPLAYER_BACKEND_URL = 'https://squadbreak.onrender.com';

function stripTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

function normalizeConfiguredBase(raw: string): URL | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const isHttpsPage =
    typeof window !== 'undefined' && window.location.protocol === 'https:';
  const defaultHttpProto = isHttpsPage ? 'https:' : 'http:';

  let candidate = trimmed;
  if (/^wss?:\/\//i.test(candidate)) {
    candidate = candidate.replace(/^wss:/i, 'https:').replace(/^ws:/i, 'http:');
  } else if (/^\/\//.test(candidate)) {
    candidate = `${defaultHttpProto}${candidate}`;
  } else if (!/^https?:\/\//i.test(candidate)) {
    candidate = `${defaultHttpProto}//${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    parsed.pathname = parsed.pathname.replace(/\/ws\/?$/i, '');
    parsed.search = '';
    parsed.hash = '';
    return parsed;
  } catch {
    return null;
  }
}

function isSameOriginFullStackHost(): boolean {
  if (typeof window === 'undefined') return true;
  const host = window.location.hostname.toLowerCase();
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host.endsWith('.local') ||
    host.endsWith('.run.app') ||
    host.endsWith('.onrender.com')
  );
}

function getExplicitApiOriginUrl(): URL | null {
  const apiEnv = import.meta.env.VITE_API_URL?.trim();
  if (apiEnv) {
    return normalizeConfiguredBase(apiEnv);
  }
  return null;
}

function getConfiguredWsOriginUrl(): URL | null {
  const wsEnv = import.meta.env.VITE_WS_URL?.trim();
  const apiEnv = import.meta.env.VITE_API_URL?.trim();
  if (wsEnv) {
    const parsed = normalizeConfiguredBase(wsEnv);
    if (parsed) return parsed;
  }
  if (apiEnv) {
    const parsed = normalizeConfiguredBase(apiEnv);
    if (parsed) return parsed;
  }
  if (import.meta.env.PROD && !isSameOriginFullStackHost()) {
    return normalizeConfiguredBase(DEFAULT_MULTIPLAYER_BACKEND_URL);
  }
  return null;
}

export function isRemoteMultiplayerBackendConfigured(): boolean {
  return getConfiguredWsOriginUrl() !== null;
}

export function buildMultiplayerApiUrl(apiPath: string): string {
  const normalizedPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  const explicitApi = getExplicitApiOriginUrl();
  if (!explicitApi) {
    // Same-origin `/api/*` works on localhost, AI Studio, Render, and Vercel (via vercel.json proxy)
    return normalizedPath;
  }
  const basePath = stripTrailingSlash(explicitApi.pathname);
  return `${explicitApi.origin}${basePath}${normalizedPath}`;
}

export function resolveMultiplayerWsUrl(): string {
  const isHttpsPage =
    typeof window !== 'undefined' && window.location.protocol === 'https:';
  const pageWsProto = isHttpsPage ? 'wss:' : 'ws:';

  const parsed = getConfiguredWsOriginUrl();
  if (!parsed) {
    return `${pageWsProto}//${window.location.host}/ws`;
  }

  const wsProto =
    parsed.protocol === 'https:' || isHttpsPage ? 'wss:' : 'ws:';
  const basePath = stripTrailingSlash(parsed.pathname);
  return `${wsProto}//${parsed.host}${basePath}/ws`;
}

let warmedRemoteBackend = false;

/** Fire-and-forget warm-up ping so Render free-tier instances wake up before Create/Join Room. */
export function warmMultiplayerBackend(): void {
  if (warmedRemoteBackend || !isRemoteMultiplayerBackendConfigured()) return;
  warmedRemoteBackend = true;
  try {
    void fetch(buildMultiplayerApiUrl('/api/health'), {
      method: 'GET',
      cache: 'no-store',
    }).catch(() => {
      warmedRemoteBackend = false;
    });
  } catch {
    warmedRemoteBackend = false;
  }
}
