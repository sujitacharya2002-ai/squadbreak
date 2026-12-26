import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  BookOpen,
  Check,
  CircleHelp,
  CirclePlay,
  Copy,
  Gavel,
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
import { MODE_SCORING_RULES, TEAMMATE_SYNERGY_RULES } from '../config/rulesConfig';
import { GAME_MODE_LEAGUES, type LeagueName } from '../data/gddData';
import { MULTIPLAYER_GAME_MODES, getMultiplayerSoccerModeDef } from '../data/gameModesRegistry';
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
  const emptySeats = Math.max(0, config.maxPlayers - humans.length);

  const mode = getMultiplayerSoccerModeDef(config.soccerRuleIds?.[0]);
  const isAuction = isSoccer && mode.id === 'mode-auction';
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
    if (!wsConnected) return 'Reconnecting...';
    if (!isHost) return mySeat?.ready ? 'Waiting for the host to kick off.' : 'Tap Ready Up when you are set.';
    if (humans.length < minHumans) return 'Invite one more manager to start.';
    if (waitingFor.length > 0) return `Waiting for ${waitingFor.map((s) => s.displayName).join(', ')} to ready up.`;
    if (emptySeats === 0 || !config.fillWithBots) return 'Ready to start.';
    return `Ready to start. AI plays the ${emptySeats === 1 ? 'empty seat' : `${emptySeats} empty seats`}.`;
  })();

  const seatStatus = (seat: MultiplayerRoomSnapshot['seats'][number], isYou: boolean) => {
    if (!seat.connected) return 'Reconnecting';
    if (seat.isHost) return isYou ? 'You · Host' : 'Host';
    return seat.ready ? 'Ready' : 'Not ready';
  };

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
    <Stage image={`${ART}/stadium-night.jpg`} shadeClass="sbp-lobby-shade" className="sbp-lobby">
      <div className="sbp-lobby-shell">
        <header className="sbp-lobby-bar">
          <div className="sbp-lobby-bar-left">
            <button
              type="button"
              className="sbp-btn sbp-lobby-icon-btn"
              aria-label="Leave room"
              onClick={onLeaveRoom}
            >
              <ArrowLeft />
            </button>
            <h1 className="sbp-title sbp-room-name sbp-lobby-room-title">
              {isHost ? (
                <EditableName
                  value={room.roomName}
                  maxLength={32}
                  editLabel="Rename room"
                  buttonClass="sbp-seat-name"
                  inputClass="sbp-field px-[0.45em] h-full w-[12em]"
                  onSave={(roomName) => sendWs({ type: 'SET_ROOM_NAME', roomName })}
                >
                  <span className="truncate">{room.roomName}</span>
                  <Pencil />
                </EditableName>
              ) : (
                <span className="truncate">{room.roomName}</span>
              )}
            </h1>
          </div>

          <div className="sbp-lobby-bar-right">
            <div className="sbp-box sbp-lobby-codebar">
              <div className="sbp-lobby-code-text">
                <small className="sbp-only-laptop">Room code</small>
                <span className="sbp-code">{room.code}</span>
              </div>
              <button
                type="button"
                className="sbp-btn sbp-lobby-code-btn"
                aria-label={copied === 'code' ? 'Room code copied' : 'Copy room code'}
                onClick={() => void copy('code')}
              >
                {copied === 'code' ? <Check /> : <Copy />}
                <span className="sbp-only-laptop">{copied === 'code' ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                className="sbp-btn sbp-btn--on sbp-lobby-code-btn"
                onClick={() => void copy('link')}
              >
                {copied === 'link' ? <Check /> : <Link2 />}
                <span>
                  {copied === 'link' ? (
                    'Copied'
                  ) : (
                    <>
                      Invite<span className="sbp-only-laptop">&nbsp;link</span>
                    </>
                  )}
                </span>
              </button>
            </div>

            {room.matchNumber > 0 && (
              <button
                type="button"
                className="sbp-btn sbp-lobby-standings-btn"
                aria-label="Standings"
                onClick={() => setShowStandings(true)}
              >
                <Trophy />
                <span className="sbp-only-laptop">Standings</span>
              </button>
            )}

            <div ref={menuRef} className="sbp-menu sbp-lobby-menu-wrap">
              <button
                type="button"
                className="sbp-btn sbp-lobby-icon-btn"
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
          </div>
        </header>

        <div className="sbp-lobby-grid">
          <section className="sbp-lobby-col sbp-lobby-setup" aria-label="Match setup">
            {isSoccer ? (
              <>
                <div className="sbp-lobby-section">
                  <h2 className="sbp-label sbp-lobby-section-title">Game mode</h2>
                  <div className="sbp-lobby-modes">
                    {[...MULTIPLAYER_GAME_MODES].reverse().map((m) => {
                      const auctionTile = m.id === 'mode-auction';
                      const selected = mode.id === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          aria-pressed={selected}
                          disabled={!isHost}
                          onClick={() => selectMode(m.id)}
                          className="sbp-mode sbp-lobby-mode"
                        >
                          <img
                            src={auctionTile ? modeAuctionPhoto : modeMysteryPhoto}
                            alt=""
                            referrerPolicy="no-referrer"
                          />
                          <i aria-hidden="true" />
                          <span className="sbp-lobby-mode-head">
                            {auctionTile ? <Gavel color="#FFD23F" /> : <CircleHelp color="#C9A2FF" />}
                            {selected && (
                              <span className="sbp-check" aria-hidden="true">
                                <Check />
                              </span>
                            )}
                          </span>
                          <span className="sbp-lobby-mode-copy">
                            <strong>{m.title}</strong>
                            <small>
                              {auctionTile
                                ? 'Bid coins for players, one turn at a time.'
                                : 'Collect Gold cards to reveal the hidden Hot Player.'}
                            </small>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="sbp-lobby-section">
                  <h2 className="sbp-label sbp-lobby-section-title">League</h2>
                  <div className="sbp-lobby-leagues" role="group" aria-label="Select league">
                    {[GAME_MODE_LEAGUES.slice(0, 4), GAME_MODE_LEAGUES.slice(4)].map((row, rowIdx) => (
                      <div key={rowIdx} className="sbp-row sbp-lobby-league-row">
                        {row.map((league) => {
                          const locked = lockedLeagues.includes(league.name);
                          return (
                            <button
                              key={league.name}
                              type="button"
                              className="sbp-btn sbp-lobby-league-btn"
                              aria-pressed={config.league === league.name}
                              disabled={!isHost || locked}
                              onClick={() => selectLeague(league.name)}
                            >
                              <span className="truncate">{league.name}</span>
                              {locked && <Lock aria-label="Locked in this mode" />}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>

                {isAuction ? (
                  <>
                    <div className="sbp-lobby-section">
                      <h2 className="sbp-label sbp-lobby-section-title">Starting coins</h2>
                      <div className="sbp-row sbp-lobby-coins-row">
                        <button
                          type="button"
                          className="sbp-btn"
                          aria-pressed={budget === DEFAULT_COINS}
                          disabled={!isHost}
                          onClick={() => updateConfig({ auctionBudget: DEFAULT_COINS })}
                        >
                          {DEFAULT_COINS} coins
                        </button>
                        {customCoins ? (
                          <NumberField
                            value={budget === DEFAULT_COINS ? null : budget}
                            min={250}
                            max={10000}
                            disabled={!isHost}
                            label="Custom starting coins"
                            placeholder="Type an amount"
                            className="sbp-field text-center"
                            onCommit={(auctionBudget) => updateConfig({ auctionBudget })}
                          />
                        ) : (
                          <button
                            type="button"
                            className="sbp-btn sbp-ad-btn"
                            disabled={!isHost}
                            onClick={() => setAdFor('coins')}
                          >
                            Custom
                            <span>
                              <CirclePlay />
                              Watch ad
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="sbp-lobby-section">
                      <h2 className="sbp-label sbp-lobby-section-title">Minimum bids</h2>
                      <div className="sbp-row sbp-lobby-bids-row">
                        {BID_TIERS.map(({ tier, label, color }) => (
                          <label key={tier} className="sbp-box sbp-bid" style={{ color }}>
                            <span>{label}</span>
                            {customBids ? (
                              <NumberField
                                value={prices[tier]}
                                min={5}
                                max={5000}
                                disabled={!isHost}
                                label={`Minimum bid for ${label} players`}
                                onCommit={(value) =>
                                  updateConfig({ auctionPriceOverrides: { ...prices, [tier]: value } })
                                }
                              />
                            ) : (
                              <b>{prices[tier]}</b>
                            )}
                          </label>
                        ))}
                        {customBids ? (
                          <button
                            type="button"
                            className="sbp-btn sbp-ad-btn"
                            disabled={!isHost || bidsAreDefault}
                            onClick={() =>
                              updateConfig({ auctionPriceOverrides: { ...AUCTION_DEFAULT_RARITY_PRICES } })
                            }
                          >
                            Reset
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="sbp-btn sbp-ad-btn"
                            disabled={!isHost}
                            onClick={() => setAdFor('bids')}
                          >
                            Custom
                            <span>
                              <CirclePlay />
                              Watch ad
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="sbp-lobby-brief">
                    <div>
                      <strong>{MODE_SCORING_RULES.MYSTERY.goldPlusToReveal} Gold+ cards</strong>
                      <span>Reveals the hidden Hot Player</span>
                    </div>
                    <div>
                      <strong>
                        {MODE_SCORING_RULES.MYSTERY.winningPointsTarget}+ pts ·{' '}
                        {TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle} teammates
                      </strong>
                      <span>Or {MODE_SCORING_RULES.MYSTERY.koThreshold} pts instant knockout</span>
                    </div>
                    <div>
                      <strong>1× Hot Rush</strong>
                      <span>Each manager triggers once per match</span>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="sbp-nba sbp-lobby-nba">
                {NBA_GAME_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className="sbp-btn"
                    aria-pressed={config.nbaMode === m.id}
                    disabled={!isHost}
                    onClick={() => updateConfig({ nbaMode: m.id })}
                  >
                    {m.name}
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="sbp-lobby-col sbp-lobby-room" aria-label="Managers and start">
            <div className="sbp-lobby-managers-head">
              <h2 className="sbp-label sbp-lobby-section-title">Managers</h2>
              <div className="sbp-row sbp-lobby-counts" role="group" aria-label="Player count">
                {(isSoccer ? [2, 3, 4, 5] : [2, 3, 4]).map((count) => (
                  <button
                    key={count}
                    type="button"
                    className="sbp-btn"
                    aria-label={`${count} players`}
                    aria-pressed={config.maxPlayers === count}
                    disabled={!isHost || count < humans.length}
                    onClick={() => updateConfig({ maxPlayers: count })}
                  >
                    {count}P
                  </button>
                ))}
              </div>
            </div>

            <div
              className={`sbp-row sbp-seats sbp-lobby-seats ${config.maxPlayers > 4 ? 'is-five' : ''}`}
            >
              {Array.from({ length: config.maxPlayers }, (_, index) => {
                const seat = room.seats.find((s) => s.seatIndex === index);
                if (!seat) {
                  return (
                    <div key={`empty-${index}`} className="sbp-seat">
                      {config.fillWithBots ? <Bot /> : <User />}
                      <b>Seat {index + 1}</b>
                      <small>{config.fillWithBots ? 'AI plays' : 'Open'}</small>
                    </div>
                  );
                }
                const isYou = seat.seatIndex === room.mySeatIndex;
                return (
                  <div key={seat.playerId} className={`sbp-seat sbp-seat--in ${isYou ? 'sbp-seat--you' : ''}`}>
                    <span aria-hidden="true" className="sbp-avatar">
                      {getInitials(seat.displayName)}
                    </span>
                    {isYou ? (
                      <EditableName
                        value={seat.displayName}
                        maxLength={24}
                        editLabel="Edit your name"
                        buttonClass="sbp-seat-name"
                        inputClass="sbp-field w-full px-[0.4em] py-[0.35em]"
                        onSave={(displayName) => sendWs({ type: 'SET_NAME', displayName })}
                      >
                        <b>{seat.displayName}</b>
                        <Pencil />
                      </EditableName>
                    ) : (
                      <b>{seat.displayName}</b>
                    )}
                    <small>{seatStatus(seat, isYou)}</small>
                    {isHost && !seat.isHost && (
                      <button
                        type="button"
                        className="sbp-seat-x"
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
              className="sbp-box sbp-toggle sbp-lobby-ai-toggle"
              onClick={() => updateConfig({ fillWithBots: !config.fillWithBots })}
            >
              <span>
                <Bot />
                <span>Fill empty seats with AI</span>
              </span>
              <i aria-hidden="true" />
            </button>

            <div className="sbp-lobby-cta-wrap">
              {isHost ? (
                <button
                  type="button"
                  className="sbp-gold sbp-lobby-cta"
                  disabled={!canStart}
                  onClick={() => {
                    enterFullscreenIfWanted();
                    sendWs({ type: 'START_MATCH' });
                  }}
                >
                  <Play fill="currentColor" />
                  {isSoccer ? 'Kick Off Match' : 'Tip Off Match'}
                </button>
              ) : (
                <button
                  type="button"
                  aria-pressed={Boolean(mySeat?.ready)}
                  className={`sbp-lobby-cta ${mySeat?.ready ? 'sbp-btn' : 'sbp-gold'}`}
                  onClick={() => {
                    enterFullscreenIfWanted();
                    sendWs({ type: 'SET_READY', ready: !mySeat?.ready });
                  }}
                >
                  <UserCheck />
                  {mySeat?.ready ? 'Ready. Tap to cancel' : 'Ready Up'}
                </button>
              )}
              <p role="status" className="sbp-body sbp-lobby-status truncate text-center">
                {statusLine}
              </p>
            </div>
          </section>
        </div>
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
