import React from 'react';
import { Brain, Gavel, Layers, Lock, Play, Star, Zap } from 'lucide-react';
import { AUCTION_BID_TURN_SECONDS } from '../config/auctionConfig';
import { CARD_TIER_RULES, MODE_SCORING_RULES, TEAMMATE_SYNERGY_RULES } from '../config/rulesConfig';
import { TRIVIA_RULES } from '../config/triviaConfig';
import { getCricketRankSamples } from '../data/cricketConfig';
import { CricketTradingCard } from './CricketTradingCard';
import { useCricketLeague, useTeamWord } from './MatchSport';
import { Stage, place } from './ui';

const ART = '/assets/squadbreak';
const TEAMMATES = TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle;

export const WhistleIcon: React.FC<{ color: string }> = ({ color }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="9" cy="14" r="5" />
    <path d="M9 9h12v4h-7M6 4v2M10 3v2" />
  </svg>
);

interface RuleStep {
  icon: React.ReactNode;
  title: string;
  text: string;
}

const BONUS = TEAMMATE_SYNERGY_RULES;

function auctionSteps(teammateText: string, hasClock: boolean): RuleStep[] {
  return [
    { icon: <Gavel color="#FFD23F" />, title: 'Pick a player', text: 'Everyone starts with a random squad. On your turn, put any player up.' },
    {
      icon: <Zap color="#38BDF8" />,
      title: 'Bid or pass',
      text: `${hasClock ? `You get ${AUCTION_BID_TURN_SECONDS} seconds. ` : ''}Players you win replace yours.`,
    },
    {
      icon: <Star color="#C9A2FF" />,
      title: `Collect ${TEAMMATES} teammates`,
      text: `${teammateText} ${BONUS.bonusThreshold} add ${BONUS.bonusPoints} points, ${BONUS.tier2BonusThreshold} add ${BONUS.tier2BonusPoints}. Fewer than ${TEAMMATES} costs ${MODE_SCORING_RULES.AUCTION.missingTeammatesPenalty}.`,
    },
    {
      icon: <Lock color="#2EE8B5" />,
      title: 'Lock your squad',
      text: 'Once everyone has locked, the highest score wins.',
    },
  ];
}

const mysterySteps = (teammateText: string, squadWord: string): RuleStep[] => [
  { icon: <Layers color="#FFD23F" />, title: 'Mystery Draft', text: `Each common pool has 3 cards per manager. Race to claim up to 3 clued cards, place or discard them, then press Ready. Discards reshuffle back in after all fresh cards run out.` },
  {
    icon: <Zap color="#38BDF8" />,
    title: 'Unlock the Hot Player',
    text: 'Collect 5 Gold or higher players first to choose the Hot Player for everyone. Unlocks HotTrade, Elite Exchange (3+ Elites -> swap 1 for a random Bronze–Elite Hot teammate) and Flipcard.',
  },
  {
    icon: <Star color="#C9A2FF" />,
    title: 'One Quest Objective',
    text: `Reach 85+ total points (including bonus points) and at least 3 Hot Teammates. ${BONUS.bonusThreshold} add ${BONUS.bonusPoints} points, ${BONUS.tier2BonusThreshold}+ add ${BONUS.tier2BonusPoints}. Fewer than 3 costs ${MODE_SCORING_RULES.MYSTERY.missingTeammatesPenalty}.`,
  },
  {
    icon: <WhistleIcon color="#2EE8B5" />,
    title: 'Final Whistle',
    text: 'Once you reach 85+ points and 3+ Hot Teammates, press Final Whistle to end the match and earn +10 bonus points.',
  },
];

const TRIVIA = MODE_SCORING_RULES.TRIVIA;
const triviaSteps = (teammateText: string, squadWord: string, hasClock: boolean): RuleStep[] => [
  { icon: <Brain color="#FFD23F" />, title: 'Pick a question', text: 'Easy, Medium or Hard. Harder questions win better players.' },
  {
    icon: <Zap color="#38BDF8" />,
    title: hasClock ? `Answer in ${TRIVIA_RULES.turnDurationSec} seconds` : 'Answer it',
    text: `Get it right, then choose a player for your ${squadWord}.`,
  },
  {
    icon: <Star color="#C9A2FF" />,
    title: `Collect ${TEAMMATES} teammates`,
    text: teammateText,
  },
  {
    icon: <WhistleIcon color="#2EE8B5" />,
    title: 'Get there first',
    text: `The first with ${TRIVIA.winningPointsTarget} points and ${TEAMMATES} teammates wins.`,
  },
];

const MODE_NAMES = { auction: 'Auction Mode', mystery: 'Quest Mode', trivia: 'Trivia Mode' } as const;

const CARD_VALUES = [
  { img: 'card-bronze', label: 'Bronze card', points: CARD_TIER_RULES.BRONZE.points, color: '#F0A06A' },
  { img: 'card-ngumoha', label: 'Silver card', points: CARD_TIER_RULES.SILVER.points, color: '#D3DCEB' },
  { img: 'card-oyarzabal', label: 'Gold card', points: CARD_TIER_RULES.GOLD.points, color: '#FFD23F' },
  { img: 'card-yamal', label: 'Elite card', points: CARD_TIER_RULES.ELITE.points, color: '#C9A2FF' },
  { img: 'card-legend', label: 'Legend card', points: CARD_TIER_RULES.LEGEND.points, color: '#FF9FB0' },
];

interface SquadRulesPageProps {
  mode: keyof typeof MODE_NAMES;
  league: string;
  targetPoints?: number;
  /** What an NBA or NFL match changes on this page: the picture, and its own cards, Bronze to Legend */
  squadSport?: { image: string; samples: readonly React.ReactNode[]; hasClock: boolean };
  onKickoff: () => void;
}

/** Last page before the arena: how to win, and what each card is worth. */
export const SquadRulesPage: React.FC<SquadRulesPageProps> = ({
  mode,
  league,
  squadSport,
  onKickoff,
}) => {
  const teamWord = useTeamWord();
  const cricketLeague = useCricketLeague();
  const samples = cricketLeague
    ? getCricketRankSamples(cricketLeague).map((player) => <CricketTradingCard player={player} />)
    : squadSport?.samples;
  const squadWord = squadSport ? 'squad' : 'eleven';
  const hasClock = squadSport?.hasClock ?? true;
  const teammateText = `They must play for the same ${teamWord} as the Hot Player.${squadSport ? ' Legends always count.' : ''}`;
  const steps =
    mode === 'auction'
      ? auctionSteps(`Same ${teamWord} as the Hot Player${squadSport ? ', or a Legend' : ''}.`, hasClock)
      : mode === 'trivia'
      ? triviaSteps(teammateText, squadWord, hasClock)
      : mysterySteps(teammateText, squadWord);
  return (
    <Stage overlay label="Squad rules" image={squadSport?.image ?? `${ART}/stadium-night.jpg`} shadeClass="sbp-rules-shade">
      <p className="sbp-b sbp-kicker" style={place([64, 196, 500, undefined, 24], [24, 110, 300, undefined, 13])}>
        {MODE_NAMES[mode]}, {league}
      </p>
      <h1 className="sbp-b sbp-title !leading-none" style={place([64, 230, 500, undefined, 112], [24, 132, 300, undefined, 56])}>
        SQUAD
        <br />
        RULES
      </h1>
      <button
        type="button"
        autoFocus
        className="sbp-b sbp-gold"
        style={place([64, 480, 432, 72, 25], [24, 264, 280, 56, 19])}
        onClick={onKickoff}
      >
        <Play fill="currentColor" />
        {samples ? 'START MATCH' : 'KICKOFF'}
      </button>

      <div aria-hidden="true" className="sbp-b sbp-panel sbp-rules" style={place([576, 56, 640, 608], [332, 14, 496, 362])} />
      {steps.map((step, i) => (
        <div
          key={step.title}
          className="sbp-b sbp-step"
          style={place([608, 84 + 94 * i, 576, 70, 27], [348, 28 + 58 * i, 464, 48, 19])}
        >
          {step.icon}
          <div>
            <strong>{step.title}</strong>
            <small>{step.text}</small>
          </div>
        </div>
      ))}
      <div className="sbp-b sbp-worth" style={place([608, 478, 612, undefined, 24], [348, 264, 484, undefined, 17])}>
        {CARD_VALUES.map((card, i) => (
          <div key={card.img}>
            {samples ? (
              <div className="cric-sample">{samples[i]}</div>
            ) : (
              <img src={`${ART}/${card.img}.webp`} alt={card.label} />
            )}
            <p style={{ color: card.color }}>
              {card.points} <small>{card.points === 1 ? 'point' : 'points'}</small>
            </p>
          </div>
        ))}
      </div>
    </Stage>
  );
};
