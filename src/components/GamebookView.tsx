import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  Database,
  Layers,
  Maximize2,
  Minimize2,
  Play,
  ShieldCheck,
  Trophy,
  Users,
} from 'lucide-react';
import {
  FC27_DATABASE,
  FORMATIONS,
  GAME_MODES,
  GAME_MODE_LEAGUES,
  MATCH_STATE_JSON,
  POSTGRES_SCHEMA_SQL,
  POWER_CARD_PLACEHOLDERS,
  PlayerCard,
} from '../data/gddData';
import { ActionArtKey, PlayerTradingCard } from './PlayerTradingCard';
import { PowerCardKind, PowerTradingCard } from './PowerTradingCard';
import { Fc27DatabaseExplorer } from './Fc27DatabaseExplorer';
import { NbaDeckCardBack, NbaJerseyTradingCard } from './NbaJerseyCard';
import { NbaPowerTradingCard } from './NbaPowerTradingCard';
import { NBA_2K_SEED_PLAYERS, NBA_CLASSIC_LEGENDS } from '../data/nba2kData';
import { Flame } from 'lucide-react';
import {
  isBrowserFullscreenActive,
  subscribeBrowserFullscreen,
  tryEnterBrowserFullscreen,
  tryExitBrowserFullscreen,
} from '../utils/gameSettings';

export type GamebookTab = 'TIERS' | 'DATABASE' | 'RULES' | 'NBA_RULES';
type SchemaTab = 'SQL_DDL' | 'MATCH_JSON' | 'SCALING';

interface GamebookViewProps {
  initialTab?: GamebookTab;
  onBackHome: () => void;
  onStartGame: () => void;
}

export const GamebookView: React.FC<GamebookViewProps> = ({
  initialTab = 'TIERS',
  onBackHome,
  onStartGame,
}) => {
  const [activeTab, setActiveTab] = useState<GamebookTab>(initialTab);
  const [schemaTab, setSchemaTab] = useState<SchemaTab>('SQL_DDL');
  const [copied, setCopied] = useState<boolean>(false);
  const [browserFs, setBrowserFs] = useState<boolean>(() => isBrowserFullscreenActive());

  useEffect(() => subscribeBrowserFullscreen(setBrowserFs), []);

  const handleToggleFullscreen = () => {
    if (isBrowserFullscreenActive()) {
      tryExitBrowserFullscreen(true);
    } else {
      tryEnterBrowserFullscreen(true);
    }
  };

  const baseCard = FC27_DATABASE[0];
  const fiveTierShowcase: {
    tierName: string;
    pointsLabel: string;
    ovrRange: string;
    materialNote: string;
    headingColor: string;
    artKey: ActionArtKey;
    card: PlayerCard;
  }[] = [
    {
      tierName: 'Bronze',
      pointsLabel: '2 PTS',
      ovrRange: '<70 OVR',
      materialNote: 'Warm burnished copper & crimson kit',
      headingColor: 'text-[#F3C7A3]',
      artKey: 'DEF',
      card: {
        ...baseCard,
        variantId: 'showcase-bronze-2p',
        name: 'Thiago Silva',
        nationality: 'Brazil',
        position: 'DEF',
        fc27Position: 'CB',
        club: 'London Blue',
        fifaRating: 68,
        tier: 'BRONZE',
        points: 2,
      },
    },
    {
      tierName: 'Silver',
      pointsLabel: '3 PTS',
      ovrRange: '70–79 OVR',
      materialNote: 'Polished chrome & metallic silver kit',
      headingColor: 'text-slate-100',
      artKey: 'MID',
      card: {
        ...baseCard,
        variantId: 'showcase-silver-3p',
        name: 'Mateo Sterling',
        nationality: 'England',
        position: 'MID',
        fc27Position: 'CM',
        club: 'Liverpool FC',
        fifaRating: 76,
        tier: 'SILVER',
        points: 3,
      },
    },
    {
      tierName: 'Gold',
      pointsLabel: '5 PTS',
      ovrRange: '80–86 OVR',
      materialNote: 'Radiant 24k gold foil & obsidian kit',
      headingColor: 'text-amber-300',
      artKey: 'GK',
      card: {
        ...baseCard,
        variantId: 'showcase-gold-5p',
        name: 'Alexis Dubois',
        nationality: 'France',
        position: 'GK',
        fc27Position: 'GK',
        club: 'Paris FC',
        fifaRating: 83,
        tier: 'GOLDEN',
        points: 5,
      },
    },
    {
      tierName: 'Elite',
      pointsLabel: '7 PTS',
      ovrRange: '87–97 OVR',
      materialNote: 'Faceted royal purple & neon violet kit',
      headingColor: 'text-purple-300',
      artKey: 'FORWARD',
      card: {
        ...baseCard,
        variantId: 'showcase-elite-7p',
        name: 'Leo Vance',
        nationality: 'Argentina',
        position: 'ATK',
        fc27Position: 'ST',
        club: 'Madrid FC',
        fifaRating: 88,
        tier: 'GOLDEN',
        points: 7,
      },
    },
    {
      tierName: 'Legends',
      pointsLabel: '10 PTS',
      ovrRange: 'League Icon',
      materialNote: 'Radiant pearl-gold & crowned filigree kit',
      headingColor: 'text-[#F5E4B8]',
      artKey: 'PLAYMAKER',
      card: {
        ...baseCard,
        variantId: 'showcase-legend-10p',
        name: 'Luca Rossi',
        nationality: 'Italy',
        position: 'MID',
        fc27Position: 'CAM',
        club: 'Milan FC',
        fifaRating: 94,
        tier: 'LEGEND',
        points: 10,
      },
    },
  ];

  const handleCopyCode = async () => {
    const content = schemaTab === 'SQL_DDL' ? POSTGRES_SCHEMA_SQL : MATCH_STATE_JSON;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const tabs: { id: GamebookTab; label: string; icon: React.ReactNode }[] = [
    { id: 'TIERS', label: 'Tiers & Leagues', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
    { id: 'DATABASE', label: 'Player Database (3,682+)', icon: <Database className="w-3.5 h-3.5" /> },
    { id: 'RULES', label: 'Rules & 4 Finish Paths', icon: <BookOpen className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="w-full max-w-7xl mx-auto h-[calc(calc(100*var(--sh))-16px)] px-4 sm:px-6 py-3 flex flex-col gap-3 overflow-hidden">
      {/* Gamebook Header Banner & Internal Tabs */}
      <div className="shrink-0 rounded-2xl border border-white/15 bg-black/35 backdrop-blur-sm p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="font-mono text-[11px] font-semibold text-amber-300 tracking-wider">
              SQUADBREAK OFFICIAL GAMEBOOK
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Tiers, Leagues, Player Database &amp; Rulebook
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-blue-400/35 bg-blue-500/15 text-xs font-semibold text-blue-200 hover:bg-blue-500/25 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {browserFs ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{browserFs ? 'Exit Fullscreen' : 'Fullscreen'}</span>
            </button>
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-white/15 bg-white/5 text-xs font-semibold text-slate-200 hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Home
            </button>
            <button
              type="button"
              onClick={onStartGame}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#C8102E] text-white font-display text-xs font-bold hover:bg-[#E11D38] transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-md"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Start Game
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-black/45 border border-white/10 w-fit">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Inner Content Area — Keeps outer page locked to 100dvh */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-6">
      {/* TAB 1: TIERS & LEAGUES */}
      {activeTab === 'TIERS' && (
        <section className="space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                FIFA-Ranked Card Tiers, 7 League Pools &amp; Hot Club Unlocks
              </h2>
              <p className="text-sm sm:text-base text-slate-300">
                Draft from active league players + League Legends (10 pts). Card values:
                Legend (10 pts), Elite (7 pts), Gold (5 pts), Silver (3 pts), Bronze (1 pt) · 4+ Hot Teammates (+10 pts).
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
              <div className="rounded-lg border border-white/10 bg-slate-900/80 px-3.5 py-2.5">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <Users className="w-3.5 h-3.5" />
                  <span>Players</span>
                </div>
                <div className="mt-1 font-display text-base font-bold text-white tabular-nums">
                  2 to 5
                </div>
              </div>
              <div className="rounded-lg border border-white/10 bg-slate-900/80 px-3.5 py-2.5">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>FIFA Tiers</span>
                </div>
                <div className="mt-1 font-display text-base font-bold text-white tabular-nums">
                  10 · 7 · 5 · 3 · 1
                </div>
              </div>
              <div className="rounded-lg border border-white/10 bg-slate-900/80 px-3.5 py-2.5">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <Layers className="w-3.5 h-3.5" />
                  <span>Starting Deal</span>
                </div>
                <div className="mt-1 font-display text-base font-bold text-white tabular-nums">
                  11 Starters
                </div>
              </div>
              <div className="rounded-lg border border-white/10 bg-slate-900/80 px-3.5 py-2.5">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <Database className="w-3.5 h-3.5" />
                  <span>Draw Pools</span>
                </div>
                <div className="mt-1 font-display text-base font-bold text-white tabular-nums">
                  4 Decks
                </div>
              </div>
            </div>
          </div>

          {/* Floodlit Stadium 5-Tier Metallic Shield Showcase */}
          <div className="relative rounded-2xl border border-white/15 overflow-hidden bg-[#060E16]">
            <img
              src="/src/assets/images/stadium_pitch_backdrop_1797020180182.jpg"
              alt="Floodlit night soccer stadium pitch"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#07111A] via-[#07111A]/65 to-[#07111A]/80"
            />

            <div className="relative z-10 p-5 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-white">
                    Five-Tier SquadBreak Card System
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Every tier scales in metallic frame craft, kit tailoring, and glow—from burnished copper Bronze and polished Silver to faceted Gold, Elite purple, and crowned filigree Legend cards.
                  </p>
                </div>
                <div className="font-mono text-xs text-sky-300">
                  Hot Teammates glow Electric Blue · 4+ Teammates = +10P Bonus
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-4 sm:gap-5 items-start">
                {fiveTierShowcase.map((item) => (
                  <div key={item.tierName} className="space-y-3 flex flex-col items-center">
                    <div className="w-full max-w-[195px]">
                      <PlayerTradingCard card={item.card} artOverride={item.artKey} />
                    </div>
                    <div className="text-center space-y-0.5 px-1">
                      <div className={`font-display text-sm font-bold ${item.headingColor}`}>
                        {item.tierName} · {item.pointsLabel}
                      </div>
                      <div className="font-mono text-[10px] text-slate-300 tabular-nums">
                        {item.ovrRange}
                      </div>
                      <p className="text-[11px] text-slate-400 leading-snug">
                        {item.materialNote}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* 9 Collectible Power Cards Showcase */}
              <div className="pt-5 border-t border-white/10 space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h4 className="font-display text-base sm:text-lg font-bold text-amber-300">
                      Nine Collectible Soccer Power Cards
                    </h4>
                    <p className="text-xs text-slate-300 mt-0.5">
                      Unlockable mid-match via club synergy, continental rosters, 11-nation squads, or Super 7 at Final Whistle.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-5 max-w-3xl mx-auto">
                  {POWER_CARD_PLACEHOLDERS.map((p) => (
                    <div key={p.id} className="space-y-2.5 flex flex-col items-center text-center">
                      <div className="w-full max-w-[152px]">
                        <PowerTradingCard kind={p.kind} state="showcase" />
                      </div>
                      <p className="text-[11px] text-slate-300 leading-snug px-1">
                        {p.architecturalNote}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* 7 Soccer Game Modes + Special Player Card & XP Rules */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 rounded-xl border border-white/10 bg-slate-900/70 overflow-hidden">
              <div className="px-5 py-4 border-b border-white/10 bg-slate-900">
                <h3 className="font-display text-base font-bold text-white">
                  7 Soccer League Pools (Incl. World Cup)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Pick World Cup for 2026 qualified players &amp; retired World Cup winner Legends, or specialize in any of the 6 club competition pools.
                </p>
              </div>
              <div className="divide-y divide-white/10">
                {GAME_MODE_LEAGUES.map((mode) => (
                  <div key={mode.name} className="px-5 py-3 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-semibold text-white">{mode.name}</div>
                      <div className="text-xs text-slate-400">{mode.clubsHighlight}</div>
                    </div>
                    <div className="font-mono text-xs font-semibold text-blue-300 shrink-0 tabular-nums">
                      {mode.totalPlayers} players · {mode.meanOvr} avg
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 rounded-xl border border-white/10 bg-slate-900/70 p-5 space-y-4">
              <h3 className="font-display text-base font-bold text-white">
                Hot Player Card Unlocks, 30-Pt Bonus &amp; XP Stakes
              </h3>
              <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
                <div className="rounded-lg border border-white/10 bg-black/25 p-3.5">
                  <div className="font-semibold text-amber-300">
                    1. Exact Hot Player = 30 Points
                  </div>
                  <p className="mt-1">
                    At match start, 1 Hot Player Card is drawn randomly from the active league. If you draft that exact athlete into your Playing XI, that single card upgrades to <span className="font-semibold text-white">30 points</span>!
                  </p>
                </div>
                <div className="rounded-lg border border-white/10 bg-black/25 p-3.5">
                  <div className="font-semibold text-blue-300">
                    2. 3 Club-Unlocked Power Cards
                  </div>
                  <p className="mt-1">
                    Hold <span className="font-semibold text-white">3+ players from any same club</span> (once per club—make 3+ from another club to use again) and give 1 card in exchange for a <span className="font-semibold text-[#F5E4B8]">10-pt Legendary Card</span>. Hold <span className="font-semibold text-white">4+ Hot Club</span> players in your squad for <span className="font-semibold text-amber-300">+20 Points</span>, or <span className="font-semibold text-white">5+ Hot Club</span> players in your squad for <span className="font-semibold text-sky-300">Rule Break</span>.
                  </p>
                </div>
                <div className="rounded-lg border border-white/10 bg-black/25 p-3.5">
                  <div className="font-semibold text-white">
                    3. Mandatory Rules, Game Up (+20 / -25) &amp; 1:1 XP
                  </div>
                  <p className="mt-1">
                    Following all selected Game Modes is mandatory to call <span className="font-semibold text-amber-300">Game Up (+20 PTS)</span>—unless you use the 5-club Rule Break Card. Every other manager deducts <span className="font-semibold text-rose-300">-25 PTS</span> for not calling Game Up (e.g. 75 → 50), and Points convert <span className="font-semibold text-blue-300">1:1 to XP (100 PTS = 100 XP)</span>.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TAB 2: PLAYER DATABASE */}
      {activeTab === 'DATABASE' && <Fc27DatabaseExplorer />}

      {/* TAB 3: RULES & SCHEMA */}
      {activeTab === 'RULES' && (
        <div className="space-y-12">
          <section className="space-y-8">
            <div className="max-w-3xl">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                Turn Loop, 4 Game Modes &amp; 2-to-5 Player Scoring
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-300">
                Step-by-step match setup (Players, Practice or Competitive Mode, League, Formation, Kick Off Hot Player &amp; Power Chart), deterministic turn execution, anti-ping-pong discards, and 9 Power Cards.
              </p>
            </div>

            {/* 4-Step Turn Loop Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="rounded-xl border border-white/10 bg-slate-900/70 p-5 space-y-2">
                <div className="font-mono text-xs font-semibold text-blue-400">Setup · 5 Steps</div>
                <h3 className="font-display text-base font-bold text-white">
                  Players, Mode, League &amp; Kick Off
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Set 2–5 players (randomized AI bots), pick Practice (0 XP) or 1 of 4 Competitive Modes (Legends = 10P in all), pick 1 of 7 leagues, choose Formation, and Kick Off to reveal Hot Player Attributes &amp; Power Chart.
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-slate-900/70 p-5 space-y-2">
                <div className="font-mono text-xs font-semibold text-blue-400">Step 01 · Draw &amp; Unlock</div>
                <h3 className="font-display text-base font-bold text-white">
                  4 Decks, Discard, or Power Card
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Draw 1 card from GK, DEF, MID, or ATT (containing all league players + retired Classic XI Legends)—claim the Discard card—or unlock 1 of 3 club Power Cards.
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-slate-900/70 p-5 space-y-2">
                <div className="font-mono text-xs font-semibold text-blue-400">Step 02 · Swap or Throw</div>
                <h3 className="font-display text-base font-bold text-white">
                  Upgrade Pitch or Discard
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Swap your drawn card into a matching pitch slot (throwing the replaced player) or throw the drawn card straight away (anti-ping-pong blocks Discard re-throws).
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-slate-900/70 p-5 space-y-2">
                <div className="font-mono text-xs font-semibold text-blue-400">Step 03 · Game Up &amp; 1:1 XP</div>
                <h3 className="font-display text-base font-bold text-white">
                  Game Up (+20 / -25) &amp; XP
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Following active modes (or Rule Break) is mandatory to call &quot;Game Up&quot; (+20 PTS). Non-callers deduct -25 PTS (75 → 50), and Points equal XP (100 PTS = 100 XP).
                </p>
              </div>
            </div>

            {/* Formations + Rule Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-6 rounded-xl border border-white/10 bg-slate-900/70 overflow-hidden">
                <div className="px-5 py-4 border-b border-white/10 bg-slate-900">
                  <h3 className="font-display text-base font-bold text-white">
                    12 Formation Cards (11 Slots)
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-white/10 bg-black/25 text-slate-400">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">Code</th>
                        <th className="px-4 py-2.5 font-semibold">GK</th>
                        <th className="px-4 py-2.5 font-semibold">DEF</th>
                        <th className="px-4 py-2.5 font-semibold">MID</th>
                        <th className="px-4 py-2.5 font-semibold">ATT</th>
                        <th className="px-4 py-2.5 font-semibold">Tactical Note</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {FORMATIONS.map((f) => (
                        <tr key={f.id}>
                          <td className="px-4 py-2.5 font-mono font-semibold text-blue-300 whitespace-nowrap">
                            {f.code}
                          </td>
                          <td className="px-4 py-2.5 font-mono tabular-nums">{f.slots.GK}</td>
                          <td className="px-4 py-2.5 font-mono tabular-nums">{f.slots.DEF}</td>
                          <td className="px-4 py-2.5 font-mono tabular-nums">{f.slots.MID}</td>
                          <td className="px-4 py-2.5 font-mono tabular-nums">{f.slots.ATK}</td>
                          <td className="px-4 py-2.5 text-slate-300">{f.tacticalNote}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="lg:col-span-6 rounded-xl border border-white/10 bg-slate-900/70 overflow-hidden">
                <div className="px-5 py-4 border-b border-white/10 bg-slate-900">
                  <h3 className="font-display text-base font-bold text-white">
                    4 Official Game Modes (Choose 1 per Match)
                  </h3>
                </div>
                <div className="divide-y divide-white/10">
                  {GAME_MODES.map((m) => (
                    <div key={m.id} className="px-5 py-3.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-white">
                          {m.title} · <span className="font-normal text-blue-300">{m.shortTag}</span>
                        </span>
                        <span className="font-mono text-xs text-amber-300 tabular-nums whitespace-nowrap">
                          +{m.bonusPoints} / -{m.penaltyPoints} pts
                        </span>
                      </div>
                      <p className="text-xs text-slate-300">{m.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Scoring Matrix & Tie-Breaker */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 rounded-xl border border-white/10 bg-slate-900/70 overflow-hidden">
                <div className="px-5 py-4 border-b border-white/10 bg-slate-900">
                  <h3 className="font-display text-base font-bold text-white">
                    Scoring Matrix: Playing XI &amp; Final Whistle Rules
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-white/10 bg-black/25 text-slate-400">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Component</th>
                        <th className="px-4 py-3 font-semibold">Scoring Rule (Always Full Playing XI)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      <tr>
                        <td className="px-4 py-3 font-medium text-white">Card Tier Sum</td>
                        <td className="px-4 py-3 text-slate-300">Special (30) + Legend (10) + Elite 87–97 (7) + Gold 80–86 (5) + Silver 70–79 (3) + Bronze &lt;70 (2). Slots are always swapped, never emptied.</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 font-medium text-white">Universal Match Finish Rule</td>
                        <td className="px-4 py-3 text-slate-300">
                          <span className="font-semibold text-amber-300">Mandatory to finish any game:</span> Squad must hold at least 3 players from the Hot Player&apos;s club. <span className="font-semibold text-white">No player can be repeated, even Legends.</span>
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 font-medium text-white">Playing XI Bonus</td>
                        <td className="px-4 py-3 font-mono text-blue-300 font-semibold">+10 pts (all 11 formation slots filled)</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 font-medium text-white">Mandatory Mode Rule</td>
                        <td className="px-4 py-3 text-slate-300">Required in every mode (-50 PTS if missed) unless bypassed by Rule Break (5+ Hot Club) or 100-Point KO (100+ Squad Points from your 11 cards only; other Power Cards only award points).</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 font-medium text-white">Ways to Finish</td>
                        <td className="px-4 py-3 font-mono text-amber-300 font-semibold">Final Whistle (+15P: Mode Met + 3+ Club) · Rule Break Whistle (+15P: 5+ Club) · 100P KO (+15P) · Empty Deck</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 font-medium text-white">Career Manager XP</td>
                        <td className="px-4 py-3 font-mono text-blue-300 font-semibold">
                          Earned in Competitive Solo &amp; Multiplayer Rooms (Practice Mode = 0 XP for tutorials)
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 font-medium text-white">Empty-Deck End</td>
                        <td className="px-4 py-3 text-slate-300">
                          Triggers immediately if any Position Deck hits 0 on draw (no reshuffle); all seats score current 11-card boards.
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="lg:col-span-5 rounded-xl border border-white/10 bg-slate-900/70 p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-400" />
                  <h3 className="font-display text-base font-bold text-white">
                    2-to-5 Player Tie-Breaker &amp; Power Cards
                  </h3>
                </div>
                <ol className="space-y-1.5 text-xs text-slate-300 list-decimal pl-4">
                  <li>XP Eligibility First: Must pass active Game Mode (Legends = 10P) or use Rule Break Card.</li>
                  <li>Highest Net Match Score (floor of 0 pts).</li>
                  <li>Natural Mode Pass beats Rule Break on tie.</li>
                  <li>Legend (10pt), Elite (7pt), Gold (5pt), Silver (3pt), then Bronze (2pt) count.</li>
                </ol>

                <div className="pt-3 border-t border-white/10 space-y-2.5">
                  <div className="text-xs font-semibold text-white">
                    9 Active Soccer Power Cards
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    {POWER_CARD_PLACEHOLDERS.map((p) => (
                      <div key={p.id} className="flex flex-col items-center text-center gap-1.5">
                        <div className="w-full max-w-[94px]">
                          <PowerTradingCard kind={p.kind} state="showcase" tooltip={p.architecturalNote} />
                        </div>
                        <span className="font-mono text-[9.5px] text-blue-300 leading-tight">
                          {p.shortRequirement}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Scalable Database & Match-State Schema */}
          <section className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  Scalable Database &amp; Authoritative Match-State Schema
                </h2>
                <p className="mt-2 text-sm sm:text-base text-slate-300">
                  PostgreSQL catalog + optimistic-locked multiplayer state supporting unlimited athletes,
                  variants, formations, rule ASTs, 4 position decks, and concurrent 2–5 player lobbies.
                </p>
              </div>

              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-white/10">
                <button
                  type="button"
                  onClick={() => setSchemaTab('SQL_DDL')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    schemaTab === 'SQL_DDL'
                      ? 'bg-blue-600 text-white font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  PostgreSQL DDL
                </button>
                <button
                  type="button"
                  onClick={() => setSchemaTab('MATCH_JSON')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    schemaTab === 'MATCH_JSON'
                      ? 'bg-blue-600 text-white font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Match-State JSON
                </button>
                <button
                  type="button"
                  onClick={() => setSchemaTab('SCALING')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    schemaTab === 'SCALING'
                      ? 'bg-blue-600 text-white font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Concurrency Notes
                </button>
              </div>
            </div>

            {schemaTab === 'SCALING' ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="rounded-xl border border-white/10 bg-slate-900/70 p-6 space-y-2">
                  <h3 className="font-display text-base font-bold text-white">
                    1. Unlimited Athlete &amp; Variant Identity
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Separating <span className="font-mono text-blue-300">athletes</span> from{' '}
                    <span className="font-mono text-blue-300">card_variants</span> enables unlimited club,
                    era, and tier editions while enforcing uniqueness per athlete inside an 11-card squad.
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-900/70 p-6 space-y-2">
                  <h3 className="font-display text-base font-bold text-white">
                    2. Composable Rule AST Engine
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Every Rule Card compiles into a deterministic JSONB predicate evaluated against GIN-indexed
                    card attributes, letting designers ship new rules without backend code changes.
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-900/70 p-6 space-y-2">
                  <h3 className="font-display text-base font-bold text-white">
                    3. Optimistic Locking &amp; Replay Log
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Matches run in server memory/Redis with <span className="font-mono text-blue-300">state_version</span>{' '}
                    compare-and-swap checkpoints and an append-only <span className="font-mono text-blue-300">match_turns</span> audit log.
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-white/10 bg-slate-950 text-slate-100 overflow-hidden">
                <div className="flex items-center justify-between px-5 py-3 border-b border-white/10 bg-slate-900">
                  <span className="font-mono text-xs text-slate-300">
                    {schemaTab === 'SQL_DDL'
                      ? 'schema/build_your_squad_fc27_v4.sql'
                      : 'runtime/match_state_snapshot.json'}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md border border-white/15 bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-blue-400" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <pre className="p-5 font-mono text-xs leading-relaxed overflow-x-auto max-h-[520px]">
                  <code>{schemaTab === 'SQL_DDL' ? POSTGRES_SCHEMA_SQL : MATCH_STATE_JSON}</code>
                </pre>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: NBA 2K27 STARTING 5 RULEBOOK */}
      {activeTab === 'NBA_RULES' && (
        <div className="space-y-10">
          {/* Header */}
          <div className="space-y-2 max-w-3xl">
            <div className="font-mono text-xs font-semibold text-amber-300 tracking-wider">
              NBA 2K · SQUADBREAK STARTING 5
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              4 Game Modes, Sleeveless Jersey Cards &amp; 4 NBA Power Cards
            </h2>
            <p className="text-sm sm:text-base text-slate-300">
              Start with 5 cards from one shared deck, build a legal PG–SG–SF–PF–C lineup on the red-and-blue basketball court, chase Featured Player teammates for 2X points, and activate Power Cards to outscore rival GMs.
            </p>
          </div>

          {/* Jersey Cards Rarity & Special Edition Gallery */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-white">
                Basketball Jersey Card Tiers, All-Star Edition &amp; Retired Legends
              </h3>
              <span className="font-mono text-xs text-amber-300">
                Bronze 1P · Silver 3P · Gold 5P · Elite 7P · All-Star +3★ · Retired Legend 10P
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3.5">
              {[
                {
                  label: 'Bronze',
                  pts: '1 PT',
                  color: 'text-[#F3C7A3]',
                  card: NBA_2K_SEED_PLAYERS.find((p) => p.tier === 'BRONZE'),
                  isAllStarShowcase: false,
                },
                {
                  label: 'Silver',
                  pts: '3 PTS',
                  color: 'text-slate-200',
                  card: NBA_2K_SEED_PLAYERS.find((p) => p.tier === 'SILVER'),
                  isAllStarShowcase: false,
                },
                {
                  label: 'Gold',
                  pts: '5 PTS',
                  color: 'text-amber-300',
                  card: NBA_2K_SEED_PLAYERS.find((p) => p.tier === 'GOLD'),
                  isAllStarShowcase: false,
                },
                {
                  label: 'Elite',
                  pts: '7 PTS',
                  color: 'text-purple-300',
                  card: NBA_2K_SEED_PLAYERS.find((p) => p.tier === 'ELITE'),
                  isAllStarShowcase: false,
                },
                {
                  label: 'All-Star Card',
                  pts: '+3★ Showcase',
                  color: 'text-sky-300',
                  card:
                    NBA_2K_SEED_PLAYERS.find((p) => p.name === 'Stephen Curry') ??
                    NBA_2K_SEED_PLAYERS.find((p) => p.isAllStar),
                  isAllStarShowcase: true,
                },
                {
                  label: 'Retired Legend',
                  pts: '10 PTS · Retired',
                  color: 'text-[#FDE047]',
                  card: NBA_CLASSIC_LEGENDS[2],
                  isAllStarShowcase: false,
                },
              ].map((item) => (
                <div key={item.label} className="flex flex-col items-center gap-2">
                  <div className="w-full text-center">
                    <div className={`font-display text-xs font-bold ${item.color}`}>{item.label}</div>
                    <div className="font-mono text-[10px] text-slate-400">{item.pts}</div>
                  </div>
                  <div className="w-full max-w-[170px]">
                    {item.card && (
                      <NbaJerseyTradingCard
                        card={item.card}
                        compact
                        isAllStarBoosted={item.isAllStarShowcase}
                      />
                    )}
                  </div>
                </div>
              ))}

              {/* NBA Shared Deck Card Back */}
              <div className="flex flex-col items-center gap-2">
                <div className="w-full text-center">
                  <div className="font-display text-xs font-bold text-sky-300">NBA Shared Deck</div>
                  <div className="font-mono text-[10px] text-slate-400">Face-Down Back</div>
                </div>
                <div className="w-full max-w-[170px]">
                  <NbaDeckCardBack count={150} title="NBA DECK" subtitle="SHARED DECK" footerText="DRAW" />
                </div>
              </div>
            </div>
          </div>

          {/* 6 NBA Power Cards Showcase */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-white">
                Collectible NBA Power Cards (Unlock 2+ in Regular/Conf · 3+ All-Stars in All-Star)
              </h3>
              <span className="font-mono text-xs text-sky-300">
                Teammate · Chemistry · Conference · EliteMax · Legendary · All-Stars
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              <div className="space-y-2 text-center">
                <NbaPowerTradingCard kind="TEAMMATE" state="showcase" statusSublabel="1+ SPECIAL TEAM" />
                <p className="text-xs text-slate-300">1+ player from Featured Player&apos;s team → +10 PTS extra.</p>
              </div>
              <div className="space-y-2 text-center">
                <NbaPowerTradingCard kind="CHEMISTRY" state="showcase" statusSublabel="3 SAME TEAM" />
                <p className="text-xs text-slate-300">3+ players from same NBA team → +20 PTS Team Chemistry.</p>
              </div>
              <div className="space-y-2 text-center">
                <NbaPowerTradingCard kind="CONFERENCE" state="showcase" statusSublabel="4/5 SAME CONF" />
                <p className="text-xs text-slate-300">Regular Mode: 4/5 same conference → +12P synergy + 10P card.</p>
              </div>
              <div className="space-y-2 text-center">
                <NbaPowerTradingCard kind="ELITE_MAX" state="showcase" statusSublabel="3+ ELITE · +10" />
                <p className="text-xs text-slate-300">3+ Elite/Legend players → +10 PTS &amp; waives legal position rule.</p>
              </div>
              <div className="space-y-2 text-center">
                <NbaPowerTradingCard kind="LEGENDARY" state="showcase" statusSublabel="RETIRED 10P" />
                <p className="text-xs text-slate-300">3+ same NBA team → trade 1 card for a 10P Retired Legend.</p>
              </div>
              <div className="space-y-2 text-center">
                <NbaPowerTradingCard kind="ALL_STAR" state="showcase" statusSublabel="3+ ALL-STARS" />
                <p className="text-xs text-slate-300">All-Star Mode: hold 3+ All-Stars to unlock finishing (+10 PTS).</p>
              </div>
            </div>
          </div>

          {/* 4 Game Modes & Featured Player 2X Rule */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl border border-white/10 bg-black/45 space-y-1.5">
              <div className="font-mono text-xs font-bold text-blue-300">01. Regular Mode</div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Full East &amp; West shared deck. Start with 5 cards, finish every turn with 5 cards, and build a legal PG–SG–SF–PF–C lineup.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-white/10 bg-black/45 space-y-1.5">
              <div className="font-mono text-xs font-bold text-sky-300">02. East Conference</div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Eastern Conference exclusive deck—only players from the 15 East franchises appear in play.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-white/10 bg-black/45 space-y-1.5">
              <div className="font-mono text-xs font-bold text-rose-300">03. West Conference</div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Western Conference exclusive deck—only players from the 15 West franchises appear in play.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-white/10 bg-black/45 space-y-1.5">
              <div className="font-mono text-xs font-bold text-amber-300">04. All-Star Mode</div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Full league deck where every All-Star selection scores +3 bonus points, plus +10 PTS when fielding 4+ All-Stars.
              </p>
            </div>
          </div>

          {/* Featured Player 2X Rule Callout */}
          <div className="p-5 rounded-xl border border-amber-400/40 bg-gradient-to-r from-blue-950/40 via-black/50 to-red-950/40 space-y-2">
            <div className="flex items-center gap-2">
              <Flame className="w-5 h-5 text-amber-400" />
              <h3 className="font-display text-base font-bold text-white">
                Featured Player 2X Teammates &amp; Hidden Opponents
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              At match start, 1 Featured Player is revealed to everyone—every player from that Featured Player&apos;s NBA team earns <span className="font-bold text-amber-300">2X card points</span>. Opponents&apos; 5 cards remain hidden until Final Buzzer (+15 PTS Caller Bonus).
            </p>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};
