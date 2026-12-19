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
import { StadiumBackdropLayer } from './StadiumBackdropLayer';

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
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pre-Match Briefing"
      className="sb-modal-backdrop z-[82] bg-[#020A22]/85 backdrop-blur-md"
    >
      <StadiumBackdropLayer variant="crimson-blue" opacityClass="opacity-35" />
      <div className="relative z-10 sb-modal-panel-90 rounded-2xl border border-blue-400/50 bg-[#051438]/95 text-white shadow-2xl">
        {/* Header */}
        <div className="shrink-0 px-7 sm:px-9 py-4 border-b border-blue-400/25 bg-[#041033] flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-sm sm:text-base text-amber-300 font-bold">
              <span>LV.{mode.level}</span>
              <span>·</span>
              <span>{mode.category}</span>
              <span>·</span>
              <span>Difficulty {mode.difficultyRating}</span>
              {showDevUi && testingCfg.testingMode && info.accessStatus === 'TESTING_ACCESS' && (
                <span className="inline-flex items-center gap-1 rounded border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-0.5 text-xs text-cyan-200">
                  <FlaskConical className="w-4 h-4" />
                  TESTING ACCESS
                </span>
              )}
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white leading-tight mt-0.5">
              {mode.title} · Match Rules &amp; Briefing
            </h2>
          </div>

          <div className="text-right font-mono text-base">
            <div className="text-slate-200">{league}</div>
            <div className="text-blue-300 font-bold">Formation {formationCode}</div>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-6 sm:p-8 space-y-5 text-base">
          {/* Winning Conditions */}
          <div className="rounded-2xl border border-blue-400/40 bg-[#081F56]/60 p-5 sm:p-6 space-y-2.5">
            <div className="font-mono text-sm sm:text-base font-bold uppercase text-blue-300 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5" />
              Winning Conditions (Squad Victory)
            </div>
            <p className="text-slate-100 text-base sm:text-lg leading-relaxed">{mode.winningConditionSummary}</p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              {mode.objectives.map((obj) => (
                <span
                  key={obj.id}
                  className="rounded-lg border border-blue-400/35 bg-[#020B24]/60 px-3.5 py-1.5 font-mono text-sm text-blue-200"
                >
                  {obj.label}
                </span>
              ))}
            </div>
          </div>

          {/* Limits & 100 KO Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-white/15 bg-[#020B24]/60 p-5">
              <div className="font-mono text-sm uppercase text-slate-300">
                Max Power Activations
              </div>
              <div className="font-display text-3xl font-extrabold text-amber-300 mt-1">
                {mode.maxActivations} / Match
              </div>
              <div className="text-sm text-slate-300 mt-1">Bonus + Trade combined</div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-[#020B24]/60 p-5">
              <div className="font-mono text-sm uppercase text-slate-300">
                Max Direct Bonus Cap
              </div>
              <div className="font-display text-3xl font-extrabold text-blue-300 mt-1">
                +{mode.maxDirectBonus} PTS
              </div>
              <div className="text-sm text-slate-300 mt-1">Excess bonus capped down</div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-[#020B24]/60 p-5">
              <div className="font-mono text-sm uppercase text-slate-300">
                Victory XP Reward
              </div>
              <div className="font-display text-3xl font-extrabold text-sky-300 mt-1">
                +{mode.xpReward} XP
              </div>
              <div className="text-sm text-slate-300 mt-1">
                {mode.koThreshold ?? 100} KO: {mode.ko100Summary.split('+')[0]}
              </div>
            </div>
          </div>

          {/* Knockout & Rule Break */}
          <div className="rounded-2xl border border-amber-400/30 bg-amber-950/20 p-5 sm:p-6 space-y-2">
            <div className="font-mono text-sm sm:text-base font-bold uppercase text-amber-300 flex items-center gap-2">
              <Sparkles className="w-5 h-5" />
              {mode.koThreshold ?? 100}-Point Knockout &amp; Rule Break
            </div>
            <p className="text-base sm:text-lg text-slate-100 leading-relaxed">
              <b>{scoringSummary.koThreshold} KO:</b> {mode.ko100Summary} ·{' '}
              <b>Winner:</b> {scoringSummary.callerBonusLabel} · <b>Penalty:</b> {scoringSummary.defeatPenaltyLabel}
            </p>
            <p className="text-base text-slate-200 leading-relaxed">
              <b>Rule Break:</b>{' '}
              {mode.ruleBreakSupported
                ? '5+ Hot Player teammates waive the mode penalty at Final Whistle (mode winning objectives remain required for Squad Victory).'
                : 'Disabled in Balanced Mode (exact 5G / 4S / 2E counts enforced; Legends act as rarity jokers).'}
            </p>
          </div>

          {/* Cumulative Mode Power Cards */}
          <div className="rounded-2xl border border-white/15 bg-black/35 p-5 sm:p-6 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="font-mono text-sm sm:text-base font-bold uppercase text-sky-300 flex items-center gap-2">
                <Zap className="w-5 h-5" />
                Mode-Designated Power Cards ({mode.allowedPowerCards.length}/11 Manual)
              </div>
              {showDevUi && testingCfg.temporaryModeSpecificPowerCardAccess && (
                <span className="text-sm font-mono text-cyan-300">
                  Temporary Mode Access (Testing)
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {mode.allowedPowerCards.map((pid) => {
                const p = POWER_CARD_BY_ID[pid];
                return (
                  <div
                    key={pid}
                    className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-base text-white truncate">
                        {p.title}{' '}
                        <span className="font-mono text-xs text-slate-300">
                          (Lv.{p.firstAvailableLevel})
                        </span>
                      </div>
                      <div className="text-sm text-slate-300 truncate mt-0.5">
                        {p.activationCondition}
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-bold text-amber-300">
                      {p.badgeCode}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mastery Progress */}
          <div className="rounded-2xl border border-purple-400/30 bg-purple-950/20 p-5 sm:p-6 space-y-2.5">
            <div className="flex items-center justify-between text-sm sm:text-base font-mono">
              <span className="font-bold text-purple-200 flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-300" />
                Mastery Progress: {info.masteryPct}%
              </span>
              <span className="text-amber-300 font-bold">
                {info.wins}/{info.requiredWins} Wins
                {info.requiredPowerCount > 0
                  ? ` · ${info.powerCount}/${info.requiredPowerCount} ${masteryPwr?.shortLabel}`
                  : ''}
              </span>
            </div>
            <div className="h-3 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-purple-400 to-amber-400 transition-all"
                style={{ width: `${info.masteryPct}%` }}
              />
            </div>
            <p className="text-sm sm:text-base text-slate-200">{mode.mastery.description}</p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="shrink-0 px-7 sm:px-9 py-4 border-t border-blue-400/25 bg-[#041033] flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 h-12 px-6 rounded-xl border border-blue-400/35 bg-[#081F56] text-base font-bold text-slate-200 hover:bg-[#0D2B75] cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>Back</span>
          </button>

          <button
            type="button"
            onClick={onStartMatch}
            className="inline-flex items-center gap-2.5 h-14 px-9 rounded-xl bg-gradient-to-r from-[#C8102E] to-[#E11D38] text-white font-display text-lg font-extrabold hover:brightness-110 cursor-pointer shadow-lg"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Start Match</span>
          </button>
        </div>
      </div>
    </div>
  );
};
