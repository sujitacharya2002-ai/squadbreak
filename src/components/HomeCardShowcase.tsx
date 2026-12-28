import React, { useEffect, useMemo, useState } from 'react';
import { getShowcaseCards } from '../data/showcaseCards';
import type { HubSportId } from '../data/sportsConfig';
import { PlayerTradingCard, SpecialHeroCard } from './PlayerTradingCard';

const TURN_INTERVAL_MS = 2800;

export const HomeCardShowcase: React.FC<{ sport: HubSportId }> = ({ sport }) => {
  const cards = useMemo(() => getShowcaseCards(sport), [sport]);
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
            key={entry.card.athleteId}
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
                    <SpecialHeroCard card={entry.card} kit={entry.kit} fireGlow interactive={false} />
                  ) : (
                    <PlayerTradingCard card={entry.card} kit={entry.kit} disableInspect />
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
