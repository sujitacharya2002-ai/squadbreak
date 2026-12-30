import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import './pages.css';
import './lobby.css';
import './formation.css';
import './ability.css';
import './tutorial.css';
import './trivia.css';
import './cricket.css';
import './squad.css';
import { startScreenScale } from './lib/screenScale';
import { clearChunkReloadGuard } from './utils/lazyWithRetry';

startScreenScale();

interface ErrorBoundaryState {
  error: Error | null;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('SquadBreak runtime error:', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-[calc(100*var(--sh))] w-full flex items-center justify-center bg-[#020B24] text-slate-100 p-6">
          <div className="max-w-md w-full rounded-2xl border border-red-400/35 bg-[#051438]/95 p-6 text-center shadow-2xl">
            <h1 className="text-xl font-bold text-white mb-2">SquadBreak Recovery</h1>
            <p className="text-sm text-slate-300 mb-4">
              Something interrupted the game screen. Reload to resume your session.
            </p>
            <p className="text-xs font-mono text-red-300/90 bg-black/30 rounded-lg p-3 mb-5 break-words text-left">
              {this.state.error.message || 'Unexpected rendering error'}
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  clearChunkReloadGuard();
                  window.location.reload();
                }}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold cursor-pointer"
              >
                Reload App
              </button>
              <button
                type="button"
                onClick={() => {
                  clearChunkReloadGuard();
                  try {
                    window.localStorage.removeItem('squadbreak_custom_database_v1');
                  } catch {
                    // Ignore storage restrictions
                  }
                  window.location.reload();
                }}
                className="px-4 py-2 rounded-lg border border-slate-500/50 hover:bg-slate-800 text-slate-200 text-sm font-semibold cursor-pointer"
              >
                Reset Cache & Reload
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  );
}

function initServiceWorkerHandling(): void {
  try {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    const sw = navigator.serviceWorker;
    if (!sw) return;

    // In development mode, unregister any stale production service workers and clear
    // their caches so they never serve outdated bundles over the live dev preview.
    if (import.meta.env.DEV) {
      const hadDevController = Boolean(sw.controller);
      sw.getRegistrations()
        .then(async (regs) => {
          const hadRegs = regs.length > 0;
          await Promise.all(regs.map((reg) => reg.unregister().catch(() => false)));
          if ('caches' in window) {
            const keys = await window.caches.keys().catch(() => []);
            await Promise.all(keys.map((k) => window.caches.delete(k).catch(() => false)));
          }
          if (hadDevController && hadRegs) {
            try {
              const reloadKey = 'sb_dev_sw_cleared_v1';
              if (!window.sessionStorage.getItem(reloadKey)) {
                window.sessionStorage.setItem(reloadKey, '1');
                window.location.reload();
              }
            } catch {
              // Ignore restricted sessionStorage
            }
          }
        })
        .catch(() => {});
      return;
    }

    const hadController = Boolean(sw.controller);
    let hasReloadedForUpdate = false;

    sw.addEventListener('controllerchange', () => {
      if (!hadController || hasReloadedForUpdate) return;
      hasReloadedForUpdate = true;
      window.location.reload();
    });

    const checkForSwUpdate = () => {
      try {
        sw.getRegistrations()
          .then((regs) => {
            regs.forEach((reg) => {
              reg.update().catch(() => {});
            });
          })
          .catch(() => {});
      } catch {
        // Ignore restricted iframe SW errors
      }
    };

    window.addEventListener('load', checkForSwUpdate);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        checkForSwUpdate();
      }
    });
  } catch {
    // Accessing navigator.serviceWorker throws SecurityError in restricted/third-party iframes
  }
}

initServiceWorkerHandling();

