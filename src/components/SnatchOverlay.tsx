import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Crosshair, Shield, Timer, X } from 'lucide-react';
import type { PlayerCard } from '../data/gddData';
import type {
  MultiplayerSeatSummary,
  SnatchPendingSnapshot,
  SnatchResultSnapshot,
} from '../types/multiplayer';
import {
  getCardRarityKey,
  getSinglePlayerCardBasePoints,
  isSpecialPlayerTeammate,
} from '../data/playerMetadata';
import { extractSlotPositionFromKey } from '../engine/objectiveValidators';
import {
  AbilityActions,
  AbilityStage,
  Claws,
  ConfirmButton,
  CornerPill,
  Crosshairs,
  SnatchCardBack,
  WhoLeaves,
  cardRow,
  onBoards,
  type Box,
} from './AbilityStage';
import { usePositionLabel } from './MatchSport';
import { PlayerTradingCard, splitCardDisplayName } from './PlayerTradingCard';

interface SnatchOverlayProps {
  opponents: ReadonlyArray<
    Pick<MultiplayerSeatSummary, 'seatIndex' | 'displayName' | 'snatchProtected'>
  >;
  myPitchSlots: Record<string, PlayerCard | null>;
  specialCard: PlayerCard | null;
  pending: SnatchPendingSnapshot | null;
  myLastResult: SnatchResultSnapshot | null;
  serverError: string | null;
  /** How NBA and NFL cards are read. Soccer and cricket cards need none of this. */
  cardRules?: {
    isHot: (card: PlayerCard) => boolean;
    points: (card: PlayerCard) => number;
    position: (card: PlayerCard) => string;
  };
  /** The arena behind the cards, instead of the soccer stadium */
  image?: string;
  onAttemptSnatch: (targetSeatIndex: number) => void;
  onPickTarget?: (attemptId: string, targetSlotKey: string) => void;
  onConfirmSwap: (attemptId: string, slotKey: string) => void;
  onClose: () => void;
}

const SEARCH_MS = 1450;
const MANAGER_RATIO = 0.76;
const MANAGER_COLORS = ['#C8102E', '#1D4ED8', '#B8743C', '#15803D'];
/** Snatch cards behind the search and miss titles: [offset in card widths, turn in degrees]. */
const SEARCH_FAN = [[-1.62, -11], [1.62, 11], [-0.9, -6], [0.9, 6], [0, 0]] as const;
const MISS_FAN = [[-1.1, -8], [1.1, 8], [0, 0]] as const;

const firstWord = (name: string) => name.trim().split(/\s+/)[0].toUpperCase();
const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]?.toUpperCase() ?? '').join('');
const surname = (card: PlayerCard) => splitCardDisplayName(card.name).mainLine;

const centred = (width: number, cx: number, cy: number, height: number): Box => [cx - width / 2, cy - height / 2, width, height];

const CardFan: React.FC<{ fan: ReadonlyArray<readonly [number, number]>; laptopSize: [number, number]; phoneSize: [number, number]; footer?: string }> = ({
  fan,
  laptopSize,
  phoneSize,
  footer,
}) => (
  <>
    {fan.map(([offset, turn]) => (
      <div
        key={offset}
        className={`sbp-b abl-fan ${offset ? 'is-behind' : ''}`}
        style={
          {
            ...onBoards((b, laptop) => {
              const [cy, h] = laptop ? laptopSize : phoneSize;
              const w = (h * 5) / 7;
              return centred(w, b.width / 2 + offset * w, cy + Math.abs(offset) * h * 0.05, h);
            }),
            '--tilt': `${turn}deg`,
            '--dim': offset ? 1 - Math.abs(offset) * 0.38 : 1,
          } as React.CSSProperties
        }
      >
        <SnatchCardBack footer={footer} />
      </div>
    ))}
  </>
);

/** Seconds left to choose. The server makes the swap itself at zero. */
const ChoiceTimer: React.FC<{ msLeft: number }> = ({ msLeft }) => {
  const [seconds, setSeconds] = useState(() => Math.ceil(msLeft / 1000));
  useEffect(() => {
    const end = Date.now() + msLeft;
    const timer = window.setInterval(() => setSeconds(Math.max(0, Math.ceil((end - Date.now()) / 1000))), 250);
    return () => window.clearInterval(timer);
    // The first value is the reference: later snapshots only repeat the same deadline
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <CornerPill side="right" label={`${seconds} seconds to choose`}>
      <Timer aria-hidden="true" />
      {seconds}
    </CornerPill>
  );
};

/** Snatch: aim at a manager, search their squad, choose who leaves from the same position, see the swap. */
export const SnatchOverlay: React.FC<SnatchOverlayProps> = ({
  opponents,
  myPitchSlots,
  specialCard,
  pending,
  myLastResult,
  serverError,
  cardRules,
  image,
  onAttemptSnatch,
  onPickTarget,
  onConfirmSwap,
  onClose,
}) => {
  const positionLabel = usePositionLabel();
  const firstResultId = useRef(myLastResult?.attemptId ?? null);
  const [targetSeat, setTargetSeat] = useState<number | null>(
    opponents.find((o) => !o.snatchProtected)?.seatIndex ?? opponents[0]?.seatIndex ?? null
  );
  const [attempted, setAttempted] = useState(false);
  const [searching, setSearching] = useState(false);
  const [pickedTargetSlotKey, setPickedTargetSlotKey] = useState('');
  const [pickingTarget, setPickingTarget] = useState(false);
  const [slotKey, setSlotKey] = useState('');
  const [swapping, setSwapping] = useState(false);

  const target = opponents.find((o) => o.seatIndex === targetSeat) ?? null;
  const result = myLastResult && myLastResult.attemptId !== firstResultId.current ? myLastResult : null;
  const isHot = cardRules?.isHot ?? ((card: PlayerCard) => isSpecialPlayerTeammate(card, specialCard));
  const points =
    cardRules?.points ?? ((card: PlayerCard) => getSinglePlayerCardBasePoints(card, specialCard?.athleteId));
  const position = cardRules?.position ?? ((card: PlayerCard) => positionLabel(card.position));

  const stage =
    searching || (attempted && !result && !pending)
      ? 'SEARCH'
      : result
      ? 'RESULT'
      : pending?.phase === 'PICK_TARGET'
      ? 'PICK_TARGET'
      : pending
      ? 'CHOOSE'
      : 'SELECT';

  useEffect(() => {
    if (!searching) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => setSearching(false), reducedMotion ? 220 : SEARCH_MS);
    return () => window.clearTimeout(timer);
  }, [searching]);

  // No answer came back: go back to the choice instead of searching for ever
  const isWaiting = attempted && !searching && !result && !pending;
  useEffect(() => {
    if (!isWaiting) return;
    const timer = window.setTimeout(() => setAttempted(false), 2500);
    return () => window.clearTimeout(timer);
  }, [isWaiting]);

  // The server refused: let the manager try again
  useEffect(() => {
    if (!serverError) return;
    setAttempted(false);
    setSearching(false);
    setPickingTarget(false);
    setSwapping(false);
  }, [serverError]);

  const canClose = stage === 'SELECT' || stage === 'RESULT';
  useEffect(() => {
    if (!canClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canClose, onClose]);

  if (stage === 'SEARCH') {
    return (
      <AbilityStage image={image} tone="red" title="SNATCH">
        {[1.7, 1.32].map((scale) => (
          <div
            key={scale}
            aria-hidden="true"
            className="sbp-b abl-radar"
            style={onBoards((b, laptop) => {
              const size = (laptop ? 536 : 304) * scale;
              return centred(size, b.width / 2, laptop ? 400 : 224, size);
            })}
          />
        ))}
        <CardFan fan={SEARCH_FAN} laptopSize={[400, 360]} phoneSize={[224, 208]} />
        <Crosshairs
          className="sbp-b abl-aim"
          strokeWidth={1.3}
          style={onBoards((b, laptop) => {
            const size = laptop ? 536 : 304;
            return centred(size, b.width / 2, laptop ? 400 : 224, size);
          })}
        />
      </AbilityStage>
    );
  }

  if (stage === 'PICK_TARGET' && pending && pending.targetCandidates) {
    const candidates = pending.targetCandidates;
    const chosenCand =
      candidates.find((c) => c.slotKey === pickedTargetSlotKey) ?? candidates[0] ?? null;
    return (
      <AbilityStage image={image} tone="red" title={`PICK FROM ${firstWord(pending.targetName)}`}>
        {pending.msLeft !== null && <ChoiceTimer msLeft={pending.msLeft} />}
        <div role="radiogroup" aria-label="Choose a Hot Teammate to snatch">
          {candidates.map((cand, i) => {
            const isSelected = chosenCand?.slotKey === cand.slotKey;
            return (
              <button
                key={cand.slotKey}
                type="button"
                role="radio"
                aria-checked={isSelected}
                aria-label={`Target ${cand.card.name}`}
                disabled={pickingTarget}
                onClick={() => setPickedTargetSlotKey(cand.slotKey)}
                className={`sbp-b abl-card-pick ${isSelected ? 'is-selected' : ''}`}
                style={onBoards((b, laptop) =>
                  cardRow(candidates.length, i, laptop, laptop ? b : { ...b, top: 62, height: 258 }, 5 / 7)
                )}
              >
                <PlayerTradingCard card={cand.card} isTeammate disableInspect />
              </button>
            );
          })}
        </div>
        <AbilityActions>
          <ConfirmButton
            tone="red"
            disabled={pickingTarget || !chosenCand || !onPickTarget}
            onClick={() => {
              if (!chosenCand || !onPickTarget) return;
              setPickingTarget(true);
              onPickTarget(pending.attemptId, chosenCand.slotKey);
            }}
          >
            <Crosshair strokeWidth={2.6} aria-hidden="true" />
            <span>TARGET {chosenCand ? surname(chosenCand.card) : ''}</span>
          </ConfirmButton>
        </AbilityActions>
      </AbilityStage>
    );
  }

  if (stage === 'CHOOSE' && pending && pending.snatchedCard) {
    const { snatchedCard } = pending;
    const chosenSlot = pending.slotKeys.includes(slotKey) ? slotKey : pending.slotKeys[0];
    const leaving = myPitchSlots[chosenSlot];
    return (
      <AbilityStage image={image} tone="red" title="WHO LEAVES?">
        {pending.msLeft !== null && <ChoiceTimer msLeft={pending.msLeft} />}
        <WhoLeaves
          incoming={snatchedCard}
          incomingIsTeammate
          incomingLabel={`${position(snatchedCard)} · ${points(snatchedCard)} PTS`}
          choices={Object.entries(myPitchSlots)
            .filter(
              (entry): entry is [string, PlayerCard] =>
                entry[1] !== null &&
                (cardRules
                  ? pending.slotKeys.includes(entry[0])
                  : extractSlotPositionFromKey(entry[0]) === snatchedCard.position)
            )
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([key, card]) => {
              const locked = !pending.slotKeys.includes(key);
              return {
                slotKey: key,
                card,
                isTeammate: isHot(card),
                locked,
                label: !locked
                  ? `${points(card)} PTS`
                  : card.athleteId === specialCard?.athleteId
                  ? 'HOT PLAYER'
                  : getCardRarityKey(card),
              };
            })}
          selectedSlotKey={chosenSlot}
          disabled={swapping}
          onSelect={setSlotKey}
        />
        <AbilityActions>
          <ConfirmButton
            tone="red"
            disabled={swapping || !leaving}
            onClick={() => {
              setSwapping(true);
              onConfirmSwap(pending.attemptId, chosenSlot);
            }}
          >
            SWAP WITH {leaving ? surname(leaving) : ''}
          </ConfirmButton>
        </AbilityActions>
      </AbilityStage>
    );
  }

  if (stage === 'RESULT' && result) {
    const { snatchedCard, givenCard } = result;
    const won = result.success && snatchedCard && givenCard;
    const blocked = !won && Boolean(result.blockedByShield);
    const swapBox = (side: 0 | 1) => (laptop: boolean, width: number): Box => {
      const h = laptop ? 420 : 236;
      const w = (h * 5) / 7;
      const gap = laptop ? 170 : 104;
      return [(width - 2 * w - gap) / 2 + side * (w + gap), laptop ? 172 : 86, w, h];
    };
    return (
      <AbilityStage
        image={image}
        tone={won ? 'blue' : 'grey'}
        title={won ? 'SNATCHED!' : blocked ? 'SHIELDED!' : 'MISSED!'}
      >
        {won ? (
          <>
            {([
              [0, 'YOU GET', snatchedCard],
              [1, `${firstWord(result.targetName)} GETS`, givenCard],
            ] as const).map(([side, label, card]) => (
              <React.Fragment key={side}>
                <p
                  className={`sbp-b abl-label ${side === 0 ? 'is-hot' : 'is-lost'}`}
                  style={onBoards((b, laptop) => {
                    const [x, , w] = swapBox(side)(laptop, b.width);
                    return [x - 30, laptop ? 120 : 56, w + 60, b.label * 1.2, b.label];
                  })}
                >
                  {label}
                </p>
                <div
                  className={`sbp-b abl-swap-card ${side === 1 ? 'is-lost' : ''}`}
                  style={onBoards((b, laptop) => swapBox(side)(laptop, b.width))}
                >
                  <PlayerTradingCard card={card} isTeammate={side === 0} disableInspect />
                </div>
              </React.Fragment>
            ))}
            <div
              aria-hidden="true"
              className="sbp-b abl-swap-icon"
              style={onBoards((b, laptop) => {
                const size = laptop ? 88 : 52;
                return centred(size, b.width / 2, laptop ? 382 : 204, size);
              })}
            >
              <ArrowLeftRight strokeWidth={2.8} />
            </div>
          </>
        ) : blocked ? (
          <>
            <CardFan fan={MISS_FAN} laptopSize={[380, 390]} phoneSize={[206, 226]} footer="BLOCKED" />
            <div
              aria-hidden="true"
              className="sbp-b flex items-center justify-center rounded-full border-4 border-cyan-300 bg-cyan-500/20 text-cyan-200 shadow-[0_0_40px_rgba(34,211,238,0.65)]"
              style={onBoards((b, laptop) => {
                const size = laptop ? 164 : 95;
                return centred(size, b.width / 2, laptop ? 380 : 206, size);
              })}
            >
              <Shield className="w-[58%] h-[58%]" strokeWidth={2.6} />
            </div>
            <p
              className="sbp-b abl-label"
              style={onBoards((b, laptop) => [b.margin, laptop ? 592 : 321, b.width - 2 * b.margin, 28, laptop ? 22 : 13])}
            >
              {firstWord(result.targetName)}&apos;s Shield protected that player — your Snatch is used.
            </p>
          </>
        ) : (
          <>
            <CardFan fan={MISS_FAN} laptopSize={[380, 390]} phoneSize={[206, 226]} footer="NO MATCH" />
            <X
              aria-hidden="true"
              className="sbp-b abl-miss"
              strokeWidth={3}
              style={onBoards((b, laptop) => {
                const size = laptop ? 164 : 95;
                return centred(size, b.width / 2, laptop ? 380 : 206, size);
              })}
            />
            <p
              className="sbp-b abl-label"
              style={onBoards((b, laptop) => [b.margin, laptop ? 592 : 321, b.width - 2 * b.margin, 28, laptop ? 22 : 13])}
            >
              Your one Snatch is used — no retries this match.
            </p>
          </>
        )}
        <AbilityActions>
          <button type="button" autoFocus className="abl-btn abl-btn--gold abl-btn--mid" onClick={onClose}>
            CONTINUE
          </button>
        </AbilityActions>
      </AbilityStage>
    );
  }

  return (
    <AbilityStage image={image} tone="red" title="SNATCH">
      <CornerPill side="right" label="Close" onClick={onClose}>
        <X aria-hidden="true" />
      </CornerPill>
      <div role="radiogroup" aria-label="Managers">
        {opponents.map((opponent, i) => {
          const isProtected = Boolean(opponent.snatchProtected);
          const aimed = !isProtected && opponent.seatIndex === targetSeat;
          return (
            <button
              key={opponent.seatIndex}
              type="button"
              role="radio"
              aria-checked={aimed}
              disabled={isProtected}
              aria-label={isProtected ? `${opponent.displayName} (Snatch protected)` : opponent.displayName}
              className={`sbp-b abl-manager ${isProtected ? 'opacity-50 cursor-not-allowed' : ''}`}
              onClick={() => !isProtected && setTargetSeat(opponent.seatIndex)}
              style={
                {
                  ...onBoards((b, laptop) =>
                    cardRow(opponents.length, i, laptop, laptop ? b : { ...b, top: 62, height: 258 }, MANAGER_RATIO)
                  ),
                  '--manager': MANAGER_COLORS[i % MANAGER_COLORS.length],
                } as React.CSSProperties
              }
            >
              <span className="abl-manager-face">
                {aimed && <Claws />}
                <span className="abl-avatar">
                  {isProtected ? <Shield className="w-6 h-6 text-emerald-300" aria-hidden="true" /> : initials(opponent.displayName)}
                </span>
                {aimed && <Crosshairs className="abl-manager-aim" strokeWidth={1.8} />}
                <span className="abl-ribbon">
                  <span>{isProtected ? `${opponent.displayName} · Protected` : opponent.displayName}</span>
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {serverError && (
        <p
          role="alert"
          className="sbp-b abl-label is-lost"
          style={onBoards((b, laptop) => [b.margin, laptop ? 592 : 321, b.width - 2 * b.margin, 24, laptop ? 20 : 13])}
        >
          {serverError}
        </p>
      )}
      <AbilityActions>
        <button
          type="button"
          className="abl-btn abl-btn--red abl-btn--wide"
          disabled={!target || Boolean(target.snatchProtected)}
          onClick={() => {
            if (!target || target.snatchProtected) return;
            setAttempted(true);
            setSearching(true);
            onAttemptSnatch(target.seatIndex);
          }}
        >
          <Crosshair strokeWidth={2.6} aria-hidden="true" />
          <span>SNATCH FROM {target ? firstWord(target.displayName) : ''}</span>
        </button>
      </AbilityActions>
    </AbilityStage>
  );
};
