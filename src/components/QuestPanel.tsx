import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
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
import {
  QUEST_EXACT_GOLD_TO_REVEAL,
  QUEST_FINAL_WHISTLE_BONUS,
  type QuestObjectiveId,
} from '../config/questObjectives';
import { ArenaPanel } from './ArenaPanels';
import { useGameCanvasPortalTarget } from './GameViewport';
import { Button } from './ui';

interface QuestObjectivePanelProps {
  quest: QuestMatchSnapshotState;
  hotPlayerRevealed: boolean;
  onInspectDetails?: () => void;
}

const Meter: React.FC<{ label: string; value: string; ratio: number; done: boolean }> = ({
  label,
  value,
  ratio,
  done,
}) => (
  <div className={`sb-quest-meter ${done ? 'is-done' : ''}`}>
    <span>{label}</span>
    <strong className="tabular-nums">{value}</strong>
    <i aria-hidden="true">
      <b style={{ transform: `scaleX(${Math.min(1, ratio)})` }} />
    </i>
  </div>
);

/** The quest every manager is racing to finish. Until the Hot Player is known, it shows the Gold cards needed first. */
export const QuestObjectivePanel: React.FC<QuestObjectivePanelProps> = ({
  quest,
  hotPlayerRevealed,
  onInspectDetails,
}) => {
  const { myObjective: goal, roundNumber } = quest;
  return (
    <button
      type="button"
      onClick={onInspectDetails}
      className="sb-quest-panel"
      aria-label={`Quest: ${goal.name}. ${goal.primaryProgressText}. Hot Teammates ${goal.hotTeammatesCount} of ${goal.hotTeammatesRequired}. See the details`}
    >
      <ArenaPanel title="Quest" meta={goal.completed ? 'Done' : `Round ${roundNumber}`} bodyClassName="sb-quest-body">
        <strong className="sb-quest-name">{goal.name}</strong>
        {goal.id !== 'HOT_POT' && (
          <Meter
            label={goal.id === 'BALANCED' ? '' : goal.primaryLabel}
            value={goal.primaryProgressText.replace(/ PTS$/, '')}
            ratio={goal.objectiveRatio}
            done={goal.primaryMet}
          />
        )}
        {hotPlayerRevealed ? (
          <Meter
            label="Hot Teammates"
            value={`${goal.hotTeammatesCount}/${goal.hotTeammatesRequired}`}
            ratio={goal.chemistryRatio}
            done={goal.teammatesMet}
          />
        ) : (
          <Meter
            label="Gold or higher"
            value={`${Math.min(QUEST_EXACT_GOLD_TO_REVEAL, goal.exactGoldCount)}/${QUEST_EXACT_GOLD_TO_REVEAL}`}
            ratio={goal.exactGoldCount / QUEST_EXACT_GOLD_TO_REVEAL}
            done={goal.exactGoldCount >= QUEST_EXACT_GOLD_TO_REVEAL}
          />
        )}
      </ArenaPanel>
    </button>
  );
};

const MISSIONS: Record<QuestObjectiveId, string | null> = {
  BALANCED: 'Hold 4 Silver, 5 Gold and 2 Elite players. A Legend can fill in for any of them.',
  DREAM_TEAM: 'Hold 3 Legends.',
  HIGH_RATE: 'Reach 85 total points. Power card and Hot Teammate bonuses count.',
  GOLD_MINE: 'Hold 8 Gold or Legend players. Elite players do not count.',
  HOT_POT: null,
};

interface QuestRevealedOverlayProps {
  quest: QuestMatchSnapshotState;
  onDismiss: () => void;
}

/** The shared quest, shown to every manager when the match starts and again from the quest panel. */
export const QuestRevealedOverlay: React.FC<QuestRevealedOverlayProps> = ({ quest, onDismiss }) => {
  const portalTarget = useGameCanvasPortalTarget();
  const { myObjective } = quest;
  const mission = MISSIONS[myObjective.id];
  const steps = [
    {
      icon: <Crown aria-hidden="true" />,
      title: 'Find the Hot Player',
      text: `The first manager with ${QUEST_EXACT_GOLD_TO_REVEAL} Gold or higher players picks the Hot Player for everyone.`,
    },
    {
      icon: <Flame aria-hidden="true" />,
      title: `Get ${myObjective.hotTeammatesRequired} Hot Teammates`,
      text: 'They share a team with the Hot Player.',
    },
    ...(mission ? [{ icon: <Target aria-hidden="true" />, title: 'Finish the mission', text: mission }] : []),
  ];

  const content = (
    <div className="sb-quest-reveal" role="dialog" aria-modal="true" aria-labelledby="sb-quest-reveal-title">
      <div className="sb-quest-reveal-backdrop" onClick={onDismiss} aria-hidden="true" />
      <div className="sb-quest-box">
        <header>
          <small>Same quest for everyone</small>
          <h1 id="sb-quest-reveal-title">{myObjective.name}</h1>
        </header>
        <ol>
          {steps.map((step) => (
            <li key={step.title}>
              {step.icon}
              <div>
                <strong>{step.title}</strong>
                <span>{step.text}</span>
              </div>
            </li>
          ))}
        </ol>
        <p>Then blow the Final Whistle for +{QUEST_FINAL_WHISTLE_BONUS} points.</p>
        <Button variant="gold" size="lg" onClick={onDismiss} className="px-10">
          {quest.roundNumber <= 1 ? 'Start Quest' : 'Back to match'}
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
