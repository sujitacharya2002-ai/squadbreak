import React from 'react';

/** Two-colour flame used on every Hot Rush piece. Colours come from --flame and --flame-core. */
export const HotRushFlame: React.FC = () => (
  <svg viewBox="0 0 24 24" className="sb-rush-flame" aria-hidden="true">
    <path
      d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3.5 4C12.5 8 12.5 5 12 2z"
      fill="var(--flame, #FF4660)"
    />
    <path
      d="M12 13c.6 1.6 2.5 2.4 2.5 4.5a2.5 2.5 0 0 1-5 0c0-2 2-2.7 2.5-4.5z"
      fill="var(--flame-core, #FACC15)"
    />
  </svg>
);
