import React from 'react';
import { Lock } from 'lucide-react';
import type { HotRushMatchSnapshotState } from '../types/multiplayer';

interface HotRushButtonProps {
  hotRush: Pick<HotRushMatchSnapshotState, 'myUsed' | 'canTrigger'> & { activeEvent: unknown };
  hotPlayerRevealed: boolean;
  onTrigger: () => void;
}

/** Flame tongues along the bar: [left %, width in bar heights, visible height %, seconds per flicker]. Taller at the ends, low behind the label. */
const BACK_TONGUES = [
  [0, 0.8, 122, 1.1], [7, 0.75, 104, 0.9], [15, 0.8, 112, 1.25], [23, 0.75, 88, 1.0], [32, 0.8, 78, 1.15],
  [41, 0.75, 70, 0.95], [50, 0.8, 76, 1.2], [59, 0.75, 68, 1.05], [68, 0.8, 80, 0.9], [77, 0.75, 92, 1.2],
  [85, 0.8, 110, 1.0], [93, 0.75, 106, 1.15], [100, 0.8, 124, 0.95],
];
const FRONT_TONGUES = [
  [2, 0.5, 78, 0.8], [10, 0.45, 62, 0.95], [18, 0.5, 56, 0.75], [27, 0.45, 40, 0.9], [37, 0.45, 32, 0.8],
  [47, 0.45, 34, 0.95], [56, 0.45, 30, 0.75], [65, 0.45, 36, 0.85], [74, 0.45, 42, 0.95], [82, 0.5, 58, 0.8],
  [90, 0.45, 64, 0.9], [98, 0.5, 80, 0.75],
];
const EMBERS = [[6, 1.7], [21, 2.3], [38, 2.0], [57, 2.5], [73, 1.9], [88, 2.2]];

const tongueStyle = ([left, width, height, seconds]: number[], index: number) =>
  ({
    left: `${left}%`,
    '--tongue-w': width * 1.2,
    height: `${height + 22}%`,
    animationDuration: `${seconds}s`,
    animationDelay: `${-((index * 0.37) % seconds)}s`,
  }) as React.CSSProperties;

const RushFire: React.FC = () => (
  <span className="sb-rush-fire" aria-hidden="true">
    {BACK_TONGUES.map((tongue, index) => (
      <i key={`back-${index}`} className="is-back" style={tongueStyle(tongue, index)} />
    ))}
    {FRONT_TONGUES.map((tongue, index) => (
      <i key={`front-${index}`} className="is-front" style={tongueStyle(tongue, index)} />
    ))}
    {EMBERS.map(([left, seconds], index) => (
      <b
        key={`ember-${index}`}
        style={{ left: `${left}%`, animationDuration: `${seconds}s`, animationDelay: `${-index * 0.6}s` }}
      />
    ))}
  </span>
);

/** Bar above the deck: each Mystery Mode manager unlocks it after revealing the Hot Player and can use it once per game. */
export const HotRushButton: React.FC<HotRushButtonProps> = ({
  hotRush,
  hotPlayerRevealed,
  onTrigger,
}) => {
  const isLocked = !hotPlayerRevealed;
  const isUsed = hotRush.myUsed;
  const isLive = !isLocked && !isUsed && Boolean(hotRush.activeEvent);
  const canTrigger = !isLocked && !isUsed && !isLive && hotRush.canTrigger;

  const title = isLocked
    ? 'Reveal the Hot Player (5+ Gold, Elite, or Legend cards) to unlock Hot Rush'
    : isUsed
    ? 'Hot Rush already used this game'
    : isLive
    ? 'Another manager is using Hot Rush'
    : canTrigger
    ? 'Use Hot Rush: get a random Hot Player teammate (once per game)'
    : 'No Hot Player teammates remaining in the deck';

  const stateClass = isLocked
    ? 'is-locked'
    : canTrigger
    ? 'is-ready'
    : isLive
    ? 'is-live'
    : '';

  return (
    <button
      type="button"
      className={`sb-rush-btn ${stateClass}`}
      disabled={!canTrigger}
      onClick={canTrigger ? onTrigger : undefined}
      title={title}
      aria-label={title}
    >
      {(canTrigger || isLive) && <RushFire />}
      {isLocked && <Lock className="sb-rush-lock" aria-hidden="true" />}
      <span>Hot Rush</span>
    </button>
  );
};
