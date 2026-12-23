import React from 'react';
import { StadiumBackdropLayer } from '../StadiumBackdropLayer';

export interface AppShellProps {
  children: React.ReactNode;
  header?: React.ReactNode;
  backdropVariant?: 'dark' | 'crimson-blue' | 'bright';
  backdropImage?: string;
  backdropOpacity?: string;
  mode?: 'hub-4' | 'hub-5' | 'scrollable' | 'locked';
  className?: string;
  mainClassName?: string;
}

/**
 * Top-level page shell handling safe-area insets, stadium backdrop, and responsive scroll vs viewport lock.
 */
export const AppShell: React.FC<AppShellProps> = ({
  children,
  header,
  backdropVariant = 'crimson-blue',
  backdropImage,
  backdropOpacity = 'opacity-80',
  mode = 'scrollable',
  className = '',
  mainClassName = '',
}) => {
  const rootVariantClass =
    mode === 'hub-4'
      ? 'sb-app-root--hub sb-app-root--hub-4'
      : mode === 'hub-5'
      ? 'sb-app-root--hub'
      : mode === 'locked'
      ? 'sb-app-root--arena'
      : '';

  const mainVariantClass =
    mode === 'locked' || mode === 'hub-4' || mode === 'hub-5'
      ? 'sb-page-shell--locked'
      : 'sb-adaptive-scroll';

  return (
    <div
      className={`sb-app-root relative bg-[var(--color-bg-base)] text-white select-none ${rootVariantClass} ${className}`}
    >
      <StadiumBackdropLayer
        variant={backdropVariant}
        imageSrc={backdropImage}
        opacityClass={backdropOpacity}
        fixed
      />

      {header}

      <main
        className={`relative z-[var(--z-stage)] sb-page-shell ${mainVariantClass} ${mainClassName}`}
      >
        {children}
      </main>
    </div>
  );
};
