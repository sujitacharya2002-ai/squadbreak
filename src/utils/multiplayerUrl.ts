/**
 * Unified multiplayer backend URL resolver.
 *
 * Priority:
 * 1. Explicit `VITE_API_URL` / `VITE_WS_URL` environment variables.
 * 2. Same-origin (`window.location.host`) when running locally (`localhost` / `127.0.0.1`),
 *    on AI Studio / Cloud Run (`*.run.app`), or directly on Render (`*.onrender.com`).
 * 3. Default Render multiplayer server (`https://squadbreak.onrender.com` /
 *    `wss://squadbreak.onrender.com/ws`) when served from a static host such as Vercel.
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
    // Strip a trailing `/ws` path if the user passed a full WebSocket endpoint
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

function getConfiguredOriginUrl(): URL | null {
  const apiEnv = import.meta.env.VITE_API_URL?.trim();
  const wsEnv = import.meta.env.VITE_WS_URL?.trim();
  if (apiEnv) {
    const parsed = normalizeConfiguredBase(apiEnv);
    if (parsed) return parsed;
  }
  if (wsEnv) {
    const parsed = normalizeConfiguredBase(wsEnv);
    if (parsed) return parsed;
  }
  // Static production hosts (e.g. Vercel) cannot run persistent WebSockets, so route to Render
  if (import.meta.env.PROD && !isSameOriginFullStackHost()) {
    return normalizeConfiguredBase(DEFAULT_MULTIPLAYER_BACKEND_URL);
  }
  return null;
}

export function isRemoteMultiplayerBackendConfigured(): boolean {
  return getConfiguredOriginUrl() !== null;
}

export function buildMultiplayerApiUrl(apiPath: string): string {
  const normalizedPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  const base = getConfiguredOriginUrl();
  if (!base) {
    return normalizedPath;
  }
  const basePath = stripTrailingSlash(base.pathname);
  return `${base.origin}${basePath}${normalizedPath}`;
}

export function resolveMultiplayerWsUrl(): string {
  const wsEnv = import.meta.env.VITE_WS_URL?.trim();
  const apiEnv = import.meta.env.VITE_API_URL?.trim();
  const isHttpsPage =
    typeof window !== 'undefined' && window.location.protocol === 'https:';
  const pageWsProto = isHttpsPage ? 'wss:' : 'ws:';

  const explicit = wsEnv || apiEnv;
  const parsed = explicit ? normalizeConfiguredBase(explicit) : getConfiguredOriginUrl();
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
      mode: 'cors',
      cache: 'no-store',
    }).catch(() => {
      // Allow retry if initial warm-up failed while waking
      warmedRemoteBackend = false;
    });
  } catch {
    warmedRemoteBackend = false;
  }
}
