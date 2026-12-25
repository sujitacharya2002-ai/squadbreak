import React from 'react';
import { Bot, ChevronDown, User, Users, X } from 'lucide-react';
import type { ArenaLayoutMode } from '../hooks/useAdaptiveArena';

export interface ArenaParticipantItem {
  id: string | number;
  name: string;
  subtitle?: string;
  scoreLabel: string;
  statusLabel: string;
  isYou?: boolean;
  isActiveTurn?: boolean;
  isInspected?: boolean;
  isBot?: boolean;
  isConnected?: boolean;
  isEliminated?: boolean;
  clickable?: boolean;
  onClick?: () => void;
}

interface AdaptiveParticipantBarProps {
  mode: ArenaLayoutMode;
  participants: ArenaParticipantItem[];
  stripBgClass?: string;
  variant?: 'strip' | 'bars';
  tone?: 'dark' | 'stadium';
  onOpenParticipantsDrawer?: () => void;
}

/**
 * Participant-aware match bar supporting 2, 3, 4, or 5 players (humans & AI bots).
 * Automatically adapts density and layout without wrapping into tall multi-row headers
 * or clipping opponent statuses.
 */
export const AdaptiveParticipantBar: React.FC<AdaptiveParticipantBarProps> = ({
  mode,
  participants,
  stripBgClass = 'bg-black/35',
  variant = 'strip',
  tone = 'dark',
  onOpenParticipantsDrawer,
}) => {
  const count = participants.length;
  const activeParticipant =
    participants.find((p) => p.isActiveTurn) ??
    participants.find((p) => p.isYou) ??
    participants[0];

  // Mobile landscape uses an ultra-compact single-row summary chip strip to maximize vertical pitch space
  if (mode === 'mobile-landscape') {
    return (
      <div
        className={`shrink-0 border-b border-white/10 ${stripBgClass} px-1.5 py-0.5 flex items-center justify-between gap-1.5 min-w-0`}
      >
        <div className="flex items-center gap-1 min-w-0 sb-scroll-strip">
          {participants.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={!p.clickable}
              onClick={p.onClick}
              className={`rounded border px-1.5 py-0.5 flex items-center gap-1 text-[10px] leading-none shrink-0 transition-colors ${
                p.isInspected
                  ? 'border-amber-400 bg-amber-950/60 text-amber-100 cursor-pointer'
                  : p.isActiveTurn
                  ? 'border-red-400 bg-[#C8102E]/85 text-white'
                  : 'border-blue-400/25 bg-[#051438] text-slate-200'
              } ${p.clickable ? 'cursor-pointer hover:border-white/40' : 'cursor-default'}`}
            >
              <User className="w-2.5 h-2.5 shrink-0 opacity-85" aria-hidden="true" />
              <span className="font-bold max-w-[72px] truncate">{p.name}</span>
              {p.scoreLabel && (
                <span className="font-mono text-[9.5px] text-blue-200 tabular-nums">
                  {p.scoreLabel}
                </span>
              )}
              {p.isActiveTurn && p.statusLabel && (
                <span className="font-mono text-[9px] font-bold text-amber-300">
                  {p.statusLabel}
                </span>
              )}
            </button>
          ))}
        </div>

        {onOpenParticipantsDrawer && count > 2 && (
          <button
            type="button"
            onClick={onOpenParticipantsDrawer}
            title="View all participants"
            className="inline-flex items-center gap-1 rounded border border-blue-400/30 bg-[#081F56] px-1.5 py-0.5 text-[9.5px] font-mono font-bold text-white shrink-0 cursor-pointer"
          >
            <Users className="w-3 h-3 text-blue-300" />
            <span>{count}P</span>
          </button>
        )}
      </div>
    );
  }

  // Mobile Portrait: sleek compact participant strip with quick table-drawer button for 4-5 players
  if (mode === 'mobile-portrait') {
    return (
      <div
        className={`shrink-0 border-b border-blue-400/20 ${stripBgClass} px-1.5 py-1 flex items-center gap-1.5 min-w-0`}
      >
        <div className="flex-1 min-w-0 flex items-center gap-1 sb-scroll-strip">
          {participants.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={!p.clickable}
              onClick={p.onClick}
              className={`rounded-md border px-2 py-0.5 flex items-center gap-1.5 text-left shrink-0 transition-colors ${
                p.isInspected
                  ? 'border-amber-400 bg-amber-950/60 cursor-pointer'
                  : p.isActiveTurn
                  ? 'border-red-400 bg-[#C8102E]/80'
                  : 'border-blue-400/25 bg-[#051438]'
              } ${p.clickable ? 'cursor-pointer hover:border-white/40' : 'cursor-default'}`}
            >
              <User className="w-3 h-3 shrink-0 text-blue-300" aria-hidden="true" />
              <span className="text-[10.5px] font-bold text-white max-w-[82px] truncate">
                {p.name}
              </span>
              {p.scoreLabel && (
                <span className="font-mono text-[10px] text-blue-200 tabular-nums font-bold">
                  {p.scoreLabel}
                </span>
              )}
              {p.statusLabel && (
                <span
                  className={`font-mono text-[9.5px] font-bold ${
                    p.isActiveTurn ? 'text-amber-300' : 'text-blue-300/90'
                  }`}
                >
                  {p.statusLabel}
                </span>
              )}
            </button>
          ))}
        </div>

        {onOpenParticipantsDrawer && (
          <button
            type="button"
            onClick={onOpenParticipantsDrawer}
            aria-label={`View all ${count} participants`}
            title={`Table Standings (${count} Players) · Active: ${activeParticipant?.name ?? ''}`}
            className="inline-flex items-center gap-0.5 h-6 px-1.5 rounded-md border border-blue-400/30 bg-[#081F56] text-[10px] font-mono font-bold text-white shrink-0 cursor-pointer"
          >
            <Users className="w-3 h-3 text-blue-300" />
            <span>{count}</span>
            <ChevronDown className="w-2.5 h-2.5 opacity-75" />
          </button>
        )}
      </div>
    );
  }

  if (variant === 'bars') {
    const isStadium = tone === 'stadium';
    return (
      <div className="relative z-10 shrink-0 px-3.5 pb-1 flex items-center gap-2.5">
        {participants.map((p) => {
          const isHighlighted = !p.isEliminated && (p.isActiveTurn || p.isInspected);
          return (
            <button
              key={p.id}
              type="button"
              disabled={!p.clickable}
              onClick={p.onClick}
              title={[p.name, p.subtitle, p.scoreLabel, p.statusLabel].filter(Boolean).join(' · ')}
              className={`flex-1 min-w-0 h-7 rounded-full border px-3.5 flex items-center justify-center gap-2 transition-all ${
                p.isEliminated
                  ? 'border-rose-500/45 bg-[#1B0712]/80 text-rose-200/65 opacity-70'
                  : isStadium
                  ? p.isInspected
                    ? 'border-amber-300 bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#92400E] text-white shadow-[0_0_16px_rgba(251,191,36,0.28)]'
                    : isHighlighted
                    ? 'border-[#FB7185] bg-gradient-to-r from-[#990F22] via-[#E11D38] to-[#990F22] text-white shadow-[0_0_18px_rgba(225,29,56,0.42)]'
                    : 'border-[#3B82F6]/70 bg-gradient-to-r from-[#061844] via-[#0B286B] to-[#061844] text-white shadow-[0_2px_10px_rgba(2,10,36,0.45)]'
                  : p.isInspected
                  ? 'border-amber-300/80 bg-gradient-to-r from-amber-900/85 via-amber-800/80 to-amber-900/85 text-amber-50 shadow-[0_0_16px_rgba(251,191,36,0.22)] backdrop-blur-md'
                  : isHighlighted
                  ? 'border-red-400 bg-gradient-to-r from-[#990F22] via-[#E11D38] to-[#990F22] text-white shadow-[0_0_18px_rgba(225,29,56,0.34)] backdrop-blur-md'
                  : 'border-blue-400/50 bg-gradient-to-r from-[#061844] via-[#0B286B] to-[#061844] text-slate-100 backdrop-blur-md'
              } ${
                p.clickable
                  ? isStadium
                    ? 'cursor-pointer hover:border-amber-300'
                    : 'cursor-pointer hover:border-blue-300/80'
                  : 'cursor-default'
              }`}
            >
              {p.isBot ? (
                <Bot className="w-3.5 h-3.5 shrink-0 opacity-90" aria-hidden="true" />
              ) : (
                <User className="w-3.5 h-3.5 shrink-0 opacity-95" aria-hidden="true" />
              )}
              <span
                className={`font-display text-xs font-extrabold tracking-wide truncate ${
                  p.isEliminated ? 'line-through' : ''
                }`}
              >
                {p.name}
              </span>
              {p.isEliminated && (
                <span className="shrink-0 font-mono text-[9.5px] font-black uppercase text-rose-300">
                  OUT
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  // Desktop & Compact Split: compact broadcast strip with clean active-turn highlight and visible opponent scores
  return (
    <div
      className={`shrink-0 border-b border-blue-400/20 ${stripBgClass} px-3.5 py-1 flex items-center gap-2 sb-scroll-strip`}
    >
      {participants.map((p, idx) => {
        const showHighlight = p.isActiveTurn || p.isInspected || p.isYou;
        const nameParts = p.name.trim().split(' ');
        const hasMultipleWords = nameParts.length > 1;
        return (
          <React.Fragment key={p.id}>
            {idx > 0 && (
              <span aria-hidden="true" className="h-3.5 w-px bg-white/15 shrink-0" />
            )}

            {showHighlight ? (
              <button
                type="button"
                disabled={!p.clickable}
                onClick={p.onClick}
                className={`rounded-md border px-2 py-0.5 flex items-center gap-2 text-left transition-colors shrink-0 ${
                  p.isInspected
                    ? 'border-amber-400/75 bg-amber-950/60 cursor-pointer'
                    : p.isActiveTurn
                    ? 'border-red-400/80 bg-[#7F0D1D]'
                    : 'border-blue-400/35 bg-[#081F56]'
                } ${p.clickable ? 'cursor-pointer hover:border-blue-300' : 'cursor-default'}`}
              >
                <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-white whitespace-nowrap">
                  <User
                    className={`w-3 h-3 shrink-0 ${
                      p.isInspected
                        ? 'text-amber-300'
                        : p.isActiveTurn
                        ? 'text-red-300'
                        : 'text-blue-300'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{p.name}</span>
                  {p.subtitle ? (
                    <span className="font-mono text-[10.5px] font-semibold text-blue-200/85">
                      {p.subtitle}
                    </span>
                  ) : null}
                </span>
                {p.scoreLabel && (
                  <span className="font-mono text-[11px] text-[#ECC953] tabular-nums font-extrabold">
                    {p.scoreLabel}
                  </span>
                )}
                {p.statusLabel && (
                  <span
                    className={`font-mono text-[10px] font-extrabold uppercase tracking-wide whitespace-nowrap ${
                      p.isActiveTurn
                        ? 'text-red-200'
                        : p.isInspected
                        ? 'text-amber-300'
                        : 'text-blue-200'
                    }`}
                  >
                    {p.isActiveTurn && p.isYou ? `TURN · ${p.statusLabel}` : p.statusLabel}
                  </span>
                )}
              </button>
            ) : (
              <button
                type="button"
                disabled={!p.clickable}
                onClick={p.onClick}
                title={[p.name, p.subtitle, p.scoreLabel, p.statusLabel].filter(Boolean).join(' · ')}
                className={`rounded-md px-2 py-0.5 flex items-center gap-1.5 text-left transition-colors shrink-0 ${
                  p.clickable
                    ? 'cursor-pointer hover:bg-white/5'
                    : 'cursor-default'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold whitespace-nowrap">
                  <User className="w-3 h-3 shrink-0 text-slate-300/80" aria-hidden="true" />
                  {idx === 2 && hasMultipleWords ? (
                    <>
                      <span className="text-amber-300">{nameParts[0]}</span>{' '}
                      <span className="text-white/95">{nameParts.slice(1).join(' ')}</span>
                    </>
                  ) : (
                    <span className="text-white/90">{p.name}</span>
                  )}
                </span>
                {p.scoreLabel && (
                  <span className="font-mono text-[10.5px] font-extrabold text-blue-300 tabular-nums">
                    {p.scoreLabel}
                  </span>
                )}
                {p.clickable && p.statusLabel && (
                  <span className="font-mono text-[10px] font-bold text-amber-300 uppercase">
                    {p.statusLabel}
                  </span>
                )}
              </button>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

interface ArenaIntelDrawerProps {
  open: boolean;
  title: string;
  subtitle?: string;
  mode: ArenaLayoutMode;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Reusable expandable intel drawer for secondary game statistics, rank requirements,
 * teammates, special player details, and participant rosters on compact/mobile viewports.
 * Renders as a bottom sheet in portrait and a crisp side drawer in landscape/compact modes.
 */
export const ArenaIntelDrawer: React.FC<ArenaIntelDrawerProps> = ({
  open,
  title,
  subtitle,
  mode,
  onClose,
  children,
}) => {
  if (!open) return null;

  const isBottomSheet = mode === 'mobile-portrait';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      className={`fixed inset-0 z-[72] bg-black/70 backdrop-blur-sm flex ${
        isBottomSheet ? 'items-end justify-center' : 'items-stretch justify-start'
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`animate-overlay-pop flex flex-col border border-blue-400/40 bg-[#041033]/95 text-white shadow-2xl overflow-hidden ${
          isBottomSheet
            ? 'w-full max-w-xl max-h-[calc(82*var(--vh))] rounded-t-2xl border-b-0 pb-[var(--sb-safe-bottom)]'
            : 'w-[min(360px,calc(86*var(--vw)))] h-full border-l-0 border-y-0 rounded-r-2xl pl-[var(--sb-safe-left)]'
        }`}
      >
        <div className="shrink-0 flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-blue-400/20 bg-[#020B24]/60">
          <div className="min-w-0">
            <h3 className="font-display text-sm font-extrabold text-white truncate">{title}</h3>
            {subtitle && (
              <div className="font-mono text-[10px] text-blue-200/90 truncate">{subtitle}</div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="w-8 h-8 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5">{children}</div>
      </div>
    </div>
  );
};

interface AdaptiveArenaWorkspaceProps {
  mode: ArenaLayoutMode;
  intelArea?: React.ReactNode;
  showThreeColumn?: boolean;
  pitchArea: React.ReactNode;
  dockArea: React.ReactNode;
  bottomArea?: React.ReactNode;
  className?: string;
}

/**
 * Viewport-locked adaptive interactive game workspace.
 * - 3-col desktop / wide compact: External Left Intel Sidebar + Center Framed Pitch + Right Command Dock (+ optional full-width bottom strip)
 * - 2-col compact / mobile-landscape: Side-by-side pitch (left) + compact cockpit (right)
 * - mobile-portrait: Full-formation pitch (flex-1) + Bottom gameplay cockpit dock (zero page scroll)
 */
export const AdaptiveArenaWorkspace: React.FC<AdaptiveArenaWorkspaceProps> = ({
  mode,
  intelArea,
  showThreeColumn = false,
  pitchArea,
  dockArea,
  bottomArea,
  className = '',
}) => {
  if (mode === 'mobile-portrait') {
    return (
      <div
        className={`flex-1 min-h-0 flex flex-col overflow-hidden ${className}`}
        data-arena-mode={mode}
      >
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">{pitchArea}</div>
        <div className="shrink-0 overflow-hidden">{dockArea}</div>
      </div>
    );
  }

  if (showThreeColumn && intelArea && (mode === 'desktop' || mode === 'compact')) {
    if (bottomArea) {
      return (
        <div
          className={`flex-1 min-h-0 flex flex-col overflow-hidden ${className}`}
          data-arena-mode={mode}
        >
          <div className={`flex-1 min-h-0 overflow-hidden sb-arena-grid-3col sb-arena-grid-3col--${mode}`}>
            {intelArea}
            {pitchArea}
            {dockArea}
          </div>
          <div className="shrink-0">{bottomArea}</div>
        </div>
      );
    }

    return (
      <div
        className={`flex-1 min-h-0 overflow-hidden sb-arena-grid-3col sb-arena-grid-3col--${mode} ${className}`}
        data-arena-mode={mode}
      >
        {intelArea}
        {pitchArea}
        {dockArea}
      </div>
    );
  }

  return (
    <div
      className={`flex-1 min-h-0 overflow-hidden sb-arena-grid sb-arena-grid--${mode} ${className}`}
      data-arena-mode={mode}
    >
      {pitchArea}
      {dockArea}
    </div>
  );
};
