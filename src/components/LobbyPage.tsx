import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookmarkCheck,
  BookmarkPlus,
  Bot,
  BookOpen,
  Check,
  CirclePlay,
  Copy,
  Home,
  Link2,
  Lock,
  Maximize2,
  Menu,
  Minimize2,
  Pencil,
  Play,
  Settings,
  Trophy,
  User,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import modeAuctionPhoto from '../assets/images/mode_auction_realistic_1798302546781.jpg';
import modeMysteryPhoto from '../assets/images/mode_mystery_realistic_1798302546375.jpg';
import modeTriviaPhoto from '../assets/images/mode_trivia_realistic_1798606129344.jpg';
import {
  AUCTION_DEFAULT_CONFIG,
  AUCTION_DEFAULT_RARITY_PRICES,
  normalizeAuctionBudget,
  normalizeAuctionNominations,
  normalizeAuctionRarityPrices,
} from '../config/auctionConfig';
import { CRICKET_LEAGUES, type CricketLeagueId } from '../data/cricketConfig';
import { GAME_MODE_LEAGUES, type LeagueName } from '../data/gddData';
import { getMultiplayerSoccerModeDef } from '../data/gameModesRegistry';
import type { CardRarityKey } from '../data/playerMetadata';
import { type SharedSportModeId } from '../data/sportsConfig';
import type { ClientWsMessage, MultiplayerRoomConfig, MultiplayerRoomSnapshot } from '../types/multiplayer';
import {
  isBrowserFullscreenActive,
  isBrowserFullscreenSupported,
  subscribeBrowserFullscreen,
  tryEnterBrowserFullscreen,
  tryExitBrowserFullscreen,
  type GameSettings,
} from '../utils/gameSettings';
import { playCardPlace } from '../utils/soundFx';
import { isRoomSaved, saveRoomFromSnapshot, subscribeProfileHub } from '../utils/profileHubStore';
import { normalizeSeriesLength, SERIES_OPTIONS } from '../utils/series';
import { CricketLineupPage } from './CricketLineupPage';
import { RewardedAdDialog } from './RewardedAdDialog';
import { Modal, Stage } from './ui';

const ART = '/assets/squadbreak';

/** Pictures and short names for the three mode cards, in the order they are shown. */
const MODE_CARDS = [
  { id: 'mode-auction', name: 'Auction', tagline: 'Bid to Build.', photo: modeAuctionPhoto, accent: 'auction' },
  { id: 'mode-mystery', name: 'Mystery', tagline: 'Reveal to Build.', photo: modeMysteryPhoto, accent: 'mystery' },
  { id: 'mode-trivia', name: 'Trivia', tagline: 'Answer to Build.', photo: modeTriviaPhoto, accent: 'trivia' },
] as const;

/** Playful flag & trophy artwork for every soccer league (no official logos). */
const SOCCER_LEAGUE_PHOTOS: Readonly<Partial<Record<LeagueName, string>>> = {
  'World Cup': `${ART}/league-world-cup.jpg?v=2`,
  'Premier League': `${ART}/league-premier-league.jpg?v=2`,
  'Serie A': `${ART}/league-serie-a.jpg?v=2`,
  'La Liga': `${ART}/league-la-liga.jpg?v=2`,
  Bundesliga: `${ART}/league-bundesliga.jpg?v=2`,
  'Ligue 1': `${ART}/league-ligue-1.jpg?v=2`,
  'Champions League': `${ART}/league-champions-league.jpg?v=2`,
};

const BID_TIERS: ReadonlyArray<{ tier: CardRarityKey; label: string; color: string }> = [
  { tier: 'BRONZE', label: 'Bronze', color: '#F0A06A' },
  { tier: 'SILVER', label: 'Silver', color: '#D3DCEB' },
  { tier: 'GOLD', label: 'Gold', color: '#FFD23F' },
  { tier: 'ELITE', label: 'Elite', color: '#C9A2FF' },
];

/** Auction settings that a rewarded ad unlocks for as long as the lobby is open. */
type CustomSetting = 'coins' | 'nominations' | 'bids';

interface LobbyPageProps {
  room: MultiplayerRoomSnapshot;
  playerToken?: string | null;
  wsConnected: boolean;
  error: string | null;
  settings: GameSettings;
  sendWs: (msg: ClientWsMessage) => void;
  /** Copies the room code or invite link; resolves to false when the browser refuses. */
  onCopy: (kind: 'code' | 'link') => Promise<boolean>;
  onDismissError: () => void;
  onLeaveRoom: () => void;
  onReturnHome: () => void;
  onOpenJoin: () => void;
  onOpenProfile: () => void;
  onOpenRulebook: () => void;
  onOpenSettings: () => void;
}

/** Number box that saves on Enter or when you leave it, so half-typed values are never sent. */
const NumberField: React.FC<{
  value: number | null;
  min: number;
  max: number;
  disabled: boolean;
  label: string;
  placeholder?: string;
  className?: string;
  onCommit: (value: number) => void;
}> = ({ value, min, max, disabled, label, placeholder, className, onCommit }) => {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const next = Number(draft);
    if (draft && Number.isFinite(next)) onCommit(Math.max(min, Math.min(max, Math.round(next))));
    setDraft(null);
  };
  return (
    <input
      type="text"
      inputMode="numeric"
      className={className}
      disabled={disabled}
      aria-label={label}
      placeholder={placeholder}
      value={draft ?? value ?? ''}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 5))}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  );
};

/** Text that turns into an input when you tap it. */
const EditableName: React.FC<{
  value: string;
  maxLength: number;
  editLabel: string;
  buttonClass: string;
  inputClass: string;
  onSave: (value: string) => void;
  children: React.ReactNode;
}> = ({ value, maxLength, editLabel, buttonClass, inputClass, onSave, children }) => {
  const [draft, setDraft] = useState<string | null>(null);
  if (draft === null) {
    return (
      <button type="button" className={buttonClass} aria-label={editLabel} title={editLabel} onClick={() => setDraft(value)}>
        {children}
      </button>
    );
  }
  const save = () => {
    const next = draft.trim();
    if (next && next !== value) onSave(next);
    setDraft(null);
  };
  return (
    <input
      type="text"
      autoFocus
      maxLength={maxLength}
      className={inputClass}
      aria-label={editLabel}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === 'Enter') save();
        if (e.key === 'Escape') setDraft(null);
      }}
    />
  );
};

/** A league as a picture. Without onSelect it is the sport's only league, so there is nothing to press. */
const LeagueCard: React.FC<{
  name: string;
  photo: string;
  selected: boolean;
  disabled?: boolean;
  locked?: boolean;
  onSelect?: () => void;
}> = ({ name, photo, selected, disabled, locked, onSelect }) => {
  const content = (
    <>
      <img src={photo} alt="" />
      <strong>{name}</strong>
      {locked && (
        <span className="lob-league-lock" aria-label="Locked in this mode">
          <Lock />
        </span>
      )}
    </>
  );
  return onSelect ? (
    <button type="button" className="lob-league" aria-pressed={selected} disabled={disabled} onClick={onSelect}>
      {content}
    </button>
  ) : (
    <div className="lob-league is-on">{content}</div>
  );
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const LobbyPage: React.FC<LobbyPageProps> = ({
  room,
  playerToken,
  wsConnected,
  error,
  settings,
  sendWs,
  onCopy,
  onDismissError,
  onLeaveRoom,
  onReturnHome,
  onOpenJoin,
  onOpenProfile,
  onOpenRulebook,
  onOpenSettings,
}) => {
  const [showMenu, setShowMenu] = useState(false);
  const [adFor, setAdFor] = useState<CustomSetting | null>(null);
  const [unlocked, setUnlocked] = useState<ReadonlySet<CustomSetting>>(() => new Set());
  const [showStandings, setShowStandings] = useState(false);
  const [showLineup, setShowLineup] = useState(false);
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [roomSaved, setRoomSaved] = useState<boolean>(() => isRoomSaved(room.code));
  const [fullscreen, setFullscreen] = useState(() => isBrowserFullscreenActive());
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => subscribeBrowserFullscreen(setFullscreen), []);

  useEffect(() => {
    setRoomSaved(isRoomSaved(room.code));
    return subscribeProfileHub(() => setRoomSaved(isRoomSaved(room.code)));
  }, [room.code]);

  useEffect(() => {
    if (!showMenu) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setShowMenu(false);
    };
    const onKeyDown = (e: KeyboardEvent) => e.key === 'Escape' && setShowMenu(false);
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showMenu]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const { config, isHost } = room;
  const isSoccer = config.sport === 'soccer';
  const isCricket = config.sport === 'cricket';
  const isBasketball = config.sport === 'nba';
  const isNfl = config.sport === 'nfl';
  const humans = room.seats.filter((s) => !s.isBot);
  const mySeat = room.seats.find((s) => s.seatIndex === room.mySeatIndex);
  const waitingFor = humans.filter((s) => !s.isHost && !s.ready);

  const soccerMode = getMultiplayerSoccerModeDef(config.soccerRuleIds?.[0]);
  const activeModeId: SharedSportModeId = isSoccer
    ? (soccerMode.id === 'mode-auction' || soccerMode.id === 'mode-trivia' ? soccerMode.id : 'mode-mystery')
    : isCricket
    ? (config.cricketModeId ?? 'mode-mystery')
    : isNfl
    ? (config.nflModeId ?? 'mode-mystery')
    : (config.basketballModeId ?? 'mode-mystery');
  const activeCricketLeague: CricketLeagueId = config.cricketLeague ?? 'INTERNATIONAL';
  const isAuction = activeModeId === 'mode-auction';
  const lockedLeagues = isSoccer ? (soccerMode.lockedLeagues ?? []) : [];
  const budget = normalizeAuctionBudget(config.auctionBudget);
  const nominations = normalizeAuctionNominations(config.auctionNominations);
  const prices = normalizeAuctionRarityPrices(config.auctionPriceOverrides);

  const bidsAreDefault = BID_TIERS.every(({ tier }) => prices[tier] === AUCTION_DEFAULT_RARITY_PRICES[tier]);
  const customCoins = unlocked.has('coins') || budget !== AUCTION_DEFAULT_CONFIG.startingCoins;
  const customNominations =
    unlocked.has('nominations') || nominations !== AUCTION_DEFAULT_CONFIG.nominationsPerParticipant;
  const customBids = unlocked.has('bids') || !bidsAreDefault;

  const minHumans = config.fillWithBots ? 1 : 2;
  const canStart = isHost && humans.length >= minHumans && waitingFor.length === 0;
  const activeSeries = normalizeSeriesLength(config.seriesLength);

  const updateConfig = (patch: Partial<MultiplayerRoomConfig>) => sendWs({ type: 'UPDATE_CONFIG', patch });

  const selectMode = (modeId: SharedSportModeId) => {
    if (!isHost || activeModeId === modeId) return;
    const auctionDefaultsPatch =
      modeId === 'mode-auction'
        ? {
            ...(!config.auctionBudget ? { auctionBudget: AUCTION_DEFAULT_CONFIG.startingCoins } : {}),
            ...(!config.auctionNominations
              ? { auctionNominations: AUCTION_DEFAULT_CONFIG.nominationsPerParticipant }
              : {}),
          }
        : {};
    if (isSoccer) {
      const target = getMultiplayerSoccerModeDef(modeId);
      updateConfig({
        soccerRuleIds: [target.id],
        league: (target.lockedLeagues ?? []).includes(config.league) ? target.recommendedLeague : config.league,
        ...auctionDefaultsPatch,
      });
    } else if (isCricket) {
      updateConfig({
        cricketModeId: modeId,
        ...auctionDefaultsPatch,
      });
    } else if (isNfl) {
      updateConfig({
        nflModeId: modeId,
        ...auctionDefaultsPatch,
      });
    } else {
      updateConfig({
        basketballModeId: modeId,
        ...auctionDefaultsPatch,
      });
    }
    playCardPlace(settings.soundEnabled);
  };

  const selectLeague = (league: LeagueName) => {
    if (!isHost || lockedLeagues.includes(league)) return;
    updateConfig({ league, soccerRuleIds: [soccerMode.id] });
    playCardPlace(settings.soundEnabled);
  };

  const selectCricketLeague = (cricketLeague: CricketLeagueId) => {
    if (!isHost || activeCricketLeague === cricketLeague) return;
    updateConfig({ cricketLeague });
    playCardPlace(settings.soundEnabled);
  };

  const selectSeries = (seriesLength: 1 | 3 | 5) => {
    if (!isHost || activeSeries === seriesLength) return;
    updateConfig({ seriesLength });
    playCardPlace(settings.soundEnabled);
  };

  const copy = async (kind: 'code' | 'link') => {
    if (await onCopy(kind)) setCopied(kind);
  };

  const handleSaveRoom = () => {
    saveRoomFromSnapshot(room, playerToken);
    setRoomSaved(true);
    playCardPlace(settings.soundEnabled);
  };

  const enterFullscreenIfWanted = () => {
    if (settings.autoFullscreen) tryEnterBrowserFullscreen();
  };

  const statusLine = (() => {
    if (!wsConnected) return 'Reconnecting';
    if (!isHost) return mySeat?.ready ? 'Waiting for the host' : 'Tap ready up';
    if (humans.length < minHumans) return 'Invite one more manager';
    if (waitingFor.length === 1) return `Waiting for ${waitingFor[0].displayName}`;
    if (waitingFor.length > 1) return `Waiting for ${waitingFor.length} managers`;
    return 'Ready to start';
  })();

  const seatStatus = (seat: MultiplayerRoomSnapshot['seats'][number]) => {
    if (!seat.connected) return { text: 'Offline', tone: 'is-off' };
    if (seat.isHost) return { text: 'Host', tone: 'is-host' };
    return seat.ready ? { text: 'Ready', tone: 'is-ready' } : { text: 'Not ready', tone: '' };
  };

  const watchAd = (
    <span className="lob-ad">
      <CirclePlay />
      Ad
    </span>
  );

  const menuItem = (icon: React.ReactNode, label: string, action: () => void) => (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        setShowMenu(false);
        action();
      }}
    >
      {icon}
      {label}
    </button>
  );

  return (
    <Stage image={`${ART}/stadium-night.jpg`} shadeClass="lob-shade" className="lob">
      <header className="lob-bar">
        <button type="button" className="lob-back" aria-label="Leave room" onClick={onLeaveRoom}>
          <ArrowLeft />
        </button>
        <h1 className="lob-title">
          {isHost ? (
            <EditableName
              value={room.roomName}
              maxLength={32}
              editLabel="Rename room"
              buttonClass="lob-rename"
              inputClass="sbp-field lob-rename-field"
              onSave={(roomName) => sendWs({ type: 'SET_ROOM_NAME', roomName })}
            >
              <span>{room.roomName}</span>
              <Pencil />
            </EditableName>
          ) : (
            <span>{room.roomName}</span>
          )}
        </h1>
        {room.matchNumber > 0 && (
          <button
            type="button"
            className="lob-btn lob-square"
            aria-label="Standings"
            title="Standings"
            onClick={() => setShowStandings(true)}
          >
            <Trophy />
          </button>
        )}
        <button
          type="button"
          className={`lob-btn lob-square lob-save ${roomSaved ? 'is-on' : ''}`}
          aria-pressed={roomSaved}
          aria-label={roomSaved ? 'Room saved to Profile' : 'Save room to Profile'}
          title={roomSaved ? 'Saved in Profile' : 'Save room to Profile'}
          onClick={handleSaveRoom}
        >
          {roomSaved ? <BookmarkCheck /> : <BookmarkPlus />}
        </button>
        <button
          type="button"
          className="lob-btn lob-code"
          aria-label={copied === 'code' ? 'Room code copied' : `Copy room code ${room.code}`}
          onClick={() => void copy('code')}
        >
          <b>{room.code}</b>
          {copied === 'code' ? <Check /> : <Copy />}
        </button>
        <button type="button" className="lob-btn lob-invite is-on" onClick={() => void copy('link')}>
          {copied === 'link' ? <Check /> : <Link2 />}
          {copied === 'link' ? 'Copied' : 'Invite'}
        </button>
        <div ref={menuRef} className="sbp-menu lob-menu">
          <button
            type="button"
            className="lob-btn lob-square"
            aria-label="Menu"
            aria-haspopup="menu"
            aria-expanded={showMenu}
            onClick={() => setShowMenu((v) => !v)}
          >
            <Menu />
          </button>
          {showMenu && (
            <div role="menu" aria-label="Lobby menu">
              {menuItem(roomSaved ? <BookmarkCheck /> : <BookmarkPlus />, roomSaved ? 'Room saved' : 'Save room', handleSaveRoom)}
              {menuItem(<UserPlus />, 'Join another room', onOpenJoin)}
              {menuItem(<User />, 'Profile', onOpenProfile)}
              {/* The rulebook covers soccer and cricket only */}
              {!isBasketball && menuItem(<BookOpen />, 'Rulebook', onOpenRulebook)}
              {menuItem(<Settings />, 'Settings', onOpenSettings)}
              {isBrowserFullscreenSupported() &&
                menuItem(
                  fullscreen ? <Minimize2 /> : <Maximize2 />,
                  fullscreen ? 'Exit fullscreen' : 'Fullscreen',
                  () => (fullscreen ? tryExitBrowserFullscreen(true) : tryEnterBrowserFullscreen(true))
                )}
              {menuItem(<Home />, 'Home', onReturnHome)}
            </div>
          )}
        </div>
      </header>

      <div className="lob-cols">
        <section className="lob-col">
          <h2 className="lob-label lob-label--modes">Game mode</h2>
          <div className="lob-modes">
            {MODE_CARDS.map((card) => (
              <button
                key={card.id}
                type="button"
                className={`lob-mode lob-mode--${card.accent}`}
                aria-pressed={activeModeId === card.id}
                disabled={!isHost}
                onClick={() => selectMode(card.id)}
              >
                <img src={card.photo} alt="" referrerPolicy="no-referrer" />
                {activeModeId === card.id && (
                  <i aria-hidden="true">
                    <Check />
                  </i>
                )}
                <div className="lob-mode-copy">
                  <strong>{card.name}</strong>
                  <small>{card.tagline}</small>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className={`lob-col ${isAuction ? 'lob-col--auction' : ''}`}>
          <h2 className="lob-label">League</h2>
          {isSoccer && (
            <div
              className={`lob-leagues ${isAuction ? '' : 'lob-leagues--list'}`}
              role="group"
              aria-label="Select league"
            >
              {GAME_MODE_LEAGUES.map((league) => {
                const locked = lockedLeagues.includes(league.name);
                return (
                  <LeagueCard
                    key={league.name}
                    name={league.name}
                    photo={SOCCER_LEAGUE_PHOTOS[league.name] ?? `${ART}/league-world-cup.jpg`}
                    selected={config.league === league.name}
                    disabled={!isHost || locked}
                    locked={locked}
                    onSelect={() => selectLeague(league.name)}
                  />
                );
              })}
            </div>
          )}

          {isCricket && (
            <>
              <div
                className={`lob-league-cards ${isAuction ? 'lob-league-cards--row' : ''}`}
                role="group"
                aria-label="Select cricket league"
              >
                {CRICKET_LEAGUES.map((league) => (
                  <LeagueCard
                    key={league.id}
                    name={league.name}
                    photo={`${ART}/league-${league.id.toLowerCase()}.jpg`}
                    selected={activeCricketLeague === league.id}
                    disabled={!isHost}
                    onSelect={() => selectCricketLeague(league.id)}
                  />
                ))}
              </div>
              <button type="button" className="lob-btn lob-lineup" onClick={() => setShowLineup(true)}>
                <Users />
                Pitch and lineup
              </button>
            </>
          )}

          {(isBasketball || isNfl) && (
            <div className="lob-league-cards">
              <LeagueCard name={isBasketball ? 'NBA' : 'NFL'} photo={`${ART}/league-${config.sport}.jpg?v=2`} selected />
            </div>
          )}

          {isAuction && (
            <>
              <h2 className="lob-label">Starting coins</h2>
              <div className="lob-coins">
                <button
                  type="button"
                  className="lob-btn"
                  aria-label={`${AUCTION_DEFAULT_CONFIG.startingCoins} coins`}
                  aria-pressed={budget === AUCTION_DEFAULT_CONFIG.startingCoins}
                  disabled={!isHost}
                  onClick={() => updateConfig({ auctionBudget: AUCTION_DEFAULT_CONFIG.startingCoins })}
                >
                  <b>{AUCTION_DEFAULT_CONFIG.startingCoins}</b>
                </button>
                {customCoins ? (
                  <NumberField
                    value={budget === AUCTION_DEFAULT_CONFIG.startingCoins ? null : budget}
                    min={250}
                    max={10000}
                    disabled={!isHost}
                    label="Custom starting coins"
                    placeholder="Amount"
                    className="sbp-field"
                    onCommit={(auctionBudget) => updateConfig({ auctionBudget })}
                  />
                ) : (
                  <button
                    type="button"
                    className="lob-btn lob-custom-coins"
                    aria-label="Custom starting coins, watch an ad"
                    disabled={!isHost}
                    onClick={() => setAdFor('coins')}
                  >
                    Custom
                    {watchAd}
                  </button>
                )}
              </div>

              <h2 className="lob-label">Nominations / player</h2>
              <div className="lob-coins">
                <button
                  type="button"
                  className="lob-btn"
                  aria-label={`${AUCTION_DEFAULT_CONFIG.nominationsPerParticipant} nominations per player`}
                  aria-pressed={nominations === AUCTION_DEFAULT_CONFIG.nominationsPerParticipant}
                  disabled={!isHost}
                  onClick={() =>
                    updateConfig({
                      auctionNominations: AUCTION_DEFAULT_CONFIG.nominationsPerParticipant,
                    })
                  }
                >
                  <b>{AUCTION_DEFAULT_CONFIG.nominationsPerParticipant}</b>
                </button>
                {customNominations ? (
                  <NumberField
                    value={
                      nominations === AUCTION_DEFAULT_CONFIG.nominationsPerParticipant ? null : nominations
                    }
                    min={1}
                    max={20}
                    disabled={!isHost}
                    label="Custom nominations per player"
                    placeholder="1–20"
                    className="sbp-field"
                    onCommit={(auctionNominations) => updateConfig({ auctionNominations })}
                  />
                ) : (
                  <button
                    type="button"
                    className="lob-btn lob-custom-coins"
                    aria-label="Custom nominations per player, watch an ad"
                    disabled={!isHost}
                    onClick={() => setAdFor('nominations')}
                  >
                    Custom
                    {watchAd}
                  </button>
                )}
              </div>

              <h2 className="lob-label">Minimum bids</h2>
              <div className="lob-bids">
                {BID_TIERS.map(({ tier, label, color }) => (
                  <label key={tier} className="lob-bid" style={{ color }}>
                    <span>{label}</span>
                    {customBids ? (
                      <NumberField
                        value={prices[tier]}
                        min={5}
                        max={5000}
                        disabled={!isHost}
                        label={`Minimum bid for ${label} players`}
                        className="sbp-field"
                        onCommit={(value) => updateConfig({ auctionPriceOverrides: { ...prices, [tier]: value } })}
                      />
                    ) : (
                      <b>{prices[tier]}</b>
                    )}
                  </label>
                ))}
              </div>
              {customBids ? (
                <button
                  type="button"
                  className="lob-btn lob-custom-bids"
                  disabled={!isHost || bidsAreDefault}
                  onClick={() => updateConfig({ auctionPriceOverrides: { ...AUCTION_DEFAULT_RARITY_PRICES } })}
                >
                  Reset bids
                </button>
              ) : (
                <button
                  type="button"
                  className="lob-btn lob-custom-bids"
                  aria-label="Custom minimum bids, watch an ad"
                  disabled={!isHost}
                  onClick={() => setAdFor('bids')}
                >
                  Custom bids
                  {watchAd}
                </button>
              )}
            </>
          )}
        </section>

        <section className="lob-col">
          <h2 className="lob-label">Managers</h2>
          <div className="lob-counts" role="group" aria-label="Player count">
            {[2, 3, 4, 5].map((count) => (
              <button
                key={count}
                type="button"
                className="lob-btn"
                aria-label={`${count} players`}
                aria-pressed={config.maxPlayers === count}
                disabled={!isHost || count < humans.length}
                onClick={() => updateConfig({ maxPlayers: count })}
              >
                {count}P
              </button>
            ))}
          </div>

          <div className={`lob-seats ${config.maxPlayers > 4 ? 'lob-seats--five' : ''}`}>
            {Array.from({ length: config.maxPlayers }, (_, index) => {
              const seat = room.seats.find((s) => s.seatIndex === index);
              if (!seat) {
                return (
                  <div key={`empty-${index}`} className="lob-seat">
                    <span aria-hidden="true" className="lob-avatar">
                      {config.fillWithBots ? <Bot /> : <User />}
                    </span>
                    <b>Seat {index + 1}</b>
                    <small>{config.fillWithBots ? 'AI' : 'Open'}</small>
                  </div>
                );
              }
              const isYou = seat.seatIndex === room.mySeatIndex;
              const status = seatStatus(seat);
              return (
                <div key={seat.playerId} className={`lob-seat is-in ${isYou ? 'is-you' : ''}`}>
                  <span aria-hidden="true" className="lob-avatar">
                    {getInitials(seat.displayName)}
                  </span>
                  {isYou ? (
                    <EditableName
                      value={seat.displayName}
                      maxLength={24}
                      editLabel="Edit your name"
                      buttonClass="lob-rename"
                      inputClass="sbp-field lob-rename-field"
                      onSave={(displayName) => sendWs({ type: 'SET_NAME', displayName })}
                    >
                      <b>{seat.displayName}</b>
                      <Pencil />
                    </EditableName>
                  ) : (
                    <b>{seat.displayName}</b>
                  )}
                  <small className={status.tone}>{status.text}</small>
                  {isHost && !seat.isHost && (
                    <button
                      type="button"
                      className="lob-kick"
                      aria-label={`Remove ${seat.displayName}`}
                      onClick={() => sendWs({ type: 'KICK_SEAT', seatIndex: seat.seatIndex })}
                    >
                      <X />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <h2 className="lob-label">Series</h2>
          <div className="lob-counts lob-series" role="group" aria-label="Series format">
            {SERIES_OPTIONS.map(({ value, label, aria }) => (
              <button
                key={value}
                type="button"
                className="lob-btn"
                aria-label={aria}
                aria-pressed={activeSeries === value}
                disabled={!isHost}
                onClick={() => selectSeries(value)}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={config.fillWithBots}
            disabled={!isHost}
            className="lob-btn lob-ai"
            onClick={() => updateConfig({ fillWithBots: !config.fillWithBots })}
          >
            Fill with AI
            <i aria-hidden="true" />
          </button>

          {isHost ? (
            <button
              type="button"
              className="lob-start"
              disabled={!wsConnected || !canStart}
              onClick={() => {
                enterFullscreenIfWanted();
                sendWs({ type: 'START_MATCH' });
              }}
            >
              {wsConnected && canStart ? (
                <>
                  <Play fill="currentColor" />
                  {isSoccer ? 'Kick off' : isCricket ? 'First ball' : isNfl ? 'Kickoff' : 'Tip off'}
                </>
              ) : (
                <span className="lob-wait">{statusLine}</span>
              )}
            </button>
          ) : (
            <button
              type="button"
              aria-pressed={Boolean(mySeat?.ready)}
              disabled={!wsConnected}
              className="lob-start"
              onClick={() => {
                enterFullscreenIfWanted();
                sendWs({ type: 'SET_READY', ready: !mySeat?.ready });
              }}
            >
              {wsConnected ? (
                <>
                  <UserCheck />
                  {mySeat?.ready ? 'Ready' : 'Ready up'}
                </>
              ) : (
                <span className="lob-wait">{statusLine}</span>
              )}
            </button>
          )}
          <p role="status" className="sr-only">
            {statusLine}
          </p>
        </section>
      </div>

      {error && (
        <div role="alert" className="sbp-error">
          <span>{error}</span>
          <button type="button" aria-label="Dismiss error" onClick={onDismissError}>
            <X />
          </button>
        </div>
      )}

      {adFor && (
        <RewardedAdDialog
          reward={
            adFor === 'coins'
              ? 'custom starting coins'
              : adFor === 'nominations'
              ? 'custom nominations per player'
              : 'custom minimum bids'
          }
          onReward={() => {
            setUnlocked((prev) => new Set(prev).add(adFor));
            setAdFor(null);
          }}
          onClose={() => setAdFor(null)}
        />
      )}

      {showLineup && isCricket && (
        <CricketLineupPage league={activeCricketLeague} onClose={() => setShowLineup(false)} />
      )}

      <Modal
        open={showStandings}
        onClose={() => setShowStandings(false)}
        ariaLabel="Room standings"
        title="Standings"
        subtitle={`${room.matchNumber} ${room.matchNumber === 1 ? 'match' : 'matches'} played`}
        size="sm"
      >
        <ol className="space-y-2">
          {room.leaderboard.map((entry, i) => (
            <li
              key={entry.playerId}
              className="flex items-center gap-3 rounded-xl border border-blue-400/40 bg-[#071A45] px-4 py-3 text-white"
            >
              <span className="w-6 font-mono text-base text-[#FFD23F]">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-display text-base font-bold">
                  {entry.displayName}
                  {entry.playerId === room.myPlayerId ? ' (You)' : ''}
                </span>
                <span className="text-sm text-[#C3D3F5]">
                  {entry.wins} {entry.wins === 1 ? 'win' : 'wins'}, best {entry.bestScore}, last {entry.lastScore}
                </span>
              </span>
              <span className="font-display text-lg font-bold text-[#FFD23F]">{entry.totalPoints} pts</span>
            </li>
          ))}
        </ol>
      </Modal>
    </Stage>
  );
};
