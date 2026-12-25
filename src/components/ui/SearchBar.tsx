import React from 'react';
import { Search, X } from 'lucide-react';

export interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  filters?: React.ReactNode;
  className?: string;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  value,
  onChange,
  placeholder = 'Search players, clubs, or nations...',
  ariaLabel = 'Search',
  filters,
  className = '',
}) => {
  return (
    <div className={`flex flex-wrap items-center gap-[var(--sb-gap-sm)] w-full min-w-0 ${className}`}>
      <div className="relative flex-1 min-w-[160px]">
        <Search
          aria-hidden="true"
          className="pointer-events-none sb-icon-sm text-blue-300/75 absolute left-3 top-1/2 -translate-y-1/2"
        />
        <input
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label={ariaLabel}
          className="w-full h-[var(--sb-btn-h-md)] pl-9 pr-9 rounded-[var(--sb-radius)] border border-blue-400/35 bg-[#041033]/90 text-[length:var(--sb-text-body)] text-white placeholder:text-blue-200/50 focus:outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-400/40 transition-colors"
        />
        {value.length > 0 && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 inline-flex items-center justify-center rounded-md text-blue-200/80 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="sb-icon-sm" />
          </button>
        )}
      </div>

      {filters && (
        <div className="flex flex-wrap items-center gap-[var(--sb-gap-sm)] shrink-0">
          {filters}
        </div>
      )}
    </div>
  );
};
