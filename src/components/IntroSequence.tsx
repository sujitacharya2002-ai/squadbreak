import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { playGameUpChime } from '../utils/soundFx';
import { StadiumBackdropLayer } from './StadiumBackdropLayer';
import { MULTIPLAYER_ONLY_LAUNCH } from '../config/launchMode';

export type IntroStage = 'INTRO_STUDIO' | 'INTRO_SQUADBREAK';

interface IntroSequenceProps {
  stage: IntroStage;
  soundEnabled: boolean;
  onAdvanceToSquadBreak: () => void;
  onComplete: () => void;
  assets: {
    logo: string;
    stadiumBackdrop: string;
    splashBackdrop: string;
  };
}

const STUDIO_LETTERS = ['G', 'a', 'm', 'e', 'Y', 'u', 'd', 'H'] as const;
const STUDIO_DURATION_MS = 2900;

export const IntroSequence: React.FC<IntroSequenceProps> = ({
  stage,
  soundEnabled,
  onAdvanceToSquadBreak,
  onComplete,
  assets,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [exitingHome, setExitingHome] = useState(false);
  const exitingRef = useRef(false);

  // Page 1 auto-advances into SquadBreak intro after the alphabet-by-alphabet reveal completes
  useEffect(() => {
    if (stage !== 'INTRO_STUDIO') return;
    const timer = window.setTimeout(() => {
      onAdvanceToSquadBreak();
    }, prefersReducedMotion ? 1600 : STUDIO_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [stage, prefersReducedMotion, onAdvanceToSquadBreak]);

  const handleContinueToHome = useCallback(() => {
    if (stage !== 'INTRO_SQUADBREAK' || exitingRef.current) return;
    exitingRef.current = true;
    playGameUpChime(soundEnabled);
    setExitingHome(true);
    window.setTimeout(() => onComplete(), 200);
  }, [stage, soundEnabled, onComplete]);

  // Allow Enter or Space on SquadBreak intro screen to continue
  useEffect(() => {
    if (stage !== 'INTRO_SQUADBREAK') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        handleContinueToHome();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage, handleContinueToHome]);

  return (
    <motion.div
      animate={{ opacity: exitingHome ? 0 : 1 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="fixed inset-0 z-50 w-full h-[calc(100*var(--sh))] overflow-hidden bg-[#020A22] select-none"
    >
      <AnimatePresence mode="wait">
        {stage === 'INTRO_STUDIO' ? (
          /* ================================================================
           * PAGE 1: STADIUM NIGHT — "GameYudH" ALPHABET BY ALPHABET
           * ================================================================ */
          <motion.section
            key="intro-studio"
            aria-label="GameYudH"
            onClick={onAdvanceToSquadBreak}
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: prefersReducedMotion ? 1 : 1.04 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="sb-safe-inset-pad relative flex items-center justify-center w-full h-full bg-[#020A22] cursor-pointer"
          >
            <StadiumBackdropLayer
              variant="dark"
              imageSrc={assets.stadiumBackdrop}
              opacityClass="opacity-30"
            />
            <h1
              aria-label="GameYudH"
              className="relative z-10 inline-flex items-baseline justify-center font-display font-extrabold text-[clamp(2.75rem,min(calc(11*var(--vw)),calc(16*var(--vh))),6rem)] tracking-[0.06em]"
            >
              {STUDIO_LETTERS.map((letter, index) => {
                const isYudh = index >= 4;
                return (
                  <motion.span
                    key={`${letter}-${index}`}
                    aria-hidden="true"
                    initial={
                      prefersReducedMotion
                        ? { opacity: 1, y: 0, scale: 1 }
                        : { opacity: 0, y: 22, scale: 0.84, filter: 'blur(8px)' }
                    }
                    animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
                    transition={{
                      delay: prefersReducedMotion ? 0 : 0.22 + index * 0.16,
                      duration: 0.44,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className={
                      isYudh
                        ? 'inline-block bg-gradient-to-b from-[#FFF3B8] via-[#F5B841] to-[#C97918] bg-clip-text text-transparent drop-shadow-[0_0_24px_rgba(245,184,65,0.28)]'
                        : 'inline-block text-white drop-shadow-[0_0_20px_rgba(255,255,255,0.16)]'
                    }
                  >
                    {letter}
                  </motion.span>
                );
              })}
            </h1>
          </motion.section>
        ) : (
          /* ================================================================
           * PAGE 2: SQUADBREAK ANIMATED INTRO — TAP TO CONTINUE
           * ================================================================ */
          <motion.section
            key="intro-squadbreak"
            aria-label="SquadBreak Intro"
            role="button"
            tabIndex={0}
            onClick={handleContinueToHome}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
            className="sb-splash"
          >
            <motion.img
              src={assets.splashBackdrop}
              alt=""
              aria-hidden="true"
              className="sb-splash-photo"
              initial={prefersReducedMotion ? false : { scale: 1.1 }}
              animate={{ scale: 1 }}
              transition={{ duration: 1.5, ease: [0.16, 1, 0.3, 1] }}
            />
            <div aria-hidden="true" className="sb-splash-light" />
            <div aria-hidden="true" className="sb-splash-fade" />

            <div className="sb-splash-board">
              <motion.img
                src={assets.logo}
                alt="SquadBreak, built the best"
                className="sb-splash-logo"
                initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.72 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.16, duration: 0.68, ease: [0.16, 1, 0.3, 1] }}
              />
              {MULTIPLAYER_ONLY_LAUNCH && (
                <motion.div
                  className="sb-splash-mode"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.55, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                >
                  MULTIPLAYER
                </motion.div>
              )}
              <motion.div
                className="sb-splash-tap"
                initial={prefersReducedMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.9, duration: 0.5 }}
              >
                <span>TAP TO CONTINUE</span>
              </motion.div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
