import React from 'react';
import { ArrowRight } from 'lucide-react';
import { HUB_SPORTS, type HubSportDef, type HubSportId } from '../data/sportsConfig';
import { HomeTopBar, type HomeTopBarProps } from './HomeTopBar';
import { Stage } from './ui';

interface SportPickerPageProps extends HomeTopBarProps {
  onPickSport: (sport: HubSportId) => void;
}

const SportTile: React.FC<{ sport: HubSportDef; onPick: () => void }> = ({ sport, onPick }) => (
  <button
    type="button"
    className="sbp-sport"
    style={{ '--sport': sport.accentColor } as React.CSSProperties}
    onClick={onPick}
  >
    <img src={sport.photo} alt="" />
    <i aria-hidden="true" />
    {!sport.playable && <em>Coming soon</em>}
    <span>
      <strong>{sport.name}</strong>
      <small>{sport.tagline}</small>
    </span>
    <ArrowRight />
  </button>
);

/** Opening page: pick one of the four sports to go to its homepage. */
export const SportPickerPage: React.FC<SportPickerPageProps> = ({ onPickSport, ...topBar }) => (
  <Stage
    image="/assets/squadbreak/stadium-night.jpg"
    shadeClass="sbp-sports-shade"
    className="sbp-sports"
    header={<HomeTopBar {...topBar} />}
  >
    <h1 className="sbp-sports-title">Choose your sport</h1>
    <div className="sbp-sports-grid">
      {HUB_SPORTS.map((sport) => (
        <SportTile key={sport.id} sport={sport} onPick={() => onPickSport(sport.id)} />
      ))}
    </div>
  </Stage>
);
