import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Eye,
  Flame,
  Layers,
  Shield,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { PlayerCard } from '../data/gddData';
import {
  getCardRarityKey,
  getSinglePlayerCardBasePoints,
  isSpecialPlayerTeammate,
} from '../data/playerMetadata';
import type {
  MysteryDraftSnapshot,
  MysteryShieldSnapshot,
  RoomSeatInfo,
} from '../types/multiplayer';
import { useIsCricket, usePositionLabel } from './MatchSport';
import { ClueFace, clueText } from './MysteryDeckPicker';
import { PlayerTradingCard, splitCardDisplayName } from './PlayerTradingCard';
import { Button, Modal } from './ui';

interface MysteryDraftCompactPanelProps {
  draft: MysteryDraftSnapshot;
  mySeatIndex: number;
  busy: boolean;
  canOpenHotPlayerPick?: boolean;
  onOpenHotPlayerPick?: () => void;
  hotPlayerPickReady?: boolean;
  onReopenHotPlayerPicker?: () => void;
  onOpenDraft: () => void;
  onStartNextDraft: () => void;
}

/** Compact launcher shown in the right sidebar in place of the old Mystery Deck. */
export const MysteryDraftCompactPanel: React.FC<MysteryDraftCompactPanelProps> = ({
  draft,
  mySeatIndex,
  busy,
  canOpenHotPlayerPick = false,
  onOpenHotPlayerPick,
  hotPlayerPickReady = false,
  onReopenHotPlayerPicker,
  onOpenDraft,
  onStartNextDraft,
}) => {
  const me = draft.seatProgress.find((s) => s.seatIndex === mySeatIndex);
  const myPicked = me?.pickedCount ?? 0;
  const myHandCount = draft.myHand.length;
  const [countdownSec, setCountdownSec] = useState<number | null>(() =>
    draft.msLeft !== null ? Math.ceil(draft.msLeft / 1000) : null
  );

  useEffect(() => {
    if (draft.phase !== 'BETWEEN_ROUNDS' || draft.msLeft === null) {
      setCountdownSec(null);
      return;
    }
    const endAt = Date.now() + draft.msLeft;
    setCountdownSec(Math.max(0, Math.ceil(draft.msLeft / 1000)));
    const id = window.setInterval(() => {
      setCountdownSec(Math.max(0, Math.ceil((endAt - Date.now()) / 1000)));
    }, 250);
    return () => window.clearInterval(id);
  }, [draft.draftId, draft.phase, draft.msLeft]);

  if (hotPlayerPickReady && onReopenHotPlayerPicker) {
    return (
      <div className="sb-mystery-ready w-full h-full flex flex-col items-center justify-center gap-2 rounded-xl px-3 py-3 text-center">
        <Sparkles className="w-5 h-5 text-amber-300" aria-hidden="true" />
        <span className="font-display font-black uppercase tracking-wide text-amber-200 text-[clamp(11px,calc(0.95*var(--vw)),14px)] leading-tight">
          Hot Player unlocked
        </span>
        <Button variant="gold" size="sm" onClick={onReopenHotPlayerPicker}>
          Pick Hot Player
        </Button>
      </div>
    );
  }

  const pickBanner =
    canOpenHotPlayerPick && onOpenHotPlayerPick ? (
      <button
        type="button"
        onClick={onOpenHotPlayerPick}
        className="w-full shrink-0 flex items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-gradient-to-b from-[#ffe066] via-[#facc15] to-[#eab308] text-[#1f1200] font-display font-black uppercase tracking-wide text-[clamp(10px,calc(0.82*var(--vw)),12px)] py-1.5 px-2.5 shadow-[0_0_16px_rgba(250,204,21,0.45)] hover:brightness-105 cursor-pointer transition-all"
      >
        <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Pick the Hot Player</span>
      </button>
    ) : null;

  const isPicking = draft.phase === 'PICKING';
  const isResolving = draft.phase === 'RESOLVING';
  const needsAction =
    (isPicking && myPicked < draft.maxPicks) || (isResolving && myHandCount > 0);

  return (
    <div className="w-full h-full flex flex-col items-center justify-between gap-2 px-1 py-1 text-center min-h-0">
      {pickBanner}
      <div className="flex flex-col items-center justify-center flex-1 gap-1.5 min-h-0 w-full">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/50 bg-[#051438]/90 px-2.5 py-0.5 text-[clamp(10px,calc(0.8*var(--vw)),12px)] font-mono font-extrabold uppercase tracking-wide text-sky-200">
          <Layers className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
          <span>
            Round {draft.roundNumber} ·{' '}
            {isPicking ? `${myPicked}/${draft.maxPicks} Picked` : isResolving ? `${myHandCount} Left` : 'Ready'}
          </span>
        </div>

        <p className="text-[clamp(10px,calc(0.82*var(--vw)),12px)] font-semibold text-sky-100/90 leading-snug px-1">
          {isPicking
            ? myPicked < draft.maxPicks
              ? `Reflex draft live — grab ${draft.maxPicks - myPicked} more clued card${draft.maxPicks - myPicked === 1 ? '' : 's'}.`
              : `All ${draft.maxPicks} cards grabbed. Waiting for rivals...`
            : isResolving
            ? myHandCount > 0
              ? 'Place each drafted card into your XI or discard it for the game.'
              : `All ${draft.maxPicks} cards resolved. Waiting for rivals...`
            : countdownSec !== null && countdownSec > 0
            ? `Next Mystery Draft in ${countdownSec}s — use abilities or start now.`
            : 'Start the next Mystery Draft round.'}
        </p>

        <div className="flex items-center justify-center gap-1.5 flex-wrap">
          {draft.seatProgress.map((sp) => {
            const label = isPicking
              ? `${sp.pickedCount}/${sp.maxPicks}`
              : isResolving
              ? `${sp.handRemaining}`
              : '✓';
            const done =
              (isPicking && sp.pickedCount >= sp.maxPicks) ||
              (isResolving && sp.handRemaining === 0) ||
              draft.phase === 'BETWEEN_ROUNDS';
            return (
              <span
                key={sp.seatIndex}
                className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-extrabold border ${
                  sp.seatIndex === mySeatIndex
                    ? 'border-amber-300/80 bg-amber-400/15 text-amber-200'
                    : done
                    ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                    : 'border-sky-400/35 bg-slate-900/70 text-sky-200'
                }`}
              >
                {sp.seatIndex === mySeatIndex ? 'YOU' : `P${sp.seatIndex + 1}`} {label}
              </span>
            );
          })}
        </div>
      </div>

      {draft.phase === 'BETWEEN_ROUNDS' ? (
        <Button
          variant="gold"
          size="sm"
          className="w-full"
          disabled={busy}
          onClick={onStartNextDraft}
          leftIcon={<Flame className="w-3.5 h-3.5" />}
        >
          {countdownSec !== null && countdownSec > 0
            ? `Start Next Draft (${countdownSec}s)`
            : 'Start Next Draft'}
        </Button>
      ) : (
        <Button
          variant={needsAction ? 'gold' : 'secondary'}
          size="sm"
          className="w-full"
          disabled={busy}
          onClick={onOpenDraft}
          leftIcon={<Layers className="w-3.5 h-3.5" />}
        >
          {isPicking
            ? needsAction
              ? `Open Draft (${myPicked}/${draft.maxPicks})`
              : 'View Draft Board'
            : needsAction
            ? `Use / Discard (${myHandCount})`
            : 'View Draft Hand'}
        </Button>
      )}
    </div>
  );
};

interface MysteryDraftModalProps {
  draft: MysteryDraftSnapshot;
  seats: RoomSeatInfo[];
  mySeatIndex: number;
  myPitchSlots: Record<string, PlayerCard | null>;
  myShield: MysteryShieldSnapshot | null;
  specialCard: PlayerCard | null;
  serverError: string | null;
  onViewSquad: () => void;
  onPickCard: (draftId: string, slotIndex: number) => void;
  onPlaceCard: (draftId: string, athleteId: string, slotKey: string) => void;
  onDiscardCard: (draftId: string, athleteId: string) => void;
}

const shortName = (name: string) => splitCardDisplayName(name).mainLine;

/** Full-arena Mystery Draft modal: reflex-pick 2 clued cards, then add each to your XI or permanently discard. */
export const MysteryDraftModal: React.FC<MysteryDraftModalProps> = ({
  draft,
  seats,
  mySeatIndex,
  myPitchSlots,
  myShield,
  specialCard,
  serverError,
  onViewSquad,
  onPickCard,
  onPlaceCard,
  onDiscardCard,
}) => {
  const cricket = useIsCricket();
  const positionLabel = usePositionLabel();
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [busySlot, setBusySlot] = useState<number | null>(null);

  useEffect(() => {
    setBusySlot(null);
  }, [draft.board]);

  useEffect(() => {
    if (selectedCardId && !draft.myHand.some((c) => c.athleteId === selectedCardId)) {
      setSelectedCardId(null);
    }
  }, [draft.myHand, selectedCardId]);

  const seatName = (idx: number) =>
    idx === mySeatIndex
      ? 'You'
      : seats.find((s) => s.seatIndex === idx)?.displayName ?? `P${idx + 1}`;

  const myProgress = draft.seatProgress.find((s) => s.seatIndex === mySeatIndex);
  const myPicked = myProgress?.pickedCount ?? 0;
  const canPickMore = draft.phase === 'PICKING' && myPicked < draft.maxPicks;

  const selectedCard =
    draft.phase === 'RESOLVING'
      ? draft.myHand.find((c) => c.athleteId === selectedCardId) ?? null
      : null;

  const matchingSlots = selectedCard
    ? Object.entries(myPitchSlots)
        .filter(([slotKey]) => slotKey.startsWith(`${selectedCard.position}-`))
        .sort(([a], [b]) => a.localeCompare(b))
    : [];

  return (
    <Modal
      ariaLabel={`Mystery Draft Round ${draft.roundNumber}`}
      size="xl"
      zLayer="overlay"
      title={
        draft.phase === 'PICKING'
          ? `Mystery Draft · Round ${draft.roundNumber}`
          : `Your ${draft.maxPicks} Drafted Cards`
      }
      closeOnBackdrop={false}
      closeOnEscape={false}
      headerRight={
        <Button
          variant="secondary"
          size="sm"
          leftIcon={<Eye className="w-4 h-4" />}
          onClick={onViewSquad}
        >
          View Squad
        </Button>
      }
      panelClassName="border-[#3B82F6]/65 bg-gradient-to-b from-[#071844] via-[#04102E] to-[#020A20]"
      bodyClassName="p-3 sm:p-5 max-h-[80vh] overflow-y-auto"
    >
      {/* Manager progress bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <p className="text-xs sm:text-sm font-semibold text-sky-100/90">
          {draft.phase === 'PICKING'
            ? canPickMore
              ? `Reflex draft: grab ${draft.maxPicks - myPicked} more card${draft.maxPicks - myPicked === 1 ? '' : 's'} by clue before rivals claim them.`
              : `You locked all ${draft.maxPicks} picks! Waiting for rivals to finish...`
            : draft.myHand.length > 0
            ? 'Add each card to a matching slot in your XI, or discard it permanently for the game.'
            : 'All drafted cards resolved! Waiting for rivals...'}
        </p>
        <div className="flex items-center gap-1.5 flex-wrap">
          {draft.seatProgress.map((sp) => {
            const isMe = sp.seatIndex === mySeatIndex;
            const done =
              draft.phase === 'PICKING'
                ? sp.pickedCount >= sp.maxPicks
                : sp.handRemaining === 0;
            return (
              <span
                key={sp.seatIndex}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-mono font-extrabold ${
                  isMe
                    ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                    : done
                    ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                    : 'border-sky-400/40 bg-sky-950/60 text-sky-200'
                }`}
              >
                {done && <Check className="w-3 h-3" aria-hidden="true" />}
                <span>
                  {seatName(sp.seatIndex)}{' '}
                  {draft.phase === 'PICKING'
                    ? `${sp.pickedCount}/${sp.maxPicks}`
                    : `${sp.handRemaining} left`}
                </span>
              </span>
            );
          })}
        </div>
      </div>

      {serverError && (
        <div
          role="alert"
          className="mb-3 rounded-lg border border-rose-400/70 bg-rose-500/15 px-3 py-2 text-xs sm:text-sm font-bold text-rose-100"
        >
          {serverError}
        </div>
      )}

      {/* PHASE 1: REFLEX PICK BOARD */}
      {draft.phase === 'PICKING' && (
        <div
          className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2 sm:gap-3"
          role="group"
          aria-label="Mystery Draft clue cards"
        >
          {draft.board.map((slot) => {
            const claimed = slot.claimedBySeatIndex !== null;
            const claimedByMe = slot.claimedBySeatIndex === mySeatIndex;
            const disabled = claimed || !canPickMore || busySlot === slot.slotIndex;
            return (
              <button
                key={`${draft.draftId}-${slot.slotIndex}`}
                type="button"
                disabled={disabled}
                onClick={() => {
                  if (disabled) return;
                  setBusySlot(slot.slotIndex);
                  onPickCard(draft.draftId, slot.slotIndex);
                }}
                aria-label={
                  claimed
                    ? `Card ${slot.slotIndex + 1} claimed by ${slot.claimedByName}`
                    : `Draft card ${slot.slotIndex + 1}, ${slot.clue.clueLabel}: ${clueText(slot.clue, cricket)}`
                }
                className={`sb-mystery-card sb-mystery-card--draft relative aspect-[5/7] w-full flex flex-col items-center justify-center rounded-xl transition-all duration-150 ${
                  claimedByMe
                    ? 'border-2 border-amber-300 bg-amber-500/20 opacity-90 cursor-default shadow-[0_0_16px_rgba(250,204,21,0.35)]'
                    : claimed
                    ? 'is-locked opacity-40 cursor-not-allowed'
                    : canPickMore
                    ? 'is-pickable cursor-pointer hover:scale-[1.04] active:scale-95'
                    : 'is-locked opacity-60 cursor-not-allowed'
                }`}
              >
                <ClueFace clue={slot.clue} />
                {claimed && (
                  <span
                    className={`absolute bottom-1.5 inset-x-1 rounded-md px-1 py-0.5 text-[9px] sm:text-[10px] font-display font-black uppercase tracking-wide truncate ${
                      claimedByMe
                        ? 'bg-amber-300 text-[#1f1200]'
                        : 'bg-slate-950/90 text-rose-200 border border-rose-400/50'
                    }`}
                  >
                    {claimedByMe ? 'PICKED ✓' : slot.claimedByName ?? 'TAKEN'}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* PHASE 2: REVEALED 4 DRAFTED CARDS (ADD TO XI OR DISCARD FOR THE GAME) */}
      {draft.phase === 'RESOLVING' && (
        <div className="space-y-4">
          {draft.myHand.length === 0 ? (
            <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 py-10 px-4 text-center">
              <Check className="w-8 h-8 mx-auto text-emerald-300 mb-2" aria-hidden="true" />
              <p className="font-display font-black uppercase tracking-wide text-emerald-200 text-lg">
                All Done
              </p>
              <p className="text-xs sm:text-sm text-sky-100/80 mt-1">
                Waiting for the other managers to finish resolving their drafted cards.
              </p>
            </div>
          ) : selectedCard ? (
            <div className="rounded-xl border border-sky-400/50 bg-[#041232]/90 p-3 sm:p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <ArrowLeftRight className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                  <span className="font-display font-black uppercase tracking-wide text-white text-sm sm:text-base truncate">
                    Swap {selectedCard.name} ({positionLabel(selectedCard.position)})
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<X className="w-4 h-4" />}
                  onClick={() => setSelectedCardId(null)}
                >
                  Back
                </Button>
              </div>
              <p className="text-xs text-rose-200/90 font-semibold">
                The replaced player from your XI will be permanently discarded for the game.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                {matchingSlots.map(([slotKey, existing]) => {
                  const isShielded = Boolean(
                    myShield?.active && myShield.shieldedSlotKey === slotKey
                  );
                  const incomingPts = getSinglePlayerCardBasePoints(
                    selectedCard,
                    specialCard?.athleteId
                  );
                  const existingPts = existing
                    ? getSinglePlayerCardBasePoints(existing, specialCard?.athleteId)
                    : 0;
                  const diff = incomingPts - existingPts;
                  const existingIsTm = existing
                    ? isSpecialPlayerTeammate(existing, specialCard)
                    : false;
                  return (
                    <button
                      key={slotKey}
                      type="button"
                      onClick={() => {
                        onPlaceCard(draft.draftId, selectedCard.athleteId, slotKey);
                        setSelectedCardId(null);
                      }}
                      className="group flex flex-col gap-1.5 rounded-xl border border-sky-400/40 bg-[#071844]/85 p-2 hover:border-amber-300 hover:bg-[#0b2669] transition-all cursor-pointer text-left"
                    >
                      <div className="w-full">
                        {existing ? (
                          <PlayerTradingCard
                            card={existing}
                            isTeammate={existingIsTm}
                            disableInspect
                          />
                        ) : (
                          <div className="aspect-[5/7] rounded-lg border border-dashed border-sky-400/60 flex items-center justify-center font-display text-xs text-sky-200">
                            EMPTY
                          </div>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-1 text-[11px] font-mono font-extrabold">
                        <span className="truncate text-white">
                          {existing ? shortName(existing.name) : positionLabel(selectedCard.position)}
                        </span>
                        <span
                          className={
                            diff > 0
                              ? 'text-emerald-300'
                              : diff < 0
                              ? 'text-rose-300'
                              : 'text-sky-200'
                          }
                        >
                          {diff > 0 ? `+${diff}` : diff} PTS
                        </span>
                      </div>
                      {isShielded && (
                        <span className="inline-flex items-center justify-center gap-1 rounded-md bg-cyan-500/20 border border-cyan-300/60 px-1.5 py-0.5 text-[10px] font-extrabold text-cyan-200 uppercase">
                          <Shield className="w-3 h-3" aria-hidden="true" />
                          Shield Lost
                        </span>
                      )}
                      {existing && !isShielded && (
                        <span className="text-[10px] font-semibold uppercase text-sky-300/80">
                          {getCardRarityKey(existing)} · Replace
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 max-w-xl mx-auto gap-3 sm:gap-4">
              {draft.myHand.map((card) => {
                const isTm = isSpecialPlayerTeammate(card, specialCard);
                return (
                  <div
                    key={card.athleteId}
                    className="flex flex-col gap-2 rounded-xl border border-sky-400/45 bg-[#051438]/90 p-2 sm:p-2.5"
                  >
                    <div className="w-full">
                      <PlayerTradingCard
                        card={card}
                        isTeammate={isTm}
                        pointsOverride={getSinglePlayerCardBasePoints(card, specialCard?.athleteId)}
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-1.5">
                      <Button
                        variant="gold"
                        size="sm"
                        className="w-full"
                        leftIcon={<ArrowLeftRight className="w-3.5 h-3.5" />}
                        onClick={() => setSelectedCardId(card.athleteId)}
                      >
                        Add to XI
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        className="w-full"
                        leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                        onClick={() => onDiscardCard(draft.draftId, card.athleteId)}
                      >
                        Discard
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
};
