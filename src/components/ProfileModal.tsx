import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { DEFAULT_AVATAR_ID, SPORT_AVATARS, SportAvatar, getSportAvatar } from '../data/avatars';
import { loadCareerProfile, updateCareerManagerName } from '../utils/careerProfile';
import type { GameSettings } from '../utils/gameSettings';
import { playCardPlace } from '../utils/soundFx';

interface ProfileModalProps {
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onResetXp?: () => void;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  settings,
  onUpdateSettings,
  onClose,
}) => {
  const initialName = loadCareerProfile().managerName || settings.playerName || 'Player';
  const [nameDraft, setNameDraft] = useState<string>(initialName);
  const [avatarDraft, setAvatarDraft] = useState<string>(settings.avatarId || DEFAULT_AVATAR_ID);
  const [saved, setSaved] = useState<boolean>(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const selectedAvatar = getSportAvatar(avatarDraft);

  const handleSave = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = nameDraft.trim().slice(0, 18) || 'Player';
    updateCareerManagerName(cleaned);
    onUpdateSettings({ playerName: cleaned, avatarId: avatarDraft });
    setNameDraft(cleaned);
    playCardPlace(settings.soundEnabled);
    setSaved(true);
    window.setTimeout(() => {
      setSaved(false);
      onClose();
    }, 550);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Player Profile"
      className="fixed inset-0 z-[var(--z-priority,90)] flex items-center justify-center bg-[#060B22]/75 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSave}
        className="sb-profile-card relative w-full max-w-[500px] rounded-2xl bg-[#111D47] border border-blue-400/25 px-6 py-6 sm:px-8 text-white shadow-[0_28px_80px_rgba(2,6,20,0.78)]"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close profile"
          className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-lg text-white/70 transition-colors hover:bg-white/10 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Selected avatar preview */}
        <div className="sb-profile-who flex flex-col items-center text-center mb-4">
          <div className="relative mb-3">
            <SportAvatar
              avatarId={avatarDraft}
              size={84}
              alt={`${selectedAvatar.label} avatar`}
              className="shadow-[0_14px_32px_rgba(0,0,0,0.45)] transition-transform duration-200"
            />
          </div>
          <h2 className="font-display text-xl font-bold text-white truncate max-w-full">
            {nameDraft.trim() || 'Player'}
          </h2>
          <p className="text-xs font-medium text-blue-200/75 mt-0.5">
            {selectedAvatar.group === 'men' ? "Men's" : "Women's"} · {selectedAvatar.label}
          </p>
        </div>

        {/* Display name */}
        <div className="sb-profile-name mb-4">
          <label
            htmlFor="profile-display-name"
            className="block text-sm font-semibold text-blue-100 mb-2"
          >
            Display name
          </label>
          <input
            id="profile-display-name"
            type="text"
            maxLength={18}
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            placeholder="Your name in rooms"
            className="w-full rounded-xl border border-blue-400/35 bg-[#081233] px-4 py-2.5 text-base font-semibold text-white placeholder:text-blue-200/40 focus-visible:outline-2 focus-visible:outline-[#FFD23F]"
          />
        </div>

        {/* Avatar picker */}
        <div className="sb-profile-pick mb-5">
          <span className="block text-sm font-semibold text-blue-100 mb-2.5">Choose avatar</span>
          <div
            role="radiogroup"
            aria-label="Choose cartoon sport avatar"
            className="space-y-3"
          >
            {(['men', 'women'] as const).map((group) => (
              <div key={group}>
                <span className="block text-xs font-medium text-blue-200/70 mb-1.5">
                  {group === 'men' ? 'Men' : 'Women'}
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {SPORT_AVATARS.filter((avatar) => avatar.group === group).map((avatar) => {
                    const selected = avatar.id === avatarDraft;
                    return (
                      <button
                        key={avatar.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={`${avatar.group === 'men' ? "Men's" : "Women's"} ${avatar.label}`}
                        onClick={() => {
                          setAvatarDraft(avatar.id);
                          playCardPlace(settings.soundEnabled);
                        }}
                        className={`relative flex flex-col items-center gap-1.5 rounded-xl p-2 transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-white ${
                          selected
                            ? 'bg-white/15 ring-2 ring-[#FFD23F] scale-[1.03]'
                            : 'bg-[#0A163D]/70 hover:bg-white/10'
                        }`}
                      >
                        <SportAvatar avatarId={avatar.id} size="clamp(48px, 11vw, 62px)" />
                        <span className="text-[11px] font-semibold text-blue-100 whitespace-nowrap">
                          {avatar.label}
                        </span>
                        {selected && (
                          <span
                            aria-hidden="true"
                            className="absolute right-1.5 top-1.5 inline-flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[#FFD23F] text-[#1A1200] shadow"
                          >
                            <Check className="h-3 w-3" strokeWidth={3.5} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Save action */}
        <button
          type="submit"
          className="sb-profile-save w-full inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#FFC91F] px-6 py-2.5 font-display text-base font-bold text-[#1A1200] transition-all duration-150 hover:brightness-110 active:scale-[0.99] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {saved ? (
            <>
              <Check className="h-5 w-5" strokeWidth={3} />
              Saved
            </>
          ) : (
            'Save profile'
          )}
        </button>
      </form>
    </div>
  );
};
