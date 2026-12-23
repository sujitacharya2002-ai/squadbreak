import React from 'react';

export interface ArenaLayoutProps {
  topBar?: React.ReactNode;
  participantBar?: React.ReactNode;
  children: React.ReactNode;
  toasts?: React.ReactNode;
  responsiveMode?: boolean;
  className?: string;
}

/**
 * Live match arena shell uniting TopBar, ParticipantBar, Stage Grid, and Toast Slot
 * inside GameViewport without interfering with virtual 1920x1080 or fluid scaling.
 */
export const ArenaLayout: React.FC<ArenaLayoutProps> = ({
  topBar,
  participantBar,
  children,
  toasts,
  responsiveMode = false,
  className = '',
}) => {
  return (
    <div
      className={`${
        responsiveMode
          ? 'sb-auction-arena relative z-[var(--z-stage)]'
          : 'sb-fullscreen-shell select-none text-white'
      } ${className}`}
    >
      {topBar && (
        <div className={responsiveMode ? 'sb-auction-topbar-wrap shrink-0' : 'shrink-0'}>
          {topBar}
        </div>
      )}

      {participantBar && (
        <div className={responsiveMode ? 'sb-auction-participants-wrap shrink-0' : 'shrink-0'}>
          {participantBar}
        </div>
      )}

      <div className="flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden">
        {children}
      </div>

      {toasts}
    </div>
  );
};
