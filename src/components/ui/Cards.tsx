import React from 'react';
import {
  PlayerTradingCard,
  type ActionArtKey,
} from '../PlayerTradingCard';
import {
  PowerTradingCard,
  SpecPowerTradingCard,
  type PowerCardState,
} from '../PowerTradingCard';
import type { PlayerCard as PlayerCardModel, PowerCardKind } from '../../data/gddData';
import type { PowerCardId } from '../../data/powerCardsRegistry';
import type { PowerRuntimeStatus } from '../../engine/powerCardEngine';

export interface PlayerCardProps {
  card: PlayerCardModel;
  compact?: boolean;
  pitchSize?: boolean;
  cardAspect?: '5/7' | '5/6';
  highlightSwap?: boolean;
  highlightDiscardPick?: boolean;
  selectedForDiscard?: boolean;
  isSpecialMatch?: boolean;
  isTeammate?: boolean;
  pointsOverride?: number;
  artOverride?: ActionArtKey;
  onClick?: () => void;
  disabled?: boolean;
  actionHint?: string;
  leagueBadge?: string;
  hidePointsBadge?: boolean;
  disableInspect?: boolean;
  inspectActionLabel?: string;
  onInspectAction?: () => void;
  cardInnerStyle?: React.CSSProperties;
  deferImages?: boolean;
  wrapperClassName?: string;
}

/**
 * Responsive aspect-ratio-safe wrapper around PlayerTradingCard (`5:7` default).
 */
export const PlayerCard: React.FC<PlayerCardProps> = ({
  wrapperClassName = '',
  ...props
}) => {
  if (wrapperClassName) {
    return (
      <div className={`w-full aspect-[var(--sb-player-card-ratio)] ${wrapperClassName}`}>
        <PlayerTradingCard {...props} />
      </div>
    );
  }
  return <PlayerTradingCard {...props} />;
};

export type PowerCardProps =
  | {
      mode: 'spec';
      powerId: PowerCardId;
      runtimeStatus: PowerRuntimeStatus;
      progressText?: string;
      tooltip?: string;
      compact?: boolean;
      glowMode?: 'ready' | 'activated';
      backgroundImage?: string;
      auctionWide?: boolean;
      onClick?: () => void;
      wrapperClassName?: string;
    }
  | {
      mode?: 'classic';
      kind: PowerCardKind;
      state: PowerCardState;
      statusSublabel?: string;
      tooltip?: string;
      allowActiveClick?: boolean;
      onClick?: () => void;
      wrapperClassName?: string;
    };

/**
 * Responsive aspect-ratio-safe wrapper around SpecPowerTradingCard & PowerTradingCard (`2:3`).
 */
export const PowerCard: React.FC<PowerCardProps> = (props) => {
  const { wrapperClassName = '' } = props;

  if (props.mode === 'spec') {
    const { mode: _m, wrapperClassName: _w, ...rest } = props;
    return wrapperClassName ? (
      <div className={`w-[var(--sb-power-card-w)] aspect-[var(--sb-power-card-ratio)] ${wrapperClassName}`}>
        <SpecPowerTradingCard {...rest} />
      </div>
    ) : (
      <SpecPowerTradingCard {...rest} />
    );
  }

  const { mode: _m, wrapperClassName: _w, ...rest } = props;
  return wrapperClassName ? (
    <div className={`w-[var(--sb-power-card-w)] aspect-[var(--sb-power-card-ratio)] ${wrapperClassName}`}>
      <PowerTradingCard {...rest} />
    </div>
  ) : (
    <PowerTradingCard {...rest} />
  );
};
