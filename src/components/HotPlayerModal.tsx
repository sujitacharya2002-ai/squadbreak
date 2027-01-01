import React from 'react';
import { BookOpen } from 'lucide-react';
import { TEAMMATE_SYNERGY_RULES } from '../config/rulesConfig';
import { getCricketPlayer } from '../data/cricketMatch';
import type { PlayerCard } from '../data/gddData';
import { getHotTeammateGroupLabel, isWorldCupLeague } from '../data/playerMetadata';
import type { CardKit } from '../data/showcaseCards';
import { CountryFlag } from './CountryFlag';
import { SpecialHeroCard } from './PlayerTradingCard';
import { Button, Modal } from './ui';

export const getStatLabels = (card: PlayerCard): string[] =>
  card.position === 'GK' ? ['DIV', 'HAN', 'KIC', 'REF', 'SPD', 'POS'] : ['PAC', 'SHO', 'PAS', 'DRI', 'DEF', 'PHY'];

/** The six ratings of a player, as big numbers. */
export const PlayerStats: React.FC<{ card: PlayerCard }> = ({ card }) => (
  <dl className="sb-stats">
    {getStatLabels(card).map((label, i) => (
      <div key={label}>
        <dt>{label}</dt>
        <dd>{card.stats[i] ?? 70}</dd>
      </div>
    ))}
  </dl>
);

interface HotPlayerModalProps {
  card: PlayerCard;
  /** NBA and NFL cards: what the player wears. */
  kit?: CardKit;
  teammates: number;
  title?: string;
  note?: string;
  actionLabel?: string;
  onOpenRulebook?: () => void;
  onClose: () => void;
}

/** Who the Hot Player is, and how many of their club mates you still need. */
export const HotPlayerModal: React.FC<HotPlayerModalProps> = ({
  card,
  kit,
  teammates,
  title = 'Hot Player',
  note,
  actionLabel = 'Back to match',
  onOpenRulebook,
  onClose,
}) => {
  const { requiredForFinalWhistle, bonusThreshold, bonusPoints, tier2BonusThreshold, tier2BonusPoints } =
    TEAMMATE_SYNERGY_RULES;

  const groupLabel = getHotTeammateGroupLabel(card);
  const showClubAsPrimary = !isWorldCupLeague(card.league);
  const primaryAffiliation = showClubAsPrimary ? card.club : groupLabel;

  return (
    <Modal
      ariaLabel={title}
      size="md"
      zLayer="overlay"
      onClose={onClose}
      title={title}
      panelClassName="sb-pop-wide"
      bodyClassName="sb-hot-pop"
      footer={
        <div className="flex justify-end gap-3">
          {onOpenRulebook && (
            <Button variant="secondary" size="md" leftIcon={<BookOpen />} onClick={onOpenRulebook}>
              Rulebook
            </Button>
          )}
          <Button variant="gold" size="md" onClick={onClose}>
            {actionLabel}
          </Button>
        </div>
      }
    >
      <div className="sb-hot-pop-card sb-hot-peek-halo">
        <SpecialHeroCard card={card} kit={kit} fireGlow />
      </div>
      <div className="sb-hot-pop-info">
        <div>
          <h3>{card.name}</h3>
          <p>
            <b>{primaryAffiliation}</b>
            <span>{card.fc27Position || card.position}</span>
            {card.nationality && showClubAsPrimary && (
              <span>
                <CountryFlag nationality={card.nationality} size="xs" /> {card.nationality}
              </span>
            )}
            {!showClubAsPrimary && card.club && <span>{card.club}</span>}
          </p>
        </div>
        {!kit && !getCricketPlayer(card) && <PlayerStats card={card} />}
        <div className="sb-hot-pop-goal">
          <div>
            <strong>
              {teammates}/{requiredForFinalWhistle}
            </strong>
            <span>{groupLabel} teammates to win</span>
          </div>
          <ul>
            <li>
              <b>+{bonusPoints}</b> {bonusThreshold} teammates
            </li>
            <li>
              <b>+{tier2BonusPoints}</b> {tier2BonusThreshold} or more
            </li>
          </ul>
        </div>
        {note && <p className="sb-hot-pop-note">{note}</p>}
      </div>
    </Modal>
  );
};
