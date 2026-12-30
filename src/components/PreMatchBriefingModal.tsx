import React from 'react';
import {
  ArrowLeft,
  FlaskConical,
  Play,
  ShieldCheck,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import type { LeagueName } from '../data/gddData';
import type { GameModeId } from '../data/gameModesRegistry';
import { POWER_CARD_BY_ID } from '../data/powerCardsRegistry';
import { getModeAccessInfo, type SinglePlayerState } from '../utils/singlePlayerProgression';
import { getActiveTestingConfig, isDevUiEnabled } from '../config/testingConfig';
import { getModeScoringSummary } from '../config/rulesConfig';
import { Button, Modal, Panel } from './ui';

interface PreMatchBriefingModalProps {
  modeId: GameModeId;
  league: LeagueName;
  formationCode: string;
  spState: SinglePlayerState;
  onStartMatch: () => void;
  onBack: () => void;
}

export const PreMatchBriefingModal: React.FC<PreMatchBriefingModalProps> = ({
  modeId,
  league,
  formationCode,
  spState,
  onStartMatch,
  onBack,
}) => {
  const info = getModeAccessInfo(modeId, spState);
  const { mode } = info;
  const testingCfg = getActiveTestingConfig();
  const showDevUi = isDevUiEnabled();
  const scoringSummary = getModeScoringSummary(mode.id);
  const masteryPwr = POWER_CARD_BY_ID[mode.mastery.powerCardId];

  return (
    <Modal
      ariaLabel="Pre-Match Briefing"
      size="xl"
      zLayer="overlay"
      onClose={onBack}
      title={`${mode.title} · Match Rules & Briefing`}
      subtitle={
        <span className="inline-flex items-center gap-2 font-mono text-amber-300 font-bold flex-wrap">
          <span>LV.{mode.level}</span>
          <span>·</span>
          <span>{mode.category}</span>
          <span>·</span>
          <span>Difficulty {mode.difficultyRating}</span>
          {showDevUi && testingCfg.testingMode && info.accessStatus === 'TESTING_ACCESS' && (
            <span className="inline-flex items-center gap-1 rounded border border-cyan-400/40 bg-cyan-500/15 px-2 py-0.5 text-[11px] text-cyan-200">
              <FlaskConical className="w-3.5 h-3.5" />
              TESTING ACCESS
            </span>
          )}
        </span>
      }
      headerRight={
        <div className="text-right font-mono text-xs sm:text-sm hidden sm:block mr-1">
          <div className="text-slate-200">{league}</div>
          <div className="text-blue-300 font-bold">Formation {formationCode}</div>
        </div>
      }
      bodyClassName="p-4 sm:p-6 space-y-4 sm:space-y-5"
      footer={
        <div className="flex items-center justify-between gap-3">
          <Button
            variant="secondary"
            size="lg"
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={onBack}
          >
            Back
          </Button>
          <Button
            variant="danger"
            size="lg"
            leftIcon={<Play className="w-4 h-4 fill-current" />}
            onClick={onStartMatch}
            className="px-7"
          >
            Start Match
          </Button>
        </div>
      }
    >
      {/* Winning Conditions */}
      <Panel tone="highlight" className="space-y-2.5">
        <div className="font-mono text-xs sm:text-sm font-bold uppercase text-blue-300 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5" />
          Winning Conditions (Squad Victory)
        </div>
        <p className="text-slate-100 text-sm sm:text-base leading-relaxed">
          {mode.winningConditionSummary}
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          {mode.objectives.map((obj) => (
            <span
              key={obj.id}
              className="rounded-lg border border-blue-400/35 bg-[#020B24]/60 px-3 py-1 font-mono text-xs sm:text-sm text-blue-200"
            >
              {obj.label}
            </span>
          ))}
        </div>
      </Panel>

      {/* Limits & 100 KO Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <Panel>
          <div className="font-mono text-xs uppercase text-slate-300">
            Max Power Activations
          </div>
          <div className="font-display text-2xl sm:text-3xl font-extrabold text-amber-300 mt-1 tabular-nums">
            {mode.maxActivations} / Match
          </div>
          <div className="text-xs sm:text-sm text-slate-300 mt-1">Bonus + Trade combined</div>
        </Panel>

        <Panel>
          <div className="font-mono text-xs uppercase text-slate-300">
            Max Direct Bonus Cap
          </div>
          <div className="font-display text-2xl sm:text-3xl font-extrabold text-blue-300 mt-1 tabular-nums">
            +{mode.maxDirectBonus} PTS
          </div>
          <div className="text-xs sm:text-sm text-slate-300 mt-1">Excess bonus capped down</div>
        </Panel>

        <Panel>
          <div className="font-mono text-xs uppercase text-slate-300">
            Victory XP Reward
          </div>
          <div className="font-display text-2xl sm:text-3xl font-extrabold text-sky-300 mt-1 tabular-nums">
            +{mode.xpReward} XP
          </div>
          <div className="text-xs sm:text-sm text-slate-300 mt-1">
            {mode.koThreshold ?? 100} KO: {mode.ko100Summary.split('+')[0]}
          </div>
        </Panel>
      </div>

      {/* Knockout & Rule Break */}
      <Panel tone="gold" className="space-y-2">
        <div className="font-mono text-xs sm:text-sm font-bold uppercase text-amber-300 flex items-center gap-2">
          <Sparkles className="w-4 h-4 sm:w-5 sm:h-5" />
          {mode.koThreshold ?? 100}-Point Knockout &amp; Rule Break
        </div>
        <p className="text-sm sm:text-base text-slate-100 leading-relaxed">
          <b>{scoringSummary.koThreshold} KO:</b> {mode.ko100Summary} ·{' '}
          <b>Winner:</b> {scoringSummary.callerBonusLabel} · <b>Penalty:</b> {scoringSummary.defeatPenaltyLabel}
        </p>
        <p className="text-sm text-slate-200 leading-relaxed">
          <b>Rule Break:</b>{' '}
          {mode.ruleBreakSupported
            ? '5+ Hot Player teammates waive the mode penalty at Final Whistle (mode winning objectives remain required for Squad Victory).'
            : 'Disabled in Balanced Mode (exact 5G / 4S / 2E counts enforced; Legends act as rarity jokers).'}
        </p>
      </Panel>

      {/* Cumulative Mode Power Cards */}
      <Panel className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-mono text-xs sm:text-sm font-bold uppercase text-sky-300 flex items-center gap-2">
            <Zap className="w-4 h-4 sm:w-5 sm:h-5" />
            Mode-Designated Power Cards ({mode.allowedPowerCards.length}/11 Manual)
          </div>
          {showDevUi && testingCfg.temporaryModeSpecificPowerCardAccess && (
            <span className="text-xs font-mono text-cyan-300">
              Temporary Mode Access (Testing)
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {mode.allowedPowerCards.map((pid) => {
            const p = POWER_CARD_BY_ID[pid];
            return (
              <div
                key={pid}
                className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-bold text-sm text-white truncate">
                    {p.title}{' '}
                    <span className="font-mono text-[11px] text-slate-300">
                      (Lv.{p.firstAvailableLevel})
                    </span>
                  </div>
                  <div className="text-xs text-slate-300 truncate mt-0.5">
                    {p.activationCondition}
                  </div>
                </div>
                <span className="shrink-0 font-mono text-xs font-bold text-amber-300">
                  {p.badgeCode}
                </span>
              </div>
            );
          })}
        </div>
      </Panel>

      {/* Mastery Progress */}
      <Panel className="border-purple-400/35 bg-purple-950/20 space-y-2.5">
        <div className="flex items-center justify-between text-xs sm:text-sm font-mono tabular-nums">
          <span className="font-bold text-purple-200 flex items-center gap-2">
            <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300" />
            Mastery Progress: {info.masteryPct}%
          </span>
          <span className="text-amber-300 font-bold">
            {info.wins}/{info.requiredWins} Wins
            {info.requiredPowerCount > 0
              ? ` · ${info.powerCount}/${info.requiredPowerCount} ${masteryPwr?.shortLabel}`
              : ''}
          </span>
        </div>
        <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-purple-400 to-amber-400 transition-all"
            style={{ width: `${info.masteryPct}%` }}
          />
        </div>
        <p className="text-xs sm:text-sm text-slate-200">{mode.mastery.description}</p>
      </Panel>
    </Modal>
  );
};
