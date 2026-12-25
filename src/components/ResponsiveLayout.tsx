import React, { useEffect, useState } from 'react';

import { classifyArenaLayout, type ArenaLayoutMode } from '../hooks/useAdaptiveArena';
import { getScreen, onScreenChange } from '../lib/screenScale';
import { Modal } from './ui/Modal';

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

  const screen = getScreen();
  const width = Math.round(screen.width);
  const height = Math.round(screen.height);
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
    return onScreenChange(() => setProfile(computeViewportProfile()));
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
  zIndexClass,
  maxWidthClass = 'max-w-2xl',
  panelClassName = '',
  onBackdropClick,
}) => {
  const zLayer =
    zIndexClass?.includes('90') || zIndexClass?.includes('92') || zIndexClass?.includes('95')
      ? 'priority'
      : zIndexClass?.includes('80') || zIndexClass?.includes('85')
      ? 'overlay'
      : 'base';

  return (
    <Modal
      ariaLabel={ariaLabel}
      zLayer={zLayer}
      onClose={onBackdropClick}
      closeOnEscape={Boolean(onBackdropClick)}
      panelClassName={`${maxWidthClass} ${panelClassName}`}
    >
      {children}
    </Modal>
  );
};
