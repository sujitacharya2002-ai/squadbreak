import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, Flame, X } from 'lucide-react';
import { TEAMMATE_SYNERGY_RULES } from '../config/rulesConfig';
import { getCricketPlayer } from '../data/cricketMatch';
import type { PlayerCard } from '../data/gddData';
import { getHotTeammateGroupLabel, isWorldCupLeague } from '../data/playerMetadata';
import type { CardKit } from '../data/showcaseCards';
import { CountryFlag } from './CountryFlag';
import { DeckCardBack } from './DeckCardBack';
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

type RevealPhase = 'sealed' | 'flip' | 'revealed';

const EMBER_SPECS: ReadonlyArray<{
  left: string;
  size: string;
  dur: string;
  delay: string;
  drift: string;
}> = [
  { left: '12%', size: '5px', dur: '2.9s', delay: '0s', drift: '18px' },
  { left: '20%', size: '4px', dur: '3.4s', delay: '0.5s', drift: '-14px' },
  { left: '28%', size: '6px', dur: '2.7s', delay: '1.1s', drift: '22px' },
  { left: '36%', size: '4px', dur: '3.2s', delay: '0.2s', drift: '-18px' },
  { left: '43%', size: '7px', dur: '2.5s', delay: '0.8s', drift: '12px' },
  { left: '50%', size: '5px', dur: '3.1s', delay: '0.4s', drift: '-20px' },
  { left: '57%', size: '6px', dur: '2.8s', delay: '1.4s', drift: '16px' },
  { left: '64%', size: '4px', dur: '3.5s', delay: '0.7s', drift: '-12px' },
  { left: '72%', size: '5px', dur: '2.6s', delay: '0.3s', drift: '24px' },
  { left: '80%', size: '6px', dur: '3.0s', delay: '1.2s', drift: '-16px' },
  { left: '88%', size: '4px', dur: '3.3s', delay: '0.6s', drift: '14px' },
];

interface HotPlayerModalProps {
  card: PlayerCard;
  /** NBA and NFL cards: what the player wears. */
  kit?: CardKit;
  teammates: number;
  title?: string;
  note?: string;
  actionLabel?: string;
  /** When true, plays the full-screen 3D card-flip reveal sequence. */
  isReveal?: boolean;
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
  isReveal = false,
  onOpenRulebook,
  onClose,
}) => {
  const { requiredForFinalWhistle, bonusThreshold, bonusPoints, tier2BonusThreshold, tier2BonusPoints } =
    TEAMMATE_SYNERGY_RULES;

  const [phase, setPhase] = useState<RevealPhase>(() => {
    if (!isReveal) return 'revealed';
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return 'revealed';
    }
    return 'sealed';
  });

  useEffect(() => {
    if (!isReveal) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setPhase('revealed');
      return;
    }
    setPhase('sealed');
    const flipTimer = window.setTimeout(() => setPhase('flip'), 460);
    const doneTimer = window.setTimeout(() => setPhase('revealed'), 1020);
    return () => {
      window.clearTimeout(flipTimer);
      window.clearTimeout(doneTimer);
    };
  }, [isReveal, card.variantId]);

  const skipToRevealed = useCallback(() => {
    setPhase('revealed');
  }, []);

  useEffect(() => {
    if (!isReveal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (phase !== 'revealed') {
          skipToRevealed();
        } else {
          onClose();
        }
      } else if ((e.key === ' ' || e.key === 'Enter') && phase !== 'revealed') {
        e.preventDefault();
        skipToRevealed();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isReveal, phase, skipToRevealed, onClose]);

  const groupLabel = getHotTeammateGroupLabel(card);
  const showClubAsPrimary = !isWorldCupLeague(card.league);
  const primaryAffiliation = showClubAsPrimary ? card.club : groupLabel;

  if (isReveal) {
    const isFlippedOrDone = phase === 'flip' || phase === 'revealed';
    const isRevealed = phase === 'revealed';

    return (
      <div
        className={`sb-hot-reveal-backdrop ${isRevealed ? 'sb-hot-reveal-backdrop--revealed' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={() => {
          if (!isRevealed) skipToRevealed();
        }}
      >
        <div className="sb-hot-reveal-beam" aria-hidden="true" />
        <div
          className={`sb-hot-reveal-burst ${isFlippedOrDone ? 'sb-hot-reveal-burst--fire' : ''}`}
          aria-hidden="true"
        />
        <div
          className={`sb-hot-reveal-ring ${
            phase === 'sealed' ? 'sb-hot-reveal-ring--pulse' : 'sb-hot-reveal-ring--fire'
          }`}
          aria-hidden="true"
        />

        <div className="sb-hot-reveal-embers" aria-hidden="true">
          {EMBER_SPECS.map((ember, idx) => (
            <span
              key={idx}
              className="sb-hot-reveal-ember"
              style={
                {
                  left: ember.left,
                  width: ember.size,
                  height: ember.size,
                  '--ember-dur': ember.dur,
                  '--ember-delay': ember.delay,
                  '--ember-drift': ember.drift,
                } as React.CSSProperties
              }
            />
          ))}
        </div>

        <button
          type="button"
          className="sb-hot-reveal-close"
          aria-label="Close reveal"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
        >
          <X className="w-5 h-5" />
        </button>

        <div
          className="sb-hot-reveal-stage"
          onClick={(e) => {
            if (isRevealed) e.stopPropagation();
          }}
        >
          <div className="sb-hot-reveal-layout">
            {/* 3D Flipping Card Stage */}
            <div className="sb-hot-reveal-card-zone">
              <div
                className={`sb-hot-reveal-card-halo ${isRevealed ? 'sb-hot-reveal-card-halo--live' : ''}`}
                aria-hidden="true"
              />
              <div
                className={`sb-hot-reveal-flipper sb-hot-reveal-flipper--${phase}`}
              >
                <div className="sb-hot-reveal-face sb-hot-reveal-face--back" aria-hidden={isFlippedOrDone}>
                  <DeckCardBack
                    variant="HIDDEN"
                    subtitle="HOT PLAYER"
                    footerText="REVEALING"
                    stackDepth={false}
                    glow
                  />
                </div>
                <div className="sb-hot-reveal-face sb-hot-reveal-face--front" aria-hidden={!isFlippedOrDone}>
                  <SpecialHeroCard card={card} kit={kit} fireGlow />
                  <div
                    className={`sb-hot-reveal-sheen ${isFlippedOrDone ? 'sb-hot-reveal-sheen--sweep' : ''}`}
                    aria-hidden="true"
                  />
                </div>
              </div>
            </div>

            {/* Revealed Dossier */}
            <div
              className={`sb-hot-reveal-info ${isRevealed ? 'sb-hot-reveal-info--visible' : ''}`}
            >
              <div className="sb-hot-reveal-eyebrow">
                <Flame className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                <span>{title}</span>
              </div>

              <div>
                <h2 className="sb-hot-reveal-name">{card.name}</h2>
                <p className="sb-hot-reveal-meta">
                  <b>{primaryAffiliation}</b>
                  <span>{card.fc27Position || card.position}</span>
                  {card.nationality && showClubAsPrimary && (
                    <span className="inline-flex items-center gap-1">
                      <CountryFlag nationality={card.nationality} size="xs" /> {card.nationality}
                    </span>
                  )}
                  {!showClubAsPrimary && card.club && <span>{card.club}</span>}
                </p>
              </div>

              {!kit && !getCricketPlayer(card) && <PlayerStats card={card} />}

              <div className="sb-hot-reveal-goal">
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

              {note && <p className="sb-hot-reveal-note">{note}</p>}

              <div className="sb-hot-reveal-actions">
                {onOpenRulebook && (
                  <Button variant="secondary" size="md" leftIcon={<BookOpen />} onClick={onOpenRulebook}>
                    Rulebook
                  </Button>
                )}
                <Button variant="gold" size="md" onClick={onClose}>
                  {actionLabel}
                </Button>
              </div>
            </div>
          </div>

          {!isRevealed && (
            <span className="sb-hot-reveal-skip">Tap anywhere to skip</span>
          )}
        </div>
      </div>
    );
  }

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
