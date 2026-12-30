import React from 'react';
import { lazyWithRetry } from '../utils/lazyWithRetry';

/** Start the auction picker chunk without mounting it. Safe to call repeatedly. */
export function prefetchAuctionMarketModal(): void {
  import('./AuctionMarketModal').catch(() => {});
}

/** Start the power-card / Legend Trade chunk without mounting it. */
export function prefetchSpecPowerActivationModal(): void {
  import('./SpecPowerActivationModal').catch(() => {});
}

export const LazyAuctionMarketModal = lazyWithRetry(() =>
  import('./AuctionMarketModal').then((mod) => ({ default: mod.AuctionMarketModal }))
);

export const LazySpecPowerActivationModal = lazyWithRetry(() =>
  import('./SpecPowerActivationModal').then((mod) => ({ default: mod.SpecPowerActivationModal }))
);

/** Dim overlay shown only while a lazy picker chunk is still downloading. */
export const PickerModalFallback: React.FC<{
  label: string;
  zClass?: string;
}> = ({ label, zClass = 'z-[85]' }) => (
  <div
    role="status"
    aria-live="polite"
    aria-busy="true"
    className={`sb-modal-backdrop ${zClass} bg-[#01081C]/78`}
  >
    <div className="rounded-2xl border border-[#2563EB]/55 bg-[#041235] px-5 py-3 shadow-[0_16px_40px_rgba(0,0,0,0.55)]">
      <div className="flex items-center gap-3 text-sky-100">
        <span
          aria-hidden="true"
          className="h-4 w-4 shrink-0 rounded-full border-2 border-sky-300/30 border-t-sky-100 animate-spin"
        />
        <span className="font-mono text-sm font-bold">{label}</span>
      </div>
    </div>
  </div>
);
