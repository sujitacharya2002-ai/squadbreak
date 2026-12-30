export type BackgroundThemeId = 'emerald' | 'midnight' | 'mahogany' | 'royal';
export type BotSpeedId = 'fast' | 'normal' | 'relaxed';
export type VideoQualityId = 'low' | 'high';
export const GAME_LANGUAGES = ['English', 'Spanish', 'French', 'Hindi', 'Portuguese'] as const;
export type GameLanguage = (typeof GAME_LANGUAGES)[number];

export interface GameSettings {
  soundEnabled: boolean;
  videoQuality: VideoQualityId;
  musicVolume: number;
  sfxVolume: number;
  language: GameLanguage;
  avatarId: string;
  backgroundTheme: BackgroundThemeId;
  botSpeed: BotSpeedId;
  playerName: string;
  favoriteClub?: string;
  autoFullscreen: boolean;
}

export interface BackgroundThemeSpec {
  id: BackgroundThemeId;
  label: string;
  subtitle: string;
  swatchClass: string;
  appBgClass: string;
  arenaBgClass: string;
  arenaPanelClass: string;
  arenaWellClass: string;
  arenaScoreCardClass: string;
  headerBgClass: string;
  wizardSurfaceClass: string;
  pitchSurfaceClass: string;
  dockBgClass: string;
  stripBgClass: string;
  hudBgClass: string;
  accentBorderClass: string;
}

export const SETTINGS_STORAGE_KEY = 'squadbreak_settings_v1';
export const XP_STORAGE_KEY = 'bys_xp_leaderboard_v1';

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  soundEnabled: true,
  videoQuality: 'high',
  musicVolume: 50,
  sfxVolume: 75,
  language: 'English',
  avatarId: 'men-soccer',
  backgroundTheme: 'emerald',
  botSpeed: 'normal',
  playerName: 'You',
  favoriteClub: 'Not Set',
  autoFullscreen: true,
};

export const BOT_SPEED_MS: Record<BotSpeedId, number> = {
  fast: 180,
  normal: 340,
  relaxed: 620,
};

export const BACKGROUND_THEMES: Record<BackgroundThemeId, BackgroundThemeSpec> = {
  emerald: {
    id: 'emerald',
    label: 'Crimson & Royal Arena',
    subtitle: 'Crimson red & floodlit royal navy stadium',
    swatchClass: 'bg-gradient-to-br from-[#C8102E] via-[#1D4ED8] to-[#020B24]',
    appBgClass: 'bg-[#020B24]',
    arenaBgClass:
      'bg-[radial-gradient(ellipse_74%_44%_at_50%_-4%,rgba(37,99,235,0.22),transparent_66%),radial-gradient(circle_at_88%_14%,rgba(225,29,56,0.16),transparent_40%),radial-gradient(circle_at_10%_90%,rgba(29,78,216,0.2),transparent_48%),linear-gradient(160deg,#020B24_0%,#051438_48%,#02081B_100%)]',
    arenaPanelClass:
      'border-blue-400/25 bg-[#051438]/90 backdrop-blur-md shadow-[0_10px_26px_rgba(0,0,0,0.46),inset_0_1px_0_rgba(147,197,253,0.1)]',
    arenaWellClass: 'border-blue-400/30 bg-[#030D2B]/80',
    arenaScoreCardClass:
      'bg-gradient-to-b from-[#0A2568]/95 via-[#061845]/96 to-[#041033]/98 border-red-400/35',
    headerBgClass: 'bg-[#030D2B]/94 backdrop-blur-md',
    wizardSurfaceClass: 'bg-[radial-gradient(ellipse_at_top,_#0B286B_0%,_#041033_75%)]',
    pitchSurfaceClass: 'bg-[radial-gradient(ellipse_at_center,_#0A2568_0%,_#051438_70%,_#020B24_100%)]',
    dockBgClass: 'bg-[radial-gradient(ellipse_at_top_right,_#1C0E2E_0%,_#051438_58%,_#020B24_100%)]',
    stripBgClass: 'bg-[#041033]/92 backdrop-blur-md',
    hudBgClass: 'bg-[#051438]/94',
    accentBorderClass: 'border-blue-400/25',
  },
  midnight: {
    id: 'midnight',
    label: 'Midnight Arena',
    subtitle: 'Electric stadium navy & floodlight blue',
    swatchClass: 'bg-gradient-to-br from-[#2B6CB0] via-[#174070] to-[#0D2542]',
    appBgClass: 'bg-[#071222]',
    arenaBgClass:
      'bg-[radial-gradient(ellipse_75%_46%_at_50%_-4%,rgba(56,189,248,0.16),transparent_66%),radial-gradient(circle_at_88%_14%,rgba(250,204,21,0.06),transparent_38%),linear-gradient(160deg,#050d1a_0%,#0a1e38_48%,#040a14_100%)]',
    arenaPanelClass:
      'border-sky-400/20 bg-[#0b2342]/88 backdrop-blur-md shadow-[0_10px_26px_rgba(0,0,0,0.46),inset_0_1px_0_rgba(186,230,253,0.08)]',
    arenaWellClass: 'border-sky-400/25 bg-[#06162b]/78',
    arenaScoreCardClass:
      'bg-gradient-to-b from-[#133866]/95 via-[#0b2342]/96 to-[#07162b]/98 border-sky-400/28',
    headerBgClass: 'bg-[#061324]/92 backdrop-blur-md',
    wizardSurfaceClass: 'bg-[radial-gradient(ellipse_at_top,_#1E4D82_0%,_#0B1E36_75%)]',
    pitchSurfaceClass: 'bg-[radial-gradient(ellipse_at_center,_#163f63_0%,_#0d263d_70%,_#071626_100%)]',
    dockBgClass: 'bg-[radial-gradient(ellipse_at_top_right,_#123154_0%,_#091c33_58%,_#05101e_100%)]',
    stripBgClass: 'bg-[#08172b]/90 backdrop-blur-md',
    hudBgClass: 'bg-[#091b33]/94',
    accentBorderClass: 'border-sky-400/22',
  },
  mahogany: {
    id: 'mahogany',
    label: 'Clubhouse Felt',
    subtitle: 'Warm lounge oak & forest turf',
    swatchClass: 'bg-gradient-to-br from-[#8C4932] via-[#542B1E] to-[#2B1610]',
    appBgClass: 'bg-[#170c08]',
    arenaBgClass:
      'bg-[radial-gradient(ellipse_75%_46%_at_50%_-4%,rgba(245,158,11,0.14),transparent_66%),radial-gradient(circle_at_88%_14%,rgba(16,185,129,0.08),transparent_40%),linear-gradient(160deg,#120906_0%,#24140e_48%,#0f0705_100%)]',
    arenaPanelClass:
      'border-amber-400/20 bg-[#261610]/88 backdrop-blur-md shadow-[0_10px_26px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(253,230,138,0.08)]',
    arenaWellClass: 'border-amber-400/25 bg-[#170d09]/78',
    arenaScoreCardClass:
      'bg-gradient-to-b from-[#3d2319]/95 via-[#291710]/96 to-[#1a0e0a]/98 border-amber-400/28',
    headerBgClass: 'bg-[#170d09]/92 backdrop-blur-md',
    wizardSurfaceClass: 'bg-[radial-gradient(ellipse_at_top,_#5c3121_0%,_#22120d_75%)]',
    pitchSurfaceClass: 'bg-[radial-gradient(ellipse_at_center,_#1b4d33_0%,_#113322_68%,_#140c09_100%)]',
    dockBgClass: 'bg-[radial-gradient(ellipse_at_top_right,_#381f17_0%,_#21120d_58%,_#140a07_100%)]',
    stripBgClass: 'bg-[#1c100b]/90 backdrop-blur-md',
    hudBgClass: 'bg-[#1f120d]/94',
    accentBorderClass: 'border-amber-400/22',
  },
  royal: {
    id: 'royal',
    label: 'Champions Night',
    subtitle: 'Floodlit indigo & royal sapphire',
    swatchClass: 'bg-gradient-to-br from-[#6338A6] via-[#37206B] to-[#1C123B]',
    appBgClass: 'bg-[#0c081f]',
    arenaBgClass:
      'bg-[radial-gradient(ellipse_75%_46%_at_50%_-4%,rgba(167,139,250,0.16),transparent_66%),radial-gradient(circle_at_88%_14%,rgba(250,204,21,0.06),transparent_38%),linear-gradient(160deg,#090617_0%,#151036_48%,#080514_100%)]',
    arenaPanelClass:
      'border-indigo-400/20 bg-[#17123b]/88 backdrop-blur-md shadow-[0_10px_26px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(199,210,254,0.08)]',
    arenaWellClass: 'border-indigo-400/25 bg-[#0e0a26]/78',
    arenaScoreCardClass:
      'bg-gradient-to-b from-[#261c59]/95 via-[#18123d]/96 to-[#100c29]/98 border-indigo-400/28',
    headerBgClass: 'bg-[#0e0a26]/92 backdrop-blur-md',
    wizardSurfaceClass: 'bg-[radial-gradient(ellipse_at_top,_#402373_0%,_#140e30_75%)]',
    pitchSurfaceClass: 'bg-[radial-gradient(ellipse_at_center,_#22356b_0%,_#142045_70%,_#0c1229_100%)]',
    dockBgClass: 'bg-[radial-gradient(ellipse_at_top_right,_#25184d_0%,_#140e2e_58%,_#0c081c_100%)]',
    stripBgClass: 'bg-[#110d2b]/90 backdrop-blur-md',
    hudBgClass: 'bg-[#120e2e]/94',
    accentBorderClass: 'border-indigo-400/22',
  },
};

export const BACKGROUND_THEME_LIST: BackgroundThemeSpec[] = [
  BACKGROUND_THEMES.emerald,
  BACKGROUND_THEMES.midnight,
  BACKGROUND_THEMES.mahogany,
  BACKGROUND_THEMES.royal,
];

export function loadGameSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_GAME_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const theme =
      parsed.backgroundTheme && parsed.backgroundTheme in BACKGROUND_THEMES
        ? parsed.backgroundTheme
        : DEFAULT_GAME_SETTINGS.backgroundTheme;
    const speed =
      parsed.botSpeed && parsed.botSpeed in BOT_SPEED_MS
        ? parsed.botSpeed
        : DEFAULT_GAME_SETTINGS.botSpeed;
    const playerName =
      typeof parsed.playerName === 'string' && parsed.playerName.trim().length > 0
        ? parsed.playerName.trim().slice(0, 18)
        : DEFAULT_GAME_SETTINGS.playerName;
    const videoQuality: VideoQualityId =
      parsed.videoQuality === 'low' || parsed.videoQuality === 'high'
        ? parsed.videoQuality
        : DEFAULT_GAME_SETTINGS.videoQuality;
    const musicVolume =
      typeof parsed.musicVolume === 'number' && Number.isFinite(parsed.musicVolume)
        ? Math.max(0, Math.min(100, Math.round(parsed.musicVolume)))
        : DEFAULT_GAME_SETTINGS.musicVolume;
    const sfxVolume =
      typeof parsed.sfxVolume === 'number' && Number.isFinite(parsed.sfxVolume)
        ? Math.max(0, Math.min(100, Math.round(parsed.sfxVolume)))
        : typeof parsed.soundEnabled === 'boolean' && !parsed.soundEnabled
        ? 0
        : DEFAULT_GAME_SETTINGS.sfxVolume;
    const language: GameLanguage =
      typeof parsed.language === 'string' &&
      (GAME_LANGUAGES as readonly string[]).includes(parsed.language)
        ? (parsed.language as GameLanguage)
        : DEFAULT_GAME_SETTINGS.language;
    const avatarId =
      typeof parsed.avatarId === 'string' && parsed.avatarId.trim().length > 0
        ? parsed.avatarId.trim()
        : DEFAULT_GAME_SETTINGS.avatarId;
    return {
      soundEnabled: sfxVolume > 0,
      videoQuality,
      musicVolume,
      sfxVolume,
      language,
      avatarId,
      backgroundTheme: theme,
      botSpeed: speed,
      playerName,
      favoriteClub:
        typeof parsed.favoriteClub === 'string' && parsed.favoriteClub.trim().length > 0
          ? parsed.favoriteClub.trim().slice(0, 32)
          : DEFAULT_GAME_SETTINGS.favoriteClub,
      autoFullscreen:
        typeof parsed.autoFullscreen === 'boolean'
          ? parsed.autoFullscreen
          : DEFAULT_GAME_SETTINGS.autoFullscreen,
    };
  } catch {
    return DEFAULT_GAME_SETTINGS;
  }
}

export function applyVideoQuality(quality: VideoQualityId): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.videoQuality = quality;
}

export function saveGameSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage failures
  }
}

export function clearXpLeaderboardStorage(): void {
  try {
    localStorage.removeItem(XP_STORAGE_KEY);
  } catch {
    // Ignore storage failures
  }
}

interface FullscreenDocument extends Document {
  webkitFullscreenEnabled?: boolean;
  mozFullScreenEnabled?: boolean;
  msFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  mozFullScreenElement?: Element | null;
  msFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  mozCancelFullScreen?: () => Promise<void> | void;
  msExitFullscreen?: () => Promise<void> | void;
}

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
  mozRequestFullScreen?: () => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
}

export function isBrowserFullscreenSupported(): boolean {
  try {
    if (typeof document === 'undefined') return false;
    const doc = document as FullscreenDocument;
    const el = (document.documentElement || document.body) as FullscreenElement | null;
    if (
      doc.fullscreenEnabled === false ||
      doc.webkitFullscreenEnabled === false ||
      doc.mozFullScreenEnabled === false ||
      doc.msFullscreenEnabled === false
    ) {
      return false;
    }
    return Boolean(
      el &&
        (typeof el.requestFullscreen === 'function' ||
          typeof el.webkitRequestFullscreen === 'function' ||
          typeof el.mozRequestFullScreen === 'function' ||
          typeof el.msRequestFullscreen === 'function')
    );
  } catch {
    return false;
  }
}

export function isBrowserFullscreenActive(): boolean {
  try {
    if (typeof document === 'undefined') return false;
    const doc = document as FullscreenDocument;
    return Boolean(
      doc.fullscreenElement ||
        doc.webkitFullscreenElement ||
        doc.mozFullScreenElement ||
        doc.msFullscreenElement
    );
  } catch {
    return false;
  }
}

let userManuallyExitedFullscreen = false;

export function isManualFullscreenExit(): boolean {
  return userManuallyExitedFullscreen;
}

export function setManualFullscreenExit(value: boolean): void {
  userManuallyExitedFullscreen = value;
}

export function subscribeBrowserFullscreen(onChange: (active: boolean) => void): () => void {
  if (typeof document === 'undefined') return () => {};
  let prevActive = isBrowserFullscreenActive();
  const handler = () => {
    const active = isBrowserFullscreenActive();
    // Respect Escape or browser-native exit so auto-fullscreen never hijacks the user back in
    if (prevActive && !active) {
      userManuallyExitedFullscreen = true;
    }
    prevActive = active;
    onChange(active);
  };
  document.addEventListener('fullscreenchange', handler);
  document.addEventListener('webkitfullscreenchange', handler);
  document.addEventListener('mozfullscreenchange', handler);
  document.addEventListener('MSFullscreenChange', handler);
  return () => {
    document.removeEventListener('fullscreenchange', handler);
    document.removeEventListener('webkitfullscreenchange', handler);
    document.removeEventListener('mozfullscreenchange', handler);
    document.removeEventListener('MSFullscreenChange', handler);
  };
}

function requestElementFullscreen(el: FullscreenElement | null): Promise<boolean> {
  if (!el) return Promise.resolve(false);
  try {
    if (typeof el.requestFullscreen === 'function') {
      const res = el.requestFullscreen();
      if (res && typeof res.then === 'function') {
        return res.then(
          () => true,
          () => false
        );
      }
      return Promise.resolve(true);
    }
    if (typeof el.webkitRequestFullscreen === 'function') {
      el.webkitRequestFullscreen();
      return Promise.resolve(true);
    }
    if (typeof el.mozRequestFullScreen === 'function') {
      el.mozRequestFullScreen();
      return Promise.resolve(true);
    }
    if (typeof el.msRequestFullscreen === 'function') {
      el.msRequestFullscreen();
      return Promise.resolve(true);
    }
  } catch {
    return Promise.resolve(false);
  }
  return Promise.resolve(false);
}

export function tryEnterBrowserFullscreen(force = false): Promise<boolean> {
  try {
    if (!isBrowserFullscreenSupported()) return Promise.resolve(false);
    if (force) {
      userManuallyExitedFullscreen = false;
    } else {
      if (userManuallyExitedFullscreen) return Promise.resolve(false);
      try {
        if (window.self !== window.top) return Promise.resolve(false);
      } catch {
        return Promise.resolve(false);
      }
    }
    if (isBrowserFullscreenActive()) return Promise.resolve(true);

    const rootEl = document.documentElement as FullscreenElement | null;
    const bodyEl = document.body as FullscreenElement | null;
    return requestElementFullscreen(rootEl).then((ok) => {
      if (ok || isBrowserFullscreenActive()) return true;
      if (bodyEl && bodyEl !== rootEl) {
        return requestElementFullscreen(bodyEl);
      }
      return false;
    });
  } catch {
    return Promise.resolve(false);
  }
}

export function tryExitBrowserFullscreen(manual = true): Promise<boolean> {
  try {
    if (manual) {
      userManuallyExitedFullscreen = true;
    }
    if (typeof document === 'undefined') return Promise.resolve(false);
    const doc = document as FullscreenDocument;
    if (doc.fullscreenElement && typeof doc.exitFullscreen === 'function') {
      const res = doc.exitFullscreen();
      if (res && typeof res.then === 'function') {
        return res.then(
          () => true,
          () => false
        );
      }
      return Promise.resolve(true);
    }
    if (doc.webkitFullscreenElement && typeof doc.webkitExitFullscreen === 'function') {
      doc.webkitExitFullscreen();
      return Promise.resolve(true);
    }
    if (doc.mozFullScreenElement && typeof doc.mozCancelFullScreen === 'function') {
      doc.mozCancelFullScreen();
      return Promise.resolve(true);
    }
    if (doc.msFullscreenElement && typeof doc.msExitFullscreen === 'function') {
      doc.msExitFullscreen();
      return Promise.resolve(true);
    }
    return Promise.resolve(false);
  } catch {
    return Promise.resolve(false);
  }
}

export function toggleBrowserFullscreen(): Promise<boolean> {
  if (isBrowserFullscreenActive()) {
    return tryExitBrowserFullscreen(true);
  }
  return tryEnterBrowserFullscreen(true);
}

