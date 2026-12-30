import React from 'react';
import { BookOpen, GraduationCap, Home, Maximize2, Minimize2, SlidersHorizontal, User } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

export interface HomeTopBarProps {
  managerName: string;
  level: number;
  /** Shows a Home button that goes back to the four sports. */
  onOpenSports?: () => void;
  onOpenTutorial: () => void;
  onOpenProfile: () => void;
  onOpenRulebook: () => void;
  onOpenSettings: () => void;
  fullscreen: { active: boolean; onToggle: () => void } | null;
}

/** Logo and menu along the top of the opening page and every sport's homepage. */
export const HomeTopBar: React.FC<HomeTopBarProps> = ({
  managerName,
  level,
  onOpenSports,
  onOpenTutorial,
  onOpenProfile,
  onOpenRulebook,
  onOpenSettings,
  fullscreen,
}) => (
  <header className="sbp-topbar">
    <div className="sbp-brand">
      <img src="/assets/aistudio/image_4fc29623.png" alt="SquadBreak" />
      <span>Multiplayer</span>
    </div>
    <nav aria-label="Main" className="sbp-nav">
      {onOpenSports && (
        <button type="button" className="sbp-btn" onClick={onOpenSports} aria-label="Home">
          <Home />
          <span className="sbp-only-laptop">Home</span>
        </button>
      )}
      <button
        type="button"
        className="sbp-btn sbp-btn--tut"
        onClick={onOpenTutorial}
        title="Interactive Tutorial"
        aria-label="Tutorial"
      >
        <GraduationCap />
        <span className="sbp-only-laptop">Tutorial</span>
      </button>
      <button type="button" className="sbp-btn" onClick={onOpenProfile} aria-label={`Profile: ${managerName}, level ${level}`}>
        <User />
        <span className="sbp-only-laptop max-w-[9em] truncate">{managerName}</span>
        <span className="font-mono text-[#FFD23F]">Lv.{level}</span>
      </button>
      <button type="button" className="sbp-btn" onClick={onOpenRulebook} aria-label="Rulebook">
        <BookOpen />
        <span className="sbp-only-laptop">Rulebook</span>
      </button>
      <button type="button" className="sbp-btn" onClick={onOpenSettings} aria-label="Settings">
        <SlidersHorizontal />
        <span className="sbp-only-laptop">Settings</span>
      </button>
      {fullscreen && (
        <button
          type="button"
          data-fullscreen-toggle="true"
          className="sbp-btn"
          onClick={fullscreen.onToggle}
          aria-label={fullscreen.active ? 'Exit fullscreen' : 'Enter fullscreen'}
        >
          {fullscreen.active ? <Minimize2 /> : <Maximize2 />}
        </button>
      )}
      <PWAInstallButton />
    </nav>
  </header>
);
