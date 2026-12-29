import React from 'react';
import type { MysteryFinalObjectiveStatus, MysteryStep, MysteryStepId } from '../config/mysteryObjectives';
import { ArenaPanel } from './ArenaPanels';

const STEP_ORDER: readonly MysteryStepId[] = ['GOLD', 'TEAMMATES', 'FINAL'];

/** Mystery Mode's objectives, one at a time, for every sport. */
export const MysteryObjectives: React.FC<{
  step: MysteryStep;
  finalObjective: MysteryFinalObjectiveStatus | null;
}> = ({ step, finalObjective }) => {
  const ready = step.id === 'WHISTLE';
  const stepIndex = ready ? STEP_ORDER.length : STEP_ORDER.indexOf(step.id);
  const progress = Math.min(1, Math.max(0, step.current / Math.max(1, step.target)));
  return (
    <ArenaPanel
      title="OBJECTIVE"
      meta={ready ? 'DONE' : `${stepIndex + 1}/${STEP_ORDER.length}`}
      bodyClassName="sb-mystery-goal"
    >
      <div className="sb-mystery-goal-steps" aria-hidden="true">
        {STEP_ORDER.map((id, i) => (
          <i key={id} data-state={i < stepIndex ? 'done' : i === stepIndex ? 'now' : 'next'} />
        ))}
      </div>
      <div key={step.id} className="sb-mystery-goal-now" data-step={step.id} aria-live="polite">
        {step.id === 'FINAL' && finalObjective && (
          <span className="sb-mystery-goal-tag">{finalObjective.name}</span>
        )}
        <strong>{step.title}</strong>
        {!ready && (
          <div className="sb-mystery-goal-progress">
            <span className="sb-mystery-goal-bar">
              <i style={{ width: `${Math.round(progress * 100)}%` }} />
            </span>
            <b>
              {step.current}/{step.target}
            </b>
          </div>
        )}
        <span className="sb-mystery-goal-hint">{step.hint}</span>
      </div>
    </ArenaPanel>
  );
};
