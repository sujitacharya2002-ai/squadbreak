import React, { useState } from 'react';
import {
  Check,
  Gauge,
  Maximize2,
  Palette,
  RotateCcw,
  Settings,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BACKGROUND_THEME_LIST,
  BotSpeedId,
  GameSettings,
} from '../utils/gameSettings';
import { playCardPlace, playGameUpChime } from '../utils/soundFx';
import { Button, Modal, Panel } from './ui';

interface GameSettingsModalProps {
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onResetXp: () => void;
  onClose: () => void;
}

const SPEED_OPTIONS: { id: BotSpeedId; label: string; note: string }[] = [
  { id: 'fast', label: 'Fast', note: 'Quick turns' },
  { id: 'normal', label: 'Normal', note: 'Balanced pace' },
  { id: 'relaxed', label: 'Relaxed', note: 'Easy to follow' },
];

export const GameSettingsModal: React.FC<GameSettingsModalProps> = ({
  settings,
  onUpdateSettings,
  onResetXp,
  onClose,
}) => {
  const [confirmResetXp, setConfirmResetXp] = useState<boolean>(false);
  const [xpResetDone, setXpResetDone] = useState<boolean>(false);

  const handleToggleSound = () => {
    const next = !settings.soundEnabled;
    onUpdateSettings({ soundEnabled: next });
    if (next) {
      playCardPlace(true);
    }
  };

  const handleConfirmResetXp = () => {
    onResetXp();
    setConfirmResetXp(false);
    setXpResetDone(true);
    playCardPlace(settings.soundEnabled);
    window.setTimeout(() => setXpResetDone(false), 2200);
  };

  return (
    <Modal
      ariaLabel="SquadBreak Game Settings"
      size="md"
      zLayer="overlay"
      onClose={onClose}
      title={
        <span className="inline-flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg border border-blue-400/40 bg-[#081F56] inline-flex items-center justify-center text-blue-300 shrink-0">
            <Settings className="w-4 h-4" />
          </span>
          <span>Game Settings</span>
        </span>
      }
      subtitle="Customize arena theme, sound effects, turn pace, and fullscreen view."
      bodyClassName="p-[var(--sb-panel-pad)] space-y-[var(--sb-gap)]"
      footer={
        <div className="flex items-center justify-end">
          <Button variant="danger" size="md" onClick={onClose}>
            Save &amp; Done
          </Button>
        </div>
      }
    >
      {/* 1. Background Theme */}
      <section className="space-y-[var(--sb-gap-sm)]">
        <div className="flex items-center gap-[var(--sb-gap-sm)] sb-text-secondary font-semibold text-blue-300">
          <Palette className="sb-icon-sm" />
          <span>Arena &amp; Table Background</span>
        </div>
        <div className="grid grid-cols-1 min-[400px]:grid-cols-2 gap-[var(--sb-gap-sm)]">
          {BACKGROUND_THEME_LIST.map((theme) => {
            const selected = settings.backgroundTheme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => {
                  onUpdateSettings({ backgroundTheme: theme.id });
                  playCardPlace(settings.soundEnabled);
                }}
                className={`rounded-[var(--sb-radius)] border p-[var(--sb-panel-pad)] text-left transition-colors cursor-pointer flex items-center gap-[var(--sb-gap)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                  selected
                    ? 'border-red-400 bg-[#C8102E]/20 shadow-md'
                    : 'border-blue-400/20 bg-[#051438]/75 hover:border-blue-300/45'
                }`}
              >
                <div
                  className={`w-[var(--sb-btn-h-sm)] h-[var(--sb-btn-h-sm)] rounded-[var(--sb-radius)] border border-white/25 shrink-0 flex items-center justify-center ${theme.swatchClass}`}
                >
                  {selected && <Check className="sb-icon-sm text-white" />}
                </div>
                <div className="min-w-0">
                  <div className="sb-text-body font-bold text-white truncate">{theme.label}</div>
                  <div className="sb-text-secondary text-slate-400 truncate">{theme.subtitle}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Sound Effects */}
      <Panel className="flex flex-wrap items-center justify-between gap-[var(--sb-gap)]">
        <div className="flex items-center gap-[var(--sb-gap)]">
          <div
            className={`w-[var(--sb-btn-h-sm)] h-[var(--sb-btn-h-sm)] rounded-[var(--sb-radius)] border flex items-center justify-center shrink-0 ${
              settings.soundEnabled
                ? 'border-blue-400/45 bg-blue-500/20 text-blue-300'
                : 'border-white/15 bg-white/5 text-slate-400'
            }`}
          >
            {settings.soundEnabled ? (
              <Volume2 className="sb-icon-sm" />
            ) : (
              <VolumeX className="sb-icon-sm" />
            )}
          </div>
          <div>
            <div className="sb-text-body font-semibold text-white">Sound Effects</div>
            <div className="sb-text-secondary text-slate-400">
              Card draw, swap, discard, and match chimes.
            </div>
          </div>
        </div>
        <div className="flex items-center gap-[var(--sb-gap-sm)]">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => playGameUpChime(true)}
          >
            Test Sound
          </Button>
          <Button
            variant={settings.soundEnabled ? 'primary' : 'secondary'}
            size="sm"
            onClick={handleToggleSound}
          >
            {settings.soundEnabled ? 'SFX On' : 'SFX Off'}
          </Button>
        </div>
      </Panel>

      {/* 3. Opponent Turn Speed & Fullscreen Default */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-[var(--sb-gap)]">
        <Panel className="space-y-[var(--sb-gap-sm)]">
          <div className="flex items-center gap-[var(--sb-gap-sm)] sb-text-secondary font-semibold text-blue-300">
            <Gauge className="sb-icon-sm" />
            <span>Opponent Turn Speed</span>
          </div>
          <div className="grid grid-cols-3 gap-[var(--sb-gap-sm)]">
            {SPEED_OPTIONS.map((opt) => {
              const active = settings.botSpeed === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ botSpeed: opt.id })}
                  className={`rounded-[var(--sb-radius)] border py-[var(--sb-gap-sm)] px-1.5 text-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                    active
                      ? 'border-red-400 bg-[#C8102E]/25 text-white'
                      : 'border-white/15 bg-[#020B24]/50 text-slate-300 hover:bg-white/5'
                  }`}
                >
                  <div className="text-[length:var(--sb-text-btn-sm)] font-bold">{opt.label}</div>
                  <div className="text-[length:var(--sb-text-micro)] text-slate-400">{opt.note}</div>
                </button>
              );
            })}
          </div>
        </Panel>

        <Panel className="flex flex-col justify-between gap-[var(--sb-gap)]">
          <div className="flex items-center gap-[var(--sb-gap-sm)] sb-text-secondary font-semibold text-blue-300">
            <Maximize2 className="sb-icon-sm" />
            <span>Table Layout</span>
          </div>
          <div className="flex items-center justify-between gap-[var(--sb-gap)]">
            <div className="sb-text-secondary text-slate-300">
              Launch active matches in immersive fullscreen table view.
            </div>
            <Button
              variant={settings.autoFullscreen ? 'primary' : 'secondary'}
              size="sm"
              onClick={() =>
                onUpdateSettings({ autoFullscreen: !settings.autoFullscreen })
              }
            >
              {settings.autoFullscreen ? 'Enabled' : 'Off'}
            </Button>
          </div>
        </Panel>
      </div>

      {/* 4. Manager Name & Reset XP */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-[var(--sb-gap)]">
        <Panel className="space-y-[var(--sb-gap-sm)]">
          <label
            htmlFor="squadbreak-player-name"
            className="flex items-center gap-[var(--sb-gap-sm)] sb-text-secondary font-semibold text-blue-300"
          >
            <User className="sb-icon-sm" />
            <span>Manager Display Name</span>
          </label>
          <input
            id="squadbreak-player-name"
            type="text"
            maxLength={18}
            value={settings.playerName}
            onChange={(e) => onUpdateSettings({ playerName: e.target.value })}
            placeholder="You"
            className="w-full h-[var(--sb-btn-h-md)] rounded-[var(--sb-radius)] border border-blue-400/30 bg-[#020B24] px-3 text-[length:var(--sb-text-body)] font-medium text-white focus:outline-none focus:ring-2 focus:ring-blue-400"
          />
        </Panel>

        <Panel className="flex flex-col justify-between gap-[var(--sb-gap-sm)]">
          <div className="flex items-center gap-[var(--sb-gap-sm)] sb-text-secondary font-semibold text-amber-300">
            <RotateCcw className="sb-icon-sm" />
            <span>Local XP Leaderboard</span>
          </div>
          {xpResetDone ? (
            <div className="sb-text-secondary font-semibold text-blue-300">
              Leaderboard reset back to 1,000 XP.
            </div>
          ) : confirmResetXp ? (
            <div className="flex items-center gap-[var(--sb-gap-sm)]">
              <Button variant="danger" size="sm" onClick={handleConfirmResetXp}>
                Confirm Reset
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmResetXp(false)}>
                Cancel
              </Button>
            </div>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirmResetXp(true)}
              className="self-start border-red-400/40 bg-[#C8102E]/15 text-red-200 hover:bg-[#C8102E]/25"
            >
              Reset XP Standings
            </Button>
          )}
        </Panel>
      </div>
    </Modal>
  );
};
