import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

const CHUNK_RELOAD_KEY = 'sb_chunk_reload_ts_v1';
const CHUNK_RELOAD_COOLDOWN_MS = 15_000;

export function isDynamicImportError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error ?? '');
  return (
    msg.includes('Failed to fetch dynamically imported module') ||
    msg.includes('Importing a module script failed') ||
    msg.includes('error loading dynamically imported module') ||
    msg.includes('Loading chunk') ||
    msg.includes('Loading CSS chunk')
  );
}

export function clearChunkReloadGuard(): void {
  try {
    window.sessionStorage.removeItem(CHUNK_RELOAD_KEY);
  } catch {
    // Ignore restricted sessionStorage
  }
}

/**
 * React.lazy wrapper that recovers automatically if a dynamic module chunk fails
 * to fetch (for example after a dev-server restart or fresh deployment).
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  loader: () => Promise<{ default: T }>
): LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      return await loader();
    } catch (error) {
      if (isDynamicImportError(error) && typeof window !== 'undefined') {
        try {
          const lastReload = Number(window.sessionStorage.getItem(CHUNK_RELOAD_KEY) || '0');
          if (!Number.isFinite(lastReload) || Date.now() - lastReload > CHUNK_RELOAD_COOLDOWN_MS) {
            window.sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
            window.location.reload();
            return new Promise<{ default: T }>(() => {});
          }
        } catch {
          // Fall through when sessionStorage is unavailable
        }
      }
      throw error;
    }
  });
}
