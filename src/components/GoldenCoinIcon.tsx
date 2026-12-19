import React from 'react';

/** Tiny coin mark kept outside AuctionMarketModal so arenas can import it without pulling that chunk. */
export const GoldenCoinIcon: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4 shrink-0',
}) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="sb-coin-grad" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#FEF9C3" />
        <stop offset="48%" stopColor="#FACC15" />
        <stop offset="100%" stopColor="#B45309" />
      </radialGradient>
    </defs>
    <circle cx="12" cy="12" r="10.5" fill="url(#sb-coin-grad)" stroke="#FEF08A" strokeWidth="1.5" />
    <circle cx="12" cy="12" r="7.2" fill="none" stroke="#92400E" strokeWidth="1.2" strokeOpacity="0.6" />
    <text
      x="12"
      y="15.3"
      textAnchor="middle"
      fill="#78350F"
      style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '10px' }}
    >
      C
    </text>
  </svg>
);
