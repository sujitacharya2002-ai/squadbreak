import React from 'react';

export type PanelTone = 'default' | 'highlight' | 'danger' | 'gold';

export interface PanelProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: PanelTone;
  padded?: boolean;
}

const TONE_CLASSES: Record<PanelTone, string> = {
  default: 'border-blue-400/30 bg-[#051438]/92 shadow-[var(--shadow-panel)]',
  highlight: 'border-blue-400/65 bg-[#081F56]/94 shadow-[var(--shadow-glow-blue)]',
  danger: 'border-red-400/60 bg-[#230816]/92 shadow-[var(--shadow-glow-red)]',
  gold: 'border-amber-300/65 bg-[#051438]/94 shadow-[var(--shadow-glow-gold)]',
};

export const Panel: React.FC<PanelProps> = ({
  tone = 'default',
  padded = true,
  className = '',
  children,
  ...rest
}) => {
  return (
    <div
      className={`rounded-[var(--sb-radius-panel)] border backdrop-blur-md ${TONE_CLASSES[tone]} ${
        padded ? 'p-[var(--sb-panel-pad)]' : ''
      } ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};

export interface PanelHeaderProps {
  title: React.ReactNode;
  meta?: React.ReactNode;
  right?: React.ReactNode;
  className?: string;
}

export const PanelHeader: React.FC<PanelHeaderProps> = ({
  title,
  meta,
  right,
  className = '',
}) => {
  return (
    <div
      className={`flex items-center justify-between gap-[var(--sb-gap-sm)] pb-[var(--sb-gap-sm)] border-b border-blue-400/20 ${className}`}
    >
      <div className="flex items-center gap-[var(--sb-gap-sm)] min-w-0">
        <span className="sb-heading-section tracking-wide text-white truncate">
          {title}
        </span>
        {meta && (
          <span className="font-mono text-[length:var(--sb-text-secondary)] tabular-nums text-blue-300 shrink-0">
            {meta}
          </span>
        )}
      </div>
      {right && <div className="flex items-center gap-[var(--sb-gap-sm)] shrink-0">{right}</div>}
    </div>
  );
};
