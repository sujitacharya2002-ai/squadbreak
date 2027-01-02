import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeftRight,
  Check,
  Eye,
  Hourglass,
  Shield,
  Sparkles,
  Timer,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { DRAFT_PICKS_PER_PLAYER, DRAFT_TIMES } from '../config/draftConfig';
import { QUEST_EXACT_GOLD_TO_REVEAL, type QuestObjectiveSnapshot } from '../config/questObjectives';
import { canEnterSquad, fitsOverseasLimit } from '../data/cricketMatch';
import type { PlayerCard, Position } from '../data/gddData';
import {
  getCardRarityKey,
  getHotTeammateGroupKey,
  getHotTeammateGroupNoun,
  getSinglePlayerCardBasePoints,
  isSpecialPlayerTeammate,
  normalizeClubName,
  normalizeNationalityKey,
  type CardRarityKey,
} from '../data/playerMetadata';
import type {
  MysteryClueKind,
  MysteryCardClueSnapshot,
  MysteryDraftSnapshot,
  MysteryShieldSnapshot,
  RoomSeatInfo,
} from '../types/multiplayer';
import '../draft.css';
import { CountryFlag } from './CountryFlag';
import { useGameCanvasPortalTarget } from './GameViewport';
import { useIsCricket, usePositionLabel } from './MatchSport';
import { ClueCornerBrackets, clueText, expandPositionClue } from './MysteryDeckPicker';
import { PlayerTradingCard, splitCardDisplayName } from './PlayerTradingCard';
import { Button, Modal } from './ui';

/** Seconds until the phase ends, counted here between two messages from the server. */
function useClockLeft({ msLeft, isPaused }: MysteryDraftSnapshot): {
  seconds: number | null;
  ms: number | null;
} {
  const [ms, setMs] = useState<number | null>(msLeft);
  useEffect(() => {
    if (msLeft === null) {
      setMs(null);
      return;
    }
    const endsAt = Date.now() + msLeft;
    const update = () => setMs(Math.max(0, endsAt - Date.now()));
    update();
    if (isPaused) return;
    const timer = window.setInterval(update, 120);
    return () => window.clearInterval(timer);
  }, [msLeft, isPaused]);
  return { seconds: ms === null ? null : Math.ceil(ms / 1000), ms };
}

function useSecondsLeft(draft: MysteryDraftSnapshot): number | null {
  return useClockLeft(draft).seconds;
}

/** The biggest card size at which `count` cards fit inside the element, without scrolling. */
function useCardFit(count: number, extraHeight: number, gap: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ columns: count, width: 0 });
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box || count === 0) return;
    const measure = () => {
      let best = { columns: count, width: 0 };
      for (let columns = 1; columns <= count; columns++) {
        const rows = Math.ceil(count / columns);
        const byWidth = (box.clientWidth - gap * (columns - 1)) / columns;
        const byHeight = (((box.clientHeight - gap * (rows - 1)) / rows - extraHeight) * 5) / 7;
        const width = Math.floor(Math.min(byWidth, byHeight, 230));
        if (width > best.width) best = { columns, width };
      }
      setFit((old) => (old.columns === best.columns && old.width === best.width ? old : best));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, [count, extraHeight, gap]);
  return { ref, fit };
}

/** One page of cards, all visible at once (used for resolving hand/swaps). */
const CardBoard: React.FC<{
  count: number;
  extraHeight?: number;
  label: string;
  children: React.ReactNode;
}> = ({ count, extraHeight = 0, label, children }) => {
  const isPhone = document.documentElement.dataset.screen !== 'wide';
  const gap = isPhone ? 7 : 14;
  const { ref, fit } = useCardFit(count, extraHeight, gap);
  return (
    <div ref={ref} className="drf-board">
      <div
        role="group"
        aria-label={label}
        className="drf-cards"
        style={
          {
            '--card': `${fit.width}px`,
            gap,
            gridTemplateColumns: `repeat(${fit.columns}, ${fit.width}px)`,
            visibility: fit.width > 0 ? undefined : 'hidden',
          } as React.CSSProperties
        }
      >
        {children}
      </div>
    </div>
  );
};

/** Who we wait for, in words. */
function waitingText(draft: MysteryDraftSnapshot, seats: RoomSeatInfo[]): string {
  const names = draft.seatProgress
    .filter((s) =>
      draft.phase === 'READY'
        ? !s.isReady
        : draft.phase === 'PICKING'
        ? s.pickedCount < s.maxPicks
        : s.handRemaining > 0
    )
    .map((s) => seats.find((seat) => seat.seatIndex === s.seatIndex)?.displayName ?? 'a rival');
  if (names.length === 0) return 'Starting now';
  return names.length > 2 ? `Waiting for ${names.length} managers` : `Waiting for ${names.join(' and ')}`;
}

const RARITY_LETTER: Record<CardRarityKey, string> = {
  LEGEND: 'L',
  ELITE: 'E',
  GOLD: 'G',
  SILVER: 'S',
  BRONZE: 'B',
};

const SLOT_LINE_ORDER: Record<string, number> = {
  ATK: 0,
  MID: 1,
  DEF: 2,
  GK: 3,
};

const CLUE_FILTER_LABELS: Record<MysteryClueKind, string> = {
  CLUB: 'Club',
  NATION: 'Nation',
  TIER: 'Tier',
  POSITION: 'Pos',
  CONTINENT: 'Cont',
};

const CLUE_FILTER_ORDER: MysteryClueKind[] = ['CLUB', 'NATION', 'TIER', 'POSITION', 'CONTINENT'];

const POSITION_LINE_LOOKUP: Record<string, Position> = {
  GK: 'GK',
  DEF: 'DEF',
  CB: 'DEF',
  LB: 'DEF',
  RB: 'DEF',
  LWB: 'DEF',
  RWB: 'DEF',
  MID: 'MID',
  CDM: 'MID',
  CM: 'MID',
  CAM: 'MID',
  LM: 'MID',
  RM: 'MID',
  ATK: 'ATK',
  ST: 'ATK',
  CF: 'ATK',
  LW: 'ATK',
  RW: 'ATK',
};

function getCluePositionLine(value: string): Position | null {
  return POSITION_LINE_LOOKUP[value.trim().toUpperCase()] ?? null;
}

function getClueTierKey(value: string): CardRarityKey | null {
  const upper = value.trim().toUpperCase();
  if (upper === 'LEGEND' || upper === 'ELITE' || upper === 'GOLD' || upper === 'SILVER' || upper === 'BRONZE') {
    return upper;
  }
  return null;
}

function isClueHotMatch(
  clue: MysteryCardClueSnapshot,
  specialCard: PlayerCard | null,
  hotPlayerRevealed: boolean
): boolean {
  if (!hotPlayerRevealed || !specialCard) return false;
  const noun = getHotTeammateGroupNoun(specialCard);
  const groupKey = getHotTeammateGroupKey(specialCard);
  if (!groupKey) return false;
  if (noun === 'country') {
    return clue.clueKind === 'NATION' && normalizeNationalityKey(clue.clueValue) === groupKey;
  }
  return clue.clueKind === 'CLUB' && normalizeClubName(clue.clueValue) === groupKey;
}

function getPoolColumns(count: number, isPortrait: boolean): number {
  if (isPortrait) return count <= 4 ? 2 : 3;
  if (count <= 3) return Math.max(1, count);
  if (count === 4) return 2;
  if (count <= 6) return 3;
  if (count <= 8) return 4;
  if (count === 9) return 3;
  if (count <= 12) return 4;
  if (count <= 15) return 5;
  return 6;
}

function formatObjectiveShort(objective: QuestObjectiveSnapshot | null | undefined): {
  header: string;
  footer: string;
  met: boolean;
} {
  if (!objective) return { header: '', footer: '', met: false };
  const upperName = objective.name.toUpperCase();
  if (objective.id === 'HIGH_RATE') {
    const ratio = `${objective.primaryCurrent}/${objective.primaryTarget}`;
    return { header: `${ratio} PTS`, footer: `${upperName} ${ratio}`, met: objective.primaryMet };
  }
  if (objective.id === 'HOT_POT') {
    const ratio = `${objective.hotTeammatesCount}/${objective.hotTeammatesRequired}`;
    return { header: `${ratio} TM`, footer: `${upperName} ${ratio}`, met: objective.teammatesMet };
  }
  const ratio = `${objective.primaryCurrent}/${objective.primaryTarget}`;
  return { header: ratio, footer: `${upperName} ${ratio}`, met: objective.primaryMet };
}

interface MysteryDraftPanelProps {
  draft: MysteryDraftSnapshot;
  seats: RoomSeatInfo[];
  mySeatIndex: number;
  busy: boolean;
  canOpenHotPlayerPick: boolean;
  onOpenHotPlayerPick: () => void;
  hotPlayerPickReady: boolean;
  onReopenHotPlayerPicker: () => void;
  onOpenDraft: () => void;
  onReady: () => void;
}

/** The draft in the side panel: get ready for the next one, or go back to the draft page. */
export const MysteryDraftPanel: React.FC<MysteryDraftPanelProps> = ({
  draft,
  seats,
  mySeatIndex,
  busy,
  canOpenHotPlayerPick,
  onOpenHotPlayerPick,
  hotPlayerPickReady,
  onReopenHotPlayerPicker,
  onOpenDraft,
  onReady,
}) => {
  const seconds = useSecondsLeft(draft);
  const me = draft.seatProgress.find((s) => s.seatIndex === mySeatIndex);

  if (hotPlayerPickReady || canOpenHotPlayerPick) {
    return (
      <div className="drf-panel">
        <Sparkles className="drf-panel-icon" aria-hidden="true" />
        <p>You found 5 Gold players</p>
        <button
          type="button"
          className="drf-main-btn is-live"
          onClick={hotPlayerPickReady ? onReopenHotPlayerPicker : onOpenHotPlayerPick}
        >
          Pick the Hot Player
        </button>
      </div>
    );
  }

  const clock = seconds === null ? '' : ` · ${seconds}s`;
  if (draft.phase === 'RESOLVING') {
    const myTurn = draft.myHand.length > 0;
    return (
      <div className="drf-panel">
        <strong>Draft {draft.roundNumber}{clock}</strong>
        <p>
          {myTurn
            ? `Click a drafted card below to swap on your pitch (${draft.myHand.length} left).`
            : `${waitingText(draft, seats)} · Use your abilities now`}
        </p>
      </div>
    );
  }
  if (draft.phase !== 'READY') {
    const myTurn = (me?.pickedCount ?? 0) < draft.maxPicks;
    return (
      <div className="drf-panel">
        <strong>Draft {draft.roundNumber}</strong>
        <p>{myTurn ? 'The draft is open' : `${waitingText(draft, seats)}${clock}`}</p>
        <button type="button" className={`drf-main-btn ${myTurn ? 'is-live' : ''}`} onClick={onOpenDraft}>
          Back to draft{clock}
        </button>
      </div>
    );
  }

  return (
    <div className="drf-panel">
      <strong>Draft {draft.roundNumber + 1}</strong>
      <p>
        {me?.isReady
          ? `${waitingText(draft, seats)}${clock}`
          : seconds !== null
          ? `Rivals are ready. Starts in ${seconds}s`
          : draft.roundNumber === 0
          ? 'Check your squad, then press Ready to start'
          : 'Use your abilities and power cards first'}
      </p>
      <button
        type="button"
        className={`drf-main-btn ${me?.isReady ? '' : 'is-live'}`}
        disabled={busy || me?.isReady}
        onClick={onReady}
      >
        {me?.isReady ? (
          <>
            <Check aria-hidden="true" /> Ready
          </>
        ) : (
          'Ready to draft'
        )}
      </button>
    </div>
  );
};

/** Asked once, before the first draft. Later rounds use the button in the side panel. */
export const DraftReadyPrompt: React.FC<{ onReady: () => void; onViewSquad: () => void }> = ({
  onReady,
  onViewSquad,
}) => (
  <Modal
    ariaLabel="Ready to draft?"
    size="sm"
    zLayer="overlay"
    title="Ready to draft?"
    closeOnBackdrop={false}
    onClose={onViewSquad}
    panelClassName="drf-ask"
    footer={
      <div className="flex justify-end gap-3">
        <Button variant="secondary" size="md" leftIcon={<Eye />} onClick={onViewSquad}>
          See squad
        </Button>
        <Button variant="gold" size="md" onClick={onReady}>
          Ready
        </Button>
      </div>
    }
  >
    <ol className="drf-steps">
      <li>
        <b>{DRAFT_TIMES.clues}s</b> Look at the clues
      </li>
      <li>
        <b>{DRAFT_TIMES.pick}s</b> Pick {DRAFT_PICKS_PER_PLAYER} players before your rivals do
      </li>
      <li>
        <b>{DRAFT_TIMES.resolve}s</b> Add them to your squad or discard them
      </li>
    </ol>
  </Modal>
);

interface MysteryDraftPageProps {
  draft: MysteryDraftSnapshot;
  seats: RoomSeatInfo[];
  mySeatIndex: number;
  myPitchSlots: Record<string, PlayerCard | null>;
  myShield: MysteryShieldSnapshot | null;
  specialCard: PlayerCard | null;
  league?: string;
  squadPoints?: number;
  questObjective?: QuestObjectiveSnapshot | null;
  hotPlayerRevealed?: boolean;
  /** What to look for, in a few words. */
  goal: string;
  image: string;
  serverError: string | null;
  onViewSquad: () => void;
  onPickCard: (draftId: string, slotIndex: number) => void;
  onPlaceCard: (draftId: string, athleteId: string, slotKey: string) => void;
  onDiscardCard: (draftId: string, athleteId: string) => void;
}

/** The draft page: left YOUR SQUAD overview, right collectible MYSTERY DRAFT cards + YOUR PICKS strip. */
export const MysteryDraftPage: React.FC<MysteryDraftPageProps> = ({
  draft,
  seats,
  mySeatIndex,
  myPitchSlots,
  myShield,
  specialCard,
  league,
  squadPoints,
  questObjective,
  hotPlayerRevealed = Boolean(specialCard),
  goal,
  image,
  serverError,
  onViewSquad,
  onPickCard,
  onPlaceCard,
  onDiscardCard,
}) => {
  const cricket = useIsCricket();
  const positionLabel = usePositionLabel();
  const portalTarget = useGameCanvasPortalTarget();
  const { seconds, ms } = useClockLeft(draft);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sentSlot, setSentSlot] = useState<number | null>(null);
  const [activeFilter, setActiveFilter] = useState<'ALL' | MysteryClueKind>('ALL');
  const [hoveredClue, setHoveredClue] = useState<MysteryCardClueSnapshot | null>(null);
  const [focusedSquadSlot, setFocusedSquadSlot] = useState<string | null>(null);
  const [previewPickIndex, setPreviewPickIndex] = useState<number | null>(null);
  const [activityCue, setActivityCue] = useState<{ text: string; isMine: boolean } | null>(null);
  const prevBoardRef = useRef<Map<number, number | null>>(new Map());
  const prevHandLenRef = useRef<number>(draft.myHand.length);
  const prevDraftIdRef = useRef<string>(draft.draftId);

  // Clear local UI state on new draft pool
  useEffect(() => {
    if (prevDraftIdRef.current !== draft.draftId) {
      prevDraftIdRef.current = draft.draftId;
      prevBoardRef.current = new Map();
      prevHandLenRef.current = draft.myHand.length;
      setActiveFilter('ALL');
      setHoveredClue(null);
      setFocusedSquadSlot(null);
      setPreviewPickIndex(null);
      setActivityCue(null);
    }
  }, [draft.draftId, draft.myHand.length]);

  // Clear pending tap response once board or error updates
  useEffect(() => setSentSlot(null), [draft.board, serverError]);

  // Detect live claims for the transient activity cue
  useEffect(() => {
    const prev = prevBoardRef.current;
    let nextCue: { text: string; isMine: boolean } | null = null;
    if (prev.size > 0) {
      for (const slot of draft.board) {
        const oldClaim = prev.get(slot.slotIndex) ?? null;
        if (oldClaim === null && slot.claimedBySeatIndex !== null) {
          const isMine = slot.claimedBySeatIndex === mySeatIndex;
          const newestCard =
            isMine && draft.myHand.length > prevHandLenRef.current
              ? draft.myHand[draft.myHand.length - 1]
              : null;
          nextCue = isMine
            ? {
                text: newestCard
                  ? `Drafted ${splitCardDisplayName(newestCard.name).mainLine} (${newestCard.fc27Position || newestCard.position})`
                  : `Claimed ${clueText(slot.clue, cricket, true)}`,
                isMine: true,
              }
            : {
                text: `${slot.claimedByName ?? 'Rival'} claimed ${clueText(slot.clue, cricket, true)}`,
                isMine: false,
              };
        }
      }
    }
    prevBoardRef.current = new Map(draft.board.map((s) => [s.slotIndex, s.claimedBySeatIndex]));
    prevHandLenRef.current = draft.myHand.length;
    if (nextCue) {
      setActivityCue(nextCue);
      const timer = window.setTimeout(() => setActivityCue(null), 2600);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [draft.board, draft.myHand, mySeatIndex, cricket]);

  // Allow Escape to clear filters/focus quickly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveFilter('ALL');
        setFocusedSquadSlot(null);
        setPreviewPickIndex(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const me = draft.seatProgress.find((s) => s.seatIndex === mySeatIndex);
  const pickedCount = me?.pickedCount ?? 0;
  const picksLeft = draft.maxPicks - pickedCount;
  const isResolving = draft.phase === 'RESOLVING';
  const canPick = draft.phase === 'PICKING' && picksLeft > 0;
  const selected = isResolving ? draft.myHand.find((c) => c.athleteId === selectedId) ?? null : null;
  const points = (card: PlayerCard) => getSinglePlayerCardBasePoints(card, specialCard?.athleteId);

  const places = selected
    ? Object.entries(myPitchSlots)
        .filter(
          ([slotKey, current]) =>
            slotKey.startsWith(`${selected.position}-`) &&
            fitsOverseasLimit(Object.values(myPitchSlots), current, selected)
        )
        .sort(([, a], [, b]) => (a ? points(a) : -1) - (b ? points(b) : -1))
    : [];

  const title =
    draft.phase === 'CLUES'
      ? 'Look at the clues'
      : draft.phase === 'PICKING'
      ? picksLeft > 0
        ? `Pick ${picksLeft} ${picksLeft === 1 ? 'player' : 'players'}`
        : 'All picked'
      : selected
      ? 'Who leaves?'
      : 'Add or discard';
  const hint = draft.isPaused
    ? 'Clock paused for an ability'
    : draft.phase === 'PICKING' && picksLeft === 0
    ? waitingText(draft, seats)
    : selected
    ? 'The player who leaves is out for the game'
    : isResolving
    ? 'Discarded players are out for the game'
    : draft.phase === 'CLUES'
    ? 'Hover clues to compare your squad before picking opens'
    : goal;

  const isPortrait =
    typeof document !== 'undefined' && document.documentElement.dataset.screen === 'portrait';
  const poolColumns = getPoolColumns(draft.board.length, isPortrait);
  const myPicks = draft.board.filter((s) => s.claimedBySeatIndex === mySeatIndex);
  const objectiveText = formatObjectiveShort(questObjective);
  const totalPoints =
    squadPoints ??
    Object.values(myPitchSlots).reduce((sum, card) => sum + (card ? points(card) : 0), 0);

  // Order squad rows ATK -> MID -> DEF -> GK like the formation list.
  const squadRows = useMemo(
    () =>
      Object.entries(myPitchSlots).sort(([keyA], [keyB]) => {
        const lineA = keyA.split('-')[0];
        const lineB = keyB.split('-')[0];
        const orderDiff = (SLOT_LINE_ORDER[lineA] ?? 9) - (SLOT_LINE_ORDER[lineB] ?? 9);
        if (orderDiff !== 0) return orderDiff;
        return keyA.localeCompare(keyB);
      }),
    [myPitchSlots]
  );

  // Compute live unclaimed count per clue category for interactive filters
  const filterCounts = useMemo(() => {
    const counts: Partial<Record<MysteryClueKind, number>> = {};
    for (const slot of draft.board) {
      if (slot.claimedBySeatIndex !== null) continue;
      counts[slot.clue.clueKind] = (counts[slot.clue.clueKind] ?? 0) + 1;
    }
    return counts;
  }, [draft.board]);

  const availableFilterKinds = CLUE_FILTER_ORDER.filter((k) =>
    draft.board.some((slot) => slot.clue.clueKind === k)
  );

  const focusedLine = focusedSquadSlot ? (focusedSquadSlot.split('-')[0] as Position) : null;
  const focusedCard = focusedSquadSlot ? myPitchSlots[focusedSquadSlot] ?? null : null;
  const hoveredPosLine = hoveredClue?.clueKind === 'POSITION' ? getCluePositionLine(hoveredClue.clueValue) : null;
  const hoveredTierKey = hoveredClue?.clueKind === 'TIER' ? getClueTierKey(hoveredClue.clueValue) : null;
  const hoveredIsHot = hoveredClue ? isClueHotMatch(hoveredClue, specialCard, hotPlayerRevealed) : false;

  const hotCount =
    questObjective?.hotTeammatesCount ??
    Object.values(myPitchSlots).filter((c) => c && isSpecialPlayerTeammate(c, specialCard)).length;
  const hotTarget = questObjective?.hotTeammatesRequired ?? 3;
  const hotMet = questObjective?.teammatesMet ?? hotCount >= hotTarget;
  const exactGoldCount = questObjective?.exactGoldCount ?? 0;

  const phaseTotalMs =
    (draft.phase === 'CLUES'
      ? DRAFT_TIMES.clues
      : draft.phase === 'PICKING'
      ? DRAFT_TIMES.pick
      : DRAFT_TIMES.resolve) * 1000;
  const timerRatio = ms === null ? null : Math.max(0, Math.min(1, ms / Math.max(1, phaseTotalMs)));

  const previewCard = previewPickIndex !== null ? draft.myHand[previewPickIndex] ?? null : null;

  const content = (
    <div className="drf" role="dialog" aria-modal="true" aria-labelledby="drf-title">
      <img src={image} alt="" className="drf-backdrop" />

      <header className="drf-topbar">
        <div className="drf-topbar-left">
          <span>QUEST</span>
          {league && (
            <>
              <span className="drf-sep" aria-hidden="true">/</span>
              <span>{league.toUpperCase()}</span>
            </>
          )}
        </div>
        <div className="drf-topbar-center">
          <span>DRAFT {draft.roundNumber}</span>
          {seconds !== null && (
            <span
              className={`drf-topbar-clock ${seconds <= 5 && !draft.isPaused ? 'is-ending' : ''}`}
              role="timer"
              aria-label={`${seconds} seconds left`}
            >
              {draft.isPaused ? <Hourglass aria-hidden="true" /> : <Timer aria-hidden="true" />}
              <b>{seconds}s</b>
            </span>
          )}
        </div>
        <div className="drf-topbar-right tabular-nums">
          {totalPoints} POINTS
        </div>
        {timerRatio !== null && (
          <div className="drf-timer-track" aria-hidden="true">
            <i
              className={seconds !== null && seconds <= 5 && !draft.isPaused ? 'is-ending' : ''}
              style={{ transform: `scaleX(${timerRatio})` }}
            />
          </div>
        )}
      </header>

      {!isResolving ? (
        <div className="drf-layout">
          <aside className="drf-squad-panel" aria-label="Your squad">
            <div className="drf-panel-head">
              <h2>YOUR SQUAD</h2>
              {objectiveText.header && (
                <span className={`drf-head-meta tabular-nums ${objectiveText.met ? 'is-done' : ''}`}>
                  {objectiveText.header}
                </span>
              )}
            </div>

            <ul className="drf-squad-list">
              {squadRows.map(([slotKey, card]) => {
                const slotLine = slotKey.split('-')[0] as Position;
                const fallbackPos = positionLabel(slotLine);
                const isFocused = focusedSquadSlot === slotKey;
                const matchesHover = Boolean(
                  (hoveredPosLine && slotLine === hoveredPosLine) ||
                    (card && hoveredTierKey && getCardRarityKey(card) === hoveredTierKey) ||
                    (card && hoveredIsHot && isSpecialPlayerTeammate(card, specialCard))
                );
                if (!card) {
                  return (
                    <li key={slotKey}>
                      <button
                        type="button"
                        onClick={() => setFocusedSquadSlot((prev) => (prev === slotKey ? null : slotKey))}
                        className={`drf-squad-row is-empty ${isFocused ? 'is-focused' : ''} ${
                          matchesHover ? 'is-match' : ''
                        }`}
                      >
                        <span className="drf-pos">{fallbackPos}</span>
                        <span className="drf-name">Empty</span>
                      </button>
                    </li>
                  );
                }
                const isHot = hotPlayerRevealed && isSpecialPlayerTeammate(card, specialCard);
                const isShielded = Boolean(myShield?.active && myShield.shieldedSlotKey === slotKey);
                const rarity = getCardRarityKey(card);
                const posText = cricket
                  ? positionLabel(card.position)
                  : (card.fc27Position || card.position).toUpperCase();
                return (
                  <li key={slotKey}>
                    <button
                      type="button"
                      onClick={() => setFocusedSquadSlot((prev) => (prev === slotKey ? null : slotKey))}
                      title="Click to highlight matching clues"
                      className={`drf-squad-row ${isHot ? 'is-hot' : ''} ${isFocused ? 'is-focused' : ''} ${
                        matchesHover ? 'is-match' : ''
                      }`}
                    >
                      <span className="drf-pos">{posText}</span>
                      <span className="drf-name">{splitCardDisplayName(card.name).mainLine}</span>
                      <span className="drf-row-marks">
                        {isShielded && <Shield className="drf-shield-mark" aria-label="Shielded" />}
                        {isHot && <i className="drf-hot-mark" aria-label="Hot Teammate" />}
                      </span>
                      <span className="drf-rarity" data-tier={rarity} aria-label={rarity}>
                        {RARITY_LETTER[rarity]}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            {focusedCard ? (
              <div className="drf-squad-focus-bar">
                <span className="truncate">
                  <b>{splitCardDisplayName(focusedCard.name).mainLine}</b> · {points(focusedCard)} PTS ·{' '}
                  {focusedCard.club}
                </span>
                <button
                  type="button"
                  onClick={() => setFocusedSquadSlot(null)}
                  className="drf-clear-link"
                >
                  Clear
                </button>
              </div>
            ) : (
              <div className="drf-squad-foot">
                <span className={`tabular-nums ${objectiveText.met ? 'is-done' : 'is-goal'}`}>
                  {objectiveText.footer || `${totalPoints} PTS`}
                  {objectiveText.met && <Check className="drf-inline-check" aria-hidden="true" />}
                </span>
                {hotPlayerRevealed ? (
                  <span className={`drf-foot-hot tabular-nums ${hotMet ? 'is-done' : ''}`}>
                    HOT TEAMMATES {hotCount}/{hotTarget}
                    {hotMet && <Check className="drf-inline-check" aria-hidden="true" />}
                  </span>
                ) : (
                  <span
                    className={`drf-foot-hot tabular-nums ${
                      exactGoldCount >= QUEST_EXACT_GOLD_TO_REVEAL ? 'is-done' : ''
                    }`}
                  >
                    {Math.min(QUEST_EXACT_GOLD_TO_REVEAL, exactGoldCount)}/{QUEST_EXACT_GOLD_TO_REVEAL} GOLD+
                  </span>
                )}
              </div>
            )}
          </aside>

          <section className="drf-pool-panel" aria-labelledby="drf-title">
            <div className="drf-panel-head drf-pool-head">
              <div className="drf-pool-title">
                <h1 id="drf-title">MYSTERY DRAFT</h1>
                <span
                  className={`drf-pool-hint ${
                    serverError ? 'is-error' : activityCue?.isMine ? 'is-good' : ''
                  }`}
                  role={serverError ? 'alert' : 'status'}
                >
                  {serverError ??
                    activityCue?.text ??
                    (draft.phase === 'CLUES' || draft.isPaused || picksLeft === 0
                      ? hint
                      : focusedLine
                      ? `Highlighting ${positionLabel(focusedLine)} clues`
                      : '')}
                </span>
              </div>

              <div className="drf-pool-controls">
                {availableFilterKinds.length > 1 && (
                  <div className="drf-filters" role="group" aria-label="Filter mystery cards by clue">
                    <button
                      type="button"
                      onClick={() => setActiveFilter('ALL')}
                      className={`drf-filter-btn ${activeFilter === 'ALL' ? 'is-active' : ''}`}
                    >
                      All
                    </button>
                    {availableFilterKinds.map((kind) => {
                      const openCnt = filterCounts[kind] ?? 0;
                      return (
                        <button
                          key={kind}
                          type="button"
                          onClick={() => setActiveFilter((prev) => (prev === kind ? 'ALL' : kind))}
                          className={`drf-filter-btn ${activeFilter === kind ? 'is-active' : ''}`}
                          aria-pressed={activeFilter === kind}
                        >
                          {CLUE_FILTER_LABELS[kind]}
                          {openCnt > 0 && <b className="tabular-nums">{openCnt}</b>}
                        </button>
                      );
                    })}
                  </div>
                )}
                <span className="drf-head-meta tabular-nums">
                  {pickedCount}/{draft.maxPicks} PICKS
                </span>
              </div>
            </div>

            <div className="drf-grid-wrap">
              <div
                role="group"
                aria-label="Mystery cards"
                className="drf-grid"
                style={{ gridTemplateColumns: `repeat(${poolColumns}, minmax(0, 1fr))` }}
              >
                {draft.board.map((slot) => {
                  const isMine = slot.claimedBySeatIndex === mySeatIndex;
                  const isTaken = slot.claimedBySeatIndex !== null;
                  const isSending = sentSlot === slot.slotIndex;
                  const isOpen = canPick && !isTaken && sentSlot === null;
                  const isHotClue = isClueHotMatch(slot.clue, specialCard, hotPlayerRevealed);
                  const matchesFilter = activeFilter === 'ALL' || slot.clue.clueKind === activeFilter;
                  const matchesFocusedLine = Boolean(
                    focusedLine &&
                      slot.clue.clueKind === 'POSITION' &&
                      getCluePositionLine(slot.clue.clueValue) === focusedLine
                  );
                  const isDimmed =
                    (!isTaken && !matchesFilter) ||
                    (focusedLine !== null && !isTaken && !matchesFocusedLine && activeFilter === 'ALL');
                  const valueText = clueText(slot.clue, cricket, true);
                  const displayText =
                    slot.clue.clueKind === 'POSITION'
                      ? expandPositionClue(slot.clue.clueValue, cricket)
                      : valueText.toUpperCase();
                  const posLines = displayText.split('\n');
                  const longestWord = Math.max(...displayText.split(/\s+/).map((w) => w.length));
                  const sizeAttr = longestWord >= 11 ? 'most' : longestWord >= 8 ? 'true' : undefined;
                  const tierAttr =
                    slot.clue.clueKind === 'TIER' ? slot.clue.clueValue.trim().toUpperCase() : undefined;

                  return (
                    <button
                      key={`${draft.draftId}-${slot.slotIndex}`}
                      type="button"
                      disabled={!isOpen}
                      data-kind={slot.clue.clueKind}
                      data-tier={tierAttr}
                      onMouseEnter={() => !isTaken && setHoveredClue(slot.clue)}
                      onMouseLeave={() => setHoveredClue(null)}
                      onFocus={() => !isTaken && setHoveredClue(slot.clue)}
                      onBlur={() => setHoveredClue(null)}
                      onClick={() => {
                        setSentSlot(slot.slotIndex);
                        onPickCard(draft.draftId, slot.slotIndex);
                      }}
                      aria-label={`${slot.clue.clueLabel}: ${clueText(slot.clue, cricket)}${
                        isHotClue ? ', matches Hot Player team' : ''
                      }${isMine ? ', yours' : isTaken ? `, claimed by ${slot.claimedByName}` : ''}`}
                      className={`drf-clue-card ${canPick && !isTaken ? 'is-pickable' : ''} ${
                        isMine ? 'is-mine' : isTaken ? 'is-claimed' : ''
                      } ${isHotClue && !isTaken ? 'is-hot-clue' : ''} ${
                        matchesFocusedLine && !isTaken ? 'is-squad-match' : ''
                      } ${isDimmed ? 'is-dimmed' : ''} ${isSending ? 'is-sending' : ''}`}
                    >
                      <span className="drf-card-stripes" aria-hidden="true" />
                      <span className="drf-card-sheen" aria-hidden="true" />
                      <ClueCornerBrackets className="drf-card-brackets" />

                      {isHotClue && !isTaken && (
                        <span className="drf-hot-badge">◆ HOT</span>
                      )}

                      {isMine ? (
                        <div className="drf-card-state">
                          <span className="drf-card-kicker">YOURS</span>
                          <span className="drf-card-state-mark is-mine">
                            <Check className="drf-clue-symbol is-mine" aria-hidden="true" />
                          </span>
                          <strong className="drf-clue-label is-compact" data-long={sizeAttr}>
                            {valueText.toUpperCase()}
                          </strong>
                          <span className="drf-card-brand" aria-hidden="true">squadBreak</span>
                        </div>
                      ) : isTaken ? (
                        <div className="drf-card-state">
                          <span className="drf-card-kicker">CLAIMED</span>
                          <span className="drf-card-state-mark is-claimed">
                            <X className="drf-clue-symbol" aria-hidden="true" />
                          </span>
                          <span className="drf-card-by">{slot.claimedByName ?? 'Rival'}</span>
                          <span className="drf-card-brand" aria-hidden="true">squadBreak</span>
                        </div>
                      ) : (
                        <>
                          <span className="drf-card-kicker">WHO AM I?</span>
                          <div className="drf-card-body">
                            {isSending ? (
                              <strong className="drf-clue-label is-sending">CLAIMING...</strong>
                            ) : slot.clue.clueKind === 'TIER' ? (
                              <>
                                <span className="drf-clue-q" aria-hidden="true">?</span>
                                <strong className="drf-clue-label" data-long={sizeAttr}>
                                  {displayText}
                                </strong>
                              </>
                            ) : slot.clue.clueKind === 'NATION' ? (
                              <>
                                <span className="drf-clue-flag">
                                  <CountryFlag nationality={slot.clue.clueValue} size="md" />
                                </span>
                                <strong className="drf-clue-label" data-long={sizeAttr}>
                                  {displayText}
                                </strong>
                              </>
                            ) : slot.clue.clueKind === 'POSITION' ? (
                              <strong
                                className="drf-clue-label is-position"
                                data-lines={posLines.length}
                                data-long={sizeAttr}
                              >
                                {posLines.map((line, i) => (
                                  <span key={i}>{line}</span>
                                ))}
                              </strong>
                            ) : (
                              <strong className="drf-clue-label is-club" data-long={sizeAttr}>
                                {displayText}
                              </strong>
                            )}
                          </div>
                          <span className="drf-card-brand" aria-hidden="true">squadBreak</span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="drf-your-picks">
              {previewCard && (
                <div className="drf-pick-peek" role="status">
                  <span className="drf-rarity" data-tier={getCardRarityKey(previewCard)}>
                    {RARITY_LETTER[getCardRarityKey(previewCard)]}
                  </span>
                  <strong>{previewCard.name}</strong>
                  <span className="drf-peek-meta">
                    {previewCard.fc27Position || previewCard.position} · {previewCard.club} ·{' '}
                    {previewCard.nationality} · <b>{points(previewCard)} PTS</b>
                    {hotPlayerRevealed && isSpecialPlayerTeammate(previewCard, specialCard) && (
                      <em className="drf-peek-hot"> · Hot Teammate</em>
                    )}
                  </span>
                  <button
                    type="button"
                    className="drf-clear-link"
                    onClick={() => setPreviewPickIndex(null)}
                  >
                    Hide
                  </button>
                </div>
              )}

              <div className="drf-your-picks-head">
                <span className="drf-your-picks-label">YOUR PICKS</span>
                <div className="drf-your-picks-meta">
                  <ul className="drf-rivals" aria-label="Rival progress">
                    {draft.seatProgress
                      .filter((s) => s.seatIndex !== mySeatIndex)
                      .map((s) => {
                        const isDone = s.pickedCount >= s.maxPicks;
                        const name = seats.find((seat) => seat.seatIndex === s.seatIndex)?.displayName;
                        return (
                          <li key={s.seatIndex} className={isDone ? 'is-done' : ''}>
                            <span>{name}</span>
                            {isDone ? <Check aria-label="done" /> : <b>{s.pickedCount}/{s.maxPicks}</b>}
                          </li>
                        );
                      })}
                  </ul>
                  <button type="button" className="drf-foot-btn" onClick={onViewSquad}>
                    <Eye aria-hidden="true" /> See squad
                  </button>
                </div>
              </div>

              <ol className="drf-pick-slots" aria-label={`${pickedCount} of ${draft.maxPicks} picked`}>
                {Array.from({ length: draft.maxPicks }, (_, i) => {
                  const pickedCard = draft.myHand[i] ?? null;
                  const fallbackSlot = myPicks[i] ?? null;
                  const isFilled = Boolean(pickedCard || fallbackSlot);
                  const isHotPick = Boolean(
                    pickedCard && hotPlayerRevealed && isSpecialPlayerTeammate(pickedCard, specialCard)
                  );
                  const posLabel = pickedCard
                    ? cricket
                      ? positionLabel(pickedCard.position)
                      : (pickedCard.fc27Position || pickedCard.position).toUpperCase()
                    : '';
                  const slotText = pickedCard
                    ? `${splitCardDisplayName(pickedCard.name).mainLine} · ${posLabel}`
                    : fallbackSlot
                    ? clueText(fallbackSlot.clue, cricket, true)
                    : `Pick ${i + 1}`;
                  const isSelected = previewPickIndex === i && Boolean(pickedCard);
                  return (
                    <li key={i} className={`drf-pick-slot ${isFilled ? 'is-filled' : ''} ${isSelected ? 'is-selected' : ''}`}>
                      {pickedCard ? (
                        <button
                          type="button"
                          className="drf-pick-slot-btn"
                          onClick={() => setPreviewPickIndex((prev) => (prev === i ? null : i))}
                        >
                          {isHotPick && <i className="drf-hot-mark" aria-label="Hot Teammate" />}
                          <span className="truncate">{slotText}</span>
                          <b className="drf-pick-pts tabular-nums">{points(pickedCard)}P</b>
                        </button>
                      ) : (
                        <span>{slotText}</span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          </section>
        </div>
      ) : (
        <>
          <div className="drf-resolve-head">
            <h1 id="drf-title">{title}</h1>
            <p className={serverError ? 'is-error' : ''} role={serverError ? 'alert' : undefined}>
              {serverError ?? hint}
            </p>
          </div>
          {selected ? (
            <CardBoard key="places" count={places.length + 1} extraHeight={34} label={`Who leaves for ${selected.name}?`}>
              <div className="drf-cell is-new">
                <PlayerTradingCard
                  card={selected}
                  isTeammate={isSpecialPlayerTeammate(selected, specialCard)}
                  pointsOverride={points(selected)}
                  disableInspect
                />
                <span className="drf-note">New player</span>
              </div>
              {places.map(([slotKey, current]) => {
                const gain = points(selected) - (current ? points(current) : 0);
                const losesShield = Boolean(myShield?.active && myShield.shieldedSlotKey === slotKey);
                return (
                  <button
                    key={slotKey}
                    type="button"
                    className="drf-cell drf-place"
                    aria-label={`Replace ${current?.name ?? 'the empty place'}, ${gain} points`}
                    onClick={() => {
                      onPlaceCard(draft.draftId, selected.athleteId, slotKey);
                      setSelectedId(null);
                    }}
                  >
                    {current ? (
                      <PlayerTradingCard
                        card={current}
                        isTeammate={isSpecialPlayerTeammate(current, specialCard)}
                        pointsOverride={points(current)}
                        disableInspect
                      />
                    ) : (
                      <span className="drf-empty">{positionLabel(selected.position)}</span>
                    )}
                    <span className={`drf-note ${gain > 0 ? 'is-up' : gain < 0 ? 'is-down' : ''}`}>
                      {losesShield && <Shield aria-label="You lose your Shield" />}
                      {gain > 0 ? `+${gain}` : gain} pts
                    </span>
                  </button>
                );
              })}
            </CardBoard>
          ) : (
            <CardBoard key="hand" count={draft.myHand.length} extraHeight={52} label="Your new players">
              {draft.myHand.map((card) => {
                const fits = canEnterSquad(myPitchSlots, card);
                return (
                  <div key={card.athleteId} className="drf-cell">
                    <PlayerTradingCard
                      card={card}
                      isTeammate={isSpecialPlayerTeammate(card, specialCard)}
                      pointsOverride={points(card)}
                    />
                    <div className="drf-actions">
                      <button
                        type="button"
                        className="drf-add"
                        disabled={!fits || draft.isPaused}
                        onClick={() => setSelectedId(card.athleteId)}
                      >
                        <ArrowLeftRight aria-hidden="true" />
                        {fits ? 'Add' : 'No place'}
                      </button>
                      <button
                        type="button"
                        className="drf-discard"
                        disabled={draft.isPaused}
                        aria-label={`Discard ${card.name}`}
                        onClick={() => onDiscardCard(draft.draftId, card.athleteId)}
                      >
                        <Trash2 aria-hidden="true" />
                        <span>Discard</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </CardBoard>
          )}

          <footer className="drf-foot">
            {selected ? (
              <button type="button" className="drf-foot-btn" onClick={() => setSelectedId(null)}>
                <Undo2 aria-hidden="true" /> Back
              </button>
            ) : (
              <span />
            )}
            <ul className="drf-rivals">
              {draft.seatProgress
                .filter((s) => s.seatIndex !== mySeatIndex)
                .map((s) => {
                  const isDone = s.handRemaining === 0;
                  return (
                    <li key={s.seatIndex} className={isDone ? 'is-done' : ''}>
                      <span>{seats.find((seat) => seat.seatIndex === s.seatIndex)?.displayName}</span>
                      {isDone ? <Check aria-label="done" /> : <b>{s.handRemaining}</b>}
                    </li>
                  );
                })}
            </ul>
            <button type="button" className="drf-foot-btn" onClick={onViewSquad}>
              <Eye aria-hidden="true" /> See squad
            </button>
          </footer>
        </>
      )}
    </div>
  );
  return portalTarget ? createPortal(content, portalTarget) : content;
};
