import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  BookOpen,
  Brain,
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
  X,
} from 'lucide-react';
import modeAuctionPhoto from '../assets/images/mode_auction_realistic_1798302546781.jpg';
import modeMysteryPhoto from '../assets/images/mode_mystery_realistic_1798302546375.jpg';
import {
  AUCTION_DEFAULT_CONFIG,
  AUCTION_DEFAULT_RARITY_PRICES,
  normalizeAuctionBudget,
  normalizeAuctionRarityPrices,
} from '../config/auctionConfig';
import { GAME_MODE_LEAGUES, type LeagueName } from '../data/gddData';
import { getMultiplayerSoccerModeDef } from '../data/gameModesRegistry';
import {
  TRIVIA_BOT_DIFFICULTY_OPTIONS,
  TRIVIA_RULES,
  normalizeTriviaBotDifficulty,
} from '../config/triviaConfig';
import type { CardRarityKey } from '../data/playerMetadata';
import type { ClientWsMessage, MultiplayerRoomConfig, MultiplayerRoomSnapshot } from '../types/multiplayer';
import { NBA_GAME_MODES } from '../types/nba2k';
import {
  isBrowserFullscreenActive,
  isBrowserFullscreenSupported,
  subscribeBrowserFullscreen,
  tryEnterBrowserFullscreen,
  tryExitBrowserFullscreen,
  type GameSettings,
} from '../utils/gameSettings';
import { playCardPlace } from '../utils/soundFx';
import { RewardedAdDialog } from './RewardedAdDialog';
import { Modal, Stage } from './ui';

const ART = '/assets/squadbreak';
const DEFAULT_COINS = AUCTION_DEFAULT_CONFIG.startingCoins;

/** Pictures and short names for the three mode cards, in the order they are shown. */
const MODE_CARDS = [
  { id: 'mode-auction', name: 'Auction', tagline: 'Bid to Build.', photo: modeAuctionPhoto, accent: 'auction' },
  { id: 'mode-mystery', name: 'Mystery', tagline: 'Reveal to Build.', photo: modeMysteryPhoto, accent: 'mystery' },
  { id: 'mode-trivia', name: 'Trivia', tagline: 'Answer to Build.', photo: `${ART}/stadium-night.jpg`, accent: 'trivia' },
] as const;

const BID_TIERS: ReadonlyArray<{ tier: CardRarityKey; label: string; color: string }> = [
  { tier: 'BRONZE', label: 'Bronze', color: '#F0A06A' },
  { tier: 'SILVER', label: 'Silver', color: '#D3DCEB' },
  { tier: 'GOLD', label: 'Gold', color: '#FFD23F' },
  { tier: 'ELITE', label: 'Elite', color: '#C9A2FF' },
];

/** Auction settings that a rewarded ad unlocks for as long as the lobby is open. */
type CustomSetting = 'coins' | 'bids';

interface LobbyPageProps {
  room: MultiplayerRoomSnapshot;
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

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const LobbyPage: React.FC<LobbyPageProps> = ({
  room,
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
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [fullscreen, setFullscreen] = useState(() => isBrowserFullscreenActive());
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => subscribeBrowserFullscreen(setFullscreen), []);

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
  const humans = room.seats.filter((s) => !s.isBot);
  const mySeat = room.seats.find((s) => s.seatIndex === room.mySeatIndex);
  const waitingFor = humans.filter((s) => !s.isHost && !s.ready);

  const mode = getMultiplayerSoccerModeDef(config.soccerRuleIds?.[0]);
  const isAuction = isSoccer && mode.id === 'mode-auction';
  const isTrivia = isSoccer && mode.id === 'mode-trivia';
  const triviaBotDiff = normalizeTriviaBotDifficulty(config.triviaBotDifficulty);
  const lockedLeagues = mode.lockedLeagues ?? [];
  const budget = normalizeAuctionBudget(config.auctionBudget);
  const prices = normalizeAuctionRarityPrices(config.auctionPriceOverrides);

  const bidsAreDefault = BID_TIERS.every(({ tier }) => prices[tier] === AUCTION_DEFAULT_RARITY_PRICES[tier]);
  const customCoins = unlocked.has('coins') || budget !== DEFAULT_COINS;
  const customBids = unlocked.has('bids') || !bidsAreDefault;

  const minHumans = config.fillWithBots ? 1 : 2;
  const canStart = isHost && humans.length >= minHumans && waitingFor.length === 0;

  const updateConfig = (patch: Partial<MultiplayerRoomConfig>) => sendWs({ type: 'UPDATE_CONFIG', patch });

  const selectMode = (modeId: string) => {
    if (!isHost || mode.id === modeId) return;
    const target = getMultiplayerSoccerModeDef(modeId);
    updateConfig({
      soccerRuleIds: [target.id],
      league: (target.lockedLeagues ?? []).includes(config.league) ? target.recommendedLeague : config.league,
      ...(target.id === 'mode-auction' && !config.auctionBudget
        ? { auctionBudget: AUCTION_DEFAULT_CONFIG.startingCoins }
        : {}),
    });
    playCardPlace(settings.soundEnabled);
  };

  const selectLeague = (league: LeagueName) => {
    if (!isHost || lockedLeagues.includes(league)) return;
    updateConfig({ league, soccerRuleIds: [mode.id] });
    playCardPlace(settings.soundEnabled);
  };

  const copy = async (kind: 'code' | 'link') => {
    if (await onCopy(kind)) setCopied(kind);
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
              {menuItem(<UserPlus />, 'Join another room', onOpenJoin)}
              {menuItem(<User />, 'Profile', onOpenProfile)}
              {menuItem(<BookOpen />, 'Rulebook', onOpenRulebook)}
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
        {isSoccer ? (
          <>
            <section className="lob-col">
              <h2 className="lob-label lob-label--modes">Game mode</h2>
              <div className="lob-modes">
                {MODE_CARDS.map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    className={`lob-mode lob-mode--${card.accent}`}
                    aria-pressed={mode.id === card.id}
                    disabled={!isHost}
                    onClick={() => selectMode(card.id)}
                  >
                    <img src={card.photo} alt="" />
                    {card.accent === 'trivia' && (
                      <span className="lob-mode-emblem" aria-hidden="true">
                        <Brain />
                      </span>
                    )}
                    {mode.id === card.id && (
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

            <section className="lob-col">
              <h2 className="lob-label">League</h2>
              <div
                className={`lob-leagues ${isAuction || isTrivia ? '' : 'lob-leagues--list'}`}
                role="group"
                aria-label="Select league"
              >
                {GAME_MODE_LEAGUES.map((league) => {
                  const locked = lockedLeagues.includes(league.name);
                  return (
                    <button
                      key={league.name}
                      type="button"
                      className="lob-btn"
                      aria-pressed={config.league === league.name}
                      disabled={!isHost || locked}
                      onClick={() => selectLeague(league.name)}
                    >
                      {league.name}
                      {locked && <Lock aria-label="Locked in this mode" />}
                    </button>
                  );
                })}
              </div>

              {isAuction && (
                <>
                  <h2 className="lob-label">Starting coins</h2>
                  <div className="lob-coins">
                    <button
                      type="button"
                      className="lob-btn"
                      aria-label={`${DEFAULT_COINS} coins`}
                      aria-pressed={budget === DEFAULT_COINS}
                      disabled={!isHost}
                      onClick={() => updateConfig({ auctionBudget: DEFAULT_COINS })}
                    >
                      <b>{DEFAULT_COINS}</b>
                    </button>
                    {customCoins ? (
                      <NumberField
                        value={budget === DEFAULT_COINS ? null : budget}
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

              {isTrivia && (
                <>
                  <h2 className="lob-label">AI Bot difficulty</h2>
                  <div className="lob-trivia-bots" role="group" aria-label="Trivia bot difficulty">
                    {TRIVIA_BOT_DIFFICULTY_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className="lob-btn"
                        aria-pressed={triviaBotDiff === opt.id}
                        disabled={!isHost}
                        onClick={() => updateConfig({ triviaBotDifficulty: opt.id })}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <h2 className="lob-label">Match rules</h2>
                  <div className="lob-bids lob-trivia-specs">
                    <div className="lob-bid" style={{ color: '#FFD23F' }}>
                      <span>Target</span>
                      <b>{TRIVIA_RULES.winningPointsTarget}+</b>
                    </div>
                    <div className="lob-bid" style={{ color: '#C9A2FF' }}>
                      <span>Teammates</span>
                      <b>{TRIVIA_RULES.minHotTeammates}</b>
                    </div>
                    <div className="lob-bid" style={{ color: '#38BDF8' }}>
                      <span>Answer</span>
                      <b>{TRIVIA_RULES.turnDurationSec}s</b>
                    </div>
                    <div className="lob-bid" style={{ color: '#2EE8B5' }}>
                      <span>Hints</span>
                      <b>{TRIVIA_RULES.hintsPerMatch}</b>
                    </div>
                  </div>
                </>
              )}
            </section>
          </>
        ) : (
          <section className="lob-col lob-col--wide">
            <h2 className="lob-label">Game mode</h2>
            <div className="lob-nba">
              {NBA_GAME_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className="lob-btn"
                  aria-pressed={config.nbaMode === m.id}
                  disabled={!isHost}
                  onClick={() => updateConfig({ nbaMode: m.id })}
                >
                  {m.name}
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="lob-col">
          <h2 className="lob-label">Managers</h2>
          <div className="lob-counts" role="group" aria-label="Player count">
            {(isSoccer ? [2, 3, 4, 5] : [2, 3, 4]).map((count) => (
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
                  {isSoccer ? 'Kick off' : 'Tip off'}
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
          reward={adFor === 'coins' ? 'custom starting coins' : 'custom minimum bids'}
          onReward={() => {
            setUnlocked((prev) => new Set(prev).add(adFor));
            setAdFor(null);
          }}
          onClose={() => setAdFor(null)}
        />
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
