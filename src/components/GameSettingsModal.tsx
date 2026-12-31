import React, { useEffect, useState } from 'react';
import { Check, ChevronDown, Send, Settings, X } from 'lucide-react';
import {
  GAME_LANGUAGES,
  applyVideoQuality,
  type GameLanguage,
  type GameSettings,
  type VideoQualityId,
} from '../utils/gameSettings';
import { playPreviewTick, setMusicVolume, setSfxVolume, unlockAudio } from '../utils/soundFx';

interface GameSettingsModalProps {
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onResetXp?: () => void;
  onClose: () => void;
}

const HELP_MESSAGES_KEY = 'squadbreak_help_messages_v1';

export const GameSettingsModal: React.FC<GameSettingsModalProps> = ({
  settings,
  onUpdateSettings,
  onClose,
}) => {
  const [helpOpen, setHelpOpen] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [messageEmail, setMessageEmail] = useState('');
  const [messageSent, setMessageSent] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (helpOpen) {
        setHelpOpen(false);
        setMessageSent(false);
      } else {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [helpOpen, onClose]);

  const handleVideoQuality = (quality: VideoQualityId) => {
    applyVideoQuality(quality);
    onUpdateSettings({ videoQuality: quality });
    playPreviewTick(settings.sfxVolume);
  };

  const handleMusicChange = (value: number) => {
    const next = Math.max(0, Math.min(100, Math.round(value)));
    onUpdateSettings({ musicVolume: next });
    unlockAudio(next, settings.sfxVolume);
    setMusicVolume(next);
  };

  const handleSfxChange = (value: number) => {
    const next = Math.max(0, Math.min(100, Math.round(value)));
    setSfxVolume(next);
    onUpdateSettings({ sfxVolume: next, soundEnabled: next > 0 });
  };

  const handleLanguageChange = (language: GameLanguage) => {
    onUpdateSettings({ language });
    playPreviewTick(settings.sfxVolume);
  };

  const handleSendHelp = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = messageText.trim();
    if (!trimmed) return;
    try {
      const raw = localStorage.getItem(HELP_MESSAGES_KEY);
      const list = raw ? JSON.parse(raw) : [];
      const next = Array.isArray(list) ? list : [];
      next.unshift({
        id: Date.now(),
        email: messageEmail.trim() || undefined,
        message: trimmed,
        sentAt: new Date().toISOString(),
      });
      localStorage.setItem(HELP_MESSAGES_KEY, JSON.stringify(next.slice(0, 20)));
    } catch {
      // Ignore storage errors
    }
    setMessageText('');
    setMessageSent(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      className="fixed inset-0 z-[var(--z-overlay,80)] flex items-center justify-center bg-[#060B22]/75 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sb-settings-card relative w-full max-w-[560px] rounded-2xl bg-[#28305B] px-7 py-8 sm:px-12 sm:py-10 text-white shadow-[0_28px_80px_rgba(4,7,20,0.72)]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close settings"
          className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-lg text-white/75 transition-colors hover:bg-white/10 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Header */}
        <header className="sb-settings-head mb-8 flex items-center justify-center gap-3.5">
          <Settings className="h-8 w-8 text-white fill-white/15" strokeWidth={2.2} aria-hidden="true" />
          <h2 className="font-display text-2xl sm:text-[28px] font-bold tracking-[0.22em] text-white select-none">
            SETTINGS
          </h2>
        </header>

        {!helpOpen ? (
          <div className="sb-settings-rows flex flex-col gap-6 sm:gap-7">
            {/* Video quality */}
            <div className="grid grid-cols-[120px_1fr] sm:grid-cols-[156px_1fr] items-center gap-4">
              <span className="text-[15px] sm:text-base font-semibold tracking-wide text-white/95">
                Video quality
              </span>
              <div className="flex items-center gap-8 sm:gap-12">
                {(['low', 'high'] as const).map((level) => {
                  const active = settings.videoQuality === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      role="checkbox"
                      aria-checked={active}
                      onClick={() => handleVideoQuality(level)}
                      className="inline-flex items-center gap-3 text-[15px] sm:text-base font-semibold text-white cursor-pointer min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white rounded"
                    >
                      <span>{level === 'low' ? 'Low' : 'High'}</span>
                      <span
                        aria-hidden="true"
                        className="inline-flex h-[20px] w-[20px] items-center justify-center rounded-[2px] bg-white transition-transform"
                      >
                        {active && <Check className="h-4 w-4 text-[#E04864]" strokeWidth={3.5} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Music */}
            <div className="grid grid-cols-[120px_1fr] sm:grid-cols-[156px_1fr] items-center gap-4">
              <label htmlFor="settings-music" className="text-[15px] sm:text-base font-semibold tracking-wide text-white/95">
                Music
              </label>
              <div className="flex items-center gap-3">
                <input
                  id="settings-music"
                  type="range"
                  min={0}
                  max={100}
                  value={settings.musicVolume}
                  onChange={(e) => handleMusicChange(Number(e.target.value))}
                  aria-label="Music volume"
                  className="sb-settings-slider w-full cursor-pointer"
                  style={
                    {
                      '--slider-pct': `${settings.musicVolume}%`,
                    } as React.CSSProperties
                  }
                />
              </div>
            </div>

            {/* Sound fx */}
            <div className="grid grid-cols-[120px_1fr] sm:grid-cols-[156px_1fr] items-center gap-4">
              <label htmlFor="settings-sfx" className="text-[15px] sm:text-base font-semibold tracking-wide text-white/95">
                Sound fx
              </label>
              <div className="flex items-center gap-3">
                <input
                  id="settings-sfx"
                  type="range"
                  min={0}
                  max={100}
                  value={settings.sfxVolume}
                  onChange={(e) => handleSfxChange(Number(e.target.value))}
                  onPointerUp={() => playPreviewTick(settings.sfxVolume)}
                  aria-label="Sound effects volume"
                  className="sb-settings-slider w-full cursor-pointer"
                  style={
                    {
                      '--slider-pct': `${settings.sfxVolume}%`,
                    } as React.CSSProperties
                  }
                />
              </div>
            </div>

            {/* Language */}
            <div className="grid grid-cols-[120px_1fr] sm:grid-cols-[156px_1fr] items-center gap-4">
              <label htmlFor="settings-language" className="text-[15px] sm:text-base font-semibold tracking-wide text-white/95">
                Language
              </label>
              <div className="relative w-full max-w-[180px]">
                <select
                  id="settings-language"
                  value={settings.language}
                  onChange={(e) => handleLanguageChange(e.target.value as GameLanguage)}
                  className="w-full appearance-none rounded-[3px] bg-white py-2 pl-3 pr-9 text-sm font-semibold text-[#1E2547] shadow-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8D4E8]"
                >
                  {GAME_LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#1E2547]"
                  strokeWidth={2.5}
                  aria-hidden="true"
                />
              </div>
            </div>

            {/* Help */}
            <div className="grid grid-cols-[120px_1fr] sm:grid-cols-[156px_1fr] items-center gap-4 pt-1">
              <span className="text-[15px] sm:text-base font-semibold tracking-wide text-white/95">
                Help
              </span>
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setMessageSent(false);
                    setHelpOpen(true);
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-[#E04864] px-8 py-2.5 text-sm font-semibold tracking-wide text-white shadow-sm transition-all duration-150 hover:bg-[#EA5572] active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  Send a message
                </button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSendHelp} className="flex flex-col gap-4">
            {messageSent ? (
              <div className="flex flex-col items-center gap-4 py-4 text-center">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
                  <Check className="h-6 w-6" strokeWidth={3} />
                </span>
                <div>
                  <p className="font-display text-lg font-bold text-white">Message saved</p>
                  <p className="mt-1 text-sm text-white/75">
                    Thanks for reaching out. Your note has been recorded.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setHelpOpen(false);
                    setMessageSent(false);
                  }}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-md bg-[#E04864] px-7 py-2 text-sm font-semibold text-white hover:bg-[#EA5572] cursor-pointer"
                >
                  Back to Settings
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="help-email" className="text-sm font-semibold text-white/90">
                    Your email (optional)
                  </label>
                  <input
                    id="help-email"
                    type="email"
                    value={messageEmail}
                    onChange={(e) => setMessageEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="rounded-md bg-white/95 px-3 py-2 text-sm text-[#1E2547] placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-[#B8D4E8]"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="help-message" className="text-sm font-semibold text-white/90">
                    How can we help?
                  </label>
                  <textarea
                    id="help-message"
                    rows={3}
                    required
                    maxLength={600}
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder="Tell us about a bug, rule question, or idea..."
                    className="resize-none rounded-md bg-white/95 px-3 py-2 text-sm text-[#1E2547] placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-[#B8D4E8]"
                  />
                </div>
                <div className="flex items-center justify-end gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setHelpOpen(false)}
                    className="inline-flex min-h-[42px] items-center justify-center rounded-md px-5 py-2 text-sm font-semibold text-white/80 hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-md bg-[#E04864] px-6 py-2 text-sm font-semibold text-white hover:bg-[#EA5572] cursor-pointer"
                  >
                    <Send className="h-4 w-4" />
                    Send
                  </button>
                </div>
              </>
            )}
          </form>
        )}
      </div>
    </div>
  );
};
