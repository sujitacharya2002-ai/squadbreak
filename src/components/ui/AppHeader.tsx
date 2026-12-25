import React from 'react';

export interface AppHeaderProps {
  left?: React.ReactNode;
  center?: React.ReactNode;
  right?: React.ReactNode;
  compact?: boolean;
  bordered?: boolean;
  className?: string;
}

/**
 * Compact, single-row, non-wrapping 3-zone header anchored to `--sb-header-h`.
 */
export const AppHeader: React.FC<AppHeaderProps> = ({
  left,
  center,
  right,
  compact = false,
  bordered = true,
  className = '',
}) => {
  return (
    <header
      className={`sb-hub-header relative z-[var(--z-header)] w-full shrink-0 flex items-center justify-between gap-[var(--sb-gap)] ${
        compact
          ? 'min-h-[var(--sb-arena-topbar-h)] px-[var(--sb-page-pad)] py-1'
          : 'min-h-[var(--sb-header-h)] px-[var(--sb-page-pad)] py-[var(--sb-gap-sm)]'
      } ${
        bordered
          ? 'border-b border-blue-400/25 bg-[#041033]/75 backdrop-blur-md'
          : ''
      } ${className}`}
    >
      <div className="flex items-center gap-[var(--sb-gap)] min-w-0 shrink-0">
        {left}
      </div>

      {center && (
        <div className="flex items-center justify-center gap-[var(--sb-gap-sm)] min-w-0 flex-1 overflow-hidden">
          {center}
        </div>
      )}

      <div className="flex items-center justify-end gap-[var(--sb-gap-sm)] min-w-0 shrink-0">
        {right}
      </div>
    </header>
  );
};
