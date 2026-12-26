import React from 'react';
import { ArrowRight, BookOpen, GraduationCap, Maximize2, Minimize2, SlidersHorizontal, User } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { Stage, place } from './ui';

const ART = '/assets/squadbreak';
const LOGO = `${ART}/logo.webp`;

/** Card fan, back to front. left/top/width are percentages of the fan box. */
const FAN = [
  { src: `${ART}/card-karl.webp`, alt: 'Lennart Karl, Silver card', left: 0, top: 29, width: 22.5, turn: -13 },
  { src: `${ART}/card-oyarzabal.webp`, alt: 'Mikel Oyarzabal, Gold card', left: 77.5, top: 29, width: 22.5, turn: 13 },
  { src: `${ART}/card-palmer.webp`, alt: 'Cole Palmer, Gold card', left: 11.4, top: 16, width: 29.6, turn: -6 },
  { src: `${ART}/card-yamal.webp`, alt: 'Lamine Yamal, Elite card', left: 59, top: 16, width: 29.6, turn: 6 },
  { src: `${ART}/card-haaland.webp`, alt: 'Erling Haaland, Hot Player card', left: 29.6, top: 0, width: 40.8, turn: 0 },
] as const;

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
    <div className="sbp-b sbp-fan" style={place([40, 202, 648, 373], [28, 115, 384, 215])}>
      {FAN.map((card) => (
        <img
          key={card.src}
          src={card.src}
          alt={card.alt}
          className="sbp-card-shadow"
          style={{
            left: `${card.left}%`,
            top: `${card.top}%`,
            width: `${card.width}%`,
            transform: `rotate(${card.turn}deg)`,
          }}
        />
      ))}
    </div>

    <h1 className="sbp-b sbp-title" style={place([734, 244, 520, undefined, 58], [436, 144, 390, undefined, 32])}>
      Draft your eleven
      <br />
      Beat your friends
    </h1>
    <button
      type="button"
      className="sbp-b sbp-gold !justify-between px-[1em]"
      style={place([736, 418, 480, 72, 25], [436, 239, 384, 56, 19])}
      onClick={onCreateRoom}
    >
      Create Room
      <ArrowRight />
    </button>
    <form
      className="sbp-b sbp-row"
      style={place([736, 506, 480, 56, 16], [436, 307, 384, 52, 16])}
      onSubmit={(e) => {
        e.preventDefault();
        onJoinRoom();
      }}
    >
      <input
        type="text"
        className="sbp-field px-4 !flex-[2.4]"
        value={joinCode}
        onChange={(e) => onJoinCodeChange(e.target.value)}
        placeholder="Room code or invite link"
        aria-label="Room code or invite link"
      />
      <button type="submit" className="sbp-btn sbp-btn--on" disabled={!canJoin}>
        Join Room
      </button>
    </form>
    {notice && (
      <p
        role="status"
        className="sbp-b m-0 font-semibold text-[#FFE27A]"
        style={place([736, 576, 480, undefined, 15], [436, 364, 384, undefined, 13])}
      >
        {notice}
      </p>
    )}
  </Stage>
);
