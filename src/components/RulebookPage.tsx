import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Brain,
  CircleHelp,
  Coins,
  Gavel,
  Layers,
  Lightbulb,
  Lock,
  Star,
  Timer,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import {
  AUCTION_BID_INCREMENT,
  AUCTION_BID_TURN_SECONDS,
  AUCTION_DEFAULT_CONFIG,
} from '../config/auctionConfig';
import { CARD_TIER_RULES, MODE_SCORING_RULES, TEAMMATE_SYNERGY_RULES } from '../config/rulesConfig';
import { SQUAD_CLOCKS_ON, SQUAD_TARGET_SCORE } from '../config/squadConfig';
import { TRIVIA_RULES } from '../config/triviaConfig';
import { CRICKET_POWER_CARDS, getCricketRankSamples } from '../data/cricketConfig';
import { CRICKET_LEAGUE_NAMES } from '../data/cricketMatch';
import { MYSTERY_POWER_CARDS, getMultiplayerSoccerModeDef } from '../data/gameModesRegistry';
import { NBA10_POWER_CARDS } from '../data/nba10Config';
import { NFL11_POWER_CARDS } from '../data/nfl11Config';
import type { CardRarityKey } from '../data/playerMetadata';
import { POWER_CARD_BY_ID, type PowerCardId } from '../data/powerCardsRegistry';
import modeAuctionPhoto from '../assets/images/mode_auction_realistic_1798302546781.jpg';
import modeMysteryPhoto from '../assets/images/mode_mystery_realistic_1798302546375.jpg';
import modeTriviaPhoto from '../assets/images/mode_trivia_realistic_1798606129344.jpg';
import { getHubSport, getRoomSport } from '../data/sportsConfig';
import type { RoomSport } from '../types/multiplayer';
import { CricketTradingCard } from './CricketTradingCard';
import { useCricketLeague } from './MatchSport';
import { SpecPowerTradingCard } from './PowerTradingCard';
import { WhistleIcon } from './SquadRulesPage';
import { Stage, place } from './ui';

const ART = '/assets/squadbreak';
const IMG = '/src/assets/images';
const TEAMMATES = TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle;
const { AUCTION, MYSTERY, TRIVIA } = MODE_SCORING_RULES;

export type RulebookMode = 'auction' | 'mystery' | 'trivia';
type Section = 'modes' | 'powers' | 'ranks';

const SECTIONS: readonly { id: Section; label: string }[] = [
  { id: 'modes', label: 'Mode Rules' },
  { id: 'powers', label: 'Power Cards' },
  { id: 'ranks', label: 'Card Rank' },
];

const SPORT_TABS: readonly { id: RoomSport; label: string }[] = [
  { id: 'soccer', label: 'Soccer' },
  { id: 'cricket', label: 'Cricket' },
  { id: 'nba', label: 'Basketball' },
  { id: 'nfl', label: 'Football' },
];

interface Rule {
  icon: React.ReactNode;
  title: string;
  text: string;
}

const YELLOW = '#FFD23F';
const BLUE = '#38BDF8';
const PURPLE = '#C9A2FF';
const GREEN = '#2EE8B5';
const RED = '#FF8FA3';

interface SportMeta {
  label: string;
  teamWord: string;
  squadLabel: string;
  deckCountText: string;
  legendsAlwaysHot: boolean;
  hasClock: boolean;
  triviaTarget: number;
  hotNote: string;
}

const SPORT_META: Record<RoomSport, SportMeta> = {
  soccer: {
    label: 'Soccer',
    teamWord: 'club',
    squadLabel: 'eleven',
    deckCountText: 'four position decks',
    legendsAlwaysHot: false,
    hasClock: true,
    triviaTarget: TRIVIA.winningPointsTarget,
    hotNote: `Nobody can own this card. Collect ${TEAMMATES} players from the same club to win.`,
  },
  cricket: {
    label: 'Cricket',
    teamWord: 'team',
    squadLabel: 'eleven',
    deckCountText: 'four role decks',
    legendsAlwaysHot: false,
    hasClock: true,
    triviaTarget: TRIVIA.winningPointsTarget,
    hotNote: `Nobody can own this card. Collect ${TEAMMATES} players from the same team to win.`,
  },
  nba: {
    label: 'Basketball',
    teamWord: 'franchise',
    squadLabel: '10-man squad',
    deckCountText: 'three decks (Guard, Forward, Center)',
    legendsAlwaysHot: true,
    hasClock: SQUAD_CLOCKS_ON,
    triviaTarget: SQUAD_TARGET_SCORE,
    hotNote: `Nobody can own this card. Collect ${TEAMMATES} players from the same franchise — retired Legends always count.`,
  },
  nfl: {
    label: 'American Football',
    teamWord: 'franchise',
    squadLabel: 'Starting 11',
    deckCountText: 'four decks (Backfield, Receiver, Defense, Kicker)',
    legendsAlwaysHot: true,
    hasClock: SQUAD_CLOCKS_ON,
    triviaTarget: SQUAD_TARGET_SCORE,
    hotNote: `Nobody can own this card. Collect ${TEAMMATES} players from the same franchise — retired Legends always count.`,
  },
};

const MODE_META: Record<
  RulebookMode,
  { title: string; goal: string; art: string; icon: React.ReactNode }
> = {
  auction: {
    title: 'Auction Mode',
    goal: 'Spend your coins on the best squad.',
    art: modeAuctionPhoto,
    icon: <Gavel color={YELLOW} />,
  },
  mystery: {
    title: 'Quest Mode',
    goal: 'Complete the shared mission.',
    art: modeMysteryPhoto,
    icon: <CircleHelp color={PURPLE} />,
  },
  trivia: {
    title: 'Trivia Mode',
    goal: 'Answer to build your squad.',
    art: modeTriviaPhoto,
    icon: <Brain color={GREEN} />,
  },
};

function getRulesFor(sport: RoomSport, mode: RulebookMode): Rule[] {
  const m = SPORT_META[sport];
  const teammateSuffix = m.legendsAlwaysHot ? ' Legends also count.' : '';

  if (mode === 'auction') {
    return [
      {
        icon: <Gavel color={YELLOW} />,
        title: 'Pick a player',
        text: `You start with a random ${m.squadLabel}. On your turn, put any player up at the minimum bid.`,
      },
      {
        icon: <Zap color={BLUE} />,
        title: 'Bid or pass',
        text: m.hasClock
          ? `You get ${AUCTION_BID_TURN_SECONDS} seconds. Raise by ${AUCTION_BID_INCREMENT} coins or more.`
          : `No turn clock — raise by ${AUCTION_BID_INCREMENT} coins or more, or pass.`,
      },
      {
        icon: <ArrowLeftRight color={GREEN} />,
        title: 'Swap your winner in',
        text: 'Replace a player in a matching slot. Rivals can bid on the one you drop.',
      },
      {
        icon: <Coins color={RED} />,
        title: 'Two extras, once each',
        text: 'Direct Buy skips the bidding. Transfer Roulette shows 3 random players for 200 coins.',
      },
      {
        icon: <Star color={PURPLE} />,
        title: `Collect ${TEAMMATES} teammates`,
        text: `Same ${m.teamWord} as the Hot Player.${teammateSuffix} Fewer costs ${AUCTION.missingTeammatesPenalty} points.`,
      },
      {
        icon: <Lock color={GREEN} />,
        title: 'Lock your squad',
        text: 'Lock when ready. Once everyone locks, the highest score wins.',
      },
    ];
  }

  if (mode === 'mystery') {
    return [
      {
        icon: <Layers color={YELLOW} />,
        title: 'Mystery Draft',
        text: 'Each round deals one common pool with 3 cards per manager. Race simultaneously to claim up to 3 clued cards — identities stay hidden until claimed.',
      },
      {
        icon: <ArrowLeftRight color={BLUE} />,
        title: 'Manage squad & press Ready',
        text: `Add claimed cards to matching slots in your ${m.squadLabel} or discard them, use your abilities, then press Ready for the next pool. Discarded cards reshuffle back into Mystery Draft once all fresh cards run out. At least one Hot teammate is guaranteed within any 3 consecutive pools.`,
      },
      {
        icon: <CircleHelp color={PURPLE} />,
        title: 'Reveal the Hot Player',
        text: `Collect ${MYSTERY.goldPlusToReveal} Gold or higher cards first to choose the Hot Player and unlock HotTrade, Elite Exchange and Power Flip.`,
      },
      {
        icon: <Star color={PURPLE} />,
        title: `85+ points & ${TEAMMATES} teammates`,
        text: `One shared Quest objective: reach 85+ total points (including power card and Hot Teammate bonuses) and at least ${TEAMMATES} Hot Teammates (same ${m.teamWord} as the Hot Player).${teammateSuffix}`,
      },
      {
        icon: <WhistleIcon color={GREEN} />,
        title: 'Blow the final whistle',
        text: `Meet 85+ points and ${TEAMMATES} teammates, then call Final Whistle for +10 bonus points.`,
      },
      {
        icon: <Trophy color={YELLOW} />,
        title: 'Avoid the penalty',
        text: `Finishing with fewer than ${TEAMMATES} Hot Teammates deducts ${MYSTERY.missingTeammatesPenalty} points.`,
      },
    ];
  }

  return [
    {
      icon: <Brain color={GREEN} />,
      title: 'Pick your question',
      text: 'Easy, Medium or Hard. Harder questions award stronger player cards.',
    },
    {
      icon: <Timer color={BLUE} />,
      title: m.hasClock ? `${TRIVIA_RULES.turnDurationSec} seconds to answer` : 'Take your time',
      text: m.hasClock
        ? 'The clock starts when your question appears and stops when you answer.'
        : 'Answer your question live — everyone watches the round together.',
    },
    {
      icon: <Lightbulb color={YELLOW} />,
      title: `${TRIVIA_RULES.hintsPerMatch} hints, ${TRIVIA_RULES.doubleChancesPerMatch} Double Chance`,
      text: 'Use 1 hint per question. Double Chance gives a second try. Hard wins can trigger Hot Rush.',
    },
    {
      icon: <Zap color={GREEN} />,
      title: `${TRIVIA_RULES.interceptionsPerMatch} interception`,
      text: 'When a rival misses, tap Intercept first to steal their question and reward.',
    },
    {
      icon: <Layers color={PURPLE} />,
      title: 'Choose 1 of 3 rewards',
      text: 'Easy: 2 Bronze + 1 Silver · Medium: 2 Silver + 1 Gold · Hard: 2 Gold + 1 Elite.',
    },
    {
      icon: <Trophy color={YELLOW} />,
      title: 'Final whistle',
      text: `Reach ${m.triviaTarget}+ points and ${TEAMMATES} Hot Teammates first to win.${TRIVIA.defeatPenalty > 0 ? ` Others lose ${TRIVIA.defeatPenalty} points.` : ''}`,
    },
  ];
}

function scoreRows(mode: RulebookMode) {
  const teammateRows = [
    {
      value: `+${TEAMMATE_SYNERGY_RULES.bonusPoints}`,
      label: `${TEAMMATE_SYNERGY_RULES.bonusThreshold} teammates`,
      color: PURPLE,
    },
    {
      value: `+${TEAMMATE_SYNERGY_RULES.tier2BonusPoints}`,
      label: `${TEAMMATE_SYNERGY_RULES.tier2BonusThreshold} or more teammates`,
      color: PURPLE,
    },
  ];
  if (mode === 'auction') {
    return [
      ...teammateRows,
      {
        value: `-${AUCTION.missingTeammatesPenalty}`,
        label: `Fewer than ${TEAMMATES} teammates`,
        color: RED,
      },
    ];
  }
  const scoring = mode === 'trivia' ? TRIVIA : MYSTERY;
  return [
    ...teammateRows,
    {
      value: `+${scoring.callerBonus}`,
      label: mode === 'mystery' ? 'Whistle or knockout' : 'Final whistle',
      color: GREEN,
    },
    ...(mode === 'mystery'
      ? [
          {
            value: `-${MYSTERY.missingTeammatesPenalty}`,
            label: `Fewer than ${TEAMMATES} teammates`,
            color: RED,
          },
        ]
      : []),
    ...(scoring.defeatPenalty > 0
      ? [{ value: `-${scoring.defeatPenalty}`, label: 'Every beaten rival', color: RED }]
      : []),
  ];
}

/** What each power card asks for. Exported for SpecPowerActivationModal. */
export const POWER_NEEDS: Partial<Record<PowerCardId, { count: number; who: string; limit?: string }>> = {
  LEGEND_TRADE: { count: 3, who: 'same club', limit: 'Once per club' },
  COUNTRYMEN: { count: 3, who: 'same country', limit: 'Once per country' },
  GOLD_RUSH: { count: 8, who: 'Gold or higher' },
  RISING_SUN: { count: 2, who: 'from Asia' },
  SAVANNAH: { count: 4, who: 'from Africa' },
  VIKINGS: { count: 3, who: 'from the Nordics' },
  EURO_GLORY: { count: 11, who: 'from Europe' },
  AMERICAN_CAPTAIN: { count: 5, who: 'from the Americas' },
  ...Object.fromEntries(
    Object.values(CRICKET_POWER_CARDS).map(({ id, need, worksOncePer }) => [
      id,
      {
        count: need.count,
        who: need.text.replace(/^players from (the )?/, '').replace(/^(\w+) players$/, 'rated $1'),
        limit: `Once per ${worksOncePer ?? 'match'}`,
      },
    ])
  ),
};

const NBA_POWER_ART: Record<string, string> = {
  ALL_STARS: `${IMG}/power_nba_all_stars.jpg`,
  CONFERENCE: `${IMG}/power_nba_conference.jpg`,
  CLUBSIDE: `${IMG}/power_nba_clubside.jpg`,
  GOLDEN_HOOPS: `${IMG}/power_nba_golden_hoops.jpg`,
  ELITEMAN: `${IMG}/power_elite_squad_1797570217875.jpg`,
  BACKCOURT_KINGS: `${IMG}/power_nba_backcourt_kings.jpg`,
  FRONTCOURT_FORCE: `${IMG}/power_nba_frontcourt_force.jpg`,
};

const NFL_POWER_ART: Record<string, string> = {
  PRO_BOWL: `${IMG}/power_nfl_pro_bowl.jpg`,
  CONFERENCE: `${IMG}/power_nfl_conference.jpg`,
  CLUBSIDE: `${IMG}/power_nfl_clubside.jpg`,
  GOLDEN_GRIDIRON: `${IMG}/power_nfl_golden_gridiron.jpg`,
  ELITEMAN: `${IMG}/power_elite_squad_1797570217875.jpg`,
  TOUCHDOWN_DUO: `${IMG}/power_nfl_touchdown_duo.jpg`,
  IRON_DEFENSE: `${IMG}/power_nfl_iron_defense.jpg`,
  FRANCHISE_TOUR: `${IMG}/power_nfl_franchise_tour.jpg`,
};

const POWER_GROUPS = [
  {
    category: 'TRADE' as const,
    title: 'Trade cards',
    text: 'On your turn, swap one for a Legend.',
    className: 'sbp-book-trade',
    box: place([48, 120, 356, 560, 19], [20, 74, 238, 302, 13]),
  },
  {
    category: 'BONUS' as const,
    title: 'Bonus points',
    text: 'Added automatically while your squad qualifies.',
    className: 'sbp-book-bonus',
    box: place([420, 120, 812, 560, 19], [268, 74, 556, 302, 13]),
  },
];

const THREE_TRADE_BOXES = {
  TRADE: place([48, 120, 460, 560, 19], [20, 74, 306, 302, 13]),
  BONUS: place([524, 120, 708, 560, 19], [336, 74, 488, 302, 13]),
};

const RANKS: readonly { rarity: CardRarityKey; img: string; color: string }[] = [
  { rarity: 'LEGEND', img: 'card-legend', color: '#FF9FB0' },
  { rarity: 'ELITE', img: 'card-yamal', color: PURPLE },
  { rarity: 'GOLD', img: 'card-oyarzabal', color: YELLOW },
  { rarity: 'SILVER', img: 'card-ngumoha', color: '#D3DCEB' },
  { rarity: 'BRONZE', img: 'card-bronze', color: '#F0A06A' },
];

const RANK_NOTES: Record<RoomSport, Record<CardRarityKey, string>> = {
  soccer: {
    LEGEND: 'Retired icons',
    ELITE: '87+ or league top 24',
    GOLD: 'Rated 80 to 86',
    SILVER: 'Rated 70 to 79',
    BRONZE: 'Rated below 70',
  },
  cricket: {
    LEGEND: 'Retired greats',
    ELITE: 'Best in the world',
    GOLD: 'Star players',
    SILVER: 'Regular players',
    BRONZE: 'Squad players',
  },
  nba: {
    LEGEND: 'NBA icons & Hall of Famers',
    ELITE: 'Superstars & All-NBA',
    GOLD: 'All-Star caliber',
    SILVER: 'Solid starters',
    BRONZE: 'Rotation players',
  },
  nfl: {
    LEGEND: 'NFL icons & Hall of Famers',
    ELITE: '87+ overall',
    GOLD: '78 to 86 overall',
    SILVER: '72 to 77 overall',
    BRONZE: '71 or below',
  },
};

interface RulebookPageProps {
  onClose: () => void;
  initialMode?: RulebookMode;
  sport?: RoomSport;
}

/** Sport-based Rulebook covering Soccer, Cricket, Basketball (NBA), and American Football (NFL). */
export const RulebookPage: React.FC<RulebookPageProps> = ({
  onClose,
  initialMode = 'auction',
  sport,
}) => {
  const cricketLeagueCtx = useCricketLeague();
  const initialSport: RoomSport = cricketLeagueCtx ? 'cricket' : sport ?? 'soccer';
  const [selectedSport, setSelectedSport] = useState<RoomSport>(initialSport);
  const [section, setSection] = useState<Section>('modes');
  const [mode, setMode] = useState<RulebookMode>(initialMode);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const stageBackdrop = getHubSport(getRoomSport(selectedSport)).backdrop;
  const meta = SPORT_META[selectedSport];
  const modes = Object.keys(MODE_META) as RulebookMode[];
  const activeRules = getRulesFor(selectedSport, mode);

  const isSoccerOrCricket = selectedSport === 'soccer' || selectedSport === 'cricket';
  const cricketLeagueId = selectedSport === 'cricket' ? (cricketLeagueCtx ?? 'INTERNATIONAL') : null;
  const soccerOrCricketPowers =
    selectedSport === 'cricket'
      ? getMultiplayerSoccerModeDef('mode-mystery', CRICKET_LEAGUE_NAMES[cricketLeagueId!])
          .allowedPowerCards
      : MYSTERY_POWER_CARDS;
  const threeTrades =
    isSoccerOrCricket &&
    soccerOrCricketPowers.filter((id) => POWER_CARD_BY_ID[id].category === 'TRADE').length === 3;

  const squadPowers =
    selectedSport === 'nba'
      ? NBA10_POWER_CARDS
      : selectedSport === 'nfl'
      ? NFL11_POWER_CARDS
      : null;

  const cricketSamples = cricketLeagueId ? getCricketRankSamples(cricketLeagueId) : null;
  const eliteSample = cricketSamples?.find((p) => p.tier === 'ELITE');

  return (
    <Stage
      overlay
      label={`${meta.label} Rulebook`}
      className="sbp-book"
      image={stageBackdrop}
      shadeClass="sbp-book-shade"
    >
      <h1 className="sbp-b sbp-title" style={place([48, 22, 260, undefined, 40], [20, 10, 140, undefined, 22])}>
        RULEBOOK
      </h1>

      {/* Section switch (Mode Rules / Power Cards / Card Rank) */}
      <div
        role="group"
        aria-label="Rulebook sections"
        className="sbp-b sbp-switch"
        style={place([320, 18, 520, 48, 17], [166, 8, 420, 36, 13])}
      >
        {SECTIONS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === section}
            onClick={() => setSection(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Sport switcher */}
      <div
        role="group"
        aria-label="Select sport"
        className="sbp-b sbp-book-sports"
        style={place([48, 76, 1184, 34, 14], [20, 48, 804, 22, 11])}
      >
        {SPORT_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={selectedSport === tab.id}
            onClick={() => setSelectedSport(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <button
        type="button"
        className="sbp-b sbp-btn sbp-book-x"
        style={place([1180, 18, 52, 48, 20], [780, 8, 44, 36, 16])}
        aria-label="Close rulebook"
        onClick={onClose}
      >
        <X />
      </button>

      {/* MODE RULES */}
      {section === 'modes' && (
        <>
          <div
            className="sbp-b sbp-book-modes"
            style={place([48, 120, 300, 560, 24], [20, 74, 156, 302, 16])}
          >
            {modes.map((id) => (
              <button
                key={id}
                type="button"
                className="sbp-mode"
                aria-pressed={id === mode}
                onClick={() => setMode(id)}
              >
                <img src={MODE_META[id].art} alt="" referrerPolicy="no-referrer" />
                <i aria-hidden="true" />
                {MODE_META[id].icon}
                <span>
                  <strong>{MODE_META[id].title}</strong>
                  <small>{MODE_META[id].goal}</small>
                </span>
              </button>
            ))}
          </div>
          <div
            className="sbp-b sbp-book-panel sbp-book-rules"
            style={place([364, 120, 868, 560, 24], [186, 74, 638, 302, 17])}
          >
            <ol>
              {activeRules.map((rule) => (
                <li key={rule.title} className="sbp-step">
                  {rule.icon}
                  <div>
                    <strong>{rule.title}</strong>
                    <small>{rule.text}</small>
                  </div>
                </li>
              ))}
            </ol>
            <dl>
              {scoreRows(mode).map((row) => (
                <div key={row.label}>
                  <dt>{row.label}</dt>
                  <dd style={{ color: row.color }}>
                    {row.value} <small>points</small>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </>
      )}

      {/* POWER CARDS */}
      {section === 'powers' &&
        isSoccerOrCricket &&
        POWER_GROUPS.map((group) => (
          <section
            key={group.category}
            className={`sbp-b sbp-book-panel sbp-book-powers ${group.className} ${
              threeTrades ? 'sbp-book-three' : ''
            }`}
            style={threeTrades ? THREE_TRADE_BOXES[group.category] : group.box}
          >
            <h2>{group.title}</h2>
            <p>{group.text}</p>
            <ul>
              {soccerOrCricketPowers
                .filter((id) => POWER_CARD_BY_ID[id].category === group.category)
                .map((id) => {
                  const need = POWER_NEEDS[id];
                  return (
                    <li key={id}>
                      <SpecPowerTradingCard
                        powerId={id}
                        runtimeStatus="READY"
                        glowMode="activated"
                        matchPlayerAspect
                      />
                      <strong>
                        {need?.count} <small>{need?.count === 1 ? 'player' : 'players'}</small>
                      </strong>
                      <span>
                        {threeTrades && id === 'COUNTRYMAN' ? 'same country, except India' : need?.who}
                      </span>
                      <em>
                        {group.category === 'TRADE'
                          ? need?.limit
                          : `+${POWER_CARD_BY_ID[id].baseBonusPoints} points`}
                      </em>
                    </li>
                  );
                })}
            </ul>
          </section>
        ))}

      {section === 'powers' &&
        squadPowers &&
        POWER_GROUPS.map((group) => {
          const cards = squadPowers.filter((c) => c.category === group.category);
          const artMap = selectedSport === 'nba' ? NBA_POWER_ART : NFL_POWER_ART;
          return (
            <section
              key={group.category}
              className={`sbp-b sbp-book-panel sbp-book-powers ${group.className} sbp-book-squad`}
              style={group.box}
            >
              <h2>{group.title}</h2>
              <p>{group.text}</p>
              <ul
                style={{
                  gridTemplateColumns: `repeat(${Math.min(cards.length, 6)}, minmax(0, 1fr))`,
                }}
              >
                {cards.map((card) => (
                  <li key={card.id}>
                    <div
                      className="sbp-squad-pwr-art"
                      style={{ borderColor: `${card.accentColor}99` }}
                    >
                      <img
                        src={artMap[card.id]}
                        alt={card.name}
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <strong className="sbp-squad-pwr-name">{card.name}</strong>
                    <span>{card.requirementText}</span>
                    <em>{card.rewardLabel}</em>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}

      {/* CARD RANKS */}
      {section === 'ranks' && (
        <>
          <section
            className="sbp-b sbp-book-panel sbp-book-ranks"
            style={place([48, 120, 900, 560, 19], [20, 74, 604, 302, 13])}
          >
            <h2>{meta.label} card values</h2>
            <ul>
              {RANKS.map(({ rarity, img, color }) => {
                const { label, points } = CARD_TIER_RULES[rarity];
                const sample = cricketSamples?.find((p) => p.tier === rarity);
                return (
                  <li key={rarity}>
                    {sample ? (
                      <div className="cric-sample">
                        <CricketTradingCard player={sample} />
                      </div>
                    ) : (
                      <img src={`${ART}/${img}.webp`} alt={`${label} card`} />
                    )}
                    <strong style={{ color }}>
                      {points} <small>{points === 1 ? 'point' : 'points'}</small>
                    </strong>
                    <span>{RANK_NOTES[selectedSport][rarity]}</span>
                    <em>
                      {rarity === 'LEGEND'
                        ? 'Swap only'
                        : `Bid from ${AUCTION_DEFAULT_CONFIG.rarityPrices[rarity]}`}
                    </em>
                  </li>
                );
              })}
            </ul>
          </section>
          <section
            className="sbp-b sbp-book-panel sbp-book-hot"
            style={place([964, 120, 268, 560, 19], [634, 74, 190, 302, 13])}
          >
            <h2>Hot Player</h2>
            {eliteSample ? (
              <div className="cric-sample">
                <CricketTradingCard player={eliteSample} highlight="#FEF08A" hot />
              </div>
            ) : (
              <img src={`${ART}/card-haaland.webp`} alt="Hot Player card" />
            )}
            <p>{meta.hotNote}</p>
          </section>
        </>
      )}
    </Stage>
  );
};
