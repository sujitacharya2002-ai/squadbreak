import React from 'react';

export interface TabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
  disabled?: boolean;
}

export interface TabsProps<T extends string = string> {
  items: readonly TabItem<T>[];
  value: T;
  onChange: (next: T) => void;
  variant?: 'segmented' | 'underline' | 'sidebar';
  ariaLabel?: string;
  className?: string;
}

export function Tabs<T extends string = string>({
  items,
  value,
  onChange,
  variant = 'segmented',
  ariaLabel = 'Tabs',
  className = '',
}: TabsProps<T>) {
  if (variant === 'sidebar') {
    return (
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={`flex flex-row md:flex-col gap-[var(--sb-gap-sm)] overflow-x-auto md:overflow-visible ${className}`}
      >
        {items.map((item) => {
          const active = item.id === value;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={item.disabled}
              onClick={() => onChange(item.id)}
              className={`inline-flex items-center justify-between gap-[var(--sb-gap-sm)] h-[var(--sb-btn-h-md)] px-[var(--sb-btn-px-sm)] rounded-[var(--sb-radius)] font-display font-bold text-[length:var(--sb-text-btn)] whitespace-nowrap shrink-0 transition-all duration-[var(--duration-fast)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 disabled:opacity-45 ${
                active
                  ? 'border border-amber-300/75 bg-gradient-to-r from-[#2563EB]/90 to-[#1D4ED8]/90 text-white shadow-[var(--shadow-glow-blue)]'
                  : 'border border-blue-400/20 bg-[#051438]/70 text-blue-200 hover:bg-[#081F56] hover:text-white'
              }`}
            >
              <span className="inline-flex items-center gap-[var(--sb-gap-sm)] min-w-0">
                {item.icon && <span className="shrink-0 [&>svg]:w-[var(--sb-icon-sm)] [&>svg]:h-[var(--sb-icon-sm)]">{item.icon}</span>}
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span className="font-mono text-[length:var(--sb-text-secondary)] tabular-nums opacity-85">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  if (variant === 'underline') {
    return (
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={`flex items-center gap-[var(--sb-gap-sm)] border-b border-blue-400/25 overflow-x-auto sb-scroll-strip ${className}`}
      >
        {items.map((item) => {
          const active = item.id === value;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={item.disabled}
              onClick={() => onChange(item.id)}
              className={`relative inline-flex items-center gap-[var(--sb-gap-sm)] h-[var(--sb-btn-h-sm)] px-[var(--sb-btn-px-sm)] font-display font-bold text-[length:var(--sb-text-btn)] whitespace-nowrap shrink-0 transition-colors duration-[var(--duration-fast)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 disabled:opacity-45 ${
                active
                  ? 'text-[#FEF08A] border-b-2 border-[#FDE047]'
                  : 'text-blue-200/80 hover:text-white border-b-2 border-transparent'
              }`}
            >
              {item.icon && <span className="shrink-0 [&>svg]:w-[var(--sb-icon-sm)] [&>svg]:h-[var(--sb-icon-sm)]">{item.icon}</span>}
              <span>{item.label}</span>
              {item.badge !== undefined && (
                <span className="font-mono text-[length:var(--sb-text-secondary)] tabular-nums opacity-80">
                  ({item.badge})
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-1 p-1 rounded-[var(--sb-radius)] border border-blue-400/30 bg-[#041033]/90 overflow-x-auto sb-scroll-strip ${className}`}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={item.disabled}
            onClick={() => onChange(item.id)}
            className={`inline-flex items-center justify-center gap-[var(--sb-gap-sm)] h-[var(--sb-btn-h-sm)] px-[var(--sb-btn-px-sm)] rounded-[calc(var(--sb-radius)-2px)] font-display font-bold text-[length:var(--sb-text-btn-sm)] whitespace-nowrap shrink-0 transition-all duration-[var(--duration-fast)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 disabled:opacity-45 ${
              active
                ? 'bg-[#2563EB] text-white shadow-[0_2px_10px_rgba(37,99,235,0.45)]'
                : 'text-blue-200/80 hover:text-white hover:bg-white/10'
            }`}
          >
            {item.icon && <span className="shrink-0 [&>svg]:w-[var(--sb-icon-sm)] [&>svg]:h-[var(--sb-icon-sm)]">{item.icon}</span>}
            <span>{item.label}</span>
            {item.badge !== undefined && (
              <span className="font-mono text-[length:var(--sb-text-secondary)] tabular-nums opacity-85">
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
