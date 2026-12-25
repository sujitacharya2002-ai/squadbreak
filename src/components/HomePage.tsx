import React from 'react';
import { ArrowRight, BookOpen, Maximize2, Minimize2, SlidersHorizontal, User } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { Stage, place } from './ui';

const ART = '/assets/squadbreak';
const LOGO = `${ART}/logo.webp`;

/** Card fan, back to front. left/top/width are percentages of the fan box. */
const FAN = [
  { src: `${ART}/card-ngumoha.webp`, alt: 'Rio Ngumoha, Silver card', left: 0, top: 29, width: 22.5, turn: -13 },
  { src: `${ART}/card-oyarzabal.webp`, alt: 'Mikel Oyarzabal, Gold card', left: 77.5, top: 29, width: 22.5, turn: 13 },
  { src: `${ART}/card-sesko.webp`, alt: 'Benjamin Šeško, Gold card', left: 11.4, top: 16, width: 29.6, turn: -6 },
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
  onOpenProfile,
  onOpenRulebook,
  onOpenSettings,
  fullscreen,
}) => (
  <Stage image={`${ART}/pitch-night.jpg`} shadeClass="sbp-home-shade" className="sbp-home">
    <div className="sbp-b sbp-brand" style={place([64, 24, 168, undefined, 22], [24, 8, 92, undefined, 15])}>
      <img src={LOGO} alt="SquadBreak" />
      <span>Multiplayer</span>
    </div>

    <nav aria-label="Main" className="sbp-b sbp-nav" style={place([700, 32, 516, 44, 15], [424, 12, 396, 44, 14])}>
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

    <div className="sbp-b sbp-fan" style={place([592, 202, 648, 373], [432, 115, 384, 215])}>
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

    <h1 className="sbp-b sbp-title" style={place([64, 200, 520, undefined, 58], [24, 104, 390, undefined, 32])}>
      Draft your eleven.
      <br />
      Beat your friends.
    </h1>
    <p className="sbp-b sbp-body" style={place([64, 339, 480, undefined, 17], [24, 181, 384, undefined, 14])}>
      Host a private room for 2 to 5 managers, or let AI fill the empty seats.
    </p>
    <button
      type="button"
      className="sbp-b sbp-gold !justify-between px-[1em]"
      style={place([64, 418, 480, 72, 25], [24, 239, 384, 56, 19])}
      onClick={onCreateRoom}
    >
      Create Room
      <ArrowRight />
    </button>
    <form
      className="sbp-b sbp-row"
      style={place([64, 506, 480, 56, 16], [24, 307, 384, 52, 16])}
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
        style={place([64, 576, 480, undefined, 15], [24, 364, 384, undefined, 13])}
      >
        {notice}
      </p>
    )}
  </Stage>
);
