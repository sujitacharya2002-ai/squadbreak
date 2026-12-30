import React, { useEffect, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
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
import { Button, Modal } from './ui';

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

  const stats = [
    { label: 'Matches', value: career.matchesPlayed, color: '#fff' },
    { label: `Wins, ${winRate}%`, value: career.wins, color: '#ffd23f' },
    { label: 'Best score', value: career.bestScore, color: '#38bdf8' },
    { label: 'Powers used', value: career.powerCardsActivated, color: '#c9a2ff' },
  ];

  return (
    <Modal
      ariaLabel="Manager Career Profile"
      size="md"
      zLayer="priority"
      onClose={onClose}
      title="Profile"
      panelClassName="sb-pop-wide"
      bodyClassName="sb-pop-split"
      footer={
        <div className="flex items-center justify-between gap-3">
          <Button variant={confirmReset ? 'danger' : 'secondary'} size="md" leftIcon={<RotateCcw />} onClick={handleReset}>
            {confirmReset ? 'Tap again to reset' : 'Reset career'}
          </Button>
          <Button variant="gold" size="md" onClick={onClose} className="min-w-32">
            Done
          </Button>
        </div>
      }
    >
      <section className="sb-profile-me">
        <div className="sb-profile-id">
          <span aria-hidden="true">{career.managerName.slice(0, 2).toUpperCase()}</span>
          <div>
            <strong>{career.managerName}</strong>
            <small>
              Level {rank.level}, {rank.title}
            </small>
          </div>
        </div>
        <div>
          <div className="sb-profile-xp">
            <strong>{career.totalXp.toLocaleString()} XP</strong>
            <small>
              {rank.nextXp !== null
                ? `${(rank.nextXp - career.totalXp).toLocaleString()} to next level`
                : 'Top level reached'}
            </small>
          </div>
          <div className="sb-profile-bar">
            <i style={{ width: `${rank.progressPct}%` }} />
          </div>
        </div>
        <div>
          <label htmlFor="profile-manager-name" className="sb-pop-label">
            Your name
          </label>
          <div className="flex gap-2">
            <input
              id="profile-manager-name"
              type="text"
              maxLength={24}
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSaveName()}
              className="sb-pop-input flex-1"
            />
            <Button variant="primary" size="md" leftIcon={savedFlag ? <Check /> : undefined} onClick={handleSaveName}>
              {savedFlag ? 'Saved' : 'Save'}
            </Button>
          </div>
        </div>
      </section>

      <section className="sb-profile-record">
        <dl className="sb-stat-tiles">
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt>{stat.label}</dt>
              <dd style={{ color: stat.color }}>{stat.value}</dd>
            </div>
          ))}
        </dl>
        <h3 className="sb-pop-label">Last matches</h3>
        {career.history.length === 0 ? (
          <p className="sb-pop-empty">No matches yet</p>
        ) : (
          <ul className="sb-profile-history">
            {career.history.slice(0, 8).map((rec) => (
              <li key={rec.id}>
                <b>
                  {rec.rankPosition}/{rec.totalPlayers}
                </b>
                <span>{rec.league}</span>
                <strong>{rec.finalScore} points</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Modal>
  );
};
