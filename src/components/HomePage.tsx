import React from 'react';
import { ArrowRight, BookOpen, GraduationCap, Maximize2, Minimize2, SlidersHorizontal, User } from 'lucide-react';
import { HomeCardShowcase } from './HomeCardShowcase';
import { PWAInstallButton } from './PWAInstallButton';
import { Stage } from './ui';

const ART = '/assets/squadbreak';
const LOGO = `${ART}/logo.webp`;

interface HomePageProps {
  managerName: string;
  level: number;
  notice: string | null;
  joinCode: string;
  canJoin: boolean;
  onJoinCodeChange: (value: string) => void;
  onCreateRoom: () => void;
  onJoinRoom: () => void;
  onOpenTutorial: () => void;
  onOpenProfile: () => void;
  onOpenRulebook: () => void;
  onOpenSettings: () => void;
  fullscreen: { active: boolean; onToggle: () => void } | null;
}

export const HomePage: React.FC<HomePageProps> = ({
  managerName,
  level,
  notice,
  joinCode,
  canJoin,
  onJoinCodeChange,
  onCreateRoom,
  onJoinRoom,
  onOpenTutorial,
  onOpenProfile,
  onOpenRulebook,
  onOpenSettings,
  fullscreen,
}) => (
  <Stage
    image={`${ART}/pitch-night.jpg`}
    shadeClass="sbp-home-shade"
    className="sbp-home"
    header={
      <header className="sbp-topbar">
        <div className="sbp-brand">
          <img src={LOGO} alt="SquadBreak" />
          <span>Multiplayer</span>
        </div>
        <nav aria-label="Main" className="sbp-nav">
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
    }
  >
    <section className="sbp-home-hero" aria-label="SquadBreak Home">
      <div className="sbp-fan sbp-home-fan">
        <HomeCardShowcase />
      </div>

      <div className="sbp-home-copy">
        <h1 className="sbp-home-title">
          Draft your squad.
          <br />
          Beat your friends
        </h1>
        <div className="sbp-home-actions">
          <button
            type="button"
            className="sbp-gold sbp-home-create !justify-between px-[1em]"
            onClick={onCreateRoom}
          >
            Create Room
            <ArrowRight />
          </button>
          <form
            className="sbp-row sbp-home-join"
            onSubmit={(e) => {
              e.preventDefault();
              onJoinRoom();
            }}
          >
            <input
              type="text"
              className="sbp-field sbp-home-input !flex-[2.2]"
              value={joinCode}
              onChange={(e) => onJoinCodeChange(e.target.value)}
              placeholder="Room code or invite link"
              aria-label="Room code or invite link"
            />
            <button
              type="submit"
              className="sbp-btn sbp-btn--on sbp-home-join-btn"
              disabled={!canJoin}
            >
              Join Room
            </button>
          </form>
        </div>
        {notice && (
          <p role="status" className="sbp-home-notice m-0 font-semibold text-[#FFE27A]">
            {notice}
          </p>
        )}
      </div>
    </section>
  </Stage>
);
