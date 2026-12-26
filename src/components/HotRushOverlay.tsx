import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Flame, RotateCcw, SkipForward, Check } from 'lucide-react';
import type { PlayerCard, Position } from '../data/gddData';
import type {
  HotRushCardSnapshot,
  HotRushEventSnapshot,
  RoomSeatInfo,
} from '../types/multiplayer';
import { PlayerTradingCard } from './PlayerTradingCard';
import { extractSlotPositionFromKey } from '../engine/objectiveValidators';
import { getCardRarityKey } from '../data/playerMetadata';

interface HotRushOverlayProps {
  event: HotRushEventSnapshot;
  serverNow: number;
  myPitchSlots: Record<string, PlayerCard | null>;
  mySeatIndex: number;
  seats: RoomSeatInfo[];
  onClaimCard: (eventId: string, cardId: string) => void;
  onAssignSlot: (eventId: string, slotKey: string) => void;
  onRejectCard: (eventId: string) => void;
  onSkip: (eventId: string) => void;
}

const POS_LABEL: Record<Position, string> = {
  GK: 'GK',
  DEF: 'DEF',
  MID: 'MID',
  ATK: 'ATT',
};

const POS_ACCENT: Record<Position, { border: string; text: string; glow: string }> = {
  GK: {
    border: 'rgba(245, 158, 11, 0.55)',
    text: '#fbbf24',
    glow: 'rgba(245, 158, 11, 0.22)',
  },
  DEF: {
    border: 'rgba(56, 189, 248, 0.55)',
    text: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.22)',
  },
  MID: {
    border: 'rgba(52, 211, 153, 0.55)',
    text: '#34d399',
    glow: 'rgba(52, 211, 153, 0.22)',
  },
  ATK: {
    border: 'rgba(244, 63, 94, 0.65)',
    text: '#fb7185',
    glow: 'rgba(225, 29, 56, 0.28)',
  },
};

function formatSeconds(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  return `00:${String(sec).padStart(2, '0')}`;
}

export const HotRushOverlay: React.FC<HotRushOverlayProps> = ({
  event,
  serverNow,
  myPitchSlots,
  mySeatIndex,
  seats,
  onClaimCard,
  onAssignSlot,
  onRejectCard,
  onSkip,
}) => {
  const offsetRef = useRef<number>(serverNow - Date.now());
  const [nowMs, setNowMs] = useState<number>(() => Date.now() + offsetRef.current);

  useEffect(() => {
    offsetRef.current = serverNow - Date.now();
    setNowMs(Date.now() + offsetRef.current);
  }, [serverNow]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now() + offsetRef.current);
    }, 100);
    return () => window.clearInterval(id);
  }, []);

  const remainingMs = Math.max(0, event.expiresAt - nowMs);
  const progressPct = Math.max(
    0,
    Math.min(100, (remainingMs / Math.max(1000, event.durationMs)) * 100)
  );
  const isUrgent = remainingMs <= 5000;

  const myClaimedCard: HotRushCardSnapshot | null = useMemo(() => {
    if (!event.myClaimedCardId) return null;
    return event.cards.find((c) => c.cardId === event.myClaimedCardId) ?? null;
  }, [event.cards, event.myClaimedCardId]);

  const matchingSquadSlots = useMemo(() => {
    if (!myClaimedCard || event.myStatus !== 'CLAIMED') return [];
    return Object.entries(myPitchSlots)
      .filter(([slotKey]) => extractSlotPositionFromKey(slotKey) === myClaimedCard.position)
      .sort(([a], [b]) => a.localeCompare(b));
  }, [myClaimedCard, event.myStatus, myPitchSlots]);

  const doneCount = useMemo(() => {
    return seats.filter((s) => {
      const st = event.participantState[s.seatIndex];
      return st === 'SIGNED' || st === 'SKIPPED';
    }).length;
  }, [seats, event.participantState]);

  const canPickAny = event.myStatus === 'PENDING' && remainingMs > 0;

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center p-2.5 sm:p-4 bg-[#02081e]/82 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sb-hotrush-heading"
    >
      <div className="sb-hotrush-panel">
        <div className="sb-hotrush-top-accent" aria-hidden="true" />

        {/* Compact Header */}
        <div className="flex items-center justify-between gap-3 px-4 pt-3 pb-2.5 border-b border-rose-500/20">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#e11d38]/18 border border-[#e11d38]/45 flex items-center justify-center shrink-0">
              <Flame className="w-4 h-4 text-[#ff4b63]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="sb-hotrush-heading"
                className="font-display text-lg sm:text-xl font-extrabold uppercase tracking-[0.08em] text-white leading-none"
              >
                HOT RUSH
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-300 mt-0.5 truncate">
                Discover your Hot Player teammate.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-display font-bold text-sm sm:text-base tabular-nums tracking-wider ${
                isUrgent
                  ? 'bg-rose-950/80 border-rose-400/70 text-rose-200'
                  : 'bg-[#0b1530] border-rose-500/35 text-white'
              }`}
              role="timer"
            >
              <Flame
                className={`w-3.5 h-3.5 ${isUrgent ? 'text-rose-400 animate-pulse' : 'text-[#e11d38]'}`}
                aria-hidden="true"
              />
              <span>{formatSeconds(remainingMs)}</span>
            </div>

            {event.myStatus === 'PENDING' && (
              <button
                type="button"
                onClick={() => onSkip(event.eventId)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-600/60 bg-slate-900/75 hover:bg-slate-800/90 hover:border-slate-400/70 text-[11px] font-bold uppercase tracking-wider text-slate-200 transition-colors cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Skip</span>
              </button>
            )}
          </div>
        </div>

        {/* 15-second Progress Track */}
        <div className="h-[3px] w-full bg-slate-900/90 overflow-hidden" aria-hidden="true">
          <div
            className="h-full bg-gradient-to-r from-[#c8102e] via-[#e11d38] to-[#fb7185] transition-[width] duration-100 ease-linear"
            style={{ width: `${progressPct.toFixed(1)}%` }}
          />
        </div>

        {/* Horizontal Single-Row Mystery Cards */}
        <div className="px-4 py-3.5 sm:py-4">
          <div
            className="sb-hotrush-cards-row"
            style={{
              gridTemplateColumns: `repeat(${Math.max(1, event.cards.length)}, minmax(0, 1fr))`,
            }}
          >
            {event.cards.map((item) => {
              const isMine = item.claimedBySeat === mySeatIndex;
              const isRevealed = isMine && Boolean(item.revealedCard);
              const isClaimedByOther =
                item.claimedBySeat !== null && item.claimedBySeat !== mySeatIndex;
              const isAvailable = item.status === 'AVAILABLE' && item.claimedBySeat === null;
              const clickable = canPickAny && isAvailable;
              const accent = POS_ACCENT[item.position];

              return (
                <div key={item.cardId} className="flex flex-col items-center gap-1.5 min-w-0">
                  <button
                    type="button"
                    disabled={!clickable}
                    onClick={() => clickable && onClaimCard(event.eventId, item.cardId)}
                    className={`sb-hotrush-card-scene ${clickable ? 'is-selectable' : ''} ${
                      isClaimedByOther ? 'is-taken' : ''
                    }`}
                    aria-label={
                      isRevealed && item.revealedCard
                        ? `Revealed ${item.revealedCard.name} (${POS_LABEL[item.position]})`
                        : isClaimedByOther
                        ? `${POS_LABEL[item.position]} card claimed by ${item.claimedByName ?? 'opponent'}`
                        : `Select mystery ${POS_LABEL[item.position]} Hot Player teammate`
                    }
                  >
                    <div className={`sb-hotrush-card-inner ${isRevealed ? 'is-flipped' : ''}`}>
                      {/* Front: Mystery Hidden Face */}
                      <div
                        className="sb-hotrush-card-face sb-hotrush-card-front"
                        style={{
                          borderColor: isAvailable && canPickAny ? accent.border : 'rgba(148,163,184,0.22)',
                          boxShadow:
                            isAvailable && canPickAny
                              ? `0 10px 24px -10px ${accent.glow}, inset 0 1px 0 rgba(255,255,255,0.14)`
                              : 'none',
                        }}
                      >
                        <div className="sb-hotrush-card-sheen" aria-hidden="true" />
                        <div className="relative z-10 w-full flex items-center justify-between px-2 pt-1.5">
                          <span
                            className="font-display text-xs sm:text-sm font-extrabold tracking-widest uppercase"
                            style={{ color: accent.text }}
                          >
                            {POS_LABEL[item.position]}
                          </span>
                          <Flame className="w-3.5 h-3.5 text-[#e11d38]/85" aria-hidden="true" />
                        </div>

                        <div className="relative z-10 flex-1 flex flex-col items-center justify-center">
                          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full border border-rose-500/45 bg-gradient-to-b from-rose-950/75 to-[#060d20]/90 flex items-center justify-center shadow-[0_0_18px_rgba(225,29,56,0.25)]">
                            <span className="font-display text-2xl sm:text-3xl font-black text-white leading-none select-none">
                              ?
                            </span>
                          </div>
                          <span className="mt-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-rose-200/80">
                            TEAMMATE
                          </span>
                        </div>

                        <div className="relative z-10 w-full px-1.5 pb-1.5 text-center">
                          {isClaimedByOther ? (
                            <div className="rounded bg-slate-950/85 border border-rose-500/35 px-1.5 py-0.5 text-[10px] font-bold text-rose-200 truncate">
                              {item.claimedByName ?? 'Claimed'}
                            </div>
                          ) : clickable ? (
                            <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-200">
                              PICK CARD
                            </span>
                          ) : (
                            <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-500">
                              LOCKED
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Back: Revealed Complete Player Card */}
                      <div className="sb-hotrush-card-face sb-hotrush-card-back">
                        {item.revealedCard ? (
                          <PlayerTradingCard
                            card={item.revealedCard}
                            isTeammate={true}
                            disableInspect={true}
                          />
                        ) : null}
                      </div>
                    </div>
                  </button>

                  {/* Participant Name Tag underneath claimed cards */}
                  <div className="h-4 flex items-center justify-center w-full min-w-0">
                    {item.claimedByName ? (
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider truncate max-w-full ${
                          isMine ? 'text-rose-300' : 'text-slate-400'
                        }`}
                      >
                        {item.claimedByName}
                        {item.status === 'SIGNED' ? ' · Signed' : item.status === 'REJECTED' ? ' · Returned' : ''}
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        Available
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Action Bar — Slot Replacement or Status (Zero Nested Scrolling) */}
        <div className="px-4 py-2.5 bg-[#050c1d]/90 border-t border-slate-800/80">
          {event.myStatus === 'CLAIMED' && myClaimedCard?.revealedCard ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] sm:text-xs font-semibold text-slate-200 truncate">
                  Replace a{' '}
                  <span className="text-rose-300 font-bold uppercase">
                    {POS_LABEL[myClaimedCard.position]}
                  </span>{' '}
                  in your XI with{' '}
                  <span className="text-white font-bold">{myClaimedCard.revealedCard.name}</span>
                  <span className="text-slate-400 ml-1.5">
                    ({getCardRarityKey(myClaimedCard.revealedCard)} · {myClaimedCard.revealedCard.points} PTS)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onRejectCard(event.eventId)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-600/70 bg-slate-900 hover:bg-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-300 shrink-0 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Return</span>
                </button>
              </div>

              <div
                className="grid gap-1.5"
                style={{
                  gridTemplateColumns: `repeat(${Math.max(1, matchingSquadSlots.length)}, minmax(0, 1fr))`,
                }}
              >
                {matchingSquadSlots.map(([slotKey, existing]) => (
                  <button
                    key={slotKey}
                    type="button"
                    onClick={() => onAssignSlot(event.eventId, slotKey)}
                    className="flex flex-col items-start justify-center px-2.5 py-1.5 rounded-md border border-rose-500/40 bg-[#0d1934] hover:bg-[#1a1530] hover:border-rose-400 text-left transition-colors cursor-pointer min-w-0"
                  >
                    <span className="text-[11px] font-bold text-white truncate w-full">
                      {existing ? existing.name : 'Empty Slot'}
                    </span>
                    <span className="text-[10px] text-slate-400 tabular-nums truncate w-full">
                      {existing
                        ? `${POS_LABEL[existing.position]} · ${existing.points} PTS · ${existing.club}`
                        : POS_LABEL[myClaimedCard.position]}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : event.myStatus === 'SIGNED' ? (
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 text-emerald-300 font-semibold">
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {myClaimedCard?.revealedCard
                    ? `${myClaimedCard.revealedCard.name} added to your squad.`
                    : 'Hot Player teammate added to your squad.'}
                </span>
              </div>
              <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                {doneCount}/{seats.length} ready
              </span>
            </div>
          ) : event.myStatus === 'SKIPPED' ? (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-300 font-medium">
                Selection complete — waiting for remaining managers.
              </span>
              <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                {doneCount}/{seats.length} ready
              </span>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs">
              <span className="text-slate-300">
                Select one mystery card to reveal a Hot Player teammate from the shared deck.
              </span>
              <span className="text-slate-400 tabular-nums shrink-0">
                {doneCount}/{seats.length} ready
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
