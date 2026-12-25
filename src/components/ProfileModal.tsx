import React, { useEffect, useState } from 'react';
import {
  Award,
  Check,
  Flame,
  RotateCcw,
  Shield,
  Trophy,
  User,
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
import { Button, Modal, Panel } from './ui';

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

  return (
    <Modal
      ariaLabel="Manager Career Profile"
      size="md"
      zLayer="priority"
      onClose={onClose}
      title={
        <span className="inline-flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg border border-amber-300/50 bg-amber-400/15 inline-flex items-center justify-center shrink-0">
            <User className="w-4 h-4 text-amber-300" />
          </span>
          <span>Manager Profile</span>
        </span>
      }
      subtitle="Career rank, XP progress, and match stats"
      bodyClassName="p-[var(--sb-panel-pad)] space-y-[var(--sb-gap)]"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-[var(--sb-gap)]">
          <Button
            variant={confirmReset ? 'danger' : 'ghost'}
            size="sm"
            leftIcon={<RotateCcw />}
            onClick={handleReset}
            className={confirmReset ? '' : 'border-rose-400/35 bg-rose-950/40 text-rose-200 hover:bg-rose-900/50'}
          >
            {confirmReset ? 'Click Again to Reset XP' : 'Reset Career'}
          </Button>

          <Button variant="primary" size="md" onClick={onClose}>
            Done
          </Button>
        </div>
      }
    >
      {/* Rank & XP Progress Card */}
      <Panel tone="gold" className="space-y-[var(--sb-gap)]">
        <div className="flex flex-wrap items-center justify-between gap-[var(--sb-gap)]">
          <div className="flex items-center gap-[var(--sb-gap)]">
            <Award className="sb-icon-lg text-amber-300" />
            <div>
              <div className="flex items-center gap-[var(--sb-gap-sm)]">
                <span className="sb-heading-section text-white">
                  {career.managerName}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-[var(--sb-radius)] border sb-text-secondary font-mono font-bold ${rank.badgeColor}`}
                >
                  Lv.{rank.level} · {rank.title}
                </span>
              </div>
              <div className="sb-text-secondary text-slate-300 mt-0.5">
                {rank.nextXp !== null
                  ? `${(rank.nextXp - career.totalXp).toLocaleString()} XP until next rank`
                  : 'Maximum Manager Rank Reached'}
              </div>
            </div>
          </div>

          <div className="text-right">
            <div className="font-mono sb-heading-page font-black text-amber-300 tabular-nums">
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
      </Panel>

      {/* Manager Name Editor */}
      <Panel className="space-y-[var(--sb-gap-sm)]">
        <label
          htmlFor="profile-manager-name"
          className="block font-mono sb-text-secondary font-bold uppercase tracking-wider text-blue-300"
        >
          Manager / Display Name
        </label>
        <div className="flex items-center gap-[var(--sb-gap-sm)]">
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
            className="flex-1 min-w-0 h-[var(--sb-btn-h-md)] rounded-[var(--sb-radius)] border border-blue-400/35 bg-[#041033]/85 px-3.5 text-[length:var(--sb-text-body)] font-semibold text-white focus:outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-400/40"
          />
          <Button
            variant="primary"
            size="md"
            leftIcon={savedFlag ? <Check /> : undefined}
            onClick={handleSaveName}
          >
            {savedFlag ? 'Saved' : 'Save Name'}
          </Button>
        </div>
      </Panel>

      {/* Career Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-[var(--sb-gap-sm)]">
        <Panel>
          <div className="flex items-center gap-1.5 sb-text-secondary font-mono text-slate-300">
            <Shield className="sb-icon-sm text-blue-300" />
            <span>Matches</span>
          </div>
          <div className="sb-heading-page text-white mt-1 tabular-nums">
            {career.matchesPlayed}
          </div>
        </Panel>

        <Panel>
          <div className="flex items-center gap-1.5 sb-text-secondary font-mono text-slate-300">
            <Trophy className="sb-icon-sm text-amber-300" />
            <span>Wins ({winRate}%)</span>
          </div>
          <div className="sb-heading-page text-amber-300 mt-1 tabular-nums">
            {career.wins}
          </div>
        </Panel>

        <Panel>
          <div className="flex items-center gap-1.5 sb-text-secondary font-mono text-slate-300">
            <Flame className="sb-icon-sm text-rose-400" />
            <span>Best Score</span>
          </div>
          <div className="sb-heading-page text-blue-300 mt-1 tabular-nums">
            {career.bestScore} PTS
          </div>
        </Panel>

        <Panel>
          <div className="flex items-center gap-1.5 sb-text-secondary font-mono text-slate-300">
            <Zap className="sb-icon-sm text-purple-300" />
            <span>Powers Used</span>
          </div>
          <div className="sb-heading-page text-purple-200 mt-1 tabular-nums">
            {career.powerCardsActivated}
          </div>
        </Panel>

        <Panel>
          <div className="sb-text-secondary font-mono text-slate-300">Practice Runs</div>
          <div className="sb-heading-page text-sky-300 mt-1 tabular-nums">
            {career.practiceCompleted}
          </div>
        </Panel>

        <Panel>
          <div className="sb-text-secondary font-mono text-slate-300">Room Wins</div>
          <div className="sb-heading-page text-amber-200 mt-1 tabular-nums">
            {career.multiplayerWins}
          </div>
        </Panel>
      </div>

      {/* Recent Match History */}
      <Panel className="space-y-[var(--sb-gap-sm)]">
        <div className="font-mono sb-text-secondary font-bold uppercase tracking-wider text-slate-300">
          Recent Match History
        </div>
        {career.history.length === 0 ? (
          <p className="sb-text-secondary text-slate-400 py-1">
            No completed matches yet. Finish a Single Player or Room match to earn XP and build your record.
          </p>
        ) : (
          <div className="space-y-[var(--sb-gap-sm)] max-h-40 overflow-y-auto sb-market-scroll pr-1">
            {career.history.slice(0, 8).map((rec) => (
              <div
                key={rec.id}
                className="rounded-[var(--sb-radius)] border border-white/10 bg-white/5 px-[var(--sb-panel-pad)] py-[var(--sb-gap-sm)] flex items-center justify-between gap-[var(--sb-gap-sm)] sb-text-secondary"
              >
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">
                    {rec.league} · {rec.modeType}
                  </div>
                  <div className="text-slate-300 truncate">
                    {rec.finishLabel} · #{rec.rankPosition}/{rec.totalPlayers}
                  </div>
                </div>
                <div className="text-right shrink-0 font-mono">
                  <div className="font-bold text-amber-300 tabular-nums">
                    {rec.finalScore} PTS
                  </div>
                  <div className="text-blue-300 tabular-nums">
                    +{rec.xpEarned} XP
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </Modal>
  );
};
