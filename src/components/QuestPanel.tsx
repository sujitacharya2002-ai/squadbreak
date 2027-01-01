import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Compass,
  Crown,
  Flame,
  Shield,
  Sparkles,
  Swords,
  Target,
  Zap,
} from 'lucide-react';
import type {
  QuestEventNotification,
  QuestMatchSnapshotState,
} from '../types/multiplayer';
import { useGameCanvasPortalTarget } from './GameViewport';
import { Button } from './ui';

interface QuestObjectivePanelProps {
  quest: QuestMatchSnapshotState;
  squadPoints: number;
  hotPlayerRevealed: boolean;
  onInspectDetails?: () => void;
}

/** Compact live Quest objective tracker shown inside the Quest Mode arena. */
export const QuestObjectivePanel: React.FC<QuestObjectivePanelProps> = ({
  quest,
  squadPoints,
  hotPlayerRevealed,
  onInspectDetails,
}) => {
  const { myObjective, phase, roundNumber, maxRounds } = quest;
  const isHotPot = myObjective.id === 'HOT_POT';
  const primaryPct = Math.min(100, Math.round(myObjective.objectiveRatio * 100));
  const tmPct = Math.min(100, Math.round(myObjective.chemistryRatio * 100));
  const isComplete = myObjective.completed;
  const isFinal = phase === 'FINAL_RESPONSE';

  return (
    <button
      type="button"
      onClick={onInspectDetails}
      className={`sb-quest-panel ${isComplete ? 'is-complete' : ''} ${isFinal ? 'is-final' : ''}`}
      aria-label={`Quest Objective: ${myObjective.name}. ${myObjective.primaryProgressText}. Hot Teammates ${myObjective.hotTeammatesCount} of ${myObjective.hotTeammatesRequired}.`}
    >
      <div className="sb-quest-panel__head">
        <span className="sb-quest-panel__brand">
          <Compass className="w-3.5 h-3.5" aria-hidden="true" />
          QUEST
        </span>
        <span className="sb-quest-panel__round tabular-nums">
          R{Math.min(roundNumber, maxRounds)}/{maxRounds}
        </span>
      </div>

      <div className="sb-quest-panel__title-row">
        <strong className="sb-quest-panel__name">{myObjective.name}</strong>
        {isComplete && (
          <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" aria-label="Quest complete" />
        )}
      </div>

      {isHotPot ? (
        <div className="sb-quest-meter">
          <div className="sb-quest-meter__label">
            <span>Hot Teammates</span>
            <strong className="tabular-nums">
              {myObjective.hotTeammatesCount}/{myObjective.hotTeammatesRequired}
            </strong>
          </div>
          <div className="sb-quest-meter__track">
            <span
              className={`sb-quest-meter__fill ${myObjective.teammatesMet ? 'is-done' : 'is-hot'}`}
              style={{ transform: `scaleX(${tmPct / 100})` }}
            />
          </div>
        </div>
      ) : (
        <div className="sb-quest-panel__meters">
          <div className="sb-quest-meter">
            <div className="sb-quest-meter__label">
              <span>{myObjective.primaryLabel}</span>
              <strong className="tabular-nums">{myObjective.primaryProgressText}</strong>
            </div>
            <div className="sb-quest-meter__track">
              <span
                className={`sb-quest-meter__fill ${myObjective.primaryMet ? 'is-done' : 'is-gold'}`}
                style={{ transform: `scaleX(${primaryPct / 100})` }}
              />
            </div>
          </div>

          <div className="sb-quest-meter">
            <div className="sb-quest-meter__label">
              <span>Hot TM</span>
              <strong className="tabular-nums">
                {myObjective.hotTeammatesCount}/{myObjective.hotTeammatesRequired}
              </strong>
            </div>
            <div className="sb-quest-meter__track">
              <span
                className={`sb-quest-meter__fill ${myObjective.teammatesMet ? 'is-done' : 'is-hot'}`}
                style={{ transform: `scaleX(${tmPct / 100})` }}
              />
            </div>
          </div>
        </div>
      )}

      <div className="sb-quest-panel__foot tabular-nums">
        <span>{squadPoints} pts</span>
        <span>
          {hotPlayerRevealed ? 'Hot Player Live' : `${myObjective.exactGoldCount}/5 Gold`}
        </span>
      </div>
    </button>
  );
};

interface QuestRevealedOverlayProps {
  quest: QuestMatchSnapshotState;
  onDismiss: () => void;
}

/** Dramatic match-start reveal of the shared Quest objective assigned to every manager. */
export const QuestRevealedOverlay: React.FC<QuestRevealedOverlayProps> = ({ quest, onDismiss }) => {
  const portalTarget = useGameCanvasPortalTarget();
  const { myObjective } = quest;
  const isHotPot = myObjective.id === 'HOT_POT';

  const content = (
    <div
      className="sb-quest-reveal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sb-quest-reveal-title"
    >
      <div className="sb-quest-reveal__backdrop" onClick={onDismiss} aria-hidden="true" />
      <div className="sb-quest-reveal__card">
        <span className="sb-quest-reveal__eyebrow">
          <Compass className="w-4 h-4" aria-hidden="true" />
          QUEST REVEALED
        </span>

        <h1 id="sb-quest-reveal-title" className="sb-quest-reveal__title">
          {myObjective.name}
        </h1>
        <p className="sb-quest-reveal__tagline">{myObjective.tagline}</p>

        <div className="sb-quest-reveal__rules">
          <div className="sb-quest-reveal__row">
            <Target className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
            <div>
              <strong>{isHotPot ? 'Chemistry Only' : 'Primary Mission'}</strong>
              <span>{myObjective.requirement}</span>
            </div>
          </div>

          <div className="sb-quest-reveal__row">
            <Flame className="w-4 h-4 text-orange-300 shrink-0" aria-hidden="true" />
            <div>
              <strong>Hot Teammates Required</strong>
              <span>
                {isHotPot
                  ? 'Collect 4 Hot Teammates (replaces the standard 3).'
                  : `Maintain at least ${myObjective.hotTeammatesRequired} Hot Teammates.`}
              </span>
            </div>
          </div>

          <div className="sb-quest-reveal__row">
            <Sparkles className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
            <div>
              <strong>Hot Player Unlock</strong>
              <span>First manager to hold 5 exact Gold players picks the Hot Player for everyone.</span>
            </div>
          </div>
        </div>

        <Button variant="gold" size="lg" onClick={onDismiss} className="w-full sm:w-auto px-8">
          Start Quest
        </Button>
      </div>
    </div>
  );

  return portalTarget ? createPortal(content, portalTarget) : content;
};

interface QuestEventToastProps {
  event: QuestEventNotification | null | undefined;
}

function getEventIcon(kind: QuestEventNotification['kind']) {
  if (kind === 'SNATCH') return <Swords className="w-4 h-4 text-rose-300" aria-hidden="true" />;
  if (kind === 'PLAYER_SHIELDED') return <Shield className="w-4 h-4 text-cyan-300" aria-hidden="true" />;
  if (kind === 'LEGEND_SACRIFICED' || kind === 'POWER_CARD_SACRIFICED')
    return <Zap className="w-4 h-4 text-amber-300" aria-hidden="true" />;
  if (kind === 'QUEST_CHAMPION' || kind === 'QUEST_COMPLETED')
    return <Crown className="w-4 h-4 text-amber-300" aria-hidden="true" />;
  if (kind === 'HOT_PLAYER_UNLOCKED' || kind === 'HOT_PLAYER_REVEALED')
    return <Flame className="w-4 h-4 text-orange-300" aria-hidden="true" />;
  return <Compass className="w-4 h-4 text-sky-300" aria-hidden="true" />;
}

/** Compact live toast banner for key Quest Mode events. */
export const QuestEventToast: React.FC<QuestEventToastProps> = ({ event }) => {
  const [visibleId, setVisibleId] = useState<string | null>(null);

  useEffect(() => {
    if (!event?.id) return;
    setVisibleId(event.id);
    const t = window.setTimeout(() => setVisibleId(null), 4200);
    return () => window.clearTimeout(t);
  }, [event?.id]);

  if (!event || visibleId !== event.id) return null;

  const toneClass =
    event.kind === 'SNATCH' || event.kind === 'QUEST_INTERRUPTED'
      ? 'is-alert'
      : event.kind === 'QUEST_COMPLETED' || event.kind === 'QUEST_CHAMPION'
      ? 'is-gold'
      : event.kind === 'FINAL_RESPONSE_ROUND'
      ? 'is-final'
      : '';

  return (
    <div key={event.id} className={`sb-quest-toast ${toneClass}`} role="status" aria-live="polite">
      <div className="sb-quest-toast__icon">{getEventIcon(event.kind)}</div>
      <div className="sb-quest-toast__copy">
        <strong>{event.title}</strong>
        <span>{event.message}</span>
      </div>
    </div>
  );
};
