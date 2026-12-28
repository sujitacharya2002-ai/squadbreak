import React from 'react';
import {
  PlayerCard,
  normalizeDomesticLeague,
} from '../data/gddData';
import { CRICKET_ROLES } from '../data/cricketConfig';
import { getCricketPlayer } from '../data/cricketMatch';
import { CountryFlag } from './CountryFlag';
import { TEAMMATE_SYNERGY_RULES } from '../config/rulesConfig';
import { useGameCanvas } from './GameViewport';
import { PlayerStats } from './HotPlayerModal';
import { Button, Modal } from './ui';

const TIER_ACCENT: Record<string, string> = {
  LEGEND: 'border-amber-300/60',
  ELITE: 'border-purple-400/55',
  GOLD: 'border-amber-400/50',
  SILVER: 'border-slate-300/45',
  BRONZE: 'border-orange-400/45',
};

const TIER_TEXT: Record<string, string> = {
  LEGEND: 'text-amber-200',
  ELITE: 'text-purple-300',
  GOLD: 'text-amber-300',
  SILVER: 'text-slate-200',
  BRONZE: 'text-orange-300',
};

interface PlayerInfoPopupProps {
  card: PlayerCard;
  displayPoints: number;
  tierKey: 'BRONZE' | 'SILVER' | 'GOLD' | 'ELITE' | 'LEGEND';
  tierLabel: string;
  roleLabel: string;
  shirtNumber: number;
  isSpecialMatch?: boolean;
  isTeammate?: boolean;
  cardPreview: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  onClose: () => void;
}

export const PlayerInfoPopup: React.FC<PlayerInfoPopupProps> = ({
  card,
  displayPoints,
  tierKey,
  tierLabel,
  roleLabel,
  shirtNumber,
  isSpecialMatch = false,
  isTeammate = false,
  cardPreview,
  actionLabel,
  onAction,
  onClose,
}) => {
  const { inGameCanvas } = useGameCanvas();

  const domesticLeague = normalizeDomesticLeague(card.domesticLeague);
  const posCode = (card.fc27Position || card.position).toUpperCase();
  const borderClass = isSpecialMatch
    ? 'border-amber-300/70'
    : isTeammate
    ? 'border-sky-400/65'
    : TIER_ACCENT[tierKey] ?? 'border-blue-400/45';
  const tierTextClass = isSpecialMatch
    ? 'text-amber-300'
    : TIER_TEXT[tierKey] ?? 'text-blue-200';

  const nation = (
    <>
      <CountryFlag nationality={card.nationality} size="xs" /> {card.nationality}
    </>
  );
  const cricketPlayer = getCricketPlayer(card);

  const rows: [string, React.ReactNode][] = cricketPlayer
    ? [
        ...(cricketPlayer.iplTeam ? [['Team', cricketPlayer.iplTeam] as [string, React.ReactNode]] : []),
        ['Country', nation],
        ['League', card.league],
        ['Position', `${CRICKET_ROLES[cricketPlayer.role].label}, ${posCode}`],
      ]
    : [
        ['Club', card.club],
        ['League', domesticLeague],
        ['Nation', nation],
        ['Position', `${roleLabel.charAt(0) + roleLabel.slice(1).toLowerCase()}, ${posCode}`],
        ['Shirt', shirtNumber],
        ['Rating', card.fifaRating],
        ['Foot', card.preferredFoot],
      ];

  return (
    <Modal
      open
      onClose={onClose}
      ariaLabel={`${card.name} player info`}
      size="sm"
      zLayer="priority"
      showBackdropArt={false}
      panelClassName={`${inGameCanvas ? '!max-w-[560px]' : '!max-w-[460px]'} ${borderClass}`}
      title={card.name}
      subtitle={
        <span className="font-display font-bold">
          <span className={tierTextClass}>{isSpecialMatch ? `Special ${tierLabel}` : tierLabel}</span>, {displayPoints}{' '}
          {displayPoints === 1 ? 'point' : 'points'}
        </span>
      }
      bodyClassName="sb-player-pop"
      footer={
        actionLabel && onAction ? (
          <div className="flex items-center justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={onClose}>
              Close
            </Button>
            <Button
              variant="gold"
              size="sm"
              onClick={() => {
                onClose();
                onAction();
              }}
            >
              {actionLabel}
            </Button>
          </div>
        ) : undefined
      }
    >

      <div>{cardPreview}</div>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {!cricketPlayer && <PlayerStats card={card} />}
      {(isSpecialMatch || isTeammate) && (
        <p>
          {isSpecialMatch
            ? `Hot Player. Collect ${TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle} ${card.club} teammates.`
            : `Hot Player teammate from ${card.club}`}
        </p>
      )}
    </Modal>
  );
};
