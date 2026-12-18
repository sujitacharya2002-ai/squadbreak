import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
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
  X,
} from 'lucide-react';
import {
  BACKGROUND_THEME_LIST,
  BotSpeedId,
  GameSettings,
} from '../utils/gameSettings';
import { playCardPlace, playGameUpChime } from '../utils/soundFx';
import { useGameCanvasPortalTarget } from './GameViewport';
import { StadiumBackdropLayer } from './StadiumBackdropLayer';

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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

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

  const portalTarget = useGameCanvasPortalTarget();

  const modal = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="SquadBreak Game Settings"
      className="sb-modal-backdrop z-[80] bg-[#020A22]/85 backdrop-blur-md"
    >
      <StadiumBackdropLayer variant="crimson-blue" opacityClass="opacity-35" />
      <div className="relative z-10 sb-modal-panel animate-overlay-pop max-w-2xl rounded-2xl border border-blue-400/35 bg-[#051438]/95 text-white shadow-2xl">
        {/* Header */}
        <div className="shrink-0 px-4 sm:px-5 py-3 border-b border-blue-400/20 bg-[#041033] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl border border-blue-400/40 bg-[#081F56] flex items-center justify-center text-blue-300 shrink-0">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-white leading-tight">
                Game Settings
              </h2>
              <p className="text-[11px] text-slate-400">
                Customize arena theme, sound effects, turn pace, and fullscreen view.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 rounded-lg border border-blue-400/25 bg-[#081F56] text-slate-300 hover:text-white hover:bg-[#0D2B75] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-3.5">
          {/* 1. Background Theme */}
          <section className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-300">
              <Palette className="w-3.5 h-3.5" />
              <span>Arena &amp; Table Background</span>
            </div>
            <div className="grid grid-cols-1 min-[400px]:grid-cols-2 gap-2">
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
                    className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer flex items-center gap-2.5 ${
                      selected
                        ? 'border-red-400 bg-[#C8102E]/20 shadow-md'
                        : 'border-blue-400/20 bg-[#041033]/75 hover:border-blue-300/45'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-lg border border-white/25 shrink-0 flex items-center justify-center ${theme.swatchClass}`}
                    >
                      {selected && <Check className="w-4 h-4 text-white" />}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{theme.label}</div>
                      <div className="text-[11px] text-slate-400 truncate">{theme.subtitle}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Sound Effects */}
          <section className="rounded-xl border border-blue-400/20 bg-[#041033]/75 p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                  settings.soundEnabled
                    ? 'border-blue-400/45 bg-blue-500/20 text-blue-300'
                    : 'border-white/15 bg-white/5 text-slate-400'
                }`}
              >
                {settings.soundEnabled ? (
                  <Volume2 className="w-4 h-4" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
              </div>
              <div>
                <div className="text-sm font-semibold text-white">Sound Effects</div>
                <div className="text-xs text-slate-400">
                  Card draw, swap, discard, and match chimes.
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => playGameUpChime(true)}
                className="px-3 py-1.5 rounded-lg border border-white/15 bg-white/5 text-xs font-medium text-slate-200 hover:bg-white/10 cursor-pointer whitespace-nowrap"
              >
                Test Sound
              </button>
              <button
                type="button"
                onClick={handleToggleSound}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  settings.soundEnabled
                    ? 'bg-[#2563EB] text-white hover:bg-[#3B82F6]'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-white/15'
                }`}
              >
                {settings.soundEnabled ? 'SFX On' : 'SFX Off'}
              </button>
            </div>
          </section>

          {/* 3. Opponent Turn Speed & Fullscreen Default */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <section className="rounded-xl border border-blue-400/20 bg-[#041033]/75 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-blue-300">
                <Gauge className="w-3.5 h-3.5" />
                <span>Opponent Turn Speed</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {SPEED_OPTIONS.map((opt) => {
                  const active = settings.botSpeed === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdateSettings({ botSpeed: opt.id })}
                      className={`rounded-lg border py-2 px-1.5 text-center transition-colors cursor-pointer ${
                        active
                          ? 'border-red-400 bg-[#C8102E]/25 text-white'
                          : 'border-white/15 bg-[#020B24]/50 text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      <div className="text-xs font-bold">{opt.label}</div>
                      <div className="text-[10px] text-slate-400">{opt.note}</div>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="rounded-xl border border-blue-400/20 bg-[#041033]/75 p-4 flex flex-col justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-blue-300">
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Table Layout</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <div className="text-xs text-slate-300">
                  Launch active matches in immersive fullscreen table view.
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ autoFullscreen: !settings.autoFullscreen })
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    settings.autoFullscreen
                      ? 'bg-[#2563EB] text-white hover:bg-[#3B82F6]'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-white/15'
                  }`}
                >
                  {settings.autoFullscreen ? 'Enabled' : 'Off'}
                </button>
              </div>
            </section>
          </div>

          {/* 4. Manager Name & Reset XP */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <section className="rounded-xl border border-blue-400/20 bg-[#041033]/75 p-4 space-y-2">
              <label
                htmlFor="squadbreak-player-name"
                className="flex items-center gap-2 text-xs font-semibold text-blue-300"
              >
                <User className="w-3.5 h-3.5" />
                <span>Manager Display Name</span>
              </label>
              <input
                id="squadbreak-player-name"
                type="text"
                maxLength={18}
                value={settings.playerName}
                onChange={(e) => onUpdateSettings({ playerName: e.target.value })}
                placeholder="You"
                className="w-full rounded-lg border border-blue-400/25 bg-[#020B24] px-3 py-2 text-xs font-medium text-white focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </section>

            <section className="rounded-xl border border-blue-400/20 bg-[#041033]/75 p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Local XP Leaderboard</span>
              </div>
              {xpResetDone ? (
                <div className="text-xs font-semibold text-blue-300">
                  Leaderboard reset back to 1,000 XP.
                </div>
              ) : confirmResetXp ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleConfirmResetXp}
                    className="px-3 py-1.5 rounded-lg bg-[#C8102E] text-white text-xs font-bold hover:bg-[#E11D38] cursor-pointer whitespace-nowrap"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetXp(false)}
                    className="px-3 py-1.5 rounded-lg border border-white/15 bg-white/5 text-xs font-medium text-slate-300 hover:bg-white/10 cursor-pointer whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmResetXp(true)}
                  className="self-start px-3 py-1.5 rounded-lg border border-red-400/40 bg-[#C8102E]/15 text-xs font-semibold text-red-200 hover:bg-[#C8102E]/25 cursor-pointer whitespace-nowrap"
                >
                  Reset XP Standings
                </button>
              )}
            </section>
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 px-5 sm:px-6 py-3.5 border-t border-blue-400/20 bg-[#041033] flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-gradient-to-r from-[#C8102E] to-[#E11D38] text-white font-display text-xs font-bold hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
          >
            Save &amp; Done
          </button>
        </div>
      </div>
    </div>
  );

  return portalTarget ? createPortal(modal, portalTarget) : modal;
};
