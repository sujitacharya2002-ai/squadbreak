import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Coins,
  Flag,
  Flame,
  Gavel,
  HelpCircle,
  Lock,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import type { LeagueName } from '../data/gddData';
import {
  AUCTION_MODE_DEF,
  MYSTERY_MODE_DEF,
  MYSTERY_POWER_CARDS,
} from '../data/gameModesRegistry';
import { POWER_CARD_BY_ID } from '../data/powerCardsRegistry';
import {
  AUCTION_BID_INCREMENT,
  AUCTION_BID_TURN_SECONDS,
  AUCTION_DEFAULT_CONFIG,
  type AuctionModeConfig,
} from '../config/auctionConfig';
import {
  CARD_TIER_RULES,
  MODE_SCORING_RULES,
  TEAMMATE_SYNERGY_RULES,
} from '../config/rulesConfig';
import { Button, Modal, Panel } from './ui';

export type MultiplayerSoccerRulesModeId = 'mode-mystery' | 'mode-auction';

interface MultiplayerModeRulesModalProps {
  modeId: MultiplayerSoccerRulesModeId;
  stage: 'PRE_MATCH' | 'IN_MATCH';
  league: LeagueName;
  playerCount: number;
  auctionConfig?: AuctionModeConfig;
  hotPlayerUnlocked?: boolean;
  goldPlusCount?: number;
  teammatesCount?: number;
  squadPoints?: number;
  onContinue: () => void;
  onClose?: () => void;
}

interface ModeRuleStep {
  step: string;
  title: string;
  description: string;
}

const MYSTERY_RULE_STEPS: ModeRuleStep[] = [
  {
    step: '01. Hidden Hot Player',
    title: `Unlock at ${MODE_SCORING_RULES.MYSTERY.goldPlusToReveal}+ Gold, Elite, or Legend Cards`,
    description:
      `Every room hides a secret Hot Player (?) at kickoff. Build at least ${MODE_SCORING_RULES.MYSTERY.goldPlusToReveal} Gold (${CARD_TIER_RULES.GOLD.points}P), Elite (${CARD_TIER_RULES.ELITE.points}P), or Legend (${CARD_TIER_RULES.LEGEND.points}P) players in your Starting XI to reveal them—your turn passes right when unlocked.`,
  },
  {
    step: '02. Draw & Swap Flow',
    title: 'Build Up Through 4 Position Decks',
    description:
      'Draw from GK, DEF, MID, or ATT decks—or pick the top Open Discard card. Swap into a matching pitch slot or throw to Open Discard. Duplicate footballers are not allowed.',
  },
  {
    step: '03. Win Conditions',
    title: `Call Final Whistle or ${MODE_SCORING_RULES.MYSTERY.koThreshold}-Point Knockout`,
    description:
      `Hold ${MODE_SCORING_RULES.MYSTERY.goldPlusToReveal}+ Gold+ cards AND ${TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle}+ teammates from the Hot Player’s club to call Final Whistle (+${MODE_SCORING_RULES.MYSTERY.callerBonus} PTS bonus; -${MODE_SCORING_RULES.MYSTERY.defeatPenalty}P to rivals), or hit ${MODE_SCORING_RULES.MYSTERY.koThreshold}+ Squad PTS for an instant KO.`,
  },
];

const AUCTION_RULE_STEPS: ModeRuleStep[] = [
  {
    step: '01. Locked Setup & Hot Star',
    title: 'Randomized Formation & Revealed Hot Player',
    description:
      'Each manager receives a randomized, locked Starting XI formation (cannot be changed) and sees the match Hot Player right from kickoff.',
  },
  {
    step: '02. Pick to Start Bidding',
    title: 'Select Any Position or Open Discard Listing',
    description:
      'On your regular turn, browse GK, DEF, MID, ATT pools or Open Discard and bring any player up at their minimum base price. Every signing goes through live bidding.',
  },
  {
    step: `03. ${AUCTION_BID_TURN_SECONDS}-Second Bid Cycle`,
    title: 'Raise Turn-by-Turn or Pass',
    description:
      `Participants get ${AUCTION_BID_TURN_SECONDS}s per turn to place a bid or pass. The winner slots the card into their pitch, sending the replaced card to Discard Bidding. Running out of coins eliminates your team.`,
  },
  {
    step: '04. Power Timing & Final Whistle',
    title: `Reach ${MODE_SCORING_RULES.AUCTION.winningPointsTarget}+ PTS & ${TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle}+ Hot Teammates`,
    description:
      `Power Cards can only be activated on your own turn while choosing a player to bid (Legend trade pools close once claimed). Reach ${MODE_SCORING_RULES.AUCTION.winningPointsTarget}+ Squad PTS (including Euroforce bonuses) + ${TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle}+ Hot Teammates to call Final Whistle (+${MODE_SCORING_RULES.AUCTION.callerBonus} PTS).`,
  },
];

export const MultiplayerModeRulesModal: React.FC<MultiplayerModeRulesModalProps> = ({
  modeId,
  stage,
  league,
  playerCount,
  auctionConfig,
  hotPlayerUnlocked = false,
  goldPlusCount = 0,
  teammatesCount = 0,
  squadPoints = 0,
  onContinue,
  onClose,
}) => {
  const isAuction = modeId === 'mode-auction';
  const effectiveAuction = auctionConfig ?? AUCTION_DEFAULT_CONFIG;
  const targetPts = effectiveAuction.winningPointsTarget || 85;
  const bidSec = AUCTION_BID_TURN_SECONDS;
  const minInc = AUCTION_BID_INCREMENT;
  const modeDef = isAuction ? AUCTION_MODE_DEF : MYSTERY_MODE_DEF;
  const ruleSteps = isAuction ? AUCTION_RULE_STEPS : MYSTERY_RULE_STEPS;
  const allowDismiss = stage === 'IN_MATCH';

  return (
    <Modal
      ariaLabel={`${modeDef.title} Rules`}
      size="xl"
      zLayer="base"
      onClose={allowDismiss ? (onClose ?? onContinue) : undefined}
      closeOnBackdrop={allowDismiss}
      closeOnEscape={allowDismiss}
      panelClassName="sb-rules-modal border-2 border-[#2B6EFF]/80"
      bodyClassName="sb-rules-body p-3.5 lg:p-7 space-y-4 lg:space-y-6 flex flex-col justify-between"
      title={
        <span className="inline-flex items-center gap-3 min-w-0">
          <span
            className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl border inline-flex items-center justify-center shrink-0 ${
              isAuction
                ? 'border-amber-400/60 bg-amber-500/15 text-amber-300'
                : 'border-fuchsia-400/60 bg-fuchsia-500/20 text-fuchsia-300'
            }`}
          >
            {isAuction ? <Gavel className="w-5 h-5" /> : <HelpCircle className="w-5 h-5" />}
          </span>
          <span className="truncate">
            {isAuction ? 'Auction Mode · Official Rules' : 'Mystery Mode · Official Rules'}
          </span>
        </span>
      }
      subtitle={`${league} · ${playerCount} Players · ${
        stage === 'PRE_MATCH' ? 'Step 1 of 2 · Match Rules' : 'Mode Rules'
      }`}
      footer={
        <div className="sb-rules-footer flex items-center justify-between gap-3">
          <div className="hidden sm:block text-sm text-slate-200">
            {stage === 'PRE_MATCH'
              ? isAuction
                ? 'Next: Reveal your randomized locked Auction formation, then enter the Arena.'
                : 'Next: Draw your randomized Starting XI formation card, then enter the Arena.'
              : `${modeDef.title} · ${league}`}
          </div>

          <Button
            variant="primary"
            size="lg"
            rightIcon={stage === 'PRE_MATCH' ? <ArrowRight className="w-5 h-5" /> : undefined}
            onClick={onContinue}
            className="w-full sm:w-auto sm:min-w-[240px] ml-auto"
          >
            {stage === 'PRE_MATCH' ? 'Continue to Formation' : 'Back to Match'}
          </Button>
        </div>
      }
    >
      {/* Top Key Numbers Bar — Tailored Strictly to Selected Mode */}
      {isAuction ? (
        <div className="sb-rules-stats grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Panel tone="gold" className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-xs sm:text-sm font-semibold text-amber-300">
              <Coins className="w-4 h-4 shrink-0" />
              <span>Starting Budget</span>
            </div>
            <div className="font-display text-2xl sm:text-3xl font-extrabold text-white tabular-nums mt-1">
              {effectiveAuction.startingCoins.toLocaleString()} Coins
            </div>
            <div className="text-xs sm:text-sm text-slate-300 tabular-nums mt-1">
              Min Increment: +{minInc}C · {bidSec}s Turn
            </div>
          </Panel>

          <Panel className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-xs sm:text-sm font-semibold text-sky-300">
              <Coins className="w-4 h-4 shrink-0" />
              <span>Player Base Prices</span>
            </div>
            <div className="font-mono text-sm sm:text-base font-bold text-white tabular-nums mt-1.5 leading-snug">
              Bronze {effectiveAuction.rarityPrices.BRONZE} · Silver {effectiveAuction.rarityPrices.SILVER}
            </div>
            <div className="font-mono text-sm sm:text-base font-bold text-amber-300 tabular-nums leading-snug">
              Gold {effectiveAuction.rarityPrices.GOLD} · Elite {effectiveAuction.rarityPrices.ELITE}
            </div>
          </Panel>

          <Panel className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-xs sm:text-sm font-semibold text-blue-300">
              <Trophy className="w-4 h-4 shrink-0" />
              <span>Final Whistle Target</span>
            </div>
            <div className="font-display text-2xl sm:text-3xl font-extrabold text-white tabular-nums mt-1">
              {targetPts}+ Squad PTS
            </div>
            <div className="text-xs sm:text-sm text-slate-300 mt-1">
              + 3+ Hot Club Teammates
            </div>
          </Panel>

          <Panel tone="danger" className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-xs sm:text-sm font-semibold text-rose-300">
              <Flame className="w-4 h-4 shrink-0" />
              <span>Bonuses &amp; Penalty</span>
            </div>
            <div className="font-display text-2xl sm:text-3xl font-extrabold text-white tabular-nums mt-1">
              +{MODE_SCORING_RULES.AUCTION.callerBonus}P Whistle
            </div>
            <div className="text-xs sm:text-sm text-slate-200 mt-1">
              {TEAMMATE_SYNERGY_RULES.bonusThreshold}+ TM: +{TEAMMATE_SYNERGY_RULES.bonusPoints}P ·{' '}
              {TEAMMATE_SYNERGY_RULES.tier2BonusThreshold}+ TM: +{TEAMMATE_SYNERGY_RULES.tier2BonusPoints}P · Rivals: -
              {MODE_SCORING_RULES.AUCTION.defeatPenalty}P
            </div>
          </Panel>
        </div>
      ) : (
        <div className="sb-rules-stats grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Panel className="border-fuchsia-400/45 bg-fuchsia-950/25 min-w-0">
            <div className="flex items-center gap-2 font-mono text-xs sm:text-sm font-semibold text-fuchsia-300">
              <Lock className="w-4 h-4 shrink-0" />
              <span>Hot Player Unlock</span>
            </div>
            <div className="font-display text-2xl sm:text-3xl font-extrabold text-white tabular-nums mt-1">
              {stage === 'IN_MATCH'
                ? `${goldPlusCount}/${MODE_SCORING_RULES.MYSTERY.goldPlusToReveal} Gold+`
                : `${MODE_SCORING_RULES.MYSTERY.goldPlusToReveal}+ Gold / Higher`}
            </div>
            <div className="text-xs sm:text-sm text-slate-300 mt-1">
              {stage === 'IN_MATCH' && hotPlayerUnlocked
                ? 'Hot Player Unlocked!'
                : 'Reveals hidden Hot Player'}
            </div>
          </Panel>

          <Panel className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-xs sm:text-sm font-semibold text-sky-300">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>Hot Club Teammates</span>
            </div>
            <div className="font-display text-2xl sm:text-3xl font-extrabold text-white tabular-nums mt-1">
              {stage === 'IN_MATCH' && hotPlayerUnlocked
                ? `${teammatesCount}/${TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle} Clubmates`
                : `${TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle}+ Required`}
            </div>
            <div className="text-xs sm:text-sm text-slate-300 mt-1">
              {TEAMMATE_SYNERGY_RULES.bonusThreshold}+ TM = +{TEAMMATE_SYNERGY_RULES.bonusPoints}P ·{' '}
              {TEAMMATE_SYNERGY_RULES.tier2BonusThreshold}+ TM = +{TEAMMATE_SYNERGY_RULES.tier2BonusPoints}P
            </div>
          </Panel>

          <Panel tone="gold" className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-xs sm:text-sm font-semibold text-amber-300">
              <Trophy className="w-4 h-4 shrink-0" />
              <span>Card Tier Points</span>
            </div>
            <div className="font-mono text-sm sm:text-base font-bold text-white tabular-nums mt-1.5 leading-snug">
              Bronze {CARD_TIER_RULES.BRONZE.points}P · Silver {CARD_TIER_RULES.SILVER.points}P · Gold{' '}
              {CARD_TIER_RULES.GOLD.points}P
            </div>
            <div className="font-mono text-sm sm:text-base font-bold text-amber-300 tabular-nums leading-snug">
              Elite {CARD_TIER_RULES.ELITE.points}P · Legend {CARD_TIER_RULES.LEGEND.points}P
            </div>
          </Panel>

          <Panel tone="danger" className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-xs sm:text-sm font-semibold text-rose-300">
              <Flag className="w-4 h-4 shrink-0" />
              <span>Win / Knockout</span>
            </div>
            <div className="font-display text-2xl sm:text-3xl font-extrabold text-white tabular-nums mt-1">
              {stage === 'IN_MATCH'
                ? `${squadPoints}/${MODE_SCORING_RULES.MYSTERY.koThreshold} KO`
                : `${MODE_SCORING_RULES.MYSTERY.koThreshold} PTS KO`}
            </div>
            <div className="text-xs sm:text-sm text-slate-200 mt-1">
              +{MODE_SCORING_RULES.MYSTERY.callerBonus}P Caller · Rivals -
              {MODE_SCORING_RULES.MYSTERY.defeatPenalty}P
            </div>
          </Panel>
        </div>
      )}

      {/* Mode Step-by-Step Rules */}
      <div
        className={`grid grid-cols-1 ${
          ruleSteps.length === 4 ? 'sm:grid-cols-2' : 'md:grid-cols-3'
        } gap-3.5`}
      >
        {ruleSteps.map((item) => (
          <Panel key={item.step} className="space-y-2">
            <div className="font-mono text-xs sm:text-sm font-bold text-amber-300">
              {item.step}
            </div>
            <h3 className="font-display text-lg sm:text-xl font-extrabold text-white leading-snug">
              {item.title}
            </h3>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              {item.description}
            </p>
          </Panel>
        ))}
      </div>

      {/* 7 Mode-Specific Power Cards Reference */}
      <Panel className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Zap className="w-5 h-5 text-amber-300 shrink-0" />
            <span className="font-display text-lg sm:text-xl font-extrabold text-white">
              {MYSTERY_POWER_CARDS.length}{' '}
              {isAuction ? 'Auction Mode Power Cards' : 'Mystery Mode Power Cards'}
            </span>
          </div>
          <span className="font-mono text-xs sm:text-sm text-sky-200">
            {isAuction
              ? 'Usable on your Pick Turn only · Legend Trades share one pool'
              : 'Activate on your turn when requirements are met'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {MYSTERY_POWER_CARDS.map((pid) => {
            const def = POWER_CARD_BY_ID[pid];
            return (
              <div
                key={pid}
                className="rounded-xl border border-blue-400/25 bg-[#051640]/85 px-3.5 py-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm sm:text-base font-extrabold text-white truncate">
                    {def?.title ?? pid}
                  </span>
                  <span className="font-mono text-xs font-bold text-amber-300 shrink-0 tabular-nums">
                    {def?.badgeCode ?? 'POWER'}
                  </span>
                </div>
                <div className="text-xs sm:text-sm text-slate-200 leading-snug">
                  {def?.activationCondition}
                </div>
              </div>
            );
          })}
          <div className="rounded-xl border border-blue-400/25 bg-[#051640]/60 px-3.5 py-3 flex flex-col justify-center">
            <div className="flex items-center gap-2 font-display text-sm sm:text-base font-bold text-sky-200">
              <BookOpen className="w-4 h-4 text-amber-300 shrink-0" />
              <span>No Duplicate Players</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-200 leading-snug mt-1">
              Zero duplicate athletes allowed across pitch squads or Legends.
            </p>
          </div>
        </div>
      </Panel>
    </Modal>
  );
};
