import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  Info,
  Lock,
  Play,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import {
  GAME_MODES_REGISTRY,
  GAME_MODE_CATEGORIES,
  GAME_MODE_BY_ID,
  type GameModeCategory,
  type GameModeId,
} from '../data/gameModesRegistry';
import { POWER_CARD_BY_ID } from '../data/powerCardsRegistry';
import {
  getModeAccessInfo,
  getOverallMasterySummary,
  type SinglePlayerState,
} from '../utils/singlePlayerProgression';
import { getActiveTestingConfig, isDevUiEnabled } from '../config/testingConfig';

interface GameModeCollectionModalProps {
  spState: SinglePlayerState;
  currentModeId?: GameModeId;
  onSelectPlayMode: (modeId: GameModeId) => void;
  onClose: () => void;
}

export const GameModeCollectionModal: React.FC<GameModeCollectionModalProps> = ({
  spState,
  currentModeId,
  onSelectPlayMode,
  onClose,
}) => {
  const [inspectModeId, setInspectModeId] = useState<GameModeId | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | GameModeCategory>('ALL');
  const modesTrackRef = useRef<HTMLDivElement | null>(null);
  const scrollModesTrack = (delta: number) => {
    modesTrackRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };
  const testingCfg = getActiveTestingConfig();
  const showDevUi = isDevUiEnabled();
  const overall = getOverallMasterySummary(spState);
  const inspectedInfo = inspectModeId ? getModeAccessInfo(inspectModeId, spState) : null;
  const visibleModes =
    categoryFilter === 'ALL'
      ? GAME_MODES_REGISTRY
      : GAME_MODES_REGISTRY.filter((m) => m.category === categoryFilter);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Game Mode Collection"
      className="fixed inset-0 z-[85] bg-black/85 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5"
    >
      <div className="w-full max-w-6xl max-h-[92vh] rounded-2xl border border-blue-400/40 bg-[#051438] text-white shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="shrink-0 px-4 sm:px-6 py-3.5 border-b border-blue-400/20 bg-[#041033] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl border border-amber-400/40 bg-amber-500/15 flex items-center justify-center text-amber-300">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg sm:text-xl font-bold text-white leading-tight">
                  11 Game Modes & Mastery Path
                </h2>
                {showDevUi && testingCfg.testingMode && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-cyan-400/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-200 uppercase">
                    <FlaskConical className="w-3 h-3" />
                    Testing Access Active
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300">
                {overall.masteredCount}/{overall.totalModes} Modes Mastered ·{' '}
                {overall.totalWinsAcrossModes}/{overall.totalRequiredWins} Total Mastery Wins ·{' '}
                {overall.permanentPowerCount}/{overall.totalPowerCount} Permanent Power Cards
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 bg-white/5 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </div>

        {/* Body: Filter Strip + Horizontal Scroll Track */}
        <div className="flex-1 min-h-0 flex flex-col justify-between p-4 sm:p-6 gap-4 overflow-hidden">
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['ALL', ...GAME_MODE_CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`h-8 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    categoryFilter === cat
                      ? 'bg-amber-400 text-slate-950'
                      : 'border border-white/15 bg-black/35 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  {cat === 'ALL' ? 'All 11 Modes' : cat}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollModesTrack(-340)}
                aria-label="Scroll game modes left"
                className="w-8 h-8 rounded-lg border border-white/15 bg-black/40 text-slate-200 hover:bg-white/15 flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollModesTrack(340)}
                aria-label="Scroll game modes right"
                className="w-8 h-8 rounded-lg border border-white/15 bg-black/40 text-slate-200 hover:bg-white/15 flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            ref={modesTrackRef}
            className="flex flex-nowrap items-stretch gap-3.5 overflow-x-auto sb-horiz-scroll pb-3 snap-x"
          >
            {visibleModes.map((mode) => {
              const info = getModeAccessInfo(mode.id, spState);
              const isCurrent = currentModeId === mode.id;
              const pwrDef = POWER_CARD_BY_ID[mode.mastery.powerCardId];
              const nextUnlockMode = mode.mastery.unlocksModeId
                ? GAME_MODE_BY_ID[mode.mastery.unlocksModeId]
                : null;
              const nextUnlockPower = mode.mastery.unlocksPowerCardId
                ? POWER_CARD_BY_ID[mode.mastery.unlocksPowerCardId]
                : null;

              return (
                <div
                  key={mode.id}
                  className={`w-[286px] sm:w-[306px] shrink-0 snap-start rounded-xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                    isCurrent
                      ? 'border-amber-400/70 bg-amber-950/20'
                      : info.masteryStatus === 'MASTERED'
                      ? 'border-blue-400/55 bg-blue-950/35'
                      : 'border-white/12 bg-[#020B24]/60 hover:border-blue-400/40'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold text-amber-300">
                            LV.{mode.level}
                          </span>
                          <span className="text-slate-500">·</span>
                          <span className="font-mono text-[11px] text-slate-300 truncate">
                            {mode.category}
                          </span>
                        </div>
                        <h4 className="font-display text-base font-bold text-white leading-snug truncate">
                          {mode.title}
                        </h4>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        {info.accessStatus === 'UNLOCKED' ||
                        (info.accessStatus === 'TESTING_ACCESS' && !showDevUi) ? (
                          <span className="inline-flex items-center gap-1 rounded border border-blue-400/45 bg-blue-500/20 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-blue-200">
                            <CheckCircle2 className="w-2.5 h-2.5" />
                            UNLOCKED
                          </span>
                        ) : info.accessStatus === 'TESTING_ACCESS' ? (
                          <span className="inline-flex items-center gap-1 rounded border border-cyan-400/40 bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-cyan-200">
                            <FlaskConical className="w-2.5 h-2.5" />
                            TESTING
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded border border-slate-500/40 bg-slate-800/60 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-slate-300">
                            <Lock className="w-2.5 h-2.5" />
                            LOCKED
                          </span>
                        )}

                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[9.5px] font-bold ${
                            info.masteryStatus === 'MASTERED'
                              ? 'bg-amber-400/20 text-amber-200 border border-amber-400/40'
                              : info.masteryStatus === 'IN_PROGRESS'
                              ? 'bg-white/10 text-slate-200'
                              : 'bg-black/40 text-slate-400'
                          }`}
                        >
                          {info.masteryStatus === 'MASTERED'
                            ? 'MASTERED 100%'
                            : info.masteryStatus === 'IN_PROGRESS'
                            ? `IN PROGRESS · ${info.masteryPct}%`
                            : 'NOT STARTED'}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-200 leading-relaxed line-clamp-2 min-h-[38px]">
                      {mode.shortSummary}
                    </p>

                    <div className="grid grid-cols-3 gap-1.5 text-center rounded-lg bg-black/35 border border-white/10 p-2 font-mono text-[10.5px]">
                      <div>
                        <div className="text-slate-400 text-[9px]">POWERS</div>
                        <div className="font-bold text-amber-300">
                          {mode.allowedPowerCards.length}/11
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400 text-[9px]">MAX ACT</div>
                        <div className="font-bold text-white">
                          {mode.maxActivations >= 99 ? '1×/Club' : mode.maxActivations}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400 text-[9px]">KO / BONUS</div>
                        <div className="font-bold text-blue-300">
                          {mode.koThreshold ? `${mode.koThreshold} KO` : `+${mode.maxDirectBonus}`}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10.5px] font-mono">
                        <span className="text-slate-300 truncate">
                          {info.wins}/{info.requiredWins} Wins
                          {info.requiredPowerCount > 0
                            ? ` · ${info.powerCount}/${info.requiredPowerCount} ${pwrDef?.shortLabel}`
                            : ''}
                        </span>
                        <span className="text-amber-300 font-bold shrink-0">+{mode.xpReward} XP</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-blue-500 to-rose-500 transition-all"
                          style={{ width: `${info.masteryPct}%` }}
                        />
                      </div>
                      {(nextUnlockMode || nextUnlockPower) && (
                        <div className="text-[10px] text-slate-400 truncate">
                          Unlocks: {nextUnlockMode?.title}
                          {nextUnlockPower ? ` + ${nextUnlockPower.title}` : ''}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={!info.canLaunch}
                      onClick={() => onSelectPlayMode(mode.id)}
                      className={`flex-1 inline-flex items-center justify-center gap-1.5 h-8 rounded-lg text-xs font-bold transition-colors ${
                        info.canLaunch
                          ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer'
                          : 'bg-white/10 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{info.canLaunch ? 'Play Mode' : 'Locked'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectModeId(mode.id)}
                      className="inline-flex items-center justify-center gap-1 h-8 px-3 rounded-lg border border-white/15 bg-white/5 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
                    >
                      <Info className="w-3.5 h-3.5" />
                      <span>Details</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Mode Detail Inspector Sub-Modal */}
        {inspectedInfo && (
          <div className="fixed inset-0 z-[95] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3">
            <div className="w-full max-w-xl rounded-2xl border border-blue-400/50 bg-[#041033] p-5 space-y-4 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-mono text-xs text-amber-300 font-bold">
                    LV.{inspectedInfo.mode.level} · {inspectedInfo.mode.category} · Difficulty{' '}
                    {inspectedInfo.mode.difficultyRating}
                  </div>
                  <h3 className="font-display text-xl font-bold text-white">
                    {inspectedInfo.mode.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectModeId(null)}
                  className="p-1.5 rounded-lg border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="rounded-xl border border-blue-400/35 bg-blue-950/35 p-3 space-y-1">
                  <div className="font-mono text-[10px] font-bold uppercase text-blue-300 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> Winning Conditions (Squad Victory)
                  </div>
                  <p className="text-slate-100">{inspectedInfo.mode.winningConditionSummary}</p>
                </div>

                <div className="rounded-xl border border-amber-400/30 bg-amber-950/25 p-3 space-y-1">
                  <div className="font-mono text-[10px] font-bold uppercase text-amber-300 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" /> 100 KO & Rule Break
                  </div>
                  <p className="text-slate-100">100 KO: {inspectedInfo.mode.ko100Summary}</p>
                  <p className="text-slate-300">
                    Rule Break (5+ Hot Teammates):{' '}
                    {inspectedInfo.mode.ruleBreakSupported
                      ? 'Supported (waives mode penalty at Final Whistle)'
                      : 'Not supported in Balanced Mode'}
                  </p>
                </div>

                <div className="rounded-xl border border-white/15 bg-black/35 p-3 space-y-2">
                  <div className="font-mono text-[10px] font-bold uppercase text-sky-300 flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5" /> Mode-Designated Cumulative Power Cards (
                    {inspectedInfo.mode.allowedPowerCards.length}/11)
                  </div>
                  <p className="text-[11px] text-slate-300">
                    Max Activations: <b>{inspectedInfo.mode.maxActivations}</b> · Max Direct Bonus:{' '}
                    <b>+{inspectedInfo.mode.maxDirectBonus} PTS</b>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {inspectedInfo.mode.allowedPowerCards.map((pid) => {
                      const p = POWER_CARD_BY_ID[pid];
                      return (
                        <span
                          key={pid}
                          className="rounded-md border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] font-semibold text-white"
                          title={p.activationCondition}
                        >
                          {p.title} ({p.badgeCode})
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-xl border border-white/15 bg-black/35 p-3 space-y-1">
                  <div className="font-mono text-[10px] font-bold uppercase text-purple-300">
                    Mastery Goal ({inspectedInfo.masteryPct}%)
                  </div>
                  <p className="text-slate-200">{inspectedInfo.mode.mastery.description}</p>
                  <p className="font-mono text-[11px] text-amber-300">
                    {inspectedInfo.remainingText}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setInspectModeId(null)}
                  className="px-4 py-2 rounded-lg border border-white/15 bg-white/5 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={!inspectedInfo.canLaunch}
                  onClick={() => {
                    const id = inspectedInfo.mode.id;
                    setInspectModeId(null);
                    onSelectPlayMode(id);
                  }}
                  className="px-4 py-2 rounded-lg bg-amber-400 text-slate-950 text-xs font-bold hover:bg-amber-300 cursor-pointer disabled:opacity-40"
                >
                  Launch {inspectedInfo.mode.title}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
