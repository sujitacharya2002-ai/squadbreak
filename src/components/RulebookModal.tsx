import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Flag,
  Layers,
  ShieldCheck,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { GAME_MODES } from '../data/gddData';
import { POWER_CARDS_REGISTRY } from '../data/powerCardsRegistry';
import {
  CARD_TIER_POINTS_LINE,
  CARD_TIER_RULES,
  MODE_SCORING_RULES,
  TEAMMATE_SYNERGY_RULES,
} from '../config/rulesConfig';
import { Button, Modal, Panel, Tabs, type TabItem } from './ui';

type RulebookTab = 'HOW_TO_PLAY' | 'FINISH_WAYS' | 'POWER_CARDS' | 'MODES_RANKS';

interface RulebookModalProps {
  onClose: () => void;
  initialTab?: RulebookTab;
  onStartPractice?: () => void;
}

const RANK_ROWS = [
  {
    name: 'Hot Player',
    pts: '30 PTS',
    criteria: 'Exact Featured Match Star (1 card per match)',
    badgeClass: 'border-yellow-400/65 bg-yellow-500/20 text-yellow-200',
  },
  {
    name: CARD_TIER_RULES.LEGEND.label,
    pts: `${CARD_TIER_RULES.LEGEND.points} PTS`,
    criteria: CARD_TIER_RULES.LEGEND.criteria,
    badgeClass: 'border-amber-300/60 bg-amber-400/20 text-amber-100',
  },
  {
    name: CARD_TIER_RULES.ELITE.label,
    pts: `${CARD_TIER_RULES.ELITE.points} PTS`,
    criteria: `${CARD_TIER_RULES.ELITE.criteria} (or top league promotion)`,
    badgeClass: 'border-purple-400/60 bg-purple-500/20 text-purple-200',
  },
  {
    name: CARD_TIER_RULES.GOLD.label,
    pts: `${CARD_TIER_RULES.GOLD.points} PTS`,
    criteria: CARD_TIER_RULES.GOLD.criteria,
    badgeClass: 'border-amber-400/55 bg-amber-500/15 text-amber-200',
  },
  {
    name: CARD_TIER_RULES.SILVER.label,
    pts: `${CARD_TIER_RULES.SILVER.points} PTS`,
    criteria: CARD_TIER_RULES.SILVER.criteria,
    badgeClass: 'border-slate-300/50 bg-slate-400/15 text-slate-200',
  },
  {
    name: CARD_TIER_RULES.BRONZE.label,
    pts: `${CARD_TIER_RULES.BRONZE.points} PTS`,
    criteria: CARD_TIER_RULES.BRONZE.criteria,
    badgeClass: 'border-orange-500/50 bg-orange-950/40 text-orange-200',
  },
];

const FINISH_WAYS = [
  {
    title: `1. Final Whistle (Mode Objectives + ${TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle}+ Hot Teammates)`,
    timing: 'No Turn Limit Across Modes',
    bonus: `+${MODE_SCORING_RULES.BALANCED.callerBonus}P Balanced/Mystery/Auction · +${MODE_SCORING_RULES.CLASSIC_COMPETITIVE.callerBonus}P Lv.2–11`,
    requirement:
      `Complete your active Mode objectives and hold ${TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle}+ Hot Player teammates in a legal XI to call Final Whistle (+${MODE_SCORING_RULES.BALANCED.callerBonus} PTS in Balanced, Mystery & Auction; +${MODE_SCORING_RULES.CLASSIC_COMPETITIVE.callerBonus} PTS in Lv.2–11 modes).`,
    accent: 'border-blue-400/50 bg-[#081F56]/55',
    badge: 'text-blue-300',
  },
  {
    title: `2. Knockout (${MODE_SCORING_RULES.BALANCED.koThreshold}P Balanced · ${MODE_SCORING_RULES.CLASSIC_COMPETITIVE.koThreshold}P Mystery & Lv.2–11)`,
    timing: `${MODE_SCORING_RULES.BALANCED.koThreshold}P / ${MODE_SCORING_RULES.CLASSIC_COMPETITIVE.koThreshold}P Instant KO`,
    bonus: `Waives Mode Penalty + +${MODE_SCORING_RULES.BALANCED.callerBonus}P / +${MODE_SCORING_RULES.CLASSIC_COMPETITIVE.callerBonus}P`,
    requirement:
      `Hit ${MODE_SCORING_RULES.BALANCED.koThreshold}+ Squad PTS in Balanced Mode or ${MODE_SCORING_RULES.CLASSIC_COMPETITIVE.koThreshold}+ Squad PTS in Mystery & Lv.2–11 modes from your 11 player cards alone to win immediately by Knockout and waive mode-miss penalties.`,
    accent: 'border-purple-400/55 bg-purple-950/35',
    badge: 'text-purple-300',
  },
  {
    title: `3. Rule Break Final Whistle (${TEAMMATE_SYNERGY_RULES.ruleBreakThreshold}+ Hot Teammates)`,
    timing: `Auto-Active at ${TEAMMATE_SYNERGY_RULES.ruleBreakThreshold}+ Clubmates`,
    bonus: `Waives -${MODE_SCORING_RULES.CLASSIC_COMPETITIVE.missPenalty}P Penalty (Lv.2–11)`,
    requirement:
      `In Lv.2–11 Competitive modes, holding ${TEAMMATE_SYNERGY_RULES.ruleBreakThreshold}+ Hot Player teammates activates Rule Break, waiving the -${MODE_SCORING_RULES.CLASSIC_COMPETITIVE.missPenalty} PTS rule-miss penalty. Balanced, Mystery & Auction modes always enforce their primary objectives.`,
    accent: 'border-amber-400/55 bg-amber-950/35',
    badge: 'text-amber-300',
  },
  {
    title: '4. Empty Deck / Bidding Exhausted',
    timing: 'Automatic Showdown',
    bonus: 'Highest Net Score Wins',
    requirement:
      `Squad points count for everyone! Balanced/Mystery/Auction apply -${MODE_SCORING_RULES.BALANCED.defeatPenalty}P (-${MODE_SCORING_RULES.BALANCED.totalMissPenalty}P in Balanced if objectives missed); Lv.2–11 modes apply -${MODE_SCORING_RULES.CLASSIC_COMPETITIVE.missPenalty}P if missed without Rule Break or ${MODE_SCORING_RULES.CLASSIC_COMPETITIVE.koThreshold}P KO.`,
    accent: 'border-sky-400/45 bg-sky-950/35',
    badge: 'text-sky-300',
  },
];

const RULEBOOK_TABS: readonly TabItem<RulebookTab>[] = [
  { id: 'HOW_TO_PLAY', label: 'How to Play & Scoring', icon: <ShieldCheck className="sb-icon-sm" /> },
  { id: 'FINISH_WAYS', label: 'Ways to Finish', icon: <Flag className="sb-icon-sm" /> },
  { id: 'POWER_CARDS', label: `${POWER_CARDS_REGISTRY.length} Power Cards`, icon: <Zap className="sb-icon-sm" /> },
  { id: 'MODES_RANKS', label: 'Card Ranks & Modes', icon: <Layers className="sb-icon-sm" /> },
];

export const RulebookModal: React.FC<RulebookModalProps> = ({
  onClose,
  initialTab = 'HOW_TO_PLAY',
  onStartPractice,
}) => {
  const [tab, setTab] = useState<RulebookTab>(initialTab);

  return (
    <Modal
      ariaLabel="SquadBreak Official Rulebook"
      size="xl"
      zLayer="base"
      onClose={onClose}
      panelClassName="sb-rulebook-modal"
      bodyClassName="flex flex-col overflow-hidden"
      title={
        <span className="inline-flex items-center gap-[var(--sb-gap)]">
          <span className="w-[var(--sb-btn-h-sm)] h-[var(--sb-btn-h-sm)] rounded-[var(--sb-radius)] bg-[#C8102E]/20 border border-red-400/45 inline-flex items-center justify-center text-red-300 shrink-0">
            <BookOpen className="sb-icon-md" />
          </span>
          <span>SquadBreak Official Rulebook</span>
        </span>
      }
      subtitle={`4 Sports · 7 Leagues · Practice (0 XP) · 4 Modes (Legends = 10P) · ${POWER_CARDS_REGISTRY.length} Power Cards`}
      headerRight={
        onStartPractice ? (
          <Button
            variant="danger"
            size="sm"
            leftIcon={<Sparkles className="sb-icon-sm" />}
            onClick={() => {
              onClose();
              onStartPractice();
            }}
          >
            Start Practice (0 XP)
          </Button>
        ) : undefined
      }
    >
      {/* Navigation Tabs */}
      <div className="sb-rulebook-tabs shrink-0 px-[var(--sb-panel-pad)] py-[var(--sb-gap-sm)] border-b border-blue-400/20 bg-[#020B24]">
        <Tabs
          items={RULEBOOK_TABS}
          value={tab}
          onChange={setTab}
          variant="segmented"
          ariaLabel="Rulebook sections"
          className="w-full sm:w-auto"
        />
      </div>

      {/* Body */}
      <div className="sb-rulebook-body flex-1 min-h-0 overflow-y-auto sb-market-scroll p-[var(--sb-panel-pad)] flex flex-col gap-[var(--sb-gap)]">
        {tab === 'HOW_TO_PLAY' && (
          <div className="flex flex-col gap-[var(--sb-gap)]">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-[var(--sb-gap)]">
              <Panel className="space-y-1.5">
                <div className="sb-text-secondary font-mono uppercase tracking-wider text-blue-300 font-bold">
                  Step 1 · Deal &amp; Draw
                </div>
                <div className="sb-heading-section text-white">
                  Draft Your Starting XI
                </div>
                <p className="sb-text-body text-slate-200">
                  Pick a sport, choose Practice (tutorial popups, 0 XP) or Single Player, select Mode &amp; 2–5 Players, pick Formation, and hit Kick Off to inspect the Hot Player popup!
                </p>
              </Panel>

              <Panel className="space-y-1.5">
                <div className="sb-text-secondary font-mono uppercase tracking-wider text-amber-300 font-bold">
                  Step 2 · Swap or Throw
                </div>
                <div className="sb-heading-section text-white">
                  Upgrade Matching Positions
                </div>
                <p className="sb-text-body text-slate-200">
                  Place your drawn card into any matching position slot on your pitch (GK → GK, DEF → DEF, etc.) to throw the old player out, or throw the drawn card straight away. Duplicate athletes are blocked.
                </p>
              </Panel>

              <Panel className="space-y-1.5">
                <div className="sb-text-secondary font-mono uppercase tracking-wider text-purple-300 font-bold">
                  Step 3 · Synergize &amp; Win
                </div>
                <div className="sb-heading-section text-white">
                  Legends = 10P · Teammate Synergy
                </div>
                <p className="sb-text-body text-slate-200">
                  Legends ({CARD_TIER_RULES.LEGEND.points}P) act as rarity jokers in Balanced Mode. Collect{' '}
                  <span className="text-sky-300 font-bold">
                    {TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle}+ Hot Player teammates
                  </span>{' '}
                  for the mandatory objective,{' '}
                  <span className="text-blue-300 font-bold">
                    {TEAMMATE_SYNERGY_RULES.bonusThreshold}+ teammates = +{TEAMMATE_SYNERGY_RULES.bonusPoints} PTS
                  </span>
                  , and{' '}
                  <span className="text-amber-300 font-bold">
                    {TEAMMATE_SYNERGY_RULES.tier2BonusThreshold}+ teammates = +{TEAMMATE_SYNERGY_RULES.tier2BonusPoints} PTS
                  </span>
                  !
                </p>
              </Panel>
            </div>

            {/* Exact Score Formula */}
            <Panel tone="highlight" className="flex flex-col gap-[var(--sb-gap)]">
              <div className="flex items-center gap-[var(--sb-gap-sm)] sb-heading-section text-blue-200">
                <Trophy className="sb-icon-md text-amber-300" />
                <span>Exact Match Point System (Live in HUD)</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-[var(--sb-gap-sm)] text-center">
                <div className="rounded-[var(--sb-radius)] border border-white/10 bg-[#020B24]/60 p-[var(--sb-panel-pad)]">
                  <div className="sb-text-secondary text-slate-300 uppercase font-mono">1. Squad Pts</div>
                  <div className="sb-text-body font-extrabold text-white mt-1 tabular-nums">
                    {CARD_TIER_POINTS_LINE.split(' · ').slice(0, 3).join(' · ')}
                  </div>
                </div>
                <div className="rounded-[var(--sb-radius)] border border-white/10 bg-[#020B24]/60 p-[var(--sb-panel-pad)]">
                  <div className="sb-text-secondary text-slate-300 uppercase font-mono">2. Final Whistle</div>
                  <div className="sb-text-body font-extrabold text-blue-300 mt-1 tabular-nums">
                    +{MODE_SCORING_RULES.BALANCED.callerBonus}P / +{MODE_SCORING_RULES.CLASSIC_COMPETITIVE.callerBonus}P
                  </div>
                </div>
                <div className="rounded-[var(--sb-radius)] border border-white/10 bg-black/40 p-[var(--sb-panel-pad)]">
                  <div className="sb-text-secondary text-slate-300 uppercase font-mono">
                    3. {TEAMMATE_SYNERGY_RULES.bonusThreshold}+ / {TEAMMATE_SYNERGY_RULES.tier2BonusThreshold}+ Hot Club
                  </div>
                  <div className="sb-text-body font-extrabold text-amber-300 mt-1 tabular-nums">
                    +{TEAMMATE_SYNERGY_RULES.bonusPoints}P / +{TEAMMATE_SYNERGY_RULES.tier2BonusPoints}P
                  </div>
                </div>
                <div className="rounded-[var(--sb-radius)] border border-white/10 bg-black/40 p-[var(--sb-panel-pad)]">
                  <div className="sb-text-secondary text-slate-300 uppercase font-mono">4. Knockout</div>
                  <div className="sb-text-body font-extrabold text-yellow-200 mt-1 tabular-nums">
                    {MODE_SCORING_RULES.BALANCED.koThreshold}P / {MODE_SCORING_RULES.CLASSIC_COMPETITIVE.koThreshold}P
                  </div>
                </div>
                <div className="rounded-[var(--sb-radius)] border border-white/10 bg-black/40 p-[var(--sb-panel-pad)]">
                  <div className="sb-text-secondary text-slate-300 uppercase font-mono">5. Penalty</div>
                  <div className="sb-text-body font-extrabold text-rose-300 mt-1 tabular-nums">
                    -{MODE_SCORING_RULES.BALANCED.defeatPenalty}P / -{MODE_SCORING_RULES.CLASSIC_COMPETITIVE.missPenalty}P
                  </div>
                </div>
              </div>
              <p className="sb-text-body text-slate-200">
                <strong className="text-white">Shared Tier Scoring ({CARD_TIER_POINTS_LINE}):</strong> Balanced uses{' '}
                {MODE_SCORING_RULES.BALANCED.koThreshold}-Pt KO (+{MODE_SCORING_RULES.BALANCED.callerBonus}P bonus, -
                {MODE_SCORING_RULES.BALANCED.defeatPenalty}P defeat or -{MODE_SCORING_RULES.BALANCED.totalMissPenalty}P
                if objectives missed); Mystery uses {MODE_SCORING_RULES.MYSTERY.koThreshold}-Pt KO (+
                {MODE_SCORING_RULES.MYSTERY.callerBonus}P); Auction targets {MODE_SCORING_RULES.AUCTION.winningPointsTarget}+
                PTS (+{MODE_SCORING_RULES.AUCTION.callerBonus}P); Lv.2–11 modes use{' '}
                {MODE_SCORING_RULES.CLASSIC_COMPETITIVE.koThreshold}-Pt KO (+
                {MODE_SCORING_RULES.CLASSIC_COMPETITIVE.callerBonus}P caller, -
                {MODE_SCORING_RULES.CLASSIC_COMPETITIVE.missPenalty}P if missed without Rule Break).
              </p>
            </Panel>
          </div>
        )}

        {tab === 'FINISH_WAYS' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-[var(--sb-gap)]">
            {FINISH_WAYS.map((way) => (
              <div
                key={way.title}
                className={`rounded-[var(--sb-radius-panel)] border p-[var(--sb-panel-pad)] flex flex-col gap-[var(--sb-gap-sm)] ${way.accent}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="sb-heading-section font-extrabold text-white">
                    {way.title}
                  </h3>
                  <span className={`sb-text-secondary font-mono font-bold shrink-0 ${way.badge}`}>
                    {way.timing}
                  </span>
                </div>
                <div className="self-start rounded-[var(--sb-radius)] border border-white/15 bg-black/40 px-2.5 py-1 sb-text-secondary font-bold text-amber-200">
                  {way.bonus}
                </div>
                <p className="sb-text-body text-slate-100">{way.requirement}</p>
              </div>
            ))}
          </div>
        )}

        {tab === 'POWER_CARDS' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-[var(--sb-gap)]">
            {POWER_CARDS_REGISTRY.map((pwr) => (
              <Panel
                key={pwr.id}
                className="flex flex-col justify-between gap-[var(--sb-gap-sm)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="sb-text-secondary font-mono text-amber-300 uppercase">
                      {pwr.badgeCode} · {pwr.activationCondition}
                    </div>
                    <h3 className="sb-heading-section font-extrabold text-white mt-0.5">
                      {pwr.title}
                    </h3>
                  </div>
                  <span className="rounded-[var(--sb-radius)] border border-blue-400/40 bg-blue-500/20 px-2.5 py-1 sb-text-secondary font-mono font-bold text-blue-200 whitespace-nowrap shrink-0 tabular-nums">
                    {pwr.baseBonusPoints > 0
                      ? `+${pwr.baseBonusPoints} PTS`
                      : pwr.category === 'TRADE'
                      ? 'Legend Trade'
                      : pwr.badgeCode}
                  </span>
                </div>
                <p className="sb-text-body text-slate-200">
                  {pwr.effectDescription}
                </p>
              </Panel>
            ))}
          </div>
        )}

        {tab === 'MODES_RANKS' && (
          <div className="flex flex-col gap-[var(--sb-gap)]">
            <div>
              <div className="sb-text-secondary font-mono uppercase tracking-wider text-slate-300 mb-[var(--sb-gap-sm)] flex items-center gap-2 font-bold">
                <Award className="sb-icon-sm text-amber-300" />
                <span>Card Tiers &amp; Point Values</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[var(--sb-gap-sm)]">
                {RANK_ROWS.map((row) => (
                  <Panel
                    key={row.name}
                    className="flex items-center justify-between gap-[var(--sb-gap)]"
                  >
                    <div className="min-w-0">
                      <div className="sb-heading-section text-white">{row.name}</div>
                      <div className="sb-text-secondary text-slate-300">{row.criteria}</div>
                    </div>
                    <span
                      className={`rounded-[var(--sb-radius)] border px-2.5 py-1 sb-text-secondary font-mono font-extrabold whitespace-nowrap shrink-0 tabular-nums ${row.badgeClass}`}
                    >
                      {row.pts}
                    </span>
                  </Panel>
                ))}
              </div>
            </div>

            <div>
              <div className="sb-text-secondary font-mono uppercase tracking-wider text-slate-300 mb-[var(--sb-gap-sm)] flex items-center gap-2 font-bold">
                <CheckCircle2 className="sb-icon-sm text-blue-300" />
                <span>4 Competitive Modes + Practice (0 XP) · Legends = 10P in All</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[var(--sb-gap-sm)]">
                {GAME_MODES.map((m) => (
                  <Panel key={m.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="sb-heading-section font-extrabold text-white">
                        {m.title}
                      </span>
                      <span className="sb-text-secondary font-mono text-rose-300 font-bold tabular-nums">
                        -{m.penaltyPoints}P if missed
                      </span>
                    </div>
                    <div className="sb-text-secondary font-semibold text-amber-200">{m.shortTag}</div>
                    <p className="sb-text-secondary text-slate-300">{m.description}</p>
                  </Panel>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
