import React, { useEffect, useMemo, useState } from 'react';
import { Gavel } from 'lucide-react';
import type { PlayerCard } from '../data/gddData';
import type { AuctionTransferRouletteSession } from '../types/multiplayer';
import { getSinglePlayerCardBasePoints, isSpecialPlayerTeammate } from '../data/playerMetadata';
import { getLegalRouletteReplacements } from '../utils/transferRouletteFormation';
import {
  AbilityActions,
  AbilityStage,
  ConfirmButton,
  CornerPill,
  RouletteCardBack,
  WhoLeaves,
  cardRow,
  onBoards,
} from './AbilityStage';
import { GoldenCoinIcon } from './GoldenCoinIcon';
import { usePositionLabel } from './MatchSport';
import { PlayerTradingCard, splitCardDisplayName } from './PlayerTradingCard';

interface TransferRouletteOverlayProps {
  session: AuctionTransferRouletteSession;
  myCoins: number;
  myPitchSlots: Record<string, PlayerCard | null>;
  specialCard: PlayerCard | null;
  hasLiveAuction: boolean;
  submitting?: boolean;
  onConfirmSigning: (sessionId: string, athleteId: string, slotKey: string) => void;
  onSkip: (sessionId: string) => void;
  onMinimize: () => void;
}

/** A session older than this was already revealed, for example before a page refresh. */
const FRESH_SESSION_MS = 2500;
const SPIN_MS = 1100;

/** Transfer Roulette: three face-down players turn over, pick one, then choose who leaves from the same position. */
export const TransferRouletteOverlay: React.FC<TransferRouletteOverlayProps> = ({
  session,
  myCoins,
  myPitchSlots,
  specialCard,
  hasLiveAuction,
  submitting = false,
  onConfirmSigning,
  onSkip,
  onMinimize,
}) => {
  const positionLabel = usePositionLabel();
  const [revealed, setRevealed] = useState(() => Date.now() - session.startedAt > FRESH_SESSION_MS);
  const [pickedId, setPickedId] = useState('');
  const [slotKey, setSlotKey] = useState('');

  useEffect(() => {
    if (revealed) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => setRevealed(true), reducedMotion ? 40 : SPIN_MS);
    return () => window.clearTimeout(timer);
  }, [revealed]);

  const picked = session.options.find((card) => card.athleteId === pickedId) ?? null;
  const points = (card: PlayerCard) => getSinglePlayerCardBasePoints(card, specialCard?.athleteId);
  const isHot = (card: PlayerCard) => isSpecialPlayerTeammate(card, specialCard);
  const cardLabel = (card: PlayerCard) =>
    `${isHot(card) ? 'HOT TEAMMATE' : positionLabel(card.position)} · ${points(card)} PTS`;

  const replacements = useMemo(
    () => (picked ? getLegalRouletteReplacements(myPitchSlots, picked) : []),
    [picked, myPitchSlots]
  );
  // Starts on the cheapest player who is not a Hot teammate
  const suggested = [...replacements].sort(
    (a, b) =>
      Number(isHot(a.outgoingCard)) - Number(isHot(b.outgoingCard)) ||
      points(a.outgoingCard) - points(b.outgoingCard) ||
      a.outgoingCard.fifaRating - b.outgoingCard.fifaRating
  )[0];
  const leaving = replacements.find((r) => r.slotKey === slotKey) ?? suggested ?? null;

  const corners = (
    <>
      <CornerPill side="left" label={`${myCoins} coins`}>
        <GoldenCoinIcon className="abl-coin" />
        {myCoins}
      </CornerPill>
      {hasLiveAuction && (
        <CornerPill side="right" label="Back to the live auction. Your three players stay reserved." onClick={onMinimize}>
          <Gavel aria-hidden="true" />
          LIVE AUCTION
        </CornerPill>
      )}
    </>
  );

  if (picked) {
    return (
      <AbilityStage tone="gold" title="WHO LEAVES?">
        {corners}
        <WhoLeaves
          incoming={picked}
          incomingIsTeammate={isHot(picked)}
          incomingLabel={cardLabel(picked)}
          choices={replacements.map((r) => ({
            slotKey: r.slotKey,
            card: r.outgoingCard,
            label: `${points(r.outgoingCard)} PTS`,
            isTeammate: isHot(r.outgoingCard),
          }))}
          selectedSlotKey={leaving?.slotKey ?? ''}
          disabled={submitting}
          onSelect={setSlotKey}
        />
        <AbilityActions>
          <button type="button" className="abl-btn abl-btn--dark" disabled={submitting} onClick={() => setPickedId('')}>
            BACK
          </button>
          <ConfirmButton
            tone="gold"
            disabled={submitting || !leaving}
            onClick={() => leaving && onConfirmSigning(session.sessionId, picked.athleteId, leaving.slotKey)}
          >
            SIGN {splitCardDisplayName(picked.name).mainLine}
          </ConfirmButton>
        </AbilityActions>
      </AbilityStage>
    );
  }

  return (
    <AbilityStage tone="gold" title="TRANSFER ROULETTE">
      <div
        aria-hidden="true"
        className={`sbp-b abl-wheel ${revealed ? 'is-faded' : ''}`}
        style={onBoards((b) => {
          const r = b.height * 0.86;
          return [b.width / 2 - r, b.top + b.height / 2 - r, 2 * r, 2 * r];
        })}
      >
        <i />
      </div>
      {corners}
      {session.options.map((card, i) => (
        <React.Fragment key={card.athleteId}>
          <button
            type="button"
            className={`sbp-b abl-flip ${revealed ? 'is-open' : ''}`}
            disabled={!revealed}
            aria-label={revealed ? `Pick ${card.name}, ${cardLabel(card)}` : `Mystery player ${i + 1}`}
            onClick={() => {
              setPickedId(card.athleteId);
              setSlotKey('');
            }}
            style={
              {
                ...onBoards((b, laptop) => cardRow(session.options.length, i, laptop, b)),
                '--tilt': `${(i - 1) * 4}deg`,
                '--delay': `${i * 140}ms`,
              } as React.CSSProperties
            }
          >
            <span className="abl-flip-side">
              <RouletteCardBack footer={`PLAYER ${i + 1}`} />
            </span>
            <span className="abl-flip-side abl-flip-side--front">
              <PlayerTradingCard card={card} isTeammate={isHot(card)} disableInspect />
            </span>
          </button>
          {revealed && (
            <p
              className={`sbp-b abl-label abl-label--late ${isHot(card) ? 'is-hot' : ''}`}
              style={onBoards((b, laptop) => {
                const [x, y, w, h] = cardRow(session.options.length, i, laptop, b);
                return [x - 20, y + h + b.label * 0.7, w + 40, b.label * 1.2, b.label];
              })}
            >
              {cardLabel(card)}
            </p>
          )}
        </React.Fragment>
      ))}
      {revealed && (
        <AbilityActions>
          <button
            type="button"
            className="abl-btn abl-btn--dark"
            disabled={submitting}
            title="Skip all 3 players and keep your squad. The 200 coins are not refunded."
            aria-label="Skip all 3 players and keep your squad. The 200 coins are not refunded."
            onClick={() => onSkip(session.sessionId)}
          >
            SKIP
          </button>
        </AbilityActions>
      )}
    </AbilityStage>
  );
};
