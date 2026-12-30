import React, { Suspense, useEffect, useState } from 'react';
import { GameSettingsModal } from './components/GameSettingsModal';
import { MultiplayerSetupPage } from './components/MultiplayerSetupPage';
import { ProfileModal } from './components/ProfileModal';
import { ArenaShell } from './components/ResponsiveLayout';
import { RulebookPage } from './components/RulebookPage';
import { HomePage } from './components/HomePage';
import { SportPickerPage } from './components/SportPickerPage';
import { OfflineIndicator } from './components/OfflineIndicator';
import { IntroSequence } from './components/IntroSequence';
import { getHubSport, getRoomSport, type HubSportId } from './data/sportsConfig';
import {
  BACKGROUND_THEMES,
  GameSettings,
  applyVideoQuality,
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
  loadCareerProfile,
  subscribeCareerProfile,
} from './utils/careerProfile';
import {
  playCardPlace,
  setMusicAllowed,
  setMusicVolume,
  setSfxVolume,
  unlockAudio,
} from './utils/soundFx';
import { warmMultiplayerBackend } from './utils/multiplayerUrl';
import { lazyWithRetry } from './utils/lazyWithRetry';

const TutorialPage = lazyWithRetry(() =>
  import('./components/TutorialPage').then((m) => ({ default: m.TutorialPage }))
);

function ViewLoading() {
  return (
    <div className="w-full h-full min-h-[calc(100*var(--sh))] flex items-center justify-center bg-[#07111A] text-sky-100 font-display text-lg">
      Loading SquadBreak…
    </div>
  );
}

const SPLASH_LOGO = '/assets/aistudio/image_4fc29623.png';
const SPLASH_BACKDROP = '/assets/squadbreak/stadium-night.jpg';
const STADIUM_BACKDROP = '/assets/squadbreak/stadium-night.jpg';

type AppView = 'INTRO_STUDIO' | 'INTRO_SQUADBREAK' | 'HOME' | 'SPORT_HOME' | 'MULTIPLAYER';
type PlayableSport = 'soccer' | 'nba' | 'cricket' | 'nfl';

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
      const url = new URL(
        trimmed.startsWith('http') ? trimmed : `https://example.com/${trimmed.replace(/^\/+/, '')}`
      );
      const q = url.searchParams.get('room');
      if (q) return q.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6);
    }
  } catch {
    // Fall through to plain code cleanup
  }
  return trimmed.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6);
}

function clearRoomQueryParam(): void {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('room')) {
      url.searchParams.delete('room');
      window.history.replaceState({}, '', url.toString());
    }
  } catch {
    // Ignore
  }
}

export default function App() {
  const [initialRoomCode, setInitialRoomCode] = useState<string | null>(() =>
    getInitialRoomCodeFromUrl()
  );
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [activeView, setActiveView] = useState<AppView>(() =>
    getInitialRoomCodeFromUrl() ? 'MULTIPLAYER' : 'INTRO_STUDIO'
  );
  const [selectedSport, setSelectedSport] = useState<PlayableSport>('soccer');
  const [homeSport, setHomeSport] = useState<HubSportId | null>(null);
  const [settings, setSettings] = useState<GameSettings>(() => loadGameSettings());
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [showRulebook, setShowRulebook] = useState<boolean>(false);
  const [showTutorial, setShowTutorial] = useState<boolean>(false);
  const [isTutorialPlaying, setIsTutorialPlaying] = useState<boolean>(false);
  const [showProfile, setShowProfile] = useState<boolean>(false);
  const [isMatchPlaying, setIsMatchPlaying] = useState<boolean>(false);
  const [isBrowserFs, setIsBrowserFs] = useState<boolean>(() => isBrowserFullscreenActive());
  const fullscreenSupported = isBrowserFullscreenSupported();
  const [career, setCareer] = useState<CareerProfile>(() => loadCareerProfile());
  const [hubNotice, setHubNotice] = useState<string | null>(null);

  // Sync video quality & audio levels to runtime
  useEffect(() => {
    applyVideoQuality(settings.videoQuality);
  }, [settings.videoQuality]);

  const isLobbyOrPreGame = !isMatchPlaying && !isTutorialPlaying;

  useEffect(() => {
    setSfxVolume(settings.sfxVolume);
    setMusicVolume(settings.musicVolume);
  }, [settings.sfxVolume, settings.musicVolume]);

  useEffect(() => {
    setMusicAllowed(isLobbyOrPreGame);
  }, [isLobbyOrPreGame]);

  useEffect(() => {
    const onFirstGesture = () => {
      unlockAudio(settings.musicVolume, settings.sfxVolume);
    };
    window.addEventListener('pointerdown', onFirstGesture, { once: true, passive: true });
    window.addEventListener('keydown', onFirstGesture, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    warmMultiplayerBackend();
    return subscribeCareerProfile(setCareer);
  }, []);

  useEffect(() => {
    if (!hubNotice) return;
    const t = window.setTimeout(() => setHubNotice(null), 2600);
    return () => window.clearTimeout(t);
  }, [hubNotice]);

  const theme = BACKGROUND_THEMES[settings.backgroundTheme];
  const showPreGameStadiumBg =
    activeView === 'HOME' ||
    activeView === 'SPORT_HOME' ||
    (activeView === 'MULTIPLAYER' && !isMatchPlaying);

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

  const handleGoHome = () => {
    playCardPlace(settings.soundEnabled);
    clearRoomQueryParam();
    setInitialRoomCode(null);
    setHubNotice(null);
    setIsMatchPlaying(false);
    setHomeSport(null);
    setActiveView('HOME');
  };

  const handleOpenSportHome = (sport: HubSportId) => {
    playCardPlace(settings.soundEnabled);
    setHubNotice(null);
    setHomeSport(sport);
    setActiveView('SPORT_HOME');
  };

  const handleCreateMultiplayerRoom = () => {
    playCardPlace(settings.soundEnabled);
    if (settings.autoFullscreen) {
      tryEnterBrowserFullscreen(true);
    }
    setSelectedSport(activeView === 'SPORT_HOME' && homeSport ? getRoomSport(homeSport) : 'soccer');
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
    clearRoomQueryParam();
    setInitialRoomCode(null);
    setIsMatchPlaying(false);
    setActiveView(homeSport ? 'SPORT_HOME' : 'HOME');
  };

  const homeTopBar = {
    managerName: career.managerName,
    avatarId: settings.avatarId,
    onGoHome: handleGoHome,
    onOpenTutorial: () => {
      playCardPlace(settings.soundEnabled);
      setShowTutorial(true);
    },
    onOpenProfile: () => setShowProfile(true),
    onOpenRulebook: () => setShowRulebook(true),
    onOpenSettings: () => setShowSettings(true),
    fullscreen: fullscreenSupported
      ? { active: isBrowserFs, onToggle: handleToggleGlobalFullscreen }
      : null,
  };

  const rootViewportClass =
    isTutorialPlaying || (activeView === 'MULTIPLAYER' && isMatchPlaying)
      ? 'sb-app-root--arena'
      : activeView === 'HOME' || activeView === 'SPORT_HOME'
      ? 'sb-app-root--hub sb-app-root--hub-4'
      : activeView === 'MULTIPLAYER'
      ? 'sb-app-root--setup'
      : '';

  const rulebookSport: PlayableSport =
    activeView === 'SPORT_HOME' && homeSport
      ? getRoomSport(homeSport)
      : activeView === 'MULTIPLAYER'
      ? selectedSport
      : 'soccer';

  return (
    <div className={`relative sb-app-root ${rootViewportClass} ${theme.appBgClass} text-slate-100`}>
      {/* Persistent Game Background across Home, Sport Hub & Setup */}
      {showPreGameStadiumBg && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#02081E]"
        >
          <img
            src={
              activeView === 'SPORT_HOME' && homeSport
                ? getHubSport(homeSport).backdrop
                : activeView === 'MULTIPLAYER'
                ? getHubSport(getRoomSport(selectedSport)).backdrop
                : STADIUM_BACKDROP
            }
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center opacity-95 brightness-95 saturate-110"
          />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(2,8,26,0.12)_0%,rgba(2,8,26,0.45)_100%)]" />
        </div>
      )}

      {/* Intro Sequence */}
      {(activeView === 'INTRO_STUDIO' || activeView === 'INTRO_SQUADBREAK') && (
        <IntroSequence
          stage={activeView}
          soundEnabled={settings.soundEnabled}
          onAdvanceToSquadBreak={() => setActiveView('INTRO_SQUADBREAK')}
          onComplete={() => setActiveView('HOME')}
          assets={{
            logo: SPLASH_LOGO,
            stadiumBackdrop: STADIUM_BACKDROP,
            splashBackdrop: SPLASH_BACKDROP,
          }}
        />
      )}

      {/* Home: four sports picker */}
      {activeView === 'HOME' && !showTutorial && (
        <SportPickerPage {...homeTopBar} onPickSport={handleOpenSportHome} />
      )}

      {/* Chosen sport's homepage */}
      {activeView === 'SPORT_HOME' && homeSport && !showTutorial && (
        <HomePage
          {...homeTopBar}
          key={homeSport}
          sport={getHubSport(homeSport)}
          notice={hubNotice}
          joinCode={joinCodeInput}
          canJoin={extractRoomCodeInput(joinCodeInput).length === 6}
          onJoinCodeChange={setJoinCodeInput}
          onCreateRoom={handleCreateMultiplayerRoom}
          onJoinRoom={() => handleJoinMultiplayerRoom(joinCodeInput)}
          onOpenSports={handleGoHome}
        />
      )}

      {/* Room setup, lobby & live arena */}
      {activeView === 'MULTIPLAYER' && (
        <ArenaShell>
          <Suspense fallback={<ViewLoading />}>
            <MultiplayerSetupPage
              initialRoomCode={initialRoomCode}
              initialSport={selectedSport}
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onOpenSettings={() => setShowSettings(true)}
              onOpenProfile={() => setShowProfile(true)}
              onBackToSports={handleReturnHome}
              onReturnHome={handleGoHome}
              onPlayingStateChange={setIsMatchPlaying}
            />
          </Suspense>
        </ArenaShell>
      )}

      {/* Interactive Tutorial */}
      {showTutorial && (
        <Suspense fallback={<ViewLoading />}>
          <TutorialPage
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onPlayingChange={setIsTutorialPlaying}
            onClose={() => setShowTutorial(false)}
            onCreateRoom={() => {
              setShowTutorial(false);
              handleCreateMultiplayerRoom();
            }}
          />
        </Suspense>
      )}

      {/* Sport-based Rulebook */}
      {showRulebook && (
        <RulebookPage sport={rulebookSport} onClose={() => setShowRulebook(false)} />
      )}

      {/* Minimal Multiplayer Profile Modal */}
      {showProfile && (
        <ProfileModal
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onClose={() => setShowProfile(false)}
        />
      )}

      {/* Settings Modal */}
      {showSettings && (
        <GameSettingsModal
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
