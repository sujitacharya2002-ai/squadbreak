import React, { useEffect, useMemo, useState } from 'react';
import {
  FC27_DATABASE,
  LEAGUE_LEGENDS,
  PlayerCard,
} from '../data/gddData';
import { PlayerTradingCard, SpecialHeroCard } from './PlayerTradingCard';

interface ShowcaseCardEntry {
  key: string;
  card: PlayerCard;
  isHot?: boolean;
  tierLabel: string;
}

function findPlayerByName(pool: PlayerCard[], query: string): PlayerCard | undefined {
  const q = query.toLowerCase();
  return pool.find((p) => p.name.toLowerCase().includes(q));
}

function buildShowcaseCards(): ShowcaseCardEntry[] {
  const allLegends = Object.values(LEAGUE_LEGENDS).flat();

  const haaland =
    findPlayerByName(FC27_DATABASE, 'erling haaland') ??
    FC27_DATABASE.find((p) => p.points >= 7) ??
    FC27_DATABASE[0];

  const yamal =
    findPlayerByName(FC27_DATABASE, 'lamine yamal') ??
    FC27_DATABASE.find((p) => p.points === 7 && p.athleteId !== haaland.athleteId) ??
    FC27_DATABASE[1];

  const ronaldinho =
    findPlayerByName(allLegends, 'ronaldinho') ??
    findPlayerByName(allLegends, 'thierry henry') ??
    allLegends[0] ??
    FC27_DATABASE[2];

  const karl =
    findPlayerByName(FC27_DATABASE, 'lennart karl') ??
    FC27_DATABASE.find((p) => p.tier === 'SILVER') ??
    FC27_DATABASE[3];

  const abdelkarim =
    findPlayerByName(FC27_DATABASE, 'hamza abdelkarim') ??
    findPlayerByName(FC27_DATABASE, 'abdelkarim') ??
    FC27_DATABASE.find((p) => p.tier === 'BRONZE') ??
    FC27_DATABASE[4];

  const palmer =
    findPlayerByName(FC27_DATABASE, 'cole palmer') ??
    FC27_DATABASE.find((p) => p.points === 5 && p.athleteId !== haaland.athleteId) ??
    FC27_DATABASE[5];

  // Starts with Erling Haaland (Hot Player) on top, then cycles turn by turn across all 6 tiers.
  return [
    {
      key: 'haaland-hot',
      card: haaland,
      isHot: true,
      tierLabel: 'Hot Player card',
    },
    {
      key: 'yamal-elite',
      card: yamal,
      tierLabel: 'Elite card',
    },
    {
      key: 'ronaldinho-legend',
      card: ronaldinho,
      tierLabel: 'Legend card',
    },
    {
      key: 'karl-silver',
      card: karl,
      tierLabel: 'Silver card',
    },
    {
      key: 'abdelkarim-bronze',
      card: abdelkarim,
      tierLabel: 'Bronze card',
    },
    {
      key: 'palmer-gold',
      card: palmer,
      tierLabel: 'Gold card',
    },
  ];
}

const TURN_INTERVAL_MS = 2800;

export const HomeCardShowcase: React.FC = () => {
  const cards = useMemo(() => buildShowcaseCards(), []);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setPrefersReducedMotion(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    if (isPaused || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % cards.length);
    }, TURN_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [isPaused, prefersReducedMotion, cards.length]);

  const handleCardSelect = (index: number) => {
    if (index === activeIndex) {
      setActiveIndex((prev) => (prev + 1) % cards.length);
      return;
    }
    setActiveIndex(index);
  };

  return (
    <div
      className="sbp-fan-stage"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsPaused(false);
        }
      }}
      role="region"
      aria-label="Featured SquadBreak player cards"
    >
      <div className="sbp-fan-aura" aria-hidden="true" />

      {cards.map((entry, index) => {
        // Slot 0 = top center, 1 = inner-right, 2 = outer-right, 3 = back-center orbit, 4 = outer-left, 5 = inner-left
        const slot = (index - activeIndex + cards.length) % cards.length;
        const isCenter = slot === 0;
        const isBackOrbit = slot === 3;

        return (
          <button
            key={entry.key}
            type="button"
            className={`sbp-fan-slot sbp-fan-slot--${slot}`}
            onClick={() => handleCardSelect(index)}
            tabIndex={isBackOrbit ? -1 : 0}
            aria-hidden={isBackOrbit ? true : undefined}
            aria-label={
              isCenter
                ? `${entry.card.name}, ${entry.tierLabel}. Click to rotate to next card`
                : `Bring ${entry.card.name}, ${entry.tierLabel}, to top`
            }
            aria-pressed={isCenter}
          >
            <div className={`sbp-fan-float sbp-fan-float--${index}`}>
              <div
                className={
                  isCenter
                    ? 'sbp-fan-rotator sbp-fan-rotator--center'
                    : 'sbp-fan-rotator'
                }
              >
                <div className="sbp-fan-face">
                  {entry.isHot ? (
                    <SpecialHeroCard card={entry.card} fireGlow interactive={false} />
                  ) : (
                    <PlayerTradingCard card={entry.card} disableInspect />
                  )}
                  <span className="sbp-fan-sheen" aria-hidden="true" />
                </div>
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
};
