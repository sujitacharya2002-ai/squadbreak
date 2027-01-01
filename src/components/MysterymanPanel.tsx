import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Lock, ShieldCheck, X } from 'lucide-react';
import type { MysterymanObjectiveSnapshot, MysterymanStatus } from '../config/mysterymanObjectives';
import { ArenaPanel } from './ArenaPanels';
import { Modal } from './ui';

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
          alt="Mysteryman club owner"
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
                Club Owner · Private Demand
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
            Your Squad. His Demands. Keep at least 3 Hot Teammates and complete this objective to qualify for victory, then maximize your squad points until Full Time.
          </p>
        </Modal>
      )}
    </>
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
      <div className="pointer-events-auto relative max-w-sm w-full rounded-2xl border border-emerald-400/70 bg-gradient-to-b from-[#0C2644]/96 via-[#081A36]/96 to-[#040E24]/98 p-5 text-center shadow-[0_24px_70px_rgba(0,0,0,0.65)] animate-overlay-pop">
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="absolute top-3 right-3 w-7 h-7 rounded-full flex items-center justify-center text-sky-200/70 hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
        <div className="flex justify-center mb-3">
          <MysterymanAvatar size="lg" />
        </div>
        <div className="inline-flex items-center gap-1.5 text-emerald-300 font-display font-black uppercase tracking-[0.08em] text-base">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Mysteryman Approves</span>
        </div>
        <p className="mt-1.5 text-xs text-sky-100/90 leading-relaxed">
          Your squad meets my expectations. Now prove it&apos;s the best.
        </p>
      </div>
    </div>
  );
};
