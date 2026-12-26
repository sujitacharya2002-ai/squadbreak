import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Check, Flame, Minimize2, Shuffle } from 'lucide-react';
import { FORMATIONS, type PlayerCard, type Position } from '../data/gddData';
import type { AuctionTransferRouletteSession } from '../types/multiplayer';
import {
  getSinglePlayerCardBasePoints,
  isSpecialPlayerTeammate,
} from '../data/playerMetadata';
import { getLegalRouletteReplacements } from '../utils/transferRouletteFormation';
import { DeckCardBack } from './DeckCardBack';
import { useGameCanvasPortalTarget } from './GameViewport';
import { GoldenCoinIcon } from './GoldenCoinIcon';
import { PlayerTradingCard, splitCardDisplayName } from './PlayerTradingCard';

interface TransferRouletteOverlayProps {
  session: AuctionTransferRouletteSession;
  myCoins: number;
  myFormationId: string;
  myPitchSlots: Record<string, PlayerCard | null>;
  specialCard: PlayerCard | null;
  hasLiveAuction: boolean;
  submitting?: boolean;
  onConfirmSigning: (
    sessionId: string,
    athleteId: string,
    slotKey: string,
    formationId: string
  ) => void;
  onMinimize?: () => void;
}

const formatPos = (pos: Position) => (pos === 'ATK' ? 'ATT' : pos);

/**
 * Landscape Transfer Roulette overlay: reveals 3 face-down mystery cards simultaneously,
 * lets the manager select 1 player and choose which squad player to replace (with legal
 * formation adjustment support), and confirms the signing without pausing live auctions.
 */
export const TransferRouletteOverlay: React.FC<TransferRouletteOverlayProps> = ({
  session,
  myCoins,
  myFormationId,
  myPitchSlots,
  specialCard,
  hasLiveAuction,
  submitting = false,
  onConfirmSigning,
  onMinimize,
}) => {
  const portalTarget = useGameCanvasPortalTarget();

  // If reconnecting to an existing session started > 2.5s ago, show cards already revealed
  const [revealed, setRevealed] = useState<boolean>(() => Date.now() - session.startedAt > 2500);
  const [selectedAthleteId, setSelectedAthleteId] = useState<string>('');
  const [selectedSlotKey, setSelectedSlotKey] = useState<string>('');

  // Trigger simultaneous card-flip reveal shortly after mount for fresh sessions
  useEffect(() => {
    setSelectedAthleteId('');
    setSelectedSlotKey('');
    if (Date.now() - session.startedAt > 2500) {
      setRevealed(true);
      return;
    }
    setRevealed(false);
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const delayMs = prefersReducedMotion ? 40 : 340;
    const timer = window.setTimeout(() => setRevealed(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [session.sessionId, session.startedAt]);

  const currentFormationCode = useMemo(
    () => FORMATIONS.find((f) => f.id === myFormationId)?.code ?? '4-3-3',
    [myFormationId]
  );

  const selectedCard = useMemo(
    () => session.options.find((c) => c.athleteId === selectedAthleteId) ?? null,
    [session.options, selectedAthleteId]
  );

  const legalReplacements = useMemo(() => {
    if (!selectedCard) return [];
    return getLegalRouletteReplacements(myFormationId, myPitchSlots, selectedCard);
  }, [selectedCard, myFormationId, myPitchSlots]);

  // Auto-pick the lowest-value compatible same-position player (preferring non-Hot-Teammates)
  useEffect(() => {
    if (!selectedCard || legalReplacements.length === 0) {
      setSelectedSlotKey('');
      return;
    }
    if (legalReplacements.some((r) => r.slotKey === selectedSlotKey)) {
      return;
    }
    const ranked = [...legalReplacements].sort((a, b) => {
      if (a.changesFormation !== b.changesFormation) {
        return a.changesFormation ? 1 : -1;
      }
      const aTm = isSpecialPlayerTeammate(a.outgoingCard, specialCard) ? 1 : 0;
      const bTm = isSpecialPlayerTeammate(b.outgoingCard, specialCard) ? 1 : 0;
      if (aTm !== bTm) return aTm - bTm;
      const aPts = getSinglePlayerCardBasePoints(a.outgoingCard, specialCard?.athleteId);
      const bPts = getSinglePlayerCardBasePoints(b.outgoingCard, specialCard?.athleteId);
      return aPts - bPts || a.outgoingCard.fifaRating - b.outgoingCard.fifaRating;
    });
    setSelectedSlotKey(ranked[0]?.slotKey ?? '');
  }, [selectedCard, legalReplacements, selectedSlotKey, specialCard]);

  const selectedReplacement = useMemo(
    () => legalReplacements.find((r) => r.slotKey === selectedSlotKey) ?? null,
    [legalReplacements, selectedSlotKey]
  );

  const canConfirm = Boolean(revealed && selectedCard && selectedReplacement && !submitting);

  const handleConfirm = () => {
    if (!selectedCard || !selectedReplacement || submitting) return;
    onConfirmSigning(
      session.sessionId,
      selectedCard.athleteId,
      selectedReplacement.slotKey,
      selectedReplacement.targetFormation.id
    );
  };

  const content = (
    <div
      className="sb-roulette-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sb-roulette-heading"
    >
      <div className="sb-roulette-scrim" aria-hidden="true" />

      <div className="sb-roulette-panel">
        {/* Top Header */}
        <header className="sb-roulette-header">
          <div className="sb-roulette-title-wrap">
            <div className="sb-roulette-icon-box" aria-hidden="true">
              <Shuffle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 id="sb-roulette-heading" className="sb-roulette-heading">
                Transfer Roulette
              </h2>
              <p className="sb-roulette-sub">
                {revealed
                  ? 'Select 1 of 3 mystery signings · Unselected cards return to the pool'
                  : 'Revealing 3 random players from the league pool...'}
              </p>
            </div>
          </div>

          <div className="sb-roulette-header-right">
            <div className="sb-roulette-balance" title="Current coin balance">
              <GoldenCoinIcon className="w-4 h-4 shrink-0" />
              <span className="tabular-nums">{myCoins}</span>
              <span className="sb-roulette-balance-label">coins</span>
            </div>

            {hasLiveAuction && onMinimize && (
              <button
                type="button"
                onClick={onMinimize}
                className="sb-roulette-peek-btn"
                title="Minimize to view or bid in the live auction — your 3 options stay reserved"
              >
                <Minimize2 className="w-3.5 h-3.5 shrink-0" />
                <span>Live Auction</span>
              </button>
            )}
          </div>
        </header>

        {/* Center: 3 Horizontal Mystery / Revealed Cards */}
        <section className="sb-roulette-cards-stage" aria-label="Transfer Roulette mystery cards">
          <div className="sb-roulette-cards-row">
            {session.options.map((card, index) => {
              const isSelected = revealed && selectedAthleteId === card.athleteId;
              const isHotTm = isSpecialPlayerTeammate(card, specialCard);
              const pts = getSinglePlayerCardBasePoints(card, specialCard?.athleteId);
              const displayName = splitCardDisplayName(card.name).mainLine;

              return (
                <div
                  key={card.athleteId}
                  className={`sb-roulette-card-col ${isSelected ? 'is-selected' : ''}`}
                >
                  <button
                    type="button"
                    disabled={!revealed || submitting}
                    onClick={() => setSelectedAthleteId(card.athleteId)}
                    aria-pressed={isSelected}
                    aria-label={
                      revealed
                        ? `Select ${card.name} (${formatPos(card.position)}, ${card.fifaRating} OVR, ${pts} points${isHotTm ? ', Hot Player Teammate' : ''})`
                        : `Mystery card ${index + 1}`
                    }
                    className={`sb-roulette-card-trigger ${isSelected ? 'is-selected' : ''}`}
                  >
                    {isSelected && (
                      <span className="sb-roulette-selected-check" aria-hidden="true">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </span>
                    )}

                    <div className="sb-roulette-flip-scene">
                      <div className={`sb-roulette-flip-inner ${revealed ? 'is-flipped' : ''}`}>
                        <div className="sb-roulette-face sb-roulette-face--back">
                          <DeckCardBack
                            variant="HIDDEN"
                            subtitle="MYSTERY"
                            footerText="ROULETTE"
                            edgeLabel="TRANSFER"
                            subCaption={`CARD ${index + 1}`}
                            stackDepth={false}
                            glow
                          />
                        </div>

                        <div className="sb-roulette-face sb-roulette-face--front">
                          <PlayerTradingCard
                            card={card}
                            isTeammate={isHotTm}
                            disableInspect
                          />
                        </div>
                      </div>
                    </div>
                  </button>

                  {/* Clean unboxed metadata below each card */}
                  <div className="sb-roulette-card-meta">
                    {revealed ? (
                      <>
                        <div className="sb-roulette-card-meta-line tabular-nums">
                          <span className="sb-roulette-pos-text">{formatPos(card.position)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{card.fifaRating} OVR</span>
                          <span aria-hidden="true">·</span>
                          <span className="sb-roulette-pts-text">{pts} PTS</span>
                        </div>
                        {isHotTm ? (
                          <div className="sb-roulette-tm-note">
                            <Flame className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>Hot Player Teammate</span>
                          </div>
                        ) : (
                          <div className="sb-roulette-club-note">{displayName}</div>
                        )}
                      </>
                    ) : (
                      <div className="sb-roulette-card-meta-line">Mystery Player {index + 1}</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Bottom Dock: Squad Replacement Selection + Confirm Signing */}
        <footer className="sb-roulette-footer">
          <div className="sb-roulette-replace-zone">
            {!revealed ? (
              <p className="sb-roulette-hint">Drawing 3 unique players from the league pool...</p>
            ) : !selectedCard ? (
              <p className="sb-roulette-hint">
                Select one of the three revealed players above to choose who they replace in your XI.
              </p>
            ) : (
              <>
                <div className="sb-roulette-replace-label">
                  <span>Replace a squad player</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {selectedReplacement?.changesFormation
                      ? `Formation adjusts ${currentFormationCode} → ${selectedReplacement.targetFormation.code}`
                      : `Keeps ${currentFormationCode} · 0 coins awarded for replaced player`}
                  </span>
                </div>

                <div className="sb-roulette-slots-strip" role="listbox" aria-label="Squad players to replace">
                  {legalReplacements.map((rep) => {
                    const active = selectedSlotKey === rep.slotKey;
                    const outPts = getSinglePlayerCardBasePoints(
                      rep.outgoingCard,
                      specialCard?.athleteId
                    );
                    const outTm = isSpecialPlayerTeammate(rep.outgoingCard, specialCard);
                    return (
                      <button
                        key={rep.slotKey}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => setSelectedSlotKey(rep.slotKey)}
                        className={`sb-roulette-slot-btn ${active ? 'is-selected' : ''}`}
                      >
                        <div className="sb-roulette-slot-top">
                          <span className="sb-roulette-slot-pos">
                            {formatPos(rep.outgoingCard.position)}
                          </span>
                          <span className="sb-roulette-slot-pts tabular-nums">{outPts}P</span>
                        </div>
                        <span className="sb-roulette-slot-name">
                          {splitCardDisplayName(rep.outgoingCard.name).mainLine}
                        </span>
                        <span className="sb-roulette-slot-sub">
                          {rep.changesFormation
                            ? `→ ${rep.targetFormation.code}`
                            : outTm
                            ? 'Hot TM'
                            : `${rep.outgoingCard.fifaRating} OVR`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          <div className="sb-roulette-confirm-zone">
            {selectedCard && selectedReplacement && (
              <div className="sb-roulette-swap-summary">
                <span className="truncate">
                  {splitCardDisplayName(selectedReplacement.outgoingCard.name).mainLine}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[#FACC15] shrink-0" aria-hidden="true" />
                <span className="text-[#FDE047] truncate">
                  {splitCardDisplayName(selectedCard.name).mainLine}
                </span>
              </div>
            )}

            <button
              type="button"
              disabled={!canConfirm}
              onClick={handleConfirm}
              className="sb-roulette-confirm-btn"
            >
              <Check className="w-4 h-4 stroke-[2.6] shrink-0" aria-hidden="true" />
              <span>{submitting ? 'Signing...' : 'Confirm Signing'}</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );

  return portalTarget ? createPortal(content, portalTarget) : content;
};
