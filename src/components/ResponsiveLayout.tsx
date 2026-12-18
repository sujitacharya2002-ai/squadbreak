import React, { useEffect, useState } from 'react';

import { classifyArenaLayout, type ArenaLayoutMode } from '../hooks/useAdaptiveArena';
import { StadiumBackdropLayer } from './StadiumBackdropLayer';

export type BreakpointTier = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'ultrawide';

export interface ViewportProfile {
  width: number;
  height: number;
  tier: BreakpointTier;
  layoutMode: ArenaLayoutMode;
  orientation: 'portrait' | 'landscape';
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isUltrawide: boolean;
  isCompactHeight: boolean;
}

export const BREAKPOINTS = {
  xs: 320,
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1536,
  fhd: 1920,
  qhd: 2560,
  uw: 3440,
  uhd: 3840,
} as const;

function computeViewportProfile(): ViewportProfile {
  if (typeof window === 'undefined') {
    return {
      width: 1440,
      height: 900,
      tier: 'xl',
      layoutMode: 'desktop',
      orientation: 'landscape',
      isMobile: false,
      isTablet: false,
      isDesktop: true,
      isUltrawide: false,
      isCompactHeight: false,
    };
  }

  const vv = window.visualViewport;
  const width = Math.round(vv?.width || window.innerWidth);
  const height = Math.round(vv?.height || window.innerHeight);
  const tier: BreakpointTier =
    width >= BREAKPOINTS.qhd
      ? 'ultrawide'
      : width >= BREAKPOINTS['2xl']
      ? '2xl'
      : width >= BREAKPOINTS.xl
      ? 'xl'
      : width >= BREAKPOINTS.lg
      ? 'lg'
      : width >= BREAKPOINTS.md
      ? 'md'
      : width >= BREAKPOINTS.sm
      ? 'sm'
      : 'xs';

  return {
    width,
    height,
    tier,
    layoutMode: classifyArenaLayout(width, height),
    orientation: width >= height ? 'landscape' : 'portrait',
    isMobile: width < BREAKPOINTS.md,
    isTablet: width >= BREAKPOINTS.md && width < BREAKPOINTS.lg,
    isDesktop: width >= BREAKPOINTS.lg,
    isUltrawide: width >= BREAKPOINTS.fhd,
    isCompactHeight: height < 640,
  };
}

export function useViewportProfile(): ViewportProfile {
  const [profile, setProfile] = useState<ViewportProfile>(() => computeViewportProfile());

  useEffect(() => {
    let rafId: number | null = null;
    const handleResize = () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        setProfile(computeViewportProfile());
      });
    };
    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('orientationchange', handleResize, { passive: true });
    const vv = window.visualViewport;
    if (vv) vv.addEventListener('resize', handleResize, { passive: true });
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      if (vv) vv.removeEventListener('resize', handleResize);
    };
  }, []);

  return profile;
}

interface ShellProps {
  children: React.ReactNode;
  className?: string;
  locked?: boolean;
}

export const PageShell: React.FC<ShellProps> = ({ children, className = '', locked = false }) => (
  <main
    className={`relative z-10 sb-page-shell ${
      locked ? 'sb-page-shell--locked' : 'sb-adaptive-scroll'
    } gap-1.5 sm:gap-3 ${className}`}
  >
    {children}
  </main>
);

export const ArenaShell: React.FC<ShellProps> = ({ children, className = '' }) => (
  <main className={`relative z-10 sb-arena-shell ${className}`}>{children}</main>
);

interface ModalShellProps {
  children: React.ReactNode;
  ariaLabel: string;
  zIndexClass?: string;
  maxWidthClass?: string;
  panelClassName?: string;
  onBackdropClick?: () => void;
}

export const ModalShell: React.FC<ModalShellProps> = ({
  children,
  ariaLabel,
  zIndexClass = 'z-[80]',
  maxWidthClass = 'max-w-2xl',
  panelClassName = '',
  onBackdropClick,
}) => (
  <div
    role="dialog"
    aria-modal="true"
    aria-label={ariaLabel}
    onClick={onBackdropClick}
    className={`sb-modal-backdrop ${zIndexClass} bg-[#020A22]/85 backdrop-blur-md`}
  >
    <StadiumBackdropLayer variant="crimson-blue" opacityClass="opacity-35" />
    <div
      onClick={(e) => e.stopPropagation()}
      className={`relative z-10 animate-overlay-pop sb-modal-panel ${maxWidthClass} ${panelClassName}`}
    >
      {children}
    </div>
  </div>
);
