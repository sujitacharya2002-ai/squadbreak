import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeftRight,
  Bot,
  CheckCircle2,
  Crosshair,
  Flame,
  ShieldAlert,
  User,
  X,
} from 'lucide-react';
import type {
  MultiplayerSeatSummary,
  SnatchResultSnapshot,
} from '../types/multiplayer';
import {
  getCardRarityKey,
  getSinglePlayerCardBasePoints,
} from '../data/playerMetadata';
import { DeckCardBack } from './DeckCardBack';
import { useGameCanvasPortalTarget } from './GameViewport';
import { PlayerTradingCard, splitCardDisplayName } from './PlayerTradingCard';

interface SnatchOverlayProps {
  opponents: MultiplayerSeatSummary[];
  specialCardId?: string;
  myLastResult: SnatchResultSnapshot | null;
  serverError: string | null;
  onAttemptSnatch: (targetSeatIndex: number) => void;
  onClose: () => void;
}

type OverlayStage = 'SELECT' | 'SUSPENSE' | 'RESULT';

const formatRarity = (key: ReturnType<typeof getCardRarityKey>) => {
  switch (key) {
    case 'LEGEND':
      return 'Legend';
    case 'ELITE':
      return 'Elite';
    case 'GOLD':
      return 'Gold';
    case 'SILVER':
      return 'Silver';
    default:
      return 'Bronze';
  }
};

/**
 * Mystery Mode Snatch overlay:
 * 1) Opponent selection (never discloses which opponents hold eligible Hot teammates;
 *    opponents with hidden Hot Players remain fully targetable)
 * 2) Suspenseful scan animation while resolving the server-authoritative attempt
 * 3) Clear outcome reveal with exact messaging and exchanged cards on success
 */
export const SnatchOverlay: React.FC<SnatchOverlayProps> = ({
  opponents,
  specialCardId,
  myLastResult,
  serverError,
  onAttemptSnatch,
  onClose,
}) => {
  const portalTarget = useGameCanvasPortalTarget();
  const initialResultIdRef = useRef<string | null>(myLastResult?.attemptId ?? null);

  const [selectedSeatIndex, setSelectedSeatIndex] = useState<number | null>(() =>
    opponents.length === 1 ? opponents[0].seatIndex : null
  );
  const [stage, setStage] = useState<OverlayStage>('SELECT');
  const [targetedName, setTargetedName] = useState<string>('');
  const [suspenseDone, setSuspenseDone] = useState<boolean>(false);
  const [resolvedResult, setResolvedResult] = useState<SnatchResultSnapshot | null>(null);

  // Detect the fresh authoritative result returned from the server for this attempt
  useEffect(() => {
    if (stage !== 'SUSPENSE') return;
    if (myLastResult && myLastResult.attemptId !== initialResultIdRef.current) {
      setResolvedResult(myLastResult);
    }
  }, [stage, myLastResult]);

  // If the server rejected the attempt with an error (e.g. race condition), return cleanly
  useEffect(() => {
    if (stage === 'SUSPENSE' && serverError && !resolvedResult) {
      setStage('SELECT');
      setSuspenseDone(false);
    }
  }, [stage, serverError, resolvedResult]);

  // Transition from suspense animation to result reveal once BOTH suspense delay & server result complete
  useEffect(() => {
    if (stage === 'SUSPENSE' && suspenseDone && resolvedResult) {
      setStage('RESULT');
    }
  }, [stage, suspenseDone, resolvedResult]);

  // Allow Escape key to close when in SELECT or RESULT stage
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && stage !== 'SUSPENSE') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage, onClose]);

  const selectedOpponent = useMemo(
    () => opponents.find((o) => o.seatIndex === selectedSeatIndex) ?? null,
    [opponents, selectedSeatIndex]
  );

  const handleConfirmSnatch = () => {
    if (stage !== 'SELECT' || !selectedOpponent) return;
    setTargetedName(selectedOpponent.displayName);
    setSuspenseDone(false);
    setResolvedResult(null);
    setStage('SUSPENSE');
    onAttemptSnatch(selectedOpponent.seatIndex);

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const suspenseMs = prefersReducedMotion ? 220 : 1450;
    window.setTimeout(() => {
      setSuspenseDone(true);
    }, suspenseMs);
  };

  const content = (
    <div
      className="sb-snatch-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sb-snatch-heading"
    >
      <div
        className="sb-snatch-scrim"
        onClick={stage !== 'SUSPENSE' ? onClose : undefined}
        aria-hidden="true"
      />

      <div className="sb-snatch-panel">
        <header className="sb-snatch-header">
          <div className="sb-snatch-title-wrap">
            <div className="sb-snatch-icon-box" aria-hidden="true">
              <Crosshair className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 id="sb-snatch-heading" className="sb-snatch-heading">
                Snatch
              </h2>
              <p className="sb-snatch-sub">
                {stage === 'SELECT'
                  ? 'Select any opponent to attempt a Hot Player teammate exchange · Once per match'
                  : stage === 'SUSPENSE'
                  ? `Targeting ${targetedName}'s squad...`
                  : resolvedResult?.success
                  ? `Exchange completed with ${resolvedResult.targetName}`
                  : `Attempt against ${resolvedResult?.targetName ?? targetedName} resolved`}
              </p>
            </div>
          </div>

          {stage !== 'SUSPENSE' && (
            <button
              type="button"
              onClick={onClose}
              className="sb-snatch-close-btn"
              aria-label="Close Snatch overlay"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </header>

        {/* STAGE 1: OPPONENT SELECTION */}
        {stage === 'SELECT' && (
          <>
            <section className="sb-snatch-body" aria-label="Select an opponent">
              <div
                className="sb-snatch-opponents-grid"
                role="radiogroup"
                aria-label="Opponents"
              >
                {opponents.map((opp) => {
                  const isSelected = selectedSeatIndex === opp.seatIndex;
                  return (
                    <button
                      key={opp.seatIndex}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setSelectedSeatIndex(opp.seatIndex)}
                      className={`sb-snatch-opp-card ${isSelected ? 'is-selected' : ''}`}
                    >
                      <div className="sb-snatch-opp-top">
                        <span className="sb-snatch-opp-avatar" aria-hidden="true">
                          {opp.isBot ? (
                            <Bot className="w-4 h-4" />
                          ) : (
                            <User className="w-4 h-4" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1 text-left">
                          <div className="sb-snatch-opp-name">{opp.displayName}</div>
                          <div className="sb-snatch-opp-meta">
                            <span>{opp.isBot ? 'AI Manager' : 'Manager'}</span>
                            <span aria-hidden="true">·</span>
                            <span>{opp.formationCode || 'XI'}</span>
                          </div>
                        </div>
                        <span className="sb-snatch-opp-radio" aria-hidden="true" />
                      </div>

                      <div className="sb-snatch-opp-foot">
                        <span>
                          {opp.hotPlayerRevealed
                            ? 'Hot Player revealed'
                            : 'Hot Player still hidden'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Squad hidden</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <p className="sb-snatch-rule-note">
                Equal-or-higher tier player exchanged if an eligible Hot teammate is found.
                Active bonus power cards are not consumed. Both successful and failed attempts
                use your only Snatch chance.
              </p>
            </section>

            <footer className="sb-snatch-footer">
              <button
                type="button"
                onClick={onClose}
                className="sb-snatch-cancel-btn"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!selectedOpponent}
                onClick={handleConfirmSnatch}
                className="sb-snatch-confirm-btn"
              >
                <Crosshair className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {selectedOpponent
                    ? `Snatch from ${selectedOpponent.displayName}`
                    : 'Select an Opponent'}
                </span>
              </button>
            </footer>
          </>
        )}

        {/* STAGE 2: SUSPENSEFUL ANIMATION */}
        {stage === 'SUSPENSE' && (
          <section
            className="sb-snatch-body sb-snatch-suspense"
            aria-live="polite"
            aria-busy="true"
          >
            <div className="sb-snatch-radar-stage" aria-hidden="true">
              <div className="sb-snatch-radar-ring sb-snatch-radar-ring--outer" />
              <div className="sb-snatch-radar-ring sb-snatch-radar-ring--inner" />
              <div className="sb-snatch-suspense-card">
                <DeckCardBack
                  variant="HIDDEN"
                  subtitle="SCANNING"
                  footerText="SNATCH"
                  edgeLabel="MYSTERY"
                  stackDepth={false}
                  glow
                />
              </div>
            </div>
            <div className="sb-snatch-suspense-copy">
              <p className="sb-snatch-suspense-title">
                Searching {targetedName}&apos;s squad...
              </p>
              <p className="sb-snatch-suspense-sub">
                Checking for an eligible Hot Player teammate
              </p>
            </div>
          </section>
        )}

        {/* STAGE 3: RESULT REVEAL */}
        {stage === 'RESULT' && resolvedResult && (
          <>
            <section className="sb-snatch-body sb-snatch-result" aria-live="assertive">
              {resolvedResult.success ? (
                <>
                  <div className="sb-snatch-result-banner is-success">
                    <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                    <span>SNATCH SUCCESSFUL — Hot teammate acquired!</span>
                  </div>

                  {resolvedResult.snatchedCard && resolvedResult.givenCard && (
                    <div className="sb-snatch-swap-stage">
                      <div className="sb-snatch-swap-col">
                        <span className="sb-snatch-swap-label is-gain">
                          <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Acquired Hot Teammate</span>
                        </span>
                        <div className="sb-snatch-card-box is-gain">
                          <PlayerTradingCard
                            card={resolvedResult.snatchedCard}
                            pointsOverride={getSinglePlayerCardBasePoints(
                              resolvedResult.snatchedCard,
                              specialCardId
                            )}
                            isTeammate
                            disableInspect
                          />
                        </div>
                        <div className="sb-snatch-swap-meta tabular-nums">
                          <span>
                            {splitCardDisplayName(resolvedResult.snatchedCard.name).mainLine}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {formatRarity(getCardRarityKey(resolvedResult.snatchedCard))}
                          </span>
                        </div>
                      </div>

                      <div className="sb-snatch-swap-arrow" aria-hidden="true">
                        <ArrowLeftRight className="w-5 h-5" />
                      </div>

                      <div className="sb-snatch-swap-col">
                        <span className="sb-snatch-swap-label is-given">
                          <span>Sent to {resolvedResult.targetName}</span>
                        </span>
                        <div className="sb-snatch-card-box">
                          <PlayerTradingCard
                            card={resolvedResult.givenCard}
                            pointsOverride={getSinglePlayerCardBasePoints(
                              resolvedResult.givenCard,
                              specialCardId
                            )}
                            disableInspect
                          />
                        </div>
                        <div className="sb-snatch-swap-meta tabular-nums">
                          <span>
                            {splitCardDisplayName(resolvedResult.givenCard.name).mainLine}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {formatRarity(getCardRarityKey(resolvedResult.givenCard))}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  <p className="sb-snatch-result-note">
                    Squad points, chemistry, power card conditions, and victory eligibility
                    have been recalculated. Your bonus power cards remain intact.
                  </p>
                </>
              ) : (
                <>
                  <div className="sb-snatch-result-banner is-failed">
                    <ShieldAlert className="w-5 h-5 shrink-0" aria-hidden="true" />
                    <span>SNATCH FAILED — No eligible Hot teammate found!</span>
                  </div>

                  <p className="sb-snatch-result-note">
                    {resolvedResult.targetName} had no eligible Hot Player teammate available
                    for exchange. Your once-per-match Snatch attempt has been consumed, and your
                    active power cards remain intact.
                  </p>
                </>
              )}
            </section>

            <footer className="sb-snatch-footer sb-snatch-footer--end">
              <button
                type="button"
                onClick={onClose}
                className="sb-snatch-confirm-btn"
              >
                Continue Match
              </button>
            </footer>
          </>
        )}
      </div>
    </div>
  );

  return portalTarget ? createPortal(content, portalTarget) : content;
};
