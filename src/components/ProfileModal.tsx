import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  Check,
  Flame,
  RotateCcw,
  Shield,
  Trophy,
  User,
  X,
  Zap,
} from 'lucide-react';
import {
  CareerProfile,
  getManagerRank,
  loadCareerProfile,
  resetCareerProfile,
  subscribeCareerProfile,
  updateCareerManagerName,
} from '../utils/careerProfile';
import { GameSettings } from '../utils/gameSettings';
import { resetSinglePlayerProgression } from '../utils/singlePlayerProgression';
import { useGameCanvasPortalTarget } from './GameViewport';
import { StadiumBackdropLayer } from './StadiumBackdropLayer';

interface ProfileModalProps {
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onResetXp?: () => void;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  settings,
  onUpdateSettings,
  onResetXp,
  onClose,
}) => {
  const [career, setCareer] = useState<CareerProfile>(() => loadCareerProfile());
  const [nameDraft, setNameDraft] = useState<string>(() =>
    loadCareerProfile().managerName || settings.playerName || 'Manager'
  );
  const [savedFlag, setSavedFlag] = useState<boolean>(false);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);

  useEffect(() => {
    return subscribeCareerProfile((next) => {
      setCareer(next);
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const rank = getManagerRank(career.totalXp);
  const winRate =
    career.matchesPlayed > 0
      ? Math.round((career.wins / career.matchesPlayed) * 100)
      : 0;

  const handleSaveName = () => {
    const cleaned = nameDraft.trim().slice(0, 24) || 'Manager';
    updateCareerManagerName(cleaned);
    onUpdateSettings({ playerName: cleaned });
    setNameDraft(cleaned);
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 1800);
  };

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    resetCareerProfile();
    resetSinglePlayerProgression();
    onResetXp?.();
    setConfirmReset(false);
  };

  const portalTarget = useGameCanvasPortalTarget();

  const modal = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Manager Career Profile"
      className="sb-modal-backdrop z-[90] bg-[#020A22]/85 backdrop-blur-md"
    >
      <StadiumBackdropLayer variant="crimson-blue" opacityClass="opacity-35" />
      <div className="relative z-10 sb-modal-panel max-w-2xl rounded-2xl border border-blue-400/40 bg-gradient-to-b from-[#081F56]/95 via-[#051438]/95 to-[#020B24]/98 text-white shadow-2xl">
        {/* Modal Header */}
        <div className="shrink-0 px-4 sm:px-5 py-3 sm:py-3.5 border-b border-blue-400/20 flex items-center justify-between gap-3 bg-[#041033]/80">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl border border-amber-300/50 bg-amber-400/15 flex items-center justify-center shrink-0">
              <User className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-extrabold text-white truncate">
                Manager Profile
              </h2>
              <p className="text-xs text-blue-200/80 truncate">
                Career rank, XP progress, and match stats
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Profile"
            className="w-9 h-9 rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 flex items-center justify-center text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content Inside Modal */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-5 space-y-4">
          {/* Rank & XP Progress Card */}
          <div className="rounded-xl border border-amber-300/35 bg-[#041033]/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Award className="w-6 h-6 text-amber-300 shrink-0" />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-base font-extrabold text-white">
                      {career.managerName}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded border text-[10.5px] font-mono font-bold ${rank.badgeColor}`}
                    >
                      Lv.{rank.level} · {rank.title}
                    </span>
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5">
                    {rank.nextXp !== null
                      ? `${(rank.nextXp - career.totalXp).toLocaleString()} XP until next rank`
                      : 'Maximum Manager Rank Reached'}
                  </div>
                </div>
              </div>

              <div className="text-right">
                <div className="font-mono text-xl font-black text-amber-300 tabular-nums">
                  {career.totalXp.toLocaleString()} XP
                </div>
              </div>
            </div>

            <div className="w-full h-2.5 rounded-full bg-black/50 border border-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-500 via-rose-500 to-amber-400 transition-all duration-300"
                style={{ width: `${rank.progressPct}%` }}
              />
            </div>
          </div>

          {/* Manager Name Editor */}
          <div className="rounded-xl border border-white/15 bg-black/30 p-3.5 space-y-2">
            <label
              htmlFor="profile-manager-name"
              className="block font-mono text-[11px] font-bold uppercase tracking-wider text-blue-300"
            >
              Manager / Display Name
            </label>
            <div className="flex items-center gap-2">
              <input
                id="profile-manager-name"
                type="text"
                maxLength={24}
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveName();
                }}
                placeholder="Enter Manager Name"
                className="flex-1 min-w-0 h-10 rounded-xl border border-blue-400/30 bg-[#041033]/75 px-3.5 text-sm font-semibold text-white focus:outline-none focus:border-blue-300"
              />
              <button
                type="button"
                onClick={handleSaveName}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-blue-600 text-white font-display text-xs font-extrabold hover:bg-blue-500 cursor-pointer whitespace-nowrap shrink-0 shadow-md"
              >
                {savedFlag ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Saved</span>
                  </>
                ) : (
                  <span>Save Name</span>
                )}
              </button>
            </div>
          </div>

          {/* Career Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-300">
                <Shield className="w-3.5 h-3.5 text-blue-300" />
                <span>Matches</span>
              </div>
              <div className="font-display text-xl font-extrabold text-white mt-1 tabular-nums">
                {career.matchesPlayed}
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-300">
                <Trophy className="w-3.5 h-3.5 text-amber-300" />
                <span>Wins ({winRate}%)</span>
              </div>
              <div className="font-display text-xl font-extrabold text-amber-300 mt-1 tabular-nums">
                {career.wins}
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-300">
                <Flame className="w-3.5 h-3.5 text-rose-400" />
                <span>Best Score</span>
              </div>
              <div className="font-display text-xl font-extrabold text-blue-300 mt-1 tabular-nums">
                {career.bestScore} PTS
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-300">
                <Zap className="w-3.5 h-3.5 text-purple-300" />
                <span>Powers Used</span>
              </div>
              <div className="font-display text-xl font-extrabold text-purple-200 mt-1 tabular-nums">
                {career.powerCardsActivated}
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <div className="text-[11px] font-mono text-slate-300">Practice Runs</div>
              <div className="font-display text-xl font-extrabold text-sky-300 mt-1 tabular-nums">
                {career.practiceCompleted}
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <div className="text-[11px] font-mono text-slate-300">Room Wins</div>
              <div className="font-display text-xl font-extrabold text-amber-200 mt-1 tabular-nums">
                {career.multiplayerWins}
              </div>
            </div>
          </div>

          {/* Recent Match History */}
          <div className="rounded-xl border border-white/10 bg-black/30 p-3.5 space-y-2">
            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-300">
              Recent Match History
            </div>
            {career.history.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">
                No completed matches yet. Finish a Single Player or Room match to earn XP and build your record.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {career.history.slice(0, 8).map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">
                        {rec.league} · {rec.modeType}
                      </div>
                      <div className="text-[10.5px] text-slate-300 truncate">
                        {rec.finishLabel} · #{rec.rankPosition}/{rec.totalPlayers}
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono">
                      <div className="font-bold text-amber-300 tabular-nums">
                        {rec.finalScore} PTS
                      </div>
                      <div className="text-[10px] text-blue-300 tabular-nums">
                        +{rec.xpEarned} XP
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 px-4 sm:px-5 py-3 border-t border-blue-400/20 bg-[#041033]/80 flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={handleReset}
            className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap ${
              confirmReset
                ? 'border-rose-400 bg-[#C8102E] text-white'
                : 'border-rose-400/35 bg-rose-950/40 text-rose-200 hover:bg-rose-900/50'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{confirmReset ? 'Click Again to Reset XP' : 'Reset Career'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="h-9 px-5 rounded-xl bg-white text-slate-950 font-display text-xs font-extrabold hover:bg-blue-50 cursor-pointer whitespace-nowrap"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );

  return portalTarget ? createPortal(modal, portalTarget) : modal;
};
