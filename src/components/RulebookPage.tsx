import React, { useEffect, useState } from 'react';
import { ArrowLeftRight, Brain, CircleHelp, Coins, Gavel, Layers, Lightbulb, Lock, Star, Timer, Trophy, X, Zap } from 'lucide-react';
import { AUCTION_BID_INCREMENT, AUCTION_BID_TURN_SECONDS, AUCTION_DEFAULT_CONFIG } from '../config/auctionConfig';
import { CARD_TIER_RULES, MODE_SCORING_RULES, TEAMMATE_SYNERGY_RULES } from '../config/rulesConfig';
import { TRIVIA_RULES } from '../config/triviaConfig';
import { CRICKET_POWER_CARDS, getCricketRankSamples } from '../data/cricketConfig';
import { CRICKET_LEAGUE_NAMES } from '../data/cricketMatch';
import { MYSTERY_POWER_CARDS, getMultiplayerSoccerModeDef } from '../data/gameModesRegistry';
import type { CardRarityKey } from '../data/playerMetadata';
import { POWER_CARD_BY_ID, type PowerCardId } from '../data/powerCardsRegistry';
import modeAuctionPhoto from '../assets/images/mode_auction_realistic_1798302546781.jpg';
import modeMysteryPhoto from '../assets/images/mode_mystery_realistic_1798302546375.jpg';
import modeTriviaPhoto from '../assets/images/mode_trivia_realistic_1798606129344.jpg';
import { getHubSport, getRoomSport } from '../data/sportsConfig';
import type { RoomSport } from '../types/multiplayer';
import { CricketTradingCard } from './CricketTradingCard';
import { useCricketLeague, useTeamWord } from './MatchSport';
import { SpecPowerTradingCard } from './PowerTradingCard';
import { WhistleIcon } from './SquadRulesPage';
import { Stage, place } from './ui';

const ART = '/assets/squadbreak';
const TEAMMATES = TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle;
const { AUCTION, MYSTERY, TRIVIA } = MODE_SCORING_RULES;

export type RulebookMode = 'auction' | 'mystery' | 'trivia';
type Section = 'modes' | 'powers' | 'ranks';

const SECTIONS: readonly { id: Section; label: string }[] = [
  { id: 'modes', label: 'Mode Rules' },
  { id: 'powers', label: 'Power Cards' },
  { id: 'ranks', label: 'Card Rank' },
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

const MODES: Record<
  RulebookMode,
  { title: string; goal: string; art: string; icon: React.ReactNode; rules: readonly Rule[] }
> = {
  auction: {
    title: 'Auction Mode',
    goal: 'Spend your coins on the best squad.',
    art: modeAuctionPhoto,
    icon: <Gavel color={YELLOW} />,
    rules: [
      {
        icon: <Gavel color={YELLOW} />,
        title: 'Pick a player',
        text: 'You start with a random squad. On your turn, put any player up at the minimum bid.',
      },
      {
        icon: <Zap color={BLUE} />,
        title: 'Bid or pass',
        text: `You get ${AUCTION_BID_TURN_SECONDS} seconds. Raise by ${AUCTION_BID_INCREMENT} coins or more.`,
      },
      {
        icon: <ArrowLeftRight color={GREEN} />,
        title: 'Swap your winner in',
        text: 'Replace a player in the same position. Rivals can bid on the one you drop.',
      },
      {
        icon: <Coins color={RED} />,
        title: 'Two extras, once each',
        text: 'Direct Buy skips the bidding. Transfer Roulette shows 3 random players for 200 coins.',
      },
      {
        icon: <Star color={PURPLE} />,
        title: `Collect ${TEAMMATES} teammates`,
        text: `They play for the Hot Player’s club. With fewer, you lose ${AUCTION.missingTeammatesPenalty} points.`,
      },
      {
        icon: <Lock color={GREEN} />,
        title: 'Lock your squad',
        text: 'Do it when you are happy with it. Once everyone has locked, the highest score wins.',
      },
    ],
  },
  mystery: {
    title: 'Mystery Mode',
    goal: 'Find the hidden Hot Player.',
    art: modeMysteryPhoto,
    icon: <CircleHelp color={PURPLE} />,
    rules: [
      {
        icon: <Layers color={YELLOW} />,
        title: 'Draw a card',
        text: 'Use any of the four decks, or take the top card from the discard pile.',
      },
      {
        icon: <ArrowLeftRight color={BLUE} />,
        title: 'Swap or throw',
        text: 'Swap it for a player in the same position, or throw it away.',
      },
      {
        icon: <CircleHelp color={PURPLE} />,
        title: 'Reveal the Hot Player',
        text: `Collect ${MYSTERY.goldPlusToReveal} Gold, Elite or Legend cards. This unlocks Hot Rush, Snatch, Shield and Power Flip (convert a power card into a Hot teammate).`,
      },
      {
        icon: <Star color={PURPLE} />,
        title: `Collect ${TEAMMATES} teammates`,
        text: 'They must play for the same club as the Hot Player.',
      },
      {
        icon: <WhistleIcon color={GREEN} />,
        title: 'Blow the final whistle',
        text: `Your ${TEAMMATES} teammates show your final objective. Finish it with all ${TEAMMATES} still in your squad, then end the match for ${MYSTERY.callerBonus} bonus points.`,
      },
      {
        icon: <Trophy color={YELLOW} />,
        title: 'Avoid the penalties',
        text: `If a rival ends the match, you lose ${MYSTERY.unrevealedHotPlayerPenalty} points with a hidden Hot Player, or ${MYSTERY.missingTeammatesPenalty} with fewer than ${TEAMMATES} teammates.`,
      },
    ],
  },
  trivia: {
    title: 'Trivia Mode',
    goal: 'Answer to build your eleven.',
    art: modeTriviaPhoto,
    icon: <Brain color={GREEN} />,
    rules: [
      {
        icon: <Brain color={GREEN} />,
        title: 'Pick your question',
        text: 'Harder questions win better players. Use Power Cards before you pick.',
      },
      {
        icon: <Timer color={BLUE} />,
        title: `${TRIVIA_RULES.turnDurationSec} seconds to answer`,
        text: 'The clock starts when your question is revealed and stops when you answer. Everyone sees the question live.',
      },
      {
        icon: <Lightbulb color={YELLOW} />,
        title: `${TRIVIA_RULES.hintsPerMatch} hints, ${TRIVIA_RULES.doubleChancesPerMatch} Double Chance`,
        text: 'Use 1 hint per question. Double Chance gives a second try. On Hard, Hot Rush wins a random Hot Teammate.',
      },
      {
        icon: <Zap color={GREEN} />,
        title: `${TRIVIA_RULES.interceptionsPerMatch} interception`,
        text: 'When a rival misses, tap Intercept first to answer their question and win the player yourself.',
      },
      {
        icon: <Layers color={PURPLE} />,
        title: 'Choose 1 of 3 rewards',
        text: 'Easy: 2 Bronze + 1 Silver · Medium: 2 Silver + 1 Gold · Hard: 2 Gold + 1 Elite. Replace a matching position or skip.',
      },
      {
        icon: <Trophy color={YELLOW} />,
        title: 'Final whistle',
        text: `Reach ${TRIVIA.winningPointsTarget}+ points and ${TEAMMATES} Hot Teammates first to end the match and win. Everyone else loses ${TRIVIA.defeatPenalty} points.`,
      },
    ],
  },
};

function scoreRows(mode: RulebookMode) {
  const teammateRows = [
    { value: `+${TEAMMATE_SYNERGY_RULES.bonusPoints}`, label: `${TEAMMATE_SYNERGY_RULES.bonusThreshold} teammates`, color: PURPLE },
    { value: `+${TEAMMATE_SYNERGY_RULES.tier2BonusPoints}`, label: `${TEAMMATE_SYNERGY_RULES.tier2BonusThreshold} or more teammates`, color: PURPLE },
  ];
  if (mode === 'auction') {
    return [
      ...teammateRows,
      { value: `-${AUCTION.missingTeammatesPenalty}`, label: `Fewer than ${TEAMMATES} teammates`, color: RED },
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
    { value: `-${scoring.defeatPenalty}`, label: 'Every beaten rival', color: RED },
  ];
}

/** What each power card asks for. Both online modes use the same cards. */
export const POWER_NEEDS: Partial<Record<PowerCardId, { count: number; who: string; limit?: string }>> = {
  LEGEND_TRADE: { count: 3, who: 'same club', limit: 'Once per club' },
  COUNTRYMEN: { count: 3, who: 'same country', limit: 'Once per country' },
  ELITE_SQUAD: { count: 2, who: 'rated Elite' },
  RISING_SUN: { count: 2, who: 'from Asia' },
  SAVANNAH: { count: 4, who: 'from Africa' },
  VIKINGS: { count: 3, who: 'from the Nordics' },
  EURO_GLORY: { count: 11, who: 'from Europe' },
  AMERICAN_CAPTAIN: { count: 5, who: 'from the Americas' },
  ...Object.fromEntries(
    Object.values(CRICKET_POWER_CARDS).map(({ id, need }) => [
      id,
      { count: need.count, who: need.text.replace(/^players from (the )?/, '').replace(/^(\w+) players$/, 'rated $1'), limit: id === 'COUNTRYMAN' ? 'Once per country' : 'Once per match' },
    ])
  ),
};

const POWER_GROUPS = [
  {
    category: 'TRADE',
    title: 'Trade cards',
    text: 'On your turn, swap one for a Legend.',
    className: 'sbp-book-trade',
    box: place([48, 112, 356, 572, 19], [20, 66, 238, 312, 13]),
  },
  {
    category: 'BONUS',
    title: 'Bonus points',
    text: 'Added for you while your squad has the players. Lose the players and the points go too.',
    className: 'sbp-book-bonus',
    box: place([420, 112, 812, 572, 19], [268, 66, 556, 312, 13]),
  },
] as const;

/** Three trade cards and five bonus cards (IPL): the first panel takes a little more of the page */
const THREE_TRADE_BOXES = {
  TRADE: place([48, 112, 460, 572, 19], [20, 66, 306, 312, 13]),
  BONUS: place([524, 112, 708, 572, 19], [336, 66, 488, 312, 13]),
};

const RANKS: readonly { rarity: CardRarityKey; img: string; color: string; who: string }[] = [
  { rarity: 'LEGEND', img: 'card-legend', color: '#FF9FB0', who: 'Retired icons' },
  { rarity: 'ELITE', img: 'card-yamal', color: PURPLE, who: '87+ or league top 24' },
  { rarity: 'GOLD', img: 'card-oyarzabal', color: YELLOW, who: 'Rated 80 to 86' },
  { rarity: 'SILVER', img: 'card-ngumoha', color: '#D3DCEB', who: 'Rated 70 to 79' },
  { rarity: 'BRONZE', img: 'card-bronze', color: '#F0A06A', who: 'Rated below 70' },
];

const CRICKET_RANK_NOTES: Record<CardRarityKey, string> = {
  LEGEND: 'Retired from every format and the IPL',
  ELITE: 'The best in the world',
  GOLD: 'Star players',
  SILVER: 'Regular players',
  BRONZE: 'Squad players',
};

interface RulebookPageProps {
  onClose: () => void;
  initialMode?: RulebookMode;
  sport?: RoomSport;
}

/** The rulebook: mode rules, power cards and card ranks, one page each behind the switch at the top. */
export const RulebookPage: React.FC<RulebookPageProps> = ({ onClose, initialMode = 'auction', sport }) => {
  const [section, setSection] = useState<Section>('modes');
  const [mode, setMode] = useState<RulebookMode>(initialMode);
  const teamWord = useTeamWord();
  const cricketLeague = useCricketLeague();
  const resolvedSport: RoomSport | null = cricketLeague ? 'cricket' : sport ?? null;
  const stageBackdrop = resolvedSport ? getHubSport(getRoomSport(resolvedSport)).backdrop : `${ART}/stadium-night.jpg`;
  const modes = Object.keys(MODES) as RulebookMode[];
  const powerCards = cricketLeague
    ? getMultiplayerSoccerModeDef('mode-mystery', CRICKET_LEAGUE_NAMES[cricketLeague]).allowedPowerCards
    : MYSTERY_POWER_CARDS;
  const threeTrades = powerCards.filter((id) => POWER_CARD_BY_ID[id].category === 'TRADE').length === 3;
  const samples = cricketLeague ? getCricketRankSamples(cricketLeague) : null;
  const eliteSample = samples?.find((player) => player.tier === 'ELITE');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <Stage overlay label="Rulebook" className="sbp-book" image={stageBackdrop} shadeClass="sbp-book-shade">
      <h1 className="sbp-b sbp-title" style={place([48, 36, 290, undefined, 46], [20, 17, 150, undefined, 25])}>
        RULEBOOK
      </h1>
      <div
        role="group"
        aria-label="Rulebook sections"
        className="sbp-b sbp-switch"
        style={place([350, 32, 580, 56, 19], [186, 10, 472, 44, 15])}
      >
        {SECTIONS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            autoFocus={id === section}
            aria-pressed={id === section}
            onClick={() => setSection(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="sbp-b sbp-btn sbp-book-x"
        style={place([1180, 34, 52, 52, 20], [780, 10, 44, 44, 17])}
        aria-label="Close rulebook"
        onClick={onClose}
      >
        <X />
      </button>

      {section === 'modes' && (
        <>
          <div className="sbp-b sbp-book-modes" style={place([48, 112, 300, 572, 24], [20, 66, 156, 312, 16])}>
            {modes.map((id) => (
              <button
                key={id}
                type="button"
                className="sbp-mode"
                aria-pressed={id === mode}
                onClick={() => setMode(id)}
              >
                <img src={MODES[id].art} alt="" referrerPolicy="no-referrer" />
                <i aria-hidden="true" />
                {MODES[id].icon}
                <span>
                  <strong>{MODES[id].title}</strong>
                  <small>{MODES[id].goal}</small>
                </span>
              </button>
            ))}
          </div>
          <div className="sbp-b sbp-book-panel sbp-book-rules" style={place([364, 112, 868, 572, 24], [186, 66, 638, 312, 17])}>
            <ol>
              {MODES[mode].rules.map((rule) => (
                <li key={rule.title} className="sbp-step">
                  {rule.icon}
                  <div>
                    <strong>{rule.title}</strong>
                    <small>{rule.text.replace('same club', `same ${teamWord}`)}</small>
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

      {section === 'powers' &&
        POWER_GROUPS.map((group) => (
          <section key={group.category} className={`sbp-b sbp-book-panel sbp-book-powers ${group.className} ${threeTrades ? 'sbp-book-three' : ''}`} style={threeTrades ? THREE_TRADE_BOXES[group.category] : group.box}>
            <h2>{group.title}</h2>
            <p>{group.text}</p>
            <ul>
              {powerCards.filter((id) => POWER_CARD_BY_ID[id].category === group.category).map((id) => {
                const need = POWER_NEEDS[id];
                return (
                  <li key={id}>
                    <SpecPowerTradingCard powerId={id} runtimeStatus="READY" glowMode="activated" matchPlayerAspect />
                    <strong>
                      {need?.count} <small>{need?.count === 1 ? 'player' : 'players'}</small>
                    </strong>
                    <span>{threeTrades && id === 'COUNTRYMAN' ? 'same country, except India' : need?.who}</span>
                    <em>{group.category === 'TRADE' ? need?.limit : `+${POWER_CARD_BY_ID[id].baseBonusPoints} points`}</em>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}

      {section === 'ranks' && (
        <>
          <section className="sbp-b sbp-book-panel sbp-book-ranks" style={place([48, 112, 900, 572, 19], [20, 66, 604, 312, 13])}>
            <h2>What each card is worth</h2>
            <ul>
              {RANKS.map(({ rarity, img, color, who }) => {
                const { label, points } = CARD_TIER_RULES[rarity];
                const sample = samples?.find((player) => player.tier === rarity);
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
                    <span>{sample ? CRICKET_RANK_NOTES[rarity] : who}</span>
                    <em>
                      {rarity === 'LEGEND' ? 'Swap only' : `Bid from ${AUCTION_DEFAULT_CONFIG.rarityPrices[rarity]}`}
                    </em>
                  </li>
                );
              })}
            </ul>
          </section>
          <section className="sbp-b sbp-book-panel sbp-book-hot" style={place([964, 112, 268, 572, 19], [634, 66, 190, 312, 13])}>
            <h2>Hot Player</h2>
            {eliteSample ? (
              <div className="cric-sample">
                <CricketTradingCard player={eliteSample} highlight="#FEF08A" hot />
              </div>
            ) : (
              <img src={`${ART}/card-haaland.webp`} alt="Hot Player card" />
            )}
            <p>
              Nobody can own this card. Collect {TEAMMATES} players from the same {teamWord} to win.
            </p>
          </section>
        </>
      )}
    </Stage>
  );
};
