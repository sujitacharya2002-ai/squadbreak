import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { BACKGROUND_THEME_LIST, BotSpeedId, GameSettings } from '../utils/gameSettings';
import { playCardPlace } from '../utils/soundFx';
import { Button, Modal } from './ui';

interface GameSettingsModalProps {
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onResetXp: () => void;
  onClose: () => void;
}

const SPEED_OPTIONS: { id: BotSpeedId; label: string }[] = [
  { id: 'fast', label: 'Fast' },
  { id: 'normal', label: 'Normal' },
  { id: 'relaxed', label: 'Slow' },
];

const Switch: React.FC<{ label: string; on: boolean; onToggle: () => void }> = ({ label, on, onToggle }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} className="sb-switch" onClick={onToggle}>
    <i />
  </button>
);

export const GameSettingsModal: React.FC<GameSettingsModalProps> = ({
  settings,
  onUpdateSettings,
  onResetXp,
  onClose,
}) => {
  const [resetStep, setResetStep] = useState<'idle' | 'confirm' | 'done'>('idle');

  const handleToggleSound = () => {
    const next = !settings.soundEnabled;
    onUpdateSettings({ soundEnabled: next });
    if (next) playCardPlace(true);
  };

  const handleResetXp = () => {
    if (resetStep !== 'confirm') {
      setResetStep('confirm');
      return;
    }
    onResetXp();
    playCardPlace(settings.soundEnabled);
    setResetStep('done');
    window.setTimeout(() => setResetStep('idle'), 2200);
  };

  return (
    <Modal
      ariaLabel="SquadBreak Game Settings"
      size="md"
      zLayer="overlay"
      onClose={onClose}
      title="Settings"
      panelClassName="sb-pop-wide"
      bodyClassName="sb-pop-split"
      footer={
        <div className="flex justify-end">
          <Button variant="gold" size="md" onClick={onClose} className="min-w-32">
            Done
          </Button>
        </div>
      }
    >
      <section>
        <h3 className="sb-pop-label">Arena</h3>
        <div className="sb-theme-grid">
          {BACKGROUND_THEME_LIST.map((theme) => {
            const selected = settings.backgroundTheme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                aria-pressed={selected}
                className="sb-theme"
                onClick={() => {
                  onUpdateSettings({ backgroundTheme: theme.id });
                  playCardPlace(settings.soundEnabled);
                }}
              >
                <span className={theme.swatchClass}>{selected && <Check aria-hidden="true" />}</span>
                {theme.label}
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <h3 className="sb-pop-label">Game</h3>
        <div className="sb-pop-rows">
          <div>
            <span>Sound</span>
            <Switch label="Sound" on={settings.soundEnabled} onToggle={handleToggleSound} />
          </div>
          <div>
            <span>Full screen</span>
            <Switch
              label="Full screen"
              on={settings.autoFullscreen}
              onToggle={() => onUpdateSettings({ autoFullscreen: !settings.autoFullscreen })}
            />
          </div>
          <div>
            <span>AI speed</span>
            <div role="group" aria-label="AI speed" className="sb-segment">
              {SPEED_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={settings.botSpeed === opt.id}
                  onClick={() => onUpdateSettings({ botSpeed: opt.id })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span>XP</span>
            <Button variant={resetStep === 'confirm' ? 'danger' : 'secondary'} size="sm" onClick={handleResetXp}>
              {resetStep === 'confirm' ? 'Tap again to reset' : resetStep === 'done' ? 'XP reset' : 'Reset XP'}
            </Button>
          </div>
        </div>
      </section>
    </Modal>
  );
};
