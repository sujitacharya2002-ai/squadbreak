import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Lock, ShieldCheck, X } from 'lucide-react';
import {
  MYSTERYMAN_OBJECTIVES,
  type MysterymanObjectiveSnapshot,
  type MysterymanStatus,
} from '../config/mysterymanObjectives';
import { ArenaPanel } from './ArenaPanels';
import { Button, Modal } from './ui';

const MYSTERYMAN_AVATAR_SRC = '/src/assets/images/mysteryman_owner_portrait_1798757235735.jpg';

const STATUS_TONE: Record<MysterymanStatus, string> = {
  LOCKED: 'text-sky-200/80',
  IN_PROGRESS: 'text-amber-200',
  COMPLETED: 'text-sky-200',
  VICTORY_QUALIFIED: 'text-emerald-300',
  QUALIFICATION_LOST: 'text-rose-300',
};

const MysterymanAvatar: React.FC<{ size?: 'sm' | 'lg' }> = ({ size = 'sm' }) => {
  const [failed, setFailed] = useState(false);
  const dim = size === 'lg' ? 'w-16 h-16' : 'w-9 h-9';
  return (
    <div
      className={`${dim} relative rounded-full overflow-hidden border border-amber-400/60 bg-gradient-to-br from-[#1B2F5E] via-[#0D1A3D] to-[#050C22] shrink-0 flex items-center justify-center`}
    >
      {!failed ? (
        <img
          src={MYSTERYMAN_AVATAR_SRC}
          alt="Mysteryman"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover object-top"
        />
      ) : (
        <Award className={size === 'lg' ? 'w-8 h-8 text-amber-300' : 'w-4 h-4 text-amber-300'} />
      )}
    </div>
  );
};

export const MysterymanPanel: React.FC<{
  mysteryman: MysterymanObjectiveSnapshot;
  hotPlayerRevealed: boolean;
  goldPlusCount: number;
}> = ({ mysteryman, hotPlayerRevealed, goldPlusCount }) => {
  const [expanded, setExpanded] = useState(false);
  const progress = Math.min(1, Math.max(0, mysteryman.current / Math.max(1, mysteryman.target)));
  const isLocked = !mysteryman.revealed;
  const isQualified = mysteryman.status === 'VICTORY_QUALIFIED';
  const isLost = mysteryman.status === 'QUALIFICATION_LOST';

  return (
    <>
      <ArenaPanel
        title="MYSTERYMAN"
        meta={mysteryman.statusLabel}
        bodyClassName="px-[clamp(7px,calc(0.65*var(--vw)),10px)] py-[clamp(5px,calc(0.65*var(--vh)),8px)]"
      >
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="w-full text-left flex flex-col gap-1.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 cursor-pointer"
          aria-label={`Mysteryman demand status: ${mysteryman.statusLabel}. View details`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <MysterymanAvatar size="sm" />
            <div className="min-w-0 flex-1">
              {isLocked ? (
                <>
                  <div className="flex items-center gap-1 text-[clamp(10px,calc(0.82*var(--vw)),12px)] font-display font-extrabold text-amber-200 leading-tight">
                    <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {hotPlayerRevealed ? 'Demand Locked' : `${goldPlusCount}/5 Gold+ First`}
                    </span>
                  </div>
                  <p className="text-[clamp(9px,calc(0.68*var(--vw)),11px)] text-sky-200/80 leading-tight mt-0.5 line-clamp-2">
                    Collect three Hot Teammates to reveal my demands.
                  </p>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-1.5 min-w-0">
                    <span className="font-display font-black text-[clamp(11px,calc(0.88*var(--vw)),13px)] text-white leading-tight truncate">
                      {mysteryman.name}
                    </span>
                    <span
                      className={`font-mono text-[clamp(9px,calc(0.62*var(--vw)),10px)] font-bold shrink-0 whitespace-nowrap ${STATUS_TONE[mysteryman.status]}`}
                    >
                      {isQualified ? 'QUALIFIED' : isLost ? 'LOST' : mysteryman.objectiveCompleted ? 'MET' : 'ACTIVE'}
                    </span>
                  </div>
                  <p className="text-[clamp(9px,calc(0.68*var(--vw)),11px)] text-sky-200/85 leading-tight truncate">
                    {mysteryman.shortRequirement}
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Progress meter */}
          <div className="w-full space-y-1">
            <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className={`h-full transition-transform origin-left duration-200 ${
                  isQualified
                    ? 'bg-emerald-400'
                    : isLost
                    ? 'bg-rose-400'
                    : mysteryman.objectiveCompleted
                    ? 'bg-sky-300'
                    : 'bg-amber-400'
                }`}
                style={{ transform: `scaleX(${isLocked && !hotPlayerRevealed ? Math.min(1, goldPlusCount / 5) : progress})` }}
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-[clamp(9px,calc(0.65*var(--vw)),10.5px)] font-mono tabular-nums text-sky-200/85 leading-none">
              <span className="truncate">
                {isLocked ? mysteryman.progressText : mysteryman.progressText}
              </span>
              <span className="shrink-0 whitespace-nowrap text-amber-200">
                {mysteryman.hotTeammatesCount}/{mysteryman.hotTeammatesTarget} TM · {mysteryman.squadPoints}P
              </span>
            </div>
          </div>
        </button>
      </ArenaPanel>

      {expanded && (
        <Modal
          ariaLabel="Mysteryman Squad Objective"
          size="md"
          zLayer="overlay"
          title="Mysteryman"
          onClose={() => setExpanded(false)}
          panelClassName="max-w-md border border-amber-400/40 bg-[#081533]"
          bodyClassName="p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center gap-3.5">
            <MysterymanAvatar size="lg" />
            <div className="min-w-0">
              <div className="text-xs font-mono text-amber-300 uppercase tracking-wider">
                Private Demand
              </div>
              <div className="font-display text-lg font-black text-white leading-tight">
                {isLocked ? 'Objective Locked' : mysteryman.name}
              </div>
              <div className={`text-xs font-semibold ${STATUS_TONE[mysteryman.status]}`}>
                {mysteryman.statusLabel}
              </div>
            </div>
          </div>

          <p className="text-sm text-sky-100/95 italic leading-relaxed border-t border-white/10 pt-3">
            &ldquo;
            {isLocked
              ? 'Collect three Hot Teammates to reveal my demands.'
              : mysteryman.demandQuote}
            &rdquo;
          </p>

          {!isLocked && (
            <div className="space-y-2 border-t border-white/10 pt-3 text-xs text-sky-100/90">
              <div className="flex items-start justify-between gap-3">
                <span className="text-sky-300/80 shrink-0">Requirement</span>
                <span className="text-right font-medium">{mysteryman.requirement}</span>
              </div>
              <div className="flex items-center justify-between gap-3 tabular-nums">
                <span className="text-sky-300/80">Progress</span>
                <span className="font-mono font-bold text-white">{mysteryman.progressText}</span>
              </div>
              <div className="flex items-center justify-between gap-3 tabular-nums">
                <span className="text-sky-300/80">Hot Teammates</span>
                <span className="font-mono font-bold text-white">
                  {mysteryman.hotTeammatesCount}/{mysteryman.hotTeammatesTarget}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 tabular-nums">
                <span className="text-sky-300/80">Squad Points</span>
                <span className="font-mono font-bold text-amber-300">
                  {mysteryman.squadPoints} pts
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sky-300/80">Snatch Protection</span>
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  Permanent
                </span>
              </div>
            </div>
          )}

          <p className="text-[11px] text-sky-300/70 border-t border-white/10 pt-2.5 leading-snug">
            Your Squad. His Demands. Keep at least 3 Hot Teammates and complete this objective to unlock Final Whistle (+20 points) and win the match.
          </p>
        </Modal>
      )}
    </>
  );
};

export const MysterymanRevealOverlay: React.FC<{
  mysteryman: MysterymanObjectiveSnapshot;
  onDismiss: () => void;
}> = ({ mysteryman, onDismiss }) => {
  const [done, setDone] = useState(false);

  const objectiveCode =
    (mysteryman.id && MYSTERYMAN_OBJECTIVES.find((o) => o.id === mysteryman.id)?.code) || '??';

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setDone(true);
      return;
    }
    const timer = window.setTimeout(() => setDone(true), 920);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (!done) setDone(true);
        else onDismiss();
      } else if ((e.key === ' ' || e.key === 'Enter') && !done) {
        e.preventDefault();
        setDone(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [done, onDismiss]);

  return (
    <div
      className="sb-mm-reveal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Mysteryman private demand revealed"
      onClick={() => {
        if (!done) setDone(true);
      }}
    >
      <div className="sb-mm-reveal-spotlight" aria-hidden="true" />

      <div
        className={`sb-mm-reveal-dossier ${done ? 'sb-mm-reveal-done' : ''}`}
        onClick={(e) => {
          if (done) e.stopPropagation();
        }}
      >
        <span className="sb-mm-reticle sb-mm-reticle--tl" aria-hidden="true" />
        <span className="sb-mm-reticle sb-mm-reticle--tr" aria-hidden="true" />
        <span className="sb-mm-reticle sb-mm-reticle--bl" aria-hidden="true" />
        <span className="sb-mm-reticle sb-mm-reticle--br" aria-hidden="true" />

        <div className="flex flex-col items-center text-center gap-3.5">
          <div className="sb-mm-reveal-portrait">
            <span className="sb-mm-reveal-portrait-ring" aria-hidden="true" />
            <MysterymanAvatar size="lg" />
          </div>

          <div
            className="sb-mm-reveal-step space-y-0.5"
            style={{ '--mm-delay': '220ms' } as React.CSSProperties}
          >
            <div className="font-display text-lg font-black uppercase tracking-[0.14em] text-white">
              Mysteryman
            </div>
            <div className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-amber-300">
              Private Demand
            </div>
          </div>

          <div className="sb-mm-reveal-divider" aria-hidden="true" />

          <div className="sb-mm-reveal-stamp space-y-1">
            <div className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-amber-300/85 tabular-nums">
              Demand {objectiveCode}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-white leading-none">
              {mysteryman.name}
            </h2>
          </div>

          {mysteryman.demandQuote && (
            <p
              className="sb-mm-reveal-step text-sm text-sky-100/95 italic leading-relaxed max-w-sm"
              style={{ '--mm-delay': '460ms' } as React.CSSProperties}
            >
              &ldquo;{mysteryman.demandQuote}&rdquo;
            </p>
          )}

          <div
            className="sb-mm-reveal-step w-full border-t border-white/10 pt-3 space-y-2 text-xs text-left"
            style={{ '--mm-delay': '540ms' } as React.CSSProperties}
          >
            <div className="flex items-start justify-between gap-3">
              <span className="text-sky-300/75 shrink-0">Requirement</span>
              <span className="text-right font-semibold text-white">
                {mysteryman.requirement}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sky-300/75 shrink-0">Snatch Shield</span>
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Permanent
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 tabular-nums">
              <span className="text-sky-300/75 shrink-0">Final Whistle</span>
              <span className="font-mono font-bold text-amber-300">
                3+ TM + Demand = +20P
              </span>
            </div>
          </div>

          <div
            className="sb-mm-reveal-step w-full pt-2 flex flex-col items-center gap-2"
            style={{ '--mm-delay': '640ms' } as React.CSSProperties}
          >
            <Button variant="gold" size="md" className="w-full" onClick={onDismiss}>
              Accept Demand
            </Button>
            {!done && (
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-amber-200/60">
                Tap anywhere to skip
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const MysterymanApprovesOverlay: React.FC<{ onDismiss: () => void }> = ({ onDismiss }) => {
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, 3600);
    return () => window.clearTimeout(timer);
  }, [onDismiss]);

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center pointer-events-none px-4"
      role="status"
      aria-live="polite"
    >
      <div className="sb-mm-approves-card pointer-events-auto max-w-sm w-full rounded-2xl p-5 text-center animate-overlay-pop">
        <span className="sb-mm-reticle sb-mm-reticle--tl !border-emerald-300/80" aria-hidden="true" />
        <span className="sb-mm-reticle sb-mm-reticle--tr !border-emerald-300/80" aria-hidden="true" />
        <span className="sb-mm-reticle sb-mm-reticle--bl !border-emerald-300/80" aria-hidden="true" />
        <span className="sb-mm-reticle sb-mm-reticle--br !border-emerald-300/80" aria-hidden="true" />
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="absolute top-3 right-3 w-7 h-7 rounded-full flex items-center justify-center text-sky-200/70 hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
        <div className="flex justify-center mb-3">
          <div className="relative">
            <span className="sb-mm-approves-ring" aria-hidden="true" />
            <MysterymanAvatar size="lg" />
          </div>
        </div>
        <div className="inline-flex items-center gap-1.5 text-emerald-300 font-display font-black uppercase tracking-[0.1em] text-base">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Mysteryman Approves</span>
        </div>
        <div className="my-2.5 h-px w-full bg-gradient-to-r from-transparent via-emerald-400/60 to-transparent" />
        <p className="text-xs text-sky-100/90 leading-relaxed">
          Your squad meets my expectations. Now prove it&apos;s the best.
        </p>
      </div>
    </div>
  );
};

