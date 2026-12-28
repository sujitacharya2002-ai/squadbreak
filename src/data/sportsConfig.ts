export type HubSportId = 'soccer' | 'cricket' | 'basketball';

export type SharedSportModeId = 'mode-auction' | 'mode-mystery' | 'mode-trivia';

export interface SharedModeDef {
  id: SharedSportModeId;
  name: string;
  tagline: string;
  summary: string;
  accentColor: string;
}

export interface SportCatalogDef {
  id: HubSportId;
  name: string;
  kicker: string;
  status: 'LIVE' | 'DESIGNING' | 'BLUEPRINT';
  statusLabel: string;
  image: string;
  squadLabel: string;
  leaguesSummary: string;
  accentColor: string;
  borderClass: string;
  surfaceBg: string;
  description: string;
}

/**
 * Shared 3 multiplayer modes across Soccer, Cricket, and Basketball.
 */
export const SHARED_SPORT_MODES: readonly SharedModeDef[] = [
  {
    id: 'mode-auction',
    name: 'Auction',
    tagline: 'Bid to Build',
    summary: 'Open bidding with starting coins, minimum bids by tier, and live turn timers.',
    accentColor: '#FFD23F',
  },
  {
    id: 'mode-mystery',
    name: 'Mystery',
    tagline: 'Reveal to Build',
    summary: 'Draw hidden cards, swap slots, trigger Hot Rush & Snatch, and finish your lineup.',
    accentColor: '#38BDF8',
  },
  {
    id: 'mode-trivia',
    name: 'Trivia',
    tagline: 'Answer to Build',
    summary: 'Answer timed Easy, Medium, or Hard questions to unlock player rewards for your squad.',
    accentColor: '#C084FC',
  },
] as const;

export const SPORTS_CATALOG: readonly SportCatalogDef[] = [
  {
    id: 'soccer',
    name: 'Soccer',
    kicker: '11-Player XI · 7 Leagues',
    status: 'LIVE',
    statusLabel: 'Live Multiplayer',
    image: '/assets/aistudio/image_11ceaed5.png',
    squadLabel: '11-Player Formation',
    leaguesSummary: '7 Leagues (Premier League, La Liga, Bundesliga, Serie A, Ligue 1, Champions League, World League)',
    accentColor: '#38BDF8',
    borderClass: 'border-blue-400/55',
    surfaceBg: '#061538',
    description:
      'Play live multiplayer rooms across Auction, Mystery, and Trivia with 12 power cards and an 85,000+ question trivia engine.',
  },
  {
    id: 'cricket',
    name: 'Cricket',
    kicker: '11-Player XI · International & IPL',
    status: 'DESIGNING',
    statusLabel: 'API Connected',
    image: '/assets/aistudio/image_9421fc72.png',
    squadLabel: '1 WK · 4 BAT · 2 ALL · 4 BOWL',
    leaguesSummary: '2 Leagues Only (International, IPL)',
    accentColor: '#2EE8B5',
    borderClass: 'border-emerald-400/55',
    surfaceBg: '#072129',
    description:
      'Same 3 multiplayer modes scoped strictly to International and IPL, featuring EliteSquad, Asia (6 players · +10 PTS), and Countrymen legend trades.',
  },
  {
    id: 'basketball',
    name: 'Basketball',
    kicker: '5-Player Starting Five',
    status: 'BLUEPRINT',
    statusLabel: 'Rules & Powers Next',
    image: '/assets/aistudio/image_c2420784.png',
    squadLabel: 'PG · SG · SF · PF · C',
    leaguesSummary: 'Same 3 modes · Rules & power cards queued',
    accentColor: '#F59E0B',
    borderClass: 'border-orange-400/55',
    surfaceBg: '#1c1528',
    description:
      'Core 3-mode structure and 5-position Starting Five blueprint ready. Detailed game rules and power cards will be designed next.',
  },
] as const;
