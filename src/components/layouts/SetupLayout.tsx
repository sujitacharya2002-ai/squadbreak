import React from 'react';
import { StadiumBackdropLayer } from '../StadiumBackdropLayer';

export interface SetupLayoutProps {
  header?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  backdropVariant?: 'dark' | 'crimson-blue' | 'bright';
  backdropOpacity?: string;
  className?: string;
  bodyClassName?: string;
}

/**
 * Shared setup & lobby shell with sticky compact header, scrollable 1-to-2 column body,
 * and pinned bottom action bar safe on mobile portrait & desktop viewports.
 */
export const SetupLayout: React.FC<SetupLayoutProps> = ({
  header,
  children,
  footer,
  backdropVariant = 'crimson-blue',
  backdropOpacity = 'opacity-80',
  className = '',
  bodyClassName = '',
}) => {
  return (
    <div
      className={`sb-app-root sb-app-root--setup sb-setup-shell relative bg-[var(--color-bg-base)] text-white select-none ${className}`}
    >
      <StadiumBackdropLayer variant={backdropVariant} opacityClass={backdropOpacity} fixed />

      {header && <div className="relative z-[var(--z-header)] shrink-0">{header}</div>}

      <main
        className={`relative z-[var(--z-stage)] sb-lobby-shell sb-setup-body sb-adaptive-scroll flex-1 min-h-0 gap-3 ${bodyClassName}`}
      >
        {children}
      </main>

      {footer && (
        <footer className="sb-setup-actions relative z-[var(--z-sticky)] shrink-0 border-t border-blue-400/25 bg-[#041033]/85 backdrop-blur-md px-[var(--sb-page-px)] py-2.5">
          {footer}
        </footer>
      )}
    </div>
  );
};
