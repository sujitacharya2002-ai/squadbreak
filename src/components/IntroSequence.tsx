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
    logoBanner?: string;
    stadiumBackdrop: string;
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
            className="sb-safe-inset-pad relative flex flex-col items-center justify-center w-full h-full overflow-hidden bg-[#020B24] cursor-pointer focus-visible:outline-none"
          >
            {/* Animated Floodlit Stadium Backdrop */}
            <motion.div
              aria-hidden="true"
              initial={prefersReducedMotion ? { scale: 1, opacity: 0.48 } : { scale: 1.12, opacity: 0 }}
              animate={{ scale: 1, opacity: 0.52 }}
              transition={{ duration: 1.5, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-none absolute inset-0"
            >
              <img
                src={assets.stadiumBackdrop}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </motion.div>

            {/* Measured contrast scrim */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/80 via-[#041033]/70 to-black/92"
            />

            {/* Angled stadium floodlight beams */}
            <motion.div
              aria-hidden="true"
              initial={prefersReducedMotion ? { opacity: 0.35 } : { opacity: 0, x: -40 }}
              animate={{ opacity: 0.38, x: 0 }}
              transition={{ duration: 1.1, ease: 'easeOut' }}
              className="pointer-events-none absolute -top-24 -left-24 w-[calc(60*var(--vw))] max-w-[640px] h-[calc(75*var(--vh))] rotate-12 bg-[radial-gradient(ellipse_at_top_left,rgba(37,99,235,0.34)_0%,transparent_68%)]"
            />
            <motion.div
              aria-hidden="true"
              initial={prefersReducedMotion ? { opacity: 0.32 } : { opacity: 0, x: 40 }}
              animate={{ opacity: 0.32, x: 0 }}
              transition={{ duration: 1.1, ease: 'easeOut' }}
              className="pointer-events-none absolute -top-24 -right-24 w-[calc(60*var(--vw))] max-w-[640px] h-[calc(75*var(--vh))] -rotate-12 bg-[radial-gradient(ellipse_at_top_right,rgba(200,16,46,0.30)_0%,transparent_68%)]"
            />

            {/* Main Animated Stage */}
            <div className="relative z-10 flex flex-col items-center justify-center text-center w-full max-w-4xl">
              {/* SquadBreak Floating Logo (Transparent Cutout, No Box) */}
              <motion.div
                initial={
                  prefersReducedMotion
                    ? { opacity: 1, scale: 1 }
                    : { opacity: 0, scale: 0.72, y: 18 }
                }
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{
                  delay: 0.16,
                  duration: 0.68,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="relative z-30 flex items-center justify-center"
              >
                <img
                  src={assets.logoBanner ?? assets.logo}
                  alt="SquadBreak"
                  referrerPolicy="no-referrer"
                  className="w-[clamp(280px,min(calc(82*var(--vw)),calc(68*var(--vh))),640px)] h-auto object-contain drop-shadow-[0_18px_40px_rgba(0,0,0,0.8)]"
                />
              </motion.div>

              {/* Dynamic Split-Slam SquadBreak Title (Squad white, B blue, reak red) */}
              <div className="mt-[clamp(0.75rem,calc(3*var(--vh)),1.5rem)] flex items-baseline justify-center overflow-visible">
                <motion.span
                  initial={
                    prefersReducedMotion ? { opacity: 1, x: 0 } : { opacity: 0, x: -42 }
                  }
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.42, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                  className="font-display font-extrabold text-[clamp(2.25rem,min(calc(9.5*var(--vw)),calc(11*var(--vh))),5rem)] leading-none tracking-tight text-white drop-shadow-[0_6px_24px_rgba(0,0,0,0.85)]"
                >
                  Squad
                </motion.span>
                <motion.span
                  initial={
                    prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: -18 }
                  }
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.46, duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                  className="font-display font-extrabold text-[clamp(2.25rem,min(calc(9.5*var(--vw)),calc(11*var(--vh))),5rem)] leading-none tracking-tight bg-gradient-to-b from-[#60A5FA] via-[#2563EB] to-[#1D4ED8] bg-clip-text text-transparent drop-shadow-[0_6px_24px_rgba(37,99,235,0.55)]"
                >
                  B
                </motion.span>
                <motion.span
                  initial={
                    prefersReducedMotion ? { opacity: 1, x: 0 } : { opacity: 0, x: 42 }
                  }
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.5, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                  className="font-display font-extrabold text-[clamp(2.25rem,min(calc(9.5*var(--vw)),calc(11*var(--vh))),5rem)] leading-none tracking-tight bg-gradient-to-b from-[#FF6B81] via-[#E11D38] to-[#9F1239] bg-clip-text text-transparent drop-shadow-[0_6px_24px_rgba(225,29,56,0.5)]"
                >
                  reak
                </motion.span>
              </div>

              {/* Multiplayer Launch Sub-Brand */}
              {MULTIPLAYER_ONLY_LAUNCH && (
                <motion.div
                  initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.64, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-[clamp(0.3rem,calc(1.2*var(--vh)),0.55rem)] font-display font-extrabold text-[clamp(0.95rem,calc(2.8*var(--vh)),1.35rem)] uppercase tracking-[0.34em] bg-gradient-to-b from-[#FFF3B8] via-[#F5B841] to-[#C97918] bg-clip-text text-transparent drop-shadow-[0_4px_16px_rgba(245,184,65,0.35)]"
                >
                  MULTIPLAYER
                </motion.div>
              )}

              {/* Kinetic crimson-blue strike accent */}
              <motion.div
                aria-hidden="true"
                initial={prefersReducedMotion ? { scaleX: 1, opacity: 1 } : { scaleX: 0, opacity: 0 }}
                animate={{ scaleX: 1, opacity: 1 }}
                transition={{ delay: 0.72, duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                className="mt-[clamp(0.45rem,calc(1.8*var(--vh)),0.9rem)] h-[2px] w-[clamp(180px,calc(36*var(--vw)),320px)] bg-gradient-to-r from-transparent via-blue-400 to-rose-500"
              />

              {/* Clean unboxed tagline */}
              <motion.p
                initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.86, duration: 0.5 }}
                className="mt-[clamp(0.45rem,calc(1.8*var(--vh)),1rem)] text-[clamp(0.8125rem,calc(2.4*var(--vh)),1rem)] font-medium text-slate-200 max-w-md"
              >
                {MULTIPLAYER_ONLY_LAUNCH
                  ? 'Live 2–6 Player Tactical Soccer Card Arena'
                  : 'Tactical Sports Card Arena'}
              </motion.p>

              {/* Tap to Continue prompt */}
              <motion.div
                initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.15, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                className="mt-[clamp(1.1rem,calc(5.5*var(--vh)),3rem)]"
              >
                <motion.span
                  animate={
                    prefersReducedMotion
                      ? { opacity: 1 }
                      : { opacity: [0.55, 1, 0.55] }
                  }
                  transition={{
                    duration: 2,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                  className="inline-block font-display text-[clamp(0.8125rem,calc(2.4*var(--vh)),1rem)] font-semibold tracking-[0.22em] text-amber-200 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]"
                >
                  TAP TO CONTINUE
                </motion.span>
              </motion.div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
