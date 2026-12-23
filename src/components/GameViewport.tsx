import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ArrowLeft, RotateCw, Search, Smartphone } from 'lucide-react';

export const GAME_CANVAS_WIDTH = 1920;
export const GAME_CANVAS_HEIGHT = 1080;

const DEFAULT_STADIUM_BACKDROP = '/assets/aistudio/image_c83a11fa.png';

export interface GameCanvasContextValue {
  inGameCanvas: boolean;
  scale: number;
  availableWidth: number;
  availableHeight: number;
  isPortrait: boolean;
  isCompactScale: boolean;
  inspectMode: boolean;
  setInspectMode: (next: boolean) => void;
  toggleInspectMode: () => void;
  portalContainer: HTMLElement | null;
}

const DEFAULT_CONTEXT_VALUE: GameCanvasContextValue = {
  inGameCanvas: false,
  scale: 1,
  availableWidth: GAME_CANVAS_WIDTH,
  availableHeight: GAME_CANVAS_HEIGHT,
  isPortrait: false,
  isCompactScale: false,
  inspectMode: false,
  setInspectMode: () => {},
  toggleInspectMode: () => {},
  portalContainer: null,
};

const GameCanvasContext = createContext<GameCanvasContextValue>(DEFAULT_CONTEXT_VALUE);

// Module-level active portal registry so global modals (Settings, Profile, Rulebook, PlayerInfoPopup)
// automatically render inside the scaled 1920x1080 game canvas whenever an arena is active.
let activeCanvasPortalEl: HTMLElement | null = null;
const portalListeners = new Set<(el: HTMLElement | null) => void>();

function publishActiveCanvasPortal(el: HTMLElement | null) {
  activeCanvasPortalEl = el;
  portalListeners.forEach((listener) => listener(el));
}

export function getActiveGameCanvasPortal(): HTMLElement | null {
  return activeCanvasPortalEl;
}

export function useGameCanvasPortalTarget(): HTMLElement | null {
  const ctx = useContext(GameCanvasContext);
  const [registeredEl, setRegisteredEl] = useState<HTMLElement | null>(
    () => activeCanvasPortalEl
  );

  useEffect(() => {
    setRegisteredEl(activeCanvasPortalEl);
    const handler = (el: HTMLElement | null) => setRegisteredEl(el);
    portalListeners.add(handler);
    return () => {
      portalListeners.delete(handler);
    };
  }, []);

  if (ctx.portalContainer) return ctx.portalContainer;
  if (registeredEl) return registeredEl;
  return typeof document !== 'undefined' ? document.body : null;
}

export function useGameCanvas(): GameCanvasContextValue {
  return useContext(GameCanvasContext);
}

/**
 * Optional compact-scale Card Inspection Toggle for small landscape screens (phones/tablets).
 * Only renders when the 1920x1080 canvas is scaled down (scale < 0.8) so desktop visuals remain 100% untouched.
 */
export const CanvasInspectToggleButton: React.FC<{ tone?: 'dark' | 'stadium' }> = ({
  tone = 'dark',
}) => {
  const { inGameCanvas, isCompactScale, inspectMode, toggleInspectMode } = useGameCanvas();
  if (!inGameCanvas || !isCompactScale) return null;

  return (
    <button
      type="button"
      onClick={toggleInspectMode}
      title={
        inspectMode
          ? 'Inspect Mode ON: tap any card to open enlarged card details'
          : 'Inspect Mode: tap any card to view enlarged details'
      }
      aria-pressed={inspectMode}
      className={`inline-flex items-center justify-center gap-1.5 h-8 px-3.5 rounded-full border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
        inspectMode
          ? 'border-amber-300 bg-amber-400 text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.45)]'
          : tone === 'stadium'
          ? 'border-[#3B82F6]/70 bg-[#0A225A]/90 text-white hover:bg-[#12337E] shadow-[0_2px_10px_rgba(4,12,40,0.45)]'
          : 'border-sky-300/60 bg-sky-950/75 text-sky-200 hover:bg-sky-900/80'
      }`}
    >
      <Search className="w-3.5 h-3.5 shrink-0" />
      <span>{inspectMode ? 'Inspect ON' : 'Inspect'}</span>
    </button>
  );
};

interface GameViewportProps {
  backdropImage?: string;
  backdropClass?: string;
  themeMode?: 'dark' | 'stadium';
  responsive?: boolean;
  onExitToMenu?: () => void;
  exitLabel?: string;
  children: React.ReactNode;
}

/**
 * Centralized Landscape Video Game Viewport.
 * - Default mode: 1920x1080 (16:9) proportional canvas scaling for legacy arenas.
 * - Responsive mode (`responsive={true}`): genuine full-viewport 100% x 100dvh layout
 *   using actual viewport dimensions (no CSS transform scaling), with full safe-area
 *   insets, Rotate-to-Landscape portrait gate, and viewport-scoped modal portal root.
 */
export const GameViewport: React.FC<GameViewportProps> = ({
  backdropImage = DEFAULT_STADIUM_BACKDROP,
  backdropClass = 'bg-[#020B24]',
  themeMode = 'dark',
  responsive = false,
  onExitToMenu,
  exitLabel = 'Back',
  children,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [portalContainer, setPortalContainer] = useState<HTMLDivElement | null>(null);
  const [inspectMode, setInspectMode] = useState<boolean>(false);

  const [metrics, setMetrics] = useState<{
    availableWidth: number;
    availableHeight: number;
    isPortrait: boolean;
  }>(() => {
    if (typeof window === 'undefined') {
      return {
        availableWidth: GAME_CANVAS_WIDTH,
        availableHeight: GAME_CANVAS_HEIGHT,
        isPortrait: false,
      };
    }
    const vv = window.visualViewport;
    const w = Math.max(1, Math.floor(vv?.width || window.innerWidth));
    const h = Math.max(1, Math.floor(vv?.height || window.innerHeight));
    return {
      availableWidth: w,
      availableHeight: h,
      isPortrait: h > w,
    };
  });

  const measureAvailableStage = useCallback(() => {
    if (typeof window === 'undefined') return;
    const vv = window.visualViewport;
    const vpW = Math.max(1, vv?.width || window.innerWidth);
    const vpH = Math.max(1, vv?.height || window.innerHeight);

    const stageEl = stageRef.current;
    let availW = vpW;
    let availH = vpH;

    if (stageEl) {
      const style = window.getComputedStyle(stageEl);
      const padL = parseFloat(style.paddingLeft) || 0;
      const padR = parseFloat(style.paddingRight) || 0;
      const padT = parseFloat(style.paddingTop) || 0;
      const padB = parseFloat(style.paddingBottom) || 0;
      // Use clientWidth/clientHeight (viewport-exact) minus safe-area padding
      const rect = stageEl.getBoundingClientRect();
      const stageW = Math.min(rect.width, vpW);
      const stageH = Math.min(rect.height, vpH);
      availW = Math.max(1, stageW - padL - padR);
      availH = Math.max(1, stageH - padT - padB);
    }

    const nextW = Math.max(1, Math.floor(availW));
    const nextH = Math.max(1, Math.floor(availH));
    const nextPortrait = vpH > vpW;

    setMetrics((prev) =>
      prev.availableWidth === nextW &&
      prev.availableHeight === nextH &&
      prev.isPortrait === nextPortrait
        ? prev
        : {
            availableWidth: nextW,
            availableHeight: nextH,
            isPortrait: nextPortrait,
          }
    );
  }, []);

  useLayoutEffect(() => {
    measureAvailableStage();
  }, [measureAvailableStage]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId: number | null = null;

    const scheduleMeasure = () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        measureAvailableStage();
      });
    };

    const stageEl = stageRef.current;
    let ro: ResizeObserver | null = null;
    if (stageEl && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(scheduleMeasure);
      ro.observe(stageEl);
    }

    // Secondary delayed pass after mobile orientation or browser fullscreen animation settles
    const onViewportTransitionSettled = () => {
      scheduleMeasure();
      window.setTimeout(scheduleMeasure, 160);
      window.setTimeout(scheduleMeasure, 380);
    };

    const vv = window.visualViewport;
    window.addEventListener('resize', scheduleMeasure, { passive: true });
    window.addEventListener('orientationchange', onViewportTransitionSettled, { passive: true });
    document.addEventListener('fullscreenchange', onViewportTransitionSettled);
    document.addEventListener('webkitfullscreenchange', onViewportTransitionSettled as EventListener);
    document.addEventListener('mozfullscreenchange', onViewportTransitionSettled as EventListener);
    document.addEventListener('MSFullscreenChange', onViewportTransitionSettled as EventListener);
    if (vv) {
      vv.addEventListener('resize', scheduleMeasure, { passive: true });
      vv.addEventListener('scroll', scheduleMeasure, { passive: true });
    }

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('orientationchange', onViewportTransitionSettled);
      document.removeEventListener('fullscreenchange', onViewportTransitionSettled);
      document.removeEventListener('webkitfullscreenchange', onViewportTransitionSettled as EventListener);
      document.removeEventListener('mozfullscreenchange', onViewportTransitionSettled as EventListener);
      document.removeEventListener('MSFullscreenChange', onViewportTransitionSettled as EventListener);
      if (vv) {
        vv.removeEventListener('resize', scheduleMeasure);
        vv.removeEventListener('scroll', scheduleMeasure);
      }
    };
  }, [measureAvailableStage]);

  // Publish portal target while mounted
  useEffect(() => {
    publishActiveCanvasPortal(portalContainer);
    return () => {
      if (activeCanvasPortalEl === portalContainer) {
        publishActiveCanvasPortal(null);
      }
    };
  }, [portalContainer]);

  // Reference 1920x1080 uniform proportional scale (only used when responsive=false)
  const scale = useMemo(() => {
    if (responsive) return 1;
    const raw = Math.min(
      metrics.availableWidth / GAME_CANVAS_WIDTH,
      metrics.availableHeight / GAME_CANVAS_HEIGHT
    );
    return Math.max(0.15, raw);
  }, [responsive, metrics.availableWidth, metrics.availableHeight]);

  const isCompactScale = responsive
    ? metrics.availableWidth < 1100 || metrics.availableHeight < 620
    : scale < 0.68;

  // Reset inspect mode automatically if resized up to laptop/desktop scale
  useEffect(() => {
    if (!isCompactScale && inspectMode) {
      setInspectMode(false);
    }
  }, [isCompactScale, inspectMode]);

  const toggleInspectMode = useCallback(() => {
    setInspectMode((prev) => !prev);
  }, []);

  const contextValue = useMemo<GameCanvasContextValue>(
    () => ({
      inGameCanvas: true,
      scale,
      availableWidth: metrics.availableWidth,
      availableHeight: metrics.availableHeight,
      isPortrait: metrics.isPortrait,
      isCompactScale,
      inspectMode,
      setInspectMode,
      toggleInspectMode,
      portalContainer,
    }),
    [
      scale,
      metrics.availableWidth,
      metrics.availableHeight,
      metrics.isPortrait,
      isCompactScale,
      inspectMode,
      toggleInspectMode,
      portalContainer,
    ]
  );

  const scaledW = Math.floor(GAME_CANVAS_WIDTH * scale);
  const scaledH = Math.floor(GAME_CANVAS_HEIGHT * scale);

  return (
    <GameCanvasContext.Provider value={contextValue}>
      <div
        className={`sb-game-viewport ${themeMode === 'stadium' ? 'bg-[#040E29]' : backdropClass}`}
        data-game-scale={scale.toFixed(4)}
        data-responsive-viewport={responsive ? 'true' : 'false'}
      >
        {/* Full-Bleed Arena Background Filling Any Letterbox / Pillarbox Space */}
        {themeMode === 'stadium' ? (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-[#030A22]">
            {backdropImage && (
              <img
                src={backdropImage}
                alt=""
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center opacity-90 brightness-[0.86] saturate-110 scale-[1.02]"
              />
            )}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(3,10,30,0.22)_0%,rgba(2,8,24,0.62)_100%)]" />
          </div>
        ) : (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-[#030A22]">
            {backdropImage && (
              <img
                src={backdropImage}
                alt=""
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center opacity-85 brightness-[0.82] saturate-110 scale-[1.02]"
              />
            )}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(3,10,30,0.25)_0%,rgba(2,8,24,0.68)_100%)]" />
          </div>
        )}

        {/* Safe-Area Padded Stage */}
        <div ref={stageRef} className="sb-game-viewport-stage">
          {responsive ? (
            <div
              className={`relative w-full h-full flex flex-col min-w-0 min-h-0 overflow-hidden ${
                metrics.isPortrait ? 'invisible pointer-events-none' : ''
              }`}
            >
              {children}

              {/* Viewport-Scoped Portal Target for Overlays, Popups & Modals */}
              <div ref={setPortalContainer} className="sb-game-canvas-portals" />
            </div>
          ) : (
            /* Exact Scaled Outer Bounding Box (Centered Horizontally & Vertically) */
            <div
              className={`sb-game-canvas-frame ${metrics.isPortrait ? 'invisible pointer-events-none' : ''}`}
              style={{
                width: `${scaledW}px`,
                height: `${scaledH}px`,
              }}
            >
              {/* Fixed 1920x1080 Reference Virtual Game Canvas */}
              <div
                className="sb-game-canvas"
                style={{
                  transform: `scale(${scale})`,
                }}
              >
                {children}

                {/* Scoped Portal Target for Overlays, Popups & Modals Inside the Scaled 1920x1080 Canvas */}
                <div ref={setPortalContainer} className="sb-game-canvas-portals" />
              </div>
            </div>
          )}
        </div>

        {/* Portrait Device Gate: Rotate-to-Landscape Message (Preserves Active Match State Underneath) */}
        {metrics.isPortrait && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Rotate device to landscape"
            className="sb-rotate-gate"
          >
            <div className="w-full max-w-sm rounded-3xl border border-blue-400/45 bg-[#051438]/94 backdrop-blur-xl p-6 text-center shadow-[0_24px_70px_rgba(0,0,0,0.85)] space-y-5">
              <div className="relative mx-auto w-20 h-20 rounded-2xl border border-red-400/55 bg-gradient-to-br from-[#C8102E]/65 to-[#041033]/95 flex items-center justify-center shadow-[0_0_32px_rgba(37,99,235,0.32)]">
                <Smartphone className="w-10 h-10 text-blue-300 -rotate-90 transition-transform duration-700" />
                <RotateCw className="w-5 h-5 text-red-300 absolute -top-2 -right-2 animate-spin [animation-duration:4s]" />
              </div>

              <div className="space-y-1.5">
                <div className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-red-300">
                  16:9 Landscape Arena
                </div>
                <h2 className="font-display text-2xl font-extrabold text-white tracking-tight">
                  Rotate to Landscape
                </h2>
                <p className="text-xs sm:text-sm text-blue-100/85 leading-relaxed">
                  Turn your phone sideways to enter the full SquadBreak tactical pitch and command dock.
                </p>
              </div>

              {onExitToMenu && (
                <button
                  type="button"
                  onClick={onExitToMenu}
                  className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 text-xs font-display font-bold text-white transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{exitLabel}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </GameCanvasContext.Provider>
  );
};
