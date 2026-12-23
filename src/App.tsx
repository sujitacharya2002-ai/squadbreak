import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Clock,
  Globe,
  GraduationCap,
  Maximize2,
  Minimize2,
  Play,
  Settings,
  Target,
  User,
  UserPlus,
  Users,
} from 'lucide-react';
import { MULTIPLAYER_ONLY_LAUNCH } from './config/launchMode';
import { GameSettingsModal } from './components/GameSettingsModal';
import { ProfileModal } from './components/ProfileModal';
import { ArenaShell, PageShell } from './components/ResponsiveLayout';
import { RulebookModal } from './components/RulebookModal';
import { type DashboardTab } from './components/SinglePlayerDashboard';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { IntroSequence } from './components/IntroSequence';
import { AppHeader, Button } from './components/ui';
import type { LeagueName } from './data/gddData';
import {
  SinglePlayerState,
  getLevelChallengeProgress,
  getLevelSpec,
  loadSinglePlayerState,
  resetSinglePlayerProgression,
  subscribeSinglePlayerState,
  syncSinglePlayerWithSupabase,
} from './utils/singlePlayerProgression';
import { isSupabaseConfigured, onSupabaseAuthChange } from './lib/supabase';
import {
  BACKGROUND_THEMES,
  GameSettings,
  clearXpLeaderboardStorage,
  isBrowserFullscreenActive,
  isBrowserFullscreenSupported,
  isManualFullscreenExit,
  loadGameSettings,
  saveGameSettings,
  subscribeBrowserFullscreen,
  toggleBrowserFullscreen,
  tryEnterBrowserFullscreen,
} from './utils/gameSettings';
import {
  CareerProfile,
  getManagerRank,
  loadCareerProfile,
  resetCareerProfile,
  subscribeCareerProfile,
} from './utils/careerProfile';
import { playCardPlace } from './utils/soundFx';
import { clearSoloAuctionResume, loadSoloAuctionResume } from './utils/soloAuctionStore';

const TacticalSandbox = lazy(() =>
  import('./components/TacticalSandbox').then((m) => ({ default: m.TacticalSandbox }))
);
const NbaTacticalSandbox = lazy(() =>
  import('./components/NbaTacticalSandbox').then((m) => ({ default: m.NbaTacticalSandbox }))
);
const MultiplayerSetupPage = lazy(() =>
  import('./components/MultiplayerSetupPage').then((m) => ({ default: m.MultiplayerSetupPage }))
);
const SinglePlayerDashboard = lazy(() =>
  import('./components/SinglePlayerDashboard').then((m) => ({ default: m.SinglePlayerDashboard }))
);
const SinglePlayerChallengesView = lazy(() =>
  import('./components/SinglePlayerChallengesView').then((m) => ({
    default: m.SinglePlayerChallengesView,
  }))
);

function ViewLoading() {
  return (
    <div className="w-full h-full min-h-[100dvh] flex items-center justify-center bg-[#07111A] text-sky-100 font-display text-lg">
      Loading SquadBreak…
    </div>
  );
}

const SQUADBREAK_LOGO = '/assets/aistudio/image_1c7f44a0.png';
const SQUADBREAK_LOGO_BANNER = '/assets/aistudio/image_1c7f44a0.png';
const STADIUM_BACKDROP = '/assets/aistudio/image_c83a11fa.png';
const SPORT_SOCCER_IMG = '/assets/aistudio/image_11ceaed5.png';
const SPORT_NBA_IMG = '/assets/aistudio/image_c2420784.png';
const SPORT_CRICKET_IMG = '/assets/aistudio/image_9421fc72.png';
const SPORT_NFL_IMG = '/assets/aistudio/image_58cf33d7.png';
const BAR_PRACTICE_SOCCER = '/src/assets/images/mode_hub_practice_1797110577244.jpg';
const BAR_SINGLE_SOCCER = '/src/assets/images/mode_hub_single_player_1797110578207.jpg';
const BAR_ROOM_SOCCER = '/src/assets/images/mode_hub_create_room_1797110578547.jpg';
const BAR_ONLINE_SOCCER = '/src/assets/images/mode_hub_online_1797110579289.jpg';
const BAR_NBA_COURT = '/src/assets/images/sport_nba_court_1797046765710.jpg';
const BAR_NBA_RED_BLUE = '/src/assets/images/nba_red_blue_court_1797063210498.jpg';
const SP_BAR_GAME_MODE = '/src/assets/images/sp_hub_game_mode_1797208204790.jpg';
const SP_BAR_CHALLENGES = '/src/assets/images/sp_hub_challenges_1797208204640.jpg';
const SP_BAR_PROFILE = '/src/assets/images/sp_hub_profile_1797209180925.jpg';

type AppView =
  | 'INTRO_STUDIO'
  | 'INTRO_SQUADBREAK'
  | 'HOME'
  | 'SPORT_MENU'
  | 'SINGLE_PLAYER_MENU'
  | 'SINGLE_PLAYER_CHALLENGES'
  | 'SINGLE_PLAYER_HUB'
  | 'PLAY'
  | 'NBA'
  | 'MULTIPLAYER';
type PlayableSport = 'soccer' | 'nba';

function getInitialRoomCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const param = new URLSearchParams(window.location.search).get('room');
    if (param && /^[A-Za-z2-9]{6}$/.test(param.trim())) {
      return param.trim().toUpperCase();
    }
  } catch {
    // Ignore malformed query
  }
  return null;
}

function extractRoomCodeInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('://') || trimmed.includes('room=')) {
      const url = new URL(trimmed.startsWith('http') ? trimmed : `https://example.com/${trimmed.replace(/^\/+/, '')}`);
      const q = url.searchParams.get('room');
      if (q) return q.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6);
    }
  } catch {
    // Fall through to plain code cleanup
  }
  return trimmed.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6);
}

interface HomeSavedRoom {
  code: string;
  roomName: string;
  displayName: string;
  isHost: boolean;
}

function loadRecentMultiplayerRooms(): HomeSavedRoom[] {
  try {
    const raw = localStorage.getItem('squadbreak_saved_rooms_v1');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((r) => r && typeof r.code === 'string' && r.code.length === 6)
      .slice(0, 4);
  } catch {
    return [];
  }
}

export default function App() {
  const [initialRoomCode, setInitialRoomCode] = useState<string | null>(() =>
    getInitialRoomCodeFromUrl()
  );
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [recentRooms, setRecentRooms] = useState<HomeSavedRoom[]>(() =>
    loadRecentMultiplayerRooms()
  );
  const [resumeSoloAuction, setResumeSoloAuction] = useState(() =>
    MULTIPLAYER_ONLY_LAUNCH || getInitialRoomCodeFromUrl() ? null : loadSoloAuctionResume()
  );
  const [activeView, setActiveView] = useState<AppView>(() =>
    getInitialRoomCodeFromUrl()
      ? 'MULTIPLAYER'
      : !MULTIPLAYER_ONLY_LAUNCH && resumeSoloAuction
      ? 'PLAY'
      : 'INTRO_STUDIO'
  );
  const [selectedSport, setSelectedSport] = useState<PlayableSport>('soccer');
  const [startPracticeRound, setStartPracticeRound] = useState<boolean>(false);
  const [playNonce, setPlayNonce] = useState<number>(0);
  const [spDashboardTab, setSpDashboardTab] = useState<DashboardTab>('OVERVIEW');
  const [spDashboardNonce, setSpDashboardNonce] = useState<number>(0);
  const [playPresetLeague, setPlayPresetLeague] = useState<LeagueName | undefined>(undefined);
  const [playPresetModeId, setPlayPresetModeId] = useState<string | undefined>(undefined);
  const [nbaPracticeMode, setNbaPracticeMode] = useState<boolean>(false);
  const [nbaNonce, setNbaNonce] = useState<number>(0);
  const [settings, setSettings] = useState<GameSettings>(() => loadGameSettings());
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [showRulebook, setShowRulebook] = useState<boolean>(false);
  const [showProfile, setShowProfile] = useState<boolean>(false);
  const [xpResetNonce, setXpResetNonce] = useState<number>(0);
  const [isMatchPlaying, setIsMatchPlaying] = useState<boolean>(false);
  const [isBrowserFs, setIsBrowserFs] = useState<boolean>(() => isBrowserFullscreenActive());
  const fullscreenSupported = isBrowserFullscreenSupported();
  const [career, setCareer] = useState<CareerProfile>(() => loadCareerProfile());
  const [spState, setSpState] = useState<SinglePlayerState>(() => loadSinglePlayerState());
  const [hubNotice, setHubNotice] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeBrowserFullscreen(setIsBrowserFs);
    const ensureFsOnGesture = (event: Event) => {
      if (event instanceof KeyboardEvent && event.key === 'Escape') return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-fullscreen-toggle="true"]')) return;
      if (settings.autoFullscreen && !isBrowserFullscreenActive() && !isManualFullscreenExit()) {
        void tryEnterBrowserFullscreen();
      }
    };
    window.addEventListener('click', ensureFsOnGesture, { capture: true, passive: true });
    window.addEventListener('touchend', ensureFsOnGesture, { capture: true, passive: true });
    window.addEventListener('keydown', ensureFsOnGesture, { capture: true, passive: true });
    return () => {
      unsub();
      window.removeEventListener('click', ensureFsOnGesture, { capture: true });
      window.removeEventListener('touchend', ensureFsOnGesture, { capture: true });
      window.removeEventListener('keydown', ensureFsOnGesture, { capture: true });
    };
  }, [settings.autoFullscreen]);

  useEffect(() => {
    const unsubCareer = subscribeCareerProfile(setCareer);
    const unsubSp = subscribeSinglePlayerState(setSpState);
    let unsubAuth = () => {};
    if (isSupabaseConfigured) {
      void syncSinglePlayerWithSupabase();
      unsubAuth = onSupabaseAuthChange((session) => {
        if (session?.user) {
          void syncSinglePlayerWithSupabase();
        }
      });
    }
    return () => {
      unsubCareer();
      unsubSp();
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    if (!hubNotice) return;
    const t = window.setTimeout(() => setHubNotice(null), 2600);
    return () => window.clearTimeout(t);
  }, [hubNotice]);

  const rank = getManagerRank(career.totalXp);
  const spLevelSpec = getLevelSpec(spState.level);
  const spRank = getManagerRank(spState.xp);
  const spDoneChallenges = spLevelSpec.challenges.filter(
    (ch) => getLevelChallengeProgress(ch, spState).completed
  ).length;
  const theme = BACKGROUND_THEMES[settings.backgroundTheme];
  const showPreGameStadiumBg =
    activeView === 'HOME' ||
    activeView === 'SPORT_MENU' ||
    activeView === 'SINGLE_PLAYER_MENU' ||
    activeView === 'SINGLE_PLAYER_CHALLENGES' ||
    activeView === 'SINGLE_PLAYER_HUB' ||
    ((activeView === 'PLAY' || activeView === 'MULTIPLAYER') && !isMatchPlaying);

  const handleToggleGlobalFullscreen = () => {
    void toggleBrowserFullscreen();
  };

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveGameSettings(next);
      return next;
    });
  };

  const handleResetXp = () => {
    clearXpLeaderboardStorage();
    resetCareerProfile();
    resetSinglePlayerProgression();
    setXpResetNonce((n) => n + 1);
  };

  const handleSelectSport = (sport: PlayableSport) => {
    playCardPlace(settings.soundEnabled);
    setHubNotice(null);
    setSelectedSport(sport);
    setActiveView('SPORT_MENU');
  };

  const handleOpenSpChallenges = () => {
    playCardPlace(settings.soundEnabled);
    setIsMatchPlaying(false);
    setActiveView('SINGLE_PLAYER_CHALLENGES');
  };

  const handleOpenSpDashboard = (tab: DashboardTab = 'OVERVIEW') => {
    playCardPlace(settings.soundEnabled);
    setIsMatchPlaying(false);
    if (tab === 'OVERVIEW') {
      setActiveView('SINGLE_PLAYER_CHALLENGES');
      return;
    }
    setSpDashboardTab(tab);
    setSpDashboardNonce((n) => n + 1);
    setActiveView('SINGLE_PLAYER_HUB');
  };

  const handleStartSpMatch = (league?: LeagueName, modeId?: string) => {
    playCardPlace(settings.soundEnabled);
    if (settings.autoFullscreen) {
      tryEnterBrowserFullscreen(true);
    }
    clearSoloAuctionResume();
    setResumeSoloAuction(null);
    setPlayPresetLeague(league);
    setPlayPresetModeId(modeId);
    setStartPracticeRound(false);
    setPlayNonce((n) => n + 1);
    setIsMatchPlaying(false);
    setActiveView('PLAY');
  };

  const handleLaunchPlayBar = (bar: 'PRACTICE' | 'SINGLE' | 'ROOM' | 'ONLINE') => {
    if (bar === 'ONLINE') {
      playCardPlace(settings.soundEnabled);
      setHubNotice('Online matchmaking is coming soon — try Create Room or Single Player.');
      return;
    }

    playCardPlace(settings.soundEnabled);
    if (settings.autoFullscreen) {
      tryEnterBrowserFullscreen(true);
    }

    if (bar === 'ROOM') {
      setInitialRoomCode(null);
      setIsMatchPlaying(false);
      setActiveView('MULTIPLAYER');
      return;
    }

    if (bar === 'SINGLE' && selectedSport === 'soccer') {
      setIsMatchPlaying(false);
      setActiveView('SINGLE_PLAYER_MENU');
      return;
    }

    const isPractice = bar === 'PRACTICE';
    if (selectedSport === 'soccer') {
      clearSoloAuctionResume();
      setResumeSoloAuction(null);
      setPlayPresetLeague(undefined);
      setPlayPresetModeId(undefined);
      setStartPracticeRound(isPractice);
      setPlayNonce((n) => n + 1);
      setIsMatchPlaying(false);
      setActiveView('PLAY');
    } else {
      setNbaPracticeMode(isPractice);
      setNbaNonce((n) => n + 1);
      setIsMatchPlaying(false);
      setActiveView('NBA');
    }
  };

  const handleBackToSports = () => {
    playCardPlace(settings.soundEnabled);
    setIsMatchPlaying(false);
    setActiveView('HOME');
  };

  const handleBackToSportMenu = () => {
    playCardPlace(settings.soundEnabled);
    setIsMatchPlaying(false);
    setActiveView('SPORT_MENU');
  };

  const handleCreateMultiplayerRoom = () => {
    playCardPlace(settings.soundEnabled);
    if (settings.autoFullscreen) {
      tryEnterBrowserFullscreen(true);
    }
    setSelectedSport('soccer');
    setInitialRoomCode(null);
    setIsMatchPlaying(false);
    setActiveView('MULTIPLAYER');
  };

  const handleJoinMultiplayerRoom = (rawInput: string) => {
    const code = extractRoomCodeInput(rawInput);
    if (code.length !== 6) {
      setHubNotice('Enter a valid 6-character room code or paste a room invite link.');
      return;
    }
    playCardPlace(settings.soundEnabled);
    if (settings.autoFullscreen) {
      tryEnterBrowserFullscreen(true);
    }
    setSelectedSport('soccer');
    setInitialRoomCode(code);
    setJoinCodeInput('');
    setIsMatchPlaying(false);
    setActiveView('MULTIPLAYER');
  };

  const handleReturnHome = () => {
    playCardPlace(settings.soundEnabled);
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('room')) {
        url.searchParams.delete('room');
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      // Ignore
    }
    setInitialRoomCode(null);
    setPlayPresetLeague(undefined);
    setPlayPresetModeId(undefined);
    setStartPracticeRound(false);
    setNbaPracticeMode(false);
    setIsMatchPlaying(false);
    setRecentRooms(loadRecentMultiplayerRooms());
    setActiveView('HOME');
  };

  const isSoccerHub = selectedSport === 'soccer';

  const rootViewportClass =
    ((activeView === 'PLAY' || activeView === 'NBA' || activeView === 'MULTIPLAYER') &&
      isMatchPlaying)
      ? 'sb-app-root--arena'
      : activeView === 'HOME' || activeView === 'SPORT_MENU'
      ? 'sb-app-root--hub sb-app-root--hub-4'
      : activeView === 'SINGLE_PLAYER_MENU'
      ? 'sb-app-root--hub'
      : activeView === 'PLAY' || activeView === 'NBA' || activeView === 'MULTIPLAYER'
      ? 'sb-app-root--setup'
      : '';

  return (
    <div
      className={`relative sb-app-root ${rootViewportClass} ${theme.appBgClass} text-slate-100`}
    >
      {/* Persistent Game Background across Home, Sport Hub & Setup */}
      {showPreGameStadiumBg && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#02081E]">
          <img
            src={STADIUM_BACKDROP}
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center opacity-95 brightness-95 saturate-110"
          />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(2,8,26,0.12)_0%,rgba(2,8,26,0.45)_100%)]" />
        </div>
      )}

      {/* INTRO SEQUENCE: PAGE 1 (GameYudh Studio) -> PAGE 2 (SquadBreak Animated Intro) */}
      {(activeView === 'INTRO_STUDIO' || activeView === 'INTRO_SQUADBREAK') && (
        <IntroSequence
          stage={activeView}
          soundEnabled={settings.soundEnabled}
          onAdvanceToSquadBreak={() => setActiveView('INTRO_SQUADBREAK')}
          onComplete={() => setActiveView('HOME')}
          assets={{
            logo: SQUADBREAK_LOGO,
            logoBanner: SQUADBREAK_LOGO_BANNER,
            stadiumBackdrop: STADIUM_BACKDROP,
          }}
        />
      )}

      {/* HOME: SQUADBREAK MULTIPLAYER LAUNCH HUB (or 4-Sport Hub when MULTIPLAYER_ONLY_LAUNCH is false) */}
      {activeView === 'HOME' && (
        <PageShell locked className="justify-between">
          <AppHeader
            bordered={false}
            className="px-0.5 py-0.5 min-h-0"
            left={
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <img
                  src={SQUADBREAK_LOGO}
                  alt={MULTIPLAYER_ONLY_LAUNCH ? 'SquadBreak Multiplayer' : 'SquadBreak'}
                  referrerPolicy="no-referrer"
                  className="sb-hub-logo h-11 sm:h-14 w-auto object-contain drop-shadow-[0_4px_14px_rgba(0,0,0,0.75)] shrink-0"
                />
                <div className="flex flex-col min-w-0">
                  <h1 className="sb-hub-brand font-display sb-title-xl font-extrabold tracking-tight leading-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
                    <span className="text-white">Squad</span>
                    <span className="text-[#38BDF8] drop-shadow-[0_0_12px_rgba(56,189,248,0.55)]">B</span>
                    <span className="text-[#EF4444] drop-shadow-[0_0_12px_rgba(239,68,68,0.45)]">reak</span>
                    {MULTIPLAYER_ONLY_LAUNCH && (
                      <span className="ml-2 font-mono text-[clamp(0.72rem,1.4vw,1.05rem)] font-extrabold uppercase tracking-[0.2em] text-amber-300 align-middle">
                        Multiplayer
                      </span>
                    )}
                  </h1>
                </div>
              </div>
            }
            right={
              <div className="flex items-center gap-1 sm:gap-1.5 rounded-2xl border border-blue-400/30 bg-[#051438]/75 backdrop-blur-md p-1 shadow-xl shrink-0">
                <Button
                  variant="chip"
                  size="sm"
                  onClick={() => setShowProfile(true)}
                  title="Open Manager Profile & XP"
                  aria-label="Open Manager Profile & XP"
                  className="sb-hub-nav-btn border-amber-300/40 bg-amber-400/10 hover:bg-amber-400/20 px-2 sm:px-2.5"
                  leftIcon={<Award className="w-3.5 h-3.5 text-amber-300" />}
                >
                  <span className="sb-hub-nav-label font-bold text-white truncate max-w-[90px]">
                    {career.managerName}
                  </span>
                  <span className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold ${rank.badgeColor}`}>
                    Lv.{rank.level}
                  </span>
                  <span className="sb-hub-nav-label font-mono font-extrabold text-amber-300 tabular-nums hidden md:inline">
                    {career.totalXp.toLocaleString()} XP
                  </span>
                </Button>

                <Button
                  variant="chip"
                  size="sm"
                  onClick={() => setShowRulebook(true)}
                  title="Rulebook"
                  aria-label="Rulebook"
                  className="sb-hub-nav-btn border-amber-300/40 bg-amber-500/15 text-amber-100 hover:bg-amber-500/25 px-2 sm:px-2.5"
                  leftIcon={<BookOpen className="w-3.5 h-3.5 text-amber-300" />}
                >
                  <span className="sb-hub-nav-label">Rulebook</span>
                </Button>

                <Button
                  variant="chip"
                  size="sm"
                  onClick={() => setShowSettings(true)}
                  title="Settings"
                  aria-label="Settings"
                  className="sb-hub-nav-btn border-sky-300/35 bg-sky-500/15 text-sky-100 hover:bg-sky-500/25 px-2 sm:px-2.5"
                  leftIcon={<Settings className="w-3.5 h-3.5 text-sky-300" />}
                >
                  <span className="sb-hub-nav-label">Settings</span>
                </Button>

                {fullscreenSupported && (
                  <Button
                    variant="ghost"
                    size="sm"
                    data-fullscreen-toggle="true"
                    onClick={handleToggleGlobalFullscreen}
                    aria-label={isBrowserFs ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                    title={isBrowserFs ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                    className="sb-hub-nav-btn px-2 sm:px-2.5"
                    leftIcon={isBrowserFs ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  >
                    <span className="sb-hub-nav-label">{isBrowserFs ? 'Exit' : 'Fullscreen'}</span>
                  </Button>
                )}

                <PWAInstallButton />
              </div>
            }
          />

          {hubNotice && (
            <div className="shrink-0 mx-auto rounded-xl border border-amber-300/60 bg-[#051438]/90 backdrop-blur-md px-3.5 py-1 text-xs font-semibold text-amber-100 shadow-lg text-center max-w-full">
              {hubNotice}
            </div>
          )}

          {MULTIPLAYER_ONLY_LAUNCH ? (
            <section className="flex-1 min-h-0 flex flex-col justify-center items-center py-1 sm:py-2">
              <div className="w-full max-w-5xl h-full max-h-[min(78dvh,560px)] grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-5 items-stretch">
                {/* 1. CREATE ROOM (HOST PRIVATE LOBBY) */}
                <button
                  type="button"
                  onClick={handleCreateMultiplayerRoom}
                  className="sb-hub-card group rounded-2xl overflow-hidden border-2 border-[#3B82F6]/80 bg-[#051438]/92 shadow-[0_20px_56px_rgba(37,99,235,0.34)] hover:border-amber-300 hover:-translate-y-0.5 transition-all text-left cursor-pointer"
                >
                  <div className="sb-hub-card-media bg-gradient-to-br from-[#0E317D] via-[#051438] to-[#2B0814]">
                    <img
                      src={BAR_ROOM_SOCCER}
                      alt="Create a private SquadBreak Multiplayer room"
                      referrerPolicy="no-referrer"
                      className="h-[300px] w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                    <div
                      aria-hidden="true"
                      className="sb-hub-card-scrim pointer-events-none absolute inset-x-0 bottom-0 h-20 sm:h-24 bg-gradient-to-t from-[#051438] via-[#051438]/75 to-transparent"
                    />
                  </div>
                  <div className="sb-hub-card-footer bg-gradient-to-r from-[#051438] via-[#081C4C] to-[#1D0B28] border-t border-blue-400/25">
                    <div className="min-w-0">
                      <div className="sb-hub-card-kicker font-mono font-bold text-amber-300 flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Mystery &amp; Auction · Invite Code &amp; Link</span>
                      </div>
                      <h2 className="sb-hub-card-title font-display font-extrabold text-white mt-0.5 truncate">
                        Create Room
                      </h2>
                    </div>
                    <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-b from-[#E11D38] to-[#9F1239] border border-rose-300/60 text-white shadow-lg shrink-0 transition-transform group-hover:translate-x-0.5">
                      <ArrowRight className="w-5 h-5" />
                    </span>
                  </div>
                </button>

                {/* 2. JOIN ROOM BY CODE / LINK OR REJOIN SAVED ROOMS */}
                <div className="sb-hub-card rounded-2xl overflow-hidden border-2 border-[#E11D38]/70 bg-gradient-to-b from-[#071844]/95 via-[#051336]/96 to-[#030B22]/98 shadow-[0_20px_56px_rgba(225,29,56,0.22)] p-4 sm:p-6 justify-between gap-4">
                  <div className="space-y-2">
                    <div className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-sky-300">
                      <UserPlus className="w-4 h-4 text-amber-300 shrink-0" />
                      <span>Join Friends Live</span>
                    </div>
                    <h2 className="sb-hub-card-title font-display font-extrabold text-white">
                      Join Room
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      Enter a 6-character room code or paste an invite link to jump straight into a live SquadBreak Multiplayer lobby.
                    </p>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleJoinMultiplayerRoom(joinCodeInput);
                    }}
                    className="space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={joinCodeInput}
                        onChange={(e) => setJoinCodeInput(e.target.value)}
                        placeholder="Room Code (e.g. X7K9M2) or Invite Link"
                        aria-label="Room Code or Invite Link"
                        className="flex-1 min-w-0 h-11 rounded-xl border border-blue-400/45 bg-[#020A22]/95 px-3.5 font-mono text-sm font-bold text-white tracking-wider placeholder:text-slate-400/80 placeholder:tracking-normal placeholder:font-sans focus:outline-none focus:border-amber-300"
                      />
                      <Button
                        type="submit"
                        variant="gold"
                        size="md"
                        disabled={extractRoomCodeInput(joinCodeInput).length !== 6}
                        rightIcon={<ArrowRight className="w-4 h-4" />}
                        className="shrink-0"
                      >
                        Join Room
                      </Button>
                    </div>
                  </form>

                  <div className="space-y-2 pt-1 border-t border-blue-400/20">
                    {recentRooms.length > 0 ? (
                      <>
                        <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-amber-300">
                          Recent Rooms
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {recentRooms.map((saved) => (
                            <button
                              key={saved.code}
                              type="button"
                              onClick={() => handleJoinMultiplayerRoom(saved.code)}
                              className="rounded-xl border border-blue-400/35 bg-[#061846]/85 hover:border-amber-300/75 hover:bg-[#0B2564] px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                            >
                              <div className="min-w-0">
                                <div className="font-display text-xs font-bold text-white truncate">
                                  {saved.roomName}
                                </div>
                                <div className="font-mono text-[10px] text-sky-200/85 truncate">
                                  {saved.code} · {saved.displayName}
                                </div>
                              </div>
                              <span className="font-mono text-[10px] font-bold text-amber-300 shrink-0">
                                Rejoin
                              </span>
                            </button>
                          ))}
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-300/90">
                        <span className="font-mono text-[11px] text-sky-200/85">
                          2–5 Players · Real-Time Sync · Live Bidding
                        </span>
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300/90">
                          11-Card XI
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>
          ) : (
            /* BACKED UP: 4 Clickable Sports Cards — Single horizontal row in landscape/desktop, balanced 2x2 in portrait */
            <section className="flex-1 min-h-0 flex flex-col justify-center py-0.5 sm:py-1">
              <div className="sb-hub-grid-4">
                {/* 1. SOCCER */}
                <button
                  type="button"
                  onClick={() => handleSelectSport('soccer')}
                  className="sb-hub-card group rounded-2xl overflow-hidden border border-blue-400/65 bg-[#051438]/85 shadow-[0_18px_48px_rgba(37,99,235,0.28)] hover:border-blue-300 hover:-translate-y-0.5 transition-all text-left cursor-pointer"
                >
                  <div className="sb-hub-card-media bg-gradient-to-br from-blue-800 via-[#051438] to-slate-950">
                    <img
                      src={SPORT_SOCCER_IMG}
                      alt="Soccer player executing a bicycle kick under floodlights"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                    <div
                      aria-hidden="true"
                      className="sb-hub-card-scrim pointer-events-none absolute inset-x-0 bottom-0 h-16 sm:h-20 bg-gradient-to-t from-[#051438] via-[#051438]/70 to-transparent"
                    />
                  </div>
                  <div className="sb-hub-card-footer bg-[#051438]">
                    <div className="min-w-0">
                      <div className="sb-hub-card-kicker font-mono font-bold text-blue-300 truncate">
                        11-Player XI · 7 Leagues
                      </div>
                      <h2 className="sb-hub-card-title font-display font-extrabold text-white mt-0.5 truncate">
                        Soccer
                      </h2>
                    </div>
                    <ArrowRight className="sb-hub-card-arrow w-5 h-5 text-blue-300 shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </button>

                {/* 2. BASKETBALL */}
                <button
                  type="button"
                  onClick={() => handleSelectSport('nba')}
                  className="sb-hub-card group rounded-2xl overflow-hidden border border-orange-400/60 bg-slate-900/85 shadow-[0_18px_48px_rgba(249,115,22,0.2)] hover:border-orange-300 hover:-translate-y-0.5 transition-all text-left cursor-pointer"
                >
                  <div className="sb-hub-card-media bg-gradient-to-br from-orange-800 via-slate-900 to-blue-950">
                    <img
                      src={SPORT_NBA_IMG}
                      alt="Basketball player shooting inside packed hardwood arena"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                    <div
                      aria-hidden="true"
                      className="sb-hub-card-scrim pointer-events-none absolute inset-x-0 bottom-0 h-16 sm:h-20 bg-gradient-to-t from-[#131C31] via-[#131C31]/65 to-transparent"
                    />
                  </div>
                  <div className="sb-hub-card-footer bg-[#131C31]">
                    <div className="min-w-0">
                      <div className="sb-hub-card-kicker font-mono font-bold text-orange-300 truncate">
                        5-Card Starting 5
                      </div>
                      <h2 className="sb-hub-card-title font-display font-extrabold text-white mt-0.5 truncate">
                        Basketball
                      </h2>
                    </div>
                    <ArrowRight className="sb-hub-card-arrow w-5 h-5 text-orange-300 shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </button>

                {/* 3. CRICKET */}
                <button
                  type="button"
                  onClick={() => setHubNotice('Cricket draft mode is coming soon.')}
                  className="sb-hub-card group rounded-2xl overflow-hidden border border-rose-400/40 bg-[#230B18]/90 shadow-xl hover:border-rose-300/60 transition-all text-left cursor-pointer"
                >
                  <div className="sb-hub-card-media bg-gradient-to-br from-rose-900 via-[#160818] to-slate-950">
                    <img
                      src={SPORT_CRICKET_IMG}
                      alt="Cricket batter swinging for a boundary under stadium lights"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                    <div
                      aria-hidden="true"
                      className="sb-hub-card-scrim pointer-events-none absolute inset-x-0 bottom-0 h-16 sm:h-20 bg-gradient-to-t from-[#230B18] via-[#230B18]/65 to-transparent"
                    />
                  </div>
                  <div className="sb-hub-card-footer bg-[#230B18]">
                    <div className="min-w-0">
                      <div className="sb-hub-card-kicker font-mono font-bold text-rose-200/85 flex items-center gap-1">
                        <Clock className="w-3 h-3 shrink-0" />
                        <span className="truncate">Coming Soon</span>
                      </div>
                      <h2 className="sb-hub-card-title font-display font-extrabold text-white mt-0.5 truncate">
                        Cricket
                      </h2>
                    </div>
                  </div>
                </button>

                {/* 4. FOOTBALL */}
                <button
                  type="button"
                  onClick={() => setHubNotice('Football gridiron draft mode is coming soon.')}
                  className="sb-hub-card group rounded-2xl overflow-hidden border border-sky-300/35 bg-[#10203A]/90 shadow-xl hover:border-sky-200/55 transition-all text-left cursor-pointer"
                >
                  <div className="sb-hub-card-media bg-gradient-to-br from-blue-800 via-slate-900 to-indigo-950">
                    <img
                      src={SPORT_NFL_IMG}
                      alt="American football player sprinting into the end zone under stadium lights"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                    <div
                      aria-hidden="true"
                      className="sb-hub-card-scrim pointer-events-none absolute inset-x-0 bottom-0 h-16 sm:h-20 bg-gradient-to-t from-[#10203A] via-[#10203A]/65 to-transparent"
                    />
                  </div>
                  <div className="sb-hub-card-footer bg-[#10203A]">
                    <div className="min-w-0">
                      <div className="sb-hub-card-kicker font-mono font-bold text-sky-200/80 flex items-center gap-1">
                        <Clock className="w-3 h-3 shrink-0" />
                        <span className="truncate">Coming Soon</span>
                      </div>
                      <h2 className="sb-hub-card-title font-display font-extrabold text-white mt-0.5 truncate">
                        Football
                      </h2>
                    </div>
                  </div>
                </button>
              </div>
            </section>
          )}
        </PageShell>
      )}

      {/* BACKED UP: SPORT HUB (4 VERTICAL BARS) */}
      {!MULTIPLAYER_ONLY_LAUNCH && activeView === 'SPORT_MENU' && (
        <PageShell locked className="justify-between">
          <AppHeader
            bordered={false}
            className="px-0.5 py-0.5 min-h-0"
            left={
              <Button
                variant="secondary"
                size="sm"
                onClick={handleBackToSports}
                leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
                className="sb-hub-nav-btn shadow-lg"
              >
                Back
              </Button>
            }
            right={
              <div className="flex items-center gap-1 sm:gap-1.5 rounded-2xl border border-blue-400/30 bg-[#051438]/75 backdrop-blur-md p-1 shadow-xl shrink-0">
                <Button
                  variant="chip"
                  size="sm"
                  onClick={() => setShowProfile(true)}
                  title="Open Manager Profile & XP"
                  aria-label="Open Manager Profile & XP"
                  className="sb-hub-nav-btn border-amber-300/40 bg-amber-400/10 text-amber-100 hover:bg-amber-400/20 px-2 sm:px-2.5"
                  leftIcon={<User className="w-3.5 h-3.5 text-amber-300" />}
                >
                  <span className="sb-hub-nav-label">Profile</span>
                </Button>
                <Button
                  variant="chip"
                  size="sm"
                  onClick={() => setShowRulebook(true)}
                  title="Official Rulebook"
                  aria-label="Official Rulebook"
                  className="sb-hub-nav-btn border-amber-300/40 bg-amber-500/15 text-amber-100 hover:bg-amber-500/25 px-2 sm:px-2.5"
                  leftIcon={<BookOpen className="w-3.5 h-3.5 text-amber-300" />}
                >
                  <span className="sb-hub-nav-label">Rulebook</span>
                </Button>
                <Button
                  variant="chip"
                  size="sm"
                  onClick={() => setShowSettings(true)}
                  title="Settings"
                  aria-label="Settings"
                  className="sb-hub-nav-btn border-sky-300/35 bg-sky-500/15 text-sky-100 hover:bg-sky-500/25 px-2 sm:px-2.5"
                  leftIcon={<Settings className="w-3.5 h-3.5 text-sky-300" />}
                >
                  <span className="sb-hub-nav-label">Settings</span>
                </Button>
                {fullscreenSupported && (
                  <Button
                    variant="ghost"
                    size="sm"
                    data-fullscreen-toggle="true"
                    onClick={handleToggleGlobalFullscreen}
                    aria-label={isBrowserFs ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                    title={isBrowserFs ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                    className="sb-hub-nav-btn px-2 sm:px-2.5"
                    leftIcon={isBrowserFs ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  >
                    <span className="sb-hub-nav-label">{isBrowserFs ? 'Exit' : 'Fullscreen'}</span>
                  </Button>
                )}
              </div>
            }
          />

          {hubNotice && (
            <div className="shrink-0 mx-auto rounded-xl border border-amber-300/60 bg-[#051438]/90 backdrop-blur-md px-3.5 py-1 text-xs font-semibold text-amber-100 shadow-lg text-center max-w-full">
              {hubNotice}
            </div>
          )}

          {/* 4 Mode Cards — 1 row in landscape/desktop, 2x2 in portrait */}
          <section className="flex-1 min-h-0 flex flex-col justify-center py-0.5 sm:py-1">
            <div className="sb-hub-grid-4">
              {/* 1. PRACTICE */}
              <button
                type="button"
                onClick={() => handleLaunchPlayBar('PRACTICE')}
                className="sb-hub-card group rounded-2xl overflow-hidden border border-sky-400/60 bg-[#0A2540]/90 shadow-[0_18px_48px_rgba(56,189,248,0.2)] hover:border-sky-300 hover:-translate-y-0.5 transition-all text-left cursor-pointer"
              >
                <div className="sb-hub-card-media bg-gradient-to-br from-sky-800 via-slate-900 to-blue-950">
                  <img
                    src={isSoccerHub ? BAR_PRACTICE_SOCCER : BAR_NBA_COURT}
                    alt="Practice mode with interactive coach guidance"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                  <div
                    aria-hidden="true"
                    className="sb-hub-card-scrim pointer-events-none absolute inset-x-0 bottom-0 h-16 sm:h-20 bg-gradient-to-t from-[#0A2540] via-[#0A2540]/65 to-transparent"
                  />
                </div>
                <div className="sb-hub-card-footer bg-[#0A2540]">
                  <div className="min-w-0">
                    <div className="sb-hub-card-kicker font-mono font-bold text-sky-300 flex items-center gap-1">
                      <GraduationCap className="w-3 h-3 shrink-0" />
                      <span className="truncate">Coach Tutorials · 0 XP</span>
                    </div>
                    <h2 className="sb-hub-card-title font-display font-extrabold text-white mt-0.5 truncate">
                      Practice
                    </h2>
                  </div>
                  <ArrowRight className="sb-hub-card-arrow w-5 h-5 text-sky-300 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>

              {/* 2. SINGLE PLAYER */}
              <button
                type="button"
                onClick={() => handleLaunchPlayBar('SINGLE')}
                className="sb-hub-card group rounded-2xl overflow-hidden border border-rose-400/65 bg-[#2A0914]/90 shadow-[0_18px_48px_rgba(200,16,46,0.28)] hover:border-rose-300 hover:-translate-y-0.5 transition-all text-left cursor-pointer"
              >
                <div className="sb-hub-card-media bg-gradient-to-br from-[#C8102E] via-[#4C0519] to-[#051438]">
                  <img
                    src={isSoccerHub ? BAR_SINGLE_SOCCER : BAR_NBA_RED_BLUE}
                    alt="Single Player match against AI bots"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                  <div
                    aria-hidden="true"
                    className="sb-hub-card-scrim pointer-events-none absolute inset-x-0 bottom-0 h-16 sm:h-20 bg-gradient-to-t from-[#2A0914] via-[#2A0914]/70 to-transparent"
                  />
                </div>
                <div className="sb-hub-card-footer bg-[#2A0914]">
                  <div className="min-w-0">
                    <div className="sb-hub-card-kicker font-mono font-bold text-rose-300 flex items-center gap-1">
                      <User className="w-3 h-3 shrink-0" />
                      <span className="truncate">Solo vs AI · Career XP</span>
                    </div>
                    <h2 className="sb-hub-card-title font-display font-extrabold text-white mt-0.5 truncate">
                      Single Player
                    </h2>
                  </div>
                  <ArrowRight className="sb-hub-card-arrow w-5 h-5 text-rose-300 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>

              {/* 3. CREATE ROOM */}
              <button
                type="button"
                onClick={() => handleLaunchPlayBar('ROOM')}
                className="sb-hub-card group rounded-2xl overflow-hidden border border-amber-400/60 bg-[#2E1E0B]/90 shadow-[0_18px_48px_rgba(245,158,11,0.2)] hover:border-amber-300 hover:-translate-y-0.5 transition-all text-left cursor-pointer"
              >
                <div className="sb-hub-card-media bg-gradient-to-br from-amber-800 via-amber-950 to-slate-900">
                  <img
                    src={isSoccerHub ? BAR_ROOM_SOCCER : SPORT_NBA_IMG}
                    alt="Create private room with invite code and link"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                  <div
                    aria-hidden="true"
                    className="sb-hub-card-scrim pointer-events-none absolute inset-x-0 bottom-0 h-16 sm:h-20 bg-gradient-to-t from-[#2E1E0B] via-[#2E1E0B]/65 to-transparent"
                  />
                </div>
                <div className="sb-hub-card-footer bg-[#2E1E0B]">
                  <div className="min-w-0">
                    <div className="sb-hub-card-kicker font-mono font-bold text-amber-300 flex items-center gap-1">
                      <Users className="w-3 h-3 shrink-0" />
                      <span className="truncate">Invite Code &amp; Link</span>
                    </div>
                    <h2 className="sb-hub-card-title font-display font-extrabold text-white mt-0.5 truncate">
                      Create Room
                    </h2>
                  </div>
                  <ArrowRight className="sb-hub-card-arrow w-5 h-5 text-amber-300 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>

              {/* 4. ONLINE */}
              <button
                type="button"
                onClick={() => handleLaunchPlayBar('ONLINE')}
                className="sb-hub-card group rounded-2xl overflow-hidden border border-indigo-300/40 bg-[#171A45]/90 shadow-xl hover:border-indigo-200/65 transition-all text-left cursor-pointer"
              >
                <div className="sb-hub-card-media bg-gradient-to-br from-indigo-800 via-slate-900 to-purple-950">
                  <img
                    src={isSoccerHub ? BAR_ONLINE_SOCCER : BAR_NBA_COURT}
                    alt="Online global matchmaking"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-center opacity-90 transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                  <div
                    aria-hidden="true"
                    className="sb-hub-card-scrim pointer-events-none absolute inset-x-0 bottom-0 h-16 sm:h-20 bg-gradient-to-t from-[#171A45] via-[#171A45]/65 to-transparent"
                  />
                </div>
                <div className="sb-hub-card-footer bg-[#171A45]">
                  <div className="min-w-0">
                    <div className="sb-hub-card-kicker font-mono font-bold text-indigo-200/80 flex items-center gap-1">
                      <Globe className="w-3 h-3 shrink-0" />
                      <span className="truncate">Coming Soon</span>
                    </div>
                    <h2 className="sb-hub-card-title font-display font-extrabold text-white mt-0.5 truncate">
                      Online
                    </h2>
                  </div>
                </div>
              </button>
            </div>
          </section>
        </PageShell>
      )}

      {/* BACKED UP: SOCCER SINGLE PLAYER 3-BAR MENU */}
      {!MULTIPLAYER_ONLY_LAUNCH && activeView === 'SINGLE_PLAYER_MENU' && (
        <PageShell className="justify-between">
          <AppHeader
            bordered={false}
            className="px-0.5 py-0.5 min-h-0"
            left={
              <Button
                variant="secondary"
                size="sm"
                onClick={handleBackToSportMenu}
                leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
                className="sb-hub-nav-btn shadow-lg"
              >
                Back
              </Button>
            }
            right={
              <div className="flex items-center gap-1 sm:gap-1.5 rounded-2xl border border-blue-400/30 bg-[#051438]/75 backdrop-blur-md p-1 shadow-xl shrink-0">
                <Button
                  variant="chip"
                  size="sm"
                  onClick={() => handleOpenSpDashboard('PROFILE')}
                  title="Open Single Player Profile"
                  aria-label="Open Single Player Profile"
                  className="sb-hub-nav-btn border-amber-300/40 bg-amber-400/10 text-amber-100 hover:bg-amber-400/20 px-2 sm:px-2.5"
                  leftIcon={<User className="w-3.5 h-3.5 text-amber-300" />}
                >
                  <span className="sb-hub-nav-label">My Profile</span>
                </Button>
                <Button
                  variant="chip"
                  size="sm"
                  onClick={() => setShowRulebook(true)}
                  title="Official Rulebook"
                  aria-label="Official Rulebook"
                  className="sb-hub-nav-btn border-amber-300/40 bg-amber-500/15 text-amber-100 hover:bg-amber-500/25 px-2 sm:px-2.5"
                  leftIcon={<BookOpen className="w-3.5 h-3.5 text-amber-300" />}
                >
                  <span className="sb-hub-nav-label">Rulebook</span>
                </Button>
                <Button
                  variant="chip"
                  size="sm"
                  onClick={() => setShowSettings(true)}
                  title="Settings"
                  aria-label="Settings"
                  className="sb-hub-nav-btn border-sky-300/35 bg-sky-500/15 text-sky-100 hover:bg-sky-500/25 px-2 sm:px-2.5"
                  leftIcon={<Settings className="w-3.5 h-3.5 text-sky-300" />}
                >
                  <span className="sb-hub-nav-label">Settings</span>
                </Button>
                {fullscreenSupported && (
                  <Button
                    variant="ghost"
                    size="sm"
                    data-fullscreen-toggle="true"
                    onClick={handleToggleGlobalFullscreen}
                    aria-label={isBrowserFs ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                    title={isBrowserFs ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                    className="sb-hub-nav-btn px-2 sm:px-2.5"
                    leftIcon={isBrowserFs ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  >
                    <span className="sb-hub-nav-label">{isBrowserFs ? 'Exit' : 'Fullscreen'}</span>
                  </Button>
                )}
              </div>
            }
          />

          {/* 3 Vertical Single Player Cards: Game Mode, Challenges, My Profile */}
          <section className="flex-1 min-h-0 flex flex-col justify-center py-0.5 sm:py-1">
            <div className="sb-hub-grid-3">
              {/* 1. GAME MODE */}
              <button
                type="button"
                onClick={() => handleStartSpMatch(undefined, undefined)}
                className="sb-hub-card group rounded-2xl overflow-hidden border border-blue-400/65 bg-[#051438]/90 shadow-[0_18px_48px_rgba(37,99,235,0.28)] hover:border-blue-300 hover:-translate-y-0.5 transition-all text-left cursor-pointer"
              >
                <div className="sb-hub-card-media bg-gradient-to-br from-blue-800 via-[#051438] to-slate-950">
                  <img
                    src={SP_BAR_GAME_MODE}
                    alt="Play Single Player Game Mode"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                  <div
                    aria-hidden="true"
                    className="sb-hub-card-scrim pointer-events-none absolute inset-x-0 bottom-0 h-16 sm:h-20 bg-gradient-to-t from-[#051438] via-[#051438]/70 to-transparent"
                  />
                </div>
                <div className="sb-hub-card-footer bg-[#051438]">
                  <div className="min-w-0">
                    <div className="sb-hub-card-kicker font-mono font-bold text-blue-300 flex items-center gap-1 tabular-nums">
                      <Play className="w-3 h-3 shrink-0 fill-current" />
                      <span className="truncate">
                        Lv.{spState.level} · {spState.equippedPowerCards.length}/5 Powers
                      </span>
                    </div>
                    <h2 className="sb-hub-card-title font-display font-extrabold text-white mt-0.5 truncate">
                      Game Mode
                    </h2>
                  </div>
                  <ArrowRight className="sb-hub-card-arrow w-5 h-5 text-blue-300 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>

              {/* 2. CHALLENGES */}
              <button
                type="button"
                onClick={() => handleOpenSpDashboard('OVERVIEW')}
                className="sb-hub-card group rounded-2xl overflow-hidden border border-amber-400/60 bg-[#2E1E0B]/90 shadow-[0_18px_48px_rgba(245,158,11,0.2)] hover:border-amber-300 hover:-translate-y-0.5 transition-all text-left cursor-pointer"
              >
                <div className="sb-hub-card-media bg-gradient-to-br from-amber-800 via-amber-950 to-slate-900">
                  <img
                    src={SP_BAR_CHALLENGES}
                    alt="Single Player Level and Weekly Challenges"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                  <div
                    aria-hidden="true"
                    className="sb-hub-card-scrim pointer-events-none absolute inset-x-0 bottom-0 h-16 sm:h-20 bg-gradient-to-t from-[#2E1E0B] via-[#2E1E0B]/65 to-transparent"
                  />
                </div>
                <div className="sb-hub-card-footer bg-[#2E1E0B]">
                  <div className="min-w-0">
                    <div className="sb-hub-card-kicker font-mono font-bold text-amber-300 flex items-center gap-1 tabular-nums">
                      <Target className="w-3 h-3 shrink-0" />
                      <span className="truncate">
                        Lv.{spState.level} · {spDoneChallenges}/{spLevelSpec.challenges.length} Goals
                      </span>
                    </div>
                    <h2 className="sb-hub-card-title font-display font-extrabold text-white mt-0.5 truncate">
                      Challenges
                    </h2>
                  </div>
                  <ArrowRight className="sb-hub-card-arrow w-5 h-5 text-amber-300 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>

              {/* 3. MY PROFILE */}
              <button
                type="button"
                onClick={() => handleOpenSpDashboard('PROFILE')}
                className="sb-hub-card group rounded-2xl overflow-hidden border border-rose-300/60 bg-[#23151B]/90 shadow-[0_18px_48px_rgba(244,63,94,0.18)] hover:border-rose-200 hover:-translate-y-0.5 transition-all text-left cursor-pointer"
              >
                <div className="sb-hub-card-media bg-gradient-to-br from-rose-950 via-[#051438] to-slate-950">
                  <img
                    src={SP_BAR_PROFILE}
                    alt="Single Player Manager Profile, Rank and Career Stats"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                  <div
                    aria-hidden="true"
                    className="sb-hub-card-scrim pointer-events-none absolute inset-x-0 bottom-0 h-16 sm:h-20 bg-gradient-to-t from-[#23151B] via-[#23151B]/65 to-transparent"
                  />
                </div>
                <div className="sb-hub-card-footer bg-[#23151B]">
                  <div className="min-w-0">
                    <div className="sb-hub-card-kicker font-mono font-bold text-rose-200 flex items-center gap-1 tabular-nums">
                      <User className="w-3 h-3 shrink-0 text-amber-300" />
                      <span className="truncate">
                        {career.managerName} · {spRank.title}
                      </span>
                    </div>
                    <h2 className="sb-hub-card-title font-display font-extrabold text-white mt-0.5 truncate">
                      My Profile
                    </h2>
                  </div>
                  <ArrowRight className="sb-hub-card-arrow w-5 h-5 text-rose-200 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            </div>
          </section>
        </PageShell>
      )}

      {/* BACKED UP: SOCCER SINGLE PLAYER DEDICATED CHALLENGES PAGE */}
      {!MULTIPLAYER_ONLY_LAUNCH && activeView === 'SINGLE_PLAYER_CHALLENGES' && (
        <ArenaShell>
          <Suspense fallback={<ViewLoading />}>
          <SinglePlayerChallengesView
            key={`sp-challenges-${xpResetNonce}`}
            settings={settings}
            onBack={() => {
              playCardPlace(settings.soundEnabled);
              setIsMatchPlaying(false);
              setActiveView('SINGLE_PLAYER_MENU');
            }}
            onPlayChallenge={(league, modeId) => handleStartSpMatch(league, modeId)}
            onOpenExchange={() => handleOpenSpDashboard('EXCHANGE')}
            onOpenCollection={() => handleOpenSpDashboard('COLLECTION')}
          />
          </Suspense>
        </ArenaShell>
      )}

      {/* BACKED UP: SOCCER SINGLE PLAYER PROGRESSION HUB */}
      {!MULTIPLAYER_ONLY_LAUNCH && activeView === 'SINGLE_PLAYER_HUB' && (
        <ArenaShell>
          <Suspense fallback={<ViewLoading />}>
          <SinglePlayerDashboard
            key={`sp-hub-${spDashboardNonce}-${xpResetNonce}`}
            settings={settings}
            initialTab={spDashboardTab}
            onUpdateSettings={handleUpdateSettings}
            onResetXp={handleResetXp}
            onOpenChallenges={handleOpenSpChallenges}
            onStartRecommendedMatch={(league, modeId) => handleStartSpMatch(league, modeId)}
            onStartCustomMatch={() => handleStartSpMatch(undefined, undefined)}
            onBackToSportMenu={() => {
              playCardPlace(settings.soundEnabled);
              setIsMatchPlaying(false);
              setActiveView('SINGLE_PLAYER_MENU');
            }}
            onReturnHome={handleReturnHome}
            onOpenProfile={() => handleOpenSpDashboard('PROFILE')}
            onOpenRulebook={() => setShowRulebook(true)}
            onOpenSettings={() => setShowSettings(true)}
          />
          </Suspense>
        </ArenaShell>
      )}

      {/* BACKED UP: SOCCER MATCH / PRACTICE ARENA */}
      {!MULTIPLAYER_ONLY_LAUNCH && activeView === 'PLAY' && (
        <ArenaShell>
          <Suspense fallback={<ViewLoading />}>
          <TacticalSandbox
            key={`play-${playNonce}-${startPracticeRound ? 'prac' : 'std'}`}
            initialPracticeMode={startPracticeRound}
            initialLeague={
              startPracticeRound
                ? undefined
                : ((resumeSoloAuction?.league as LeagueName | undefined) ?? playPresetLeague)
            }
            initialModeId={
              startPracticeRound
                ? undefined
                : resumeSoloAuction
                ? 'mode-auction'
                : playPresetModeId
            }
            resumeSoloAuction={resumeSoloAuction}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onOpenSettings={() => setShowSettings(true)}
            onOpenProfile={() => setShowProfile(true)}
            onReturnHome={handleReturnHome}
            onBackToSports={
              startPracticeRound
                ? handleBackToSportMenu
                : () => {
                    playCardPlace(settings.soundEnabled);
                    setIsMatchPlaying(false);
                    setActiveView('SINGLE_PLAYER_MENU');
                  }
            }
            onOpenDashboard={startPracticeRound ? undefined : handleOpenSpDashboard}
            onPlayRecommended={
              startPracticeRound ? undefined : (lg, md) => handleStartSpMatch(lg, md)
            }
            onPlayingStateChange={setIsMatchPlaying}
            xpResetNonce={xpResetNonce}
            externalPaused={showSettings || showProfile}
          />
          </Suspense>
        </ArenaShell>
      )}

      {/* BACKED UP: BASKETBALL 5-CARD COURT SANDBOX */}
      {!MULTIPLAYER_ONLY_LAUNCH && activeView === 'NBA' && (
        <ArenaShell>
          <Suspense fallback={<ViewLoading />}>
          <NbaTacticalSandbox
            key={`nba-${nbaNonce}-${nbaPracticeMode ? 'prac' : 'std'}`}
            initialPracticeMode={nbaPracticeMode}
            onBackToSports={handleBackToSportMenu}
            onReturnHome={handleReturnHome}
            onOpenProfile={() => setShowProfile(true)}
            onOpenSettings={() => setShowSettings(true)}
            onToggleSound={() => handleUpdateSettings({ soundEnabled: !settings.soundEnabled })}
            soundEnabled={settings.soundEnabled}
            autoFullscreen={settings.autoFullscreen}
          />
          </Suspense>
        </ArenaShell>
      )}

      {/* ROOM SETUP, LOBBY & LIVE ARENA */}
      {activeView === 'MULTIPLAYER' && (
        <ArenaShell>
          <Suspense fallback={<ViewLoading />}>
          <MultiplayerSetupPage
            initialRoomCode={initialRoomCode}
            initialSport={MULTIPLAYER_ONLY_LAUNCH ? 'soccer' : selectedSport}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onOpenSettings={() => setShowSettings(true)}
            onOpenProfile={() => setShowProfile(true)}
            onBackToSports={
              MULTIPLAYER_ONLY_LAUNCH || initialRoomCode
                ? handleReturnHome
                : handleBackToSportMenu
            }
            onReturnHome={handleReturnHome}
            onPlayingStateChange={setIsMatchPlaying}
          />
          </Suspense>
        </ArenaShell>
      )}

      {/* Official Rulebook Modal */}
      {showRulebook && (
        <RulebookModal
          onClose={() => setShowRulebook(false)}
          onStartPractice={
            MULTIPLAYER_ONLY_LAUNCH
              ? undefined
              : () => {
                  clearSoloAuctionResume();
                  setResumeSoloAuction(null);
                  setSelectedSport('soccer');
                  setStartPracticeRound(true);
                  setPlayNonce((n) => n + 1);
                  setIsMatchPlaying(false);
                  setActiveView('PLAY');
                }
          }
        />
      )}

      {/* Manager Profile Modal */}
      {showProfile && (
        <ProfileModal
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onResetXp={handleResetXp}
          onClose={() => setShowProfile(false)}
        />
      )}

      {/* Global Game Settings Modal */}
      {showSettings && (
        <GameSettingsModal
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onResetXp={handleResetXp}
          onClose={() => setShowSettings(false)}
        />
      )}
      <OfflineIndicator />
    </div>
  );
}
