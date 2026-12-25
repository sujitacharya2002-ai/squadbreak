import React from 'react';
import { createPortal } from 'react-dom';
import { useGameCanvasPortalTarget } from '../GameViewport';
import { StadiumBackdropLayer } from '../StadiumBackdropLayer';

export interface ResultsLayoutProps {
  ariaLabel?: string;
  sidebar: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  zLayer?: 'overlay' | 'priority';
  className?: string;
  bodyClassName?: string;
}

/**
 * Shared Post-Match Results shell fixing short-viewport height clipping and providing
 * a responsive sidebar-to-top-bar stage across desktop and mobile viewports.
 */
export const ResultsLayout: React.FC<ResultsLayoutProps> = ({
  ariaLabel = 'Match Results',
  sidebar,
  footer,
  children,
  zLayer = 'overlay',
  className = '',
  bodyClassName = '',
}) => {
  const portalTarget = useGameCanvasPortalTarget();
  const zClass =
    zLayer === 'priority' ? 'z-[var(--sb-z-priority)]' : 'z-[var(--sb-z-overlay)]';

  const content = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      className={`sb-modal-backdrop ${zClass} bg-[#020A22]/88 backdrop-blur-md`}
    >
      <StadiumBackdropLayer variant="crimson-blue" opacityClass="opacity-45" />

      <div
        className={`sb-results-overlay relative z-10 animate-overlay-pop w-[min(1560px,96%)] h-[min(calc(92*var(--vh)),940px)] max-h-[calc(94*var(--vh))] rounded-[var(--radius-panel)] border border-blue-400/45 bg-[#041033]/96 shadow-[var(--shadow-modal)] flex flex-col md:flex-row overflow-hidden ${className}`}
      >
        <aside className="sb-results-sidebar shrink-0 w-full md:w-64 lg:w-72 border-b md:border-b-0 md:border-r border-blue-400/25 bg-[#051438]/95 p-3 sm:p-5 flex flex-col justify-between gap-3">
          {sidebar}
        </aside>

        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          <div className={`sb-results-body flex-1 min-h-0 overflow-y-auto sb-market-scroll p-4 sm:p-6 ${bodyClassName}`}>
            {children}
          </div>

          {footer && (
            <div className="shrink-0 px-4 sm:px-6 py-3 border-t border-blue-400/25 bg-[#051438]/95">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return portalTarget ? createPortal(content, portalTarget) : content;
};
