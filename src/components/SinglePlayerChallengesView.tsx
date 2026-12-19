import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crown,
  FlaskConical,
  Gift,
  Lock,
  Play,
  Shield,
  Sparkles,
  Star,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import {
  POWER_CARD_PLACEHOLDERS,
  type LeagueName,
} from '../data/gddData';
import {
  GAME_MODES_REGISTRY,
  GAME_MODE_BY_ID,
} from '../data/gameModesRegistry';
import { POWER_CARD_BY_ID } from '../data/powerCardsRegistry';
import { getActiveTestingConfig, isDevUiEnabled } from '../config/testingConfig';
import {
  SPECIAL_EDITION_BY_ID,
  WEEKLY_CHALLENGE_POOL,
  type LevelChallengeDef,
  type WeeklyChallengeTemplate,
} from '../data/singlePlayerData';
import {
  SinglePlayerState,
  claimDailyReward,
  getDailyRewardStatus,
  getLevelChallengeProgress,
  getLevelSpec,
  getModeAccessInfo,
  getOverallMasterySummary,
  loadSinglePlayerState,
  subscribeSinglePlayerState,
} from '../utils/singlePlayerProgression';
import type { GameSettings } from '../utils/gameSettings';
import { playCardPlace, playGameUpChime } from '../utils/soundFx';
import { PlayerTradingCard } from './PlayerTradingCard';
import { PowerTradingCard } from './PowerTradingCard';

interface SinglePlayerChallengesViewProps {
  settings: GameSettings;
  onBack: () => void;
  onPlayChallenge: (league?: LeagueName, modeId?: string) => void;
  onOpenExchange: () => void;
  onOpenCollection: () => void;
}

const CHALLENGES_STADIUM_BG = '/assets/aistudio/image_c83a11fa.png';

const AMBIENT_MOTES = [
  { left: '9%', top: '76%', size: 3, delay: '0s', duration: '7.2s', tone: 'gold' },
  { left: '22%', top: '84%', size: 2.5, delay: '1.6s', duration: '8.4s', tone: 'mint' },
  { left: '38%', top: '78%', size: 3.5, delay: '3.1s', duration: '6.8s', tone: 'gold' },
  { left: '54%', top: '88%', size: 2.5, delay: '0.9s', duration: '8.8s', tone: 'mint' },
  { left: '71%', top: '80%', size: 3, delay: '2.4s', duration: '7.6s', tone: 'mint' },
  { left: '88%', top: '74%', size: 3.5, delay: '4.0s', duration: '8.1s', tone: 'gold' },
] as const;

function getWeeklyResetCountdown(now = new Date()): string {
  const day = now.getDay();
  const daysUntilNextMonday = day === 0 ? 1 : 8 - day;
  const nextMonday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + daysUntilNextMonday,
    0,
    0,
    0,
    0
  );
  const diffMs = Math.max(0, nextMonday.getTime() - now.getTime());
  const totalHours = Math.floor(diffMs / 3600000);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  return `${days}d ${hours}h`;
}

function RewardLightningCardIcon({ unlocked }: { unlocked: boolean }) {
  return (
    <div className="relative shrink-0">
      {/* Radiant Golden Aura Behind Floating Reward Card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-2.5 rounded-2xl bg-[radial-gradient(circle,rgba(245,204,76,0.45)_0%,rgba(234,150,35,0.14)_52%,transparent_75%)] blur-md opacity-85 group-hover:opacity-100 transition-opacity duration-300"
      />
      <div className="sb-reward-float relative w-13 h-[70px] sm:w-[58px] sm:h-[78px] rounded-xl border border-[#F5D372]/85 bg-gradient-to-b from-[#B68F34] via-[#8F6E21] to-[#634811] flex items-center justify-center shadow-[0_12px_26px_rgba(0,0,0,0.55),inset_0_1px_1px_rgba(255,248,205,0.5)] overflow-hidden group-hover:scale-105 transition-transform duration-300">
        {/* Inner metallic frame bevel */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[3px] rounded-[8px] border border-[#FFF1B8]/30"
        />
        {/* Diagonal Foil Sheen Sweep */}
        <div
          aria-hidden="true"
          className="sb-sheen-sweep pointer-events-none absolute inset-y-0 w-7 bg-gradient-to-r from-transparent via-white/35 to-transparent"
        />
        <svg
          viewBox="0 0 28 34"
          className="relative z-10 w-6 h-7 sm:w-7 sm:h-8 drop-shadow-[0_3px_10px_rgba(249,115,22,0.65)]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="sbRewardBoltGrad" x1="0" y1="0" x2="0.4" y2="1">
              <stop offset="0%" stopColor="#FFE19C" />
              <stop offset="35%" stopColor="#FF9152" />
              <stop offset="100%" stopColor="#E14624" />
            </linearGradient>
          </defs>
          <path
            d="M16.5 1.5L4.5 18.2H13.3L11.2 32.5L23.5 15.6H14.8L16.5 1.5Z"
            fill="url(#sbRewardBoltGrad)"
          />
        </svg>
        {unlocked && (
          <div className="absolute bottom-1 right-1 z-20 w-4 h-4 rounded-full bg-blue-500 text-white flex items-center justify-center shadow">
            <Check className="w-2.5 h-2.5 stroke-[3]" />
          </div>
        )}
      </div>
    </div>
  );
}

function PanelCornerBrackets({ colorClass }: { colorClass: string }) {
  return (
    <>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-2 left-2 w-2.5 h-2.5 border-t-2 border-l-2 rounded-tl-[3px] ${colorClass}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-2 right-2 w-2.5 h-2.5 border-t-2 border-r-2 rounded-tr-[3px] ${colorClass}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-2 left-2 w-2.5 h-2.5 border-b-2 border-l-2 rounded-bl-[3px] ${colorClass}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-2 right-2 w-2.5 h-2.5 border-b-2 border-r-2 rounded-br-[3px] ${colorClass}`}
      />
    </>
  );
}

export const SinglePlayerChallengesView: React.FC<SinglePlayerChallengesViewProps> = ({
  settings,
  onBack,
  onPlayChallenge,
  onOpenExchange,
  onOpenCollection,
}) => {
  const [spState, setSpState] = useState<SinglePlayerState>(() => loadSinglePlayerState());
  const [showWeeklyRewardsModal, setShowWeeklyRewardsModal] = useState<boolean>(false);
  const [showLevelRewardModal, setShowLevelRewardModal] = useState<boolean>(false);
  const [notice, setNotice] = useState<{ text: string; tone: 'blue' | 'amber' } | null>(null);
  const [resetCountdown, setResetCountdown] = useState<string>(() => getWeeklyResetCountdown());

  useEffect(() => {
    return subscribeSinglePlayerState(setSpState);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      setResetCountdown(getWeeklyResetCountdown());
    }, 60000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3200);
    return () => window.clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    if (!showWeeklyRewardsModal && !showLevelRewardModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowWeeklyRewardsModal(false);
        setShowLevelRewardModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showWeeklyRewardsModal, showLevelRewardModal]);

  const currentLevelSpec = getLevelSpec(spState.level);
  const dailyRewardStatus = useMemo(() => getDailyRewardStatus(spState), [spState]);
  const overallMastery = useMemo(() => getOverallMasterySummary(spState), [spState]);
  const testingCfg = getActiveTestingConfig();

  const levelChallengeResults = useMemo(
    () =>
      currentLevelSpec.challenges.map((ch) => ({
        def: ch,
        ...getLevelChallengeProgress(ch, spState),
      })),
    [currentLevelSpec, spState]
  );

  const levelCompletedCount = levelChallengeResults.filter((r) => r.completed).length;

  const weeklyItems = useMemo(
    () =>
      spState.weeklyBucket.items
        .map((item) => ({
          item,
          tpl: WEEKLY_CHALLENGE_POOL.find((t) => t.id === item.templateId),
        }))
        .filter(
          (
            x
          ): x is {
            item: SinglePlayerState['weeklyBucket']['items'][number];
            tpl: WeeklyChallengeTemplate;
          } => Boolean(x.tpl)
        ),
    [spState.weeklyBucket.items]
  );

  const weeklyCompletedCount = weeklyItems.filter((w) => w.item.completed).length;

  const rewardPowerMeta = currentLevelSpec.reward.powerCardUnlock
    ? POWER_CARD_PLACEHOLDERS.find((p) => p.kind === currentLevelSpec.reward.powerCardUnlock)
    : null;
  const rewardSpecialMeta = currentLevelSpec.reward.specialEditionId
    ? SPECIAL_EDITION_BY_ID[currentLevelSpec.reward.specialEditionId]
    : null;
  const isRewardUnlocked =
    spState.masteryCompleted ||
    (currentLevelSpec.reward.powerCardUnlock
      ? spState.unlockedPowerCards.includes(currentLevelSpec.reward.powerCardUnlock)
      : false);

  const nextLevelNumber = Math.min(10, currentLevelSpec.level + 1);
  const isMaxLevel = currentLevelSpec.level >= 10;
  const masteryTrackRef = useRef<HTMLDivElement | null>(null);
  const scrollMasteryTrack = (delta: number) => {
    masteryTrackRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const handleLaunchLevelChallenge = (ch: LevelChallengeDef) => {
    playCardPlace(settings.soundEnabled);
    if (ch.metric === 'EXCHANGES_COMPLETED') {
      onOpenExchange();
      return;
    }
    if (ch.metric === 'COLLECTION_CHALLENGES_COMPLETED') {
      onOpenCollection();
      return;
    }
    if (ch.metric === 'OTHER_MODE_WIN') {
      const altMode = ch.modeFilter === 'mode-balance' ? 'mode-country' : 'mode-balance';
      onPlayChallenge(undefined, altMode);
      return;
    }
    const targetLeague = ch.leagueFilter ?? currentLevelSpec.recommendedLeague;
    const targetMode = ch.modeFilter ?? currentLevelSpec.recommendedModeId;
    onPlayChallenge(targetLeague, targetMode);
  };

  const handleLaunchWeeklyChallenge = (tpl: WeeklyChallengeTemplate) => {
    playCardPlace(settings.soundEnabled);
    if (tpl.metric === 'MODE_COUNTRY_WIN') {
      onPlayChallenge(undefined, 'mode-country');
      return;
    }
    if (tpl.metric === 'MODE_ELITEMAN_WIN') {
      onPlayChallenge(undefined, 'mode-eliteman');
      return;
    }
    if (tpl.metric === 'MODE_BALANCED_PLAY') {
      onPlayChallenge(undefined, 'mode-balance');
      return;
    }
    if (tpl.metric === 'LEAGUE_UCL_OR_WORLD_WIN') {
      onPlayChallenge('Champions League', 'mode-balance');
      return;
    }
    onPlayChallenge(currentLevelSpec.recommendedLeague, currentLevelSpec.recommendedModeId);
  };

  const handleClaimDaily = () => {
    const res = claimDailyReward();
    if (!res.ok) {
      setNotice({ text: res.error ?? 'Daily reward already claimed today.', tone: 'amber' });
      return;
    }
    playGameUpChime(settings.soundEnabled);
    const cardSuffix = res.rewardCard
      ? ` · +${res.rewardCard.name} (${res.rewardCard.tier})`
      : '';
    setNotice({
      text: `Day ${res.rewardSpec?.day ?? dailyRewardStatus.activeDay} Daily Reward claimed: +${
        res.bonusXp ?? 0
      } XP${cardSuffix}`,
      tone: 'blue',
    });
  };

  const levelRewardHeadline = rewardPowerMeta
    ? 'Unlock Power Card'
    : rewardSpecialMeta
    ? `Unlock ${rewardSpecialMeta.card.name}`
    : `Level ${currentLevelSpec.level} Reward`;

  const levelRewardSubtext = isRewardUnlocked
    ? `Unlocked · ${rewardPowerMeta?.title ?? rewardSpecialMeta?.card.name ?? 'Reward Claimed'}`
    : rewardPowerMeta
    ? `Complete all challenges · ${rewardPowerMeta.title}`
    : 'Complete all challenges';

  return (
    <div className="relative w-full h-full flex-1 min-h-0 flex flex-col bg-[#020B24] text-[#EDF3FF] overflow-hidden">
      {/* LAYER 1: Atmospheric Night Stadium Pitch Backdrop + Animated Floodlights + Pitch Geometry */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <img
          src={CHALLENGES_STADIUM_BG}
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center opacity-40 brightness-[0.65] saturate-125 scale-[1.04]"
        />
        {/* Deep Navy Stadium Vignette Scrim */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_18%,rgba(37,99,235,0.28)_0%,rgba(4,16,51,0.9)_58%,rgba(2,11,36,0.98)_100%)]" />

        {/* Subtle Tactical Pitch Center-Circle & Halfway Line Motif */}
        <svg
          viewBox="0 0 1200 720"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full opacity-[0.075]"
        >
          <g fill="none" stroke="#60A5FA" strokeWidth="1.2">
            <rect x="64" y="44" width="1072" height="632" rx="18" />
            <line x1="600" y1="44" x2="600" y2="676" />
            <circle cx="600" cy="360" r="118" />
            <circle cx="600" cy="360" r="5" fill="#60A5FA" />
            <rect x="64" y="210" width="132" height="300" />
            <rect x="1004" y="210" width="132" height="300" />
          </g>
        </svg>

        {/* Animated Stadium Floodlight Beams (Crimson Left + Blue Right) */}
        <div className="sb-stadium-beam-left absolute -top-28 left-[4%] w-[420px] h-[540px] bg-[radial-gradient(ellipse_at_top,rgba(225,29,56,0.26)_0%,rgba(225,29,56,0.06)_48%,transparent_76%)] blur-2xl" />
        <div className="sb-stadium-beam-right absolute -top-28 right-[4%] w-[420px] h-[540px] bg-[radial-gradient(ellipse_at_top,rgba(59,130,246,0.28)_0%,rgba(59,130,246,0.06)_48%,transparent_76%)] blur-2xl" />

        {/* Subtle Rising Stadium Dust Motes */}
        {AMBIENT_MOTES.map((m, idx) => (
          <span
            key={idx}
            className={`sb-stadium-mote absolute rounded-full ${
              m.tone === 'gold'
                ? 'bg-[#FDA4AF] shadow-[0_0_8px_rgba(253,164,175,0.85)]'
                : 'bg-[#60A5FA] shadow-[0_0_8px_rgba(96,165,250,0.85)]'
            }`}
            style={{
              left: m.left,
              top: m.top,
              width: `${m.size}px`,
              height: `${m.size}px`,
              animationDelay: m.delay,
              animationDuration: m.duration,
            }}
          />
        ))}
      </div>

      {/* LAYER 2: Main Content Frame */}
      <div className="relative z-10 flex-1 min-h-0 sb-adaptive-scroll px-3 sm:px-6 lg:px-8 py-3 sm:py-5 flex flex-col justify-start">
        <div className="w-full max-w-[1140px] mx-auto flex flex-col gap-3.5 sm:gap-5">
          {/* TOP BAR: Clean Back Button (No Game Name) | CHALLENGES | LEVEL X */}
          <header className="sb-challenge-panel-enter relative shrink-0 h-12 sm:h-14 rounded-2xl border border-[#2563EB]/45 bg-[#051438]/86 backdrop-blur-xl px-3 sm:px-5 grid grid-cols-3 items-center shadow-[0_14px_34px_rgba(0,0,0,0.48)] overflow-hidden">
            {/* Razor-thin top specular line */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#3B82F6]/70 to-transparent"
            />

            <div className="flex items-center justify-start">
              <button
                type="button"
                onClick={() => {
                  playCardPlace(settings.soundEnabled);
                  onBack();
                }}
                aria-label="Back to Single Player menu"
                className="group inline-flex items-center gap-1 h-9 px-3 -ml-1.5 rounded-xl border border-transparent hover:border-white/15 text-sm font-display font-bold text-[#DCE8FF] hover:text-white hover:bg-white/10 transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <ChevronLeft className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:-translate-x-0.5" />
                <span>Back</span>
              </button>
            </div>

            <div className="flex items-center justify-center gap-2 sm:gap-2.5">
              <span
                aria-hidden="true"
                className="hidden sm:inline-block w-1.5 h-1.5 rotate-45 bg-[#E11D38]/90 shadow-[0_0_8px_rgba(225,29,56,0.75)]"
              />
              <h1 className="text-center font-display text-base sm:text-xl font-extrabold uppercase tracking-[0.09em] bg-gradient-to-b from-[#FFF3B4] via-[#ECC953] to-[#C99B2A] bg-clip-text text-transparent leading-none whitespace-nowrap drop-shadow-[0_2px_10px_rgba(236,201,83,0.28)]">
                Challenges
              </h1>
              <span
                aria-hidden="true"
                className="hidden sm:inline-block w-1.5 h-1.5 rotate-45 bg-[#3B82F6]/90 shadow-[0_0_8px_rgba(59,130,246,0.75)]"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <div className="inline-flex items-center gap-1.5 text-[#D7E6FF]">
                <Shield className="w-3.5 h-3.5 text-[#ECC953] shrink-0" />
                <span className="font-display text-xs sm:text-sm font-bold uppercase tracking-[0.08em] tabular-nums whitespace-nowrap">
                  Level {currentLevelSpec.level}
                </span>
              </div>
            </div>
          </header>

          {/* Optional Feedback Notice */}
          {notice && (
            <div
              className={`animate-toast-slide shrink-0 rounded-xl border px-4 py-2 text-xs font-semibold flex items-center justify-between gap-3 backdrop-blur-md ${
                notice.tone === 'blue'
                  ? 'border-blue-400/55 bg-blue-950/92 text-blue-100'
                  : 'border-[#ECC953]/55 bg-[#352C12]/92 text-[#FAF0C8]'
              }`}
            >
              <span className="truncate">{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="text-white/75 hover:text-white font-bold cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* TWO-COLUMN MAIN PANELS: LEVEL CHALLENGES (LEFT) | WEEKLY CHALLENGES (RIGHT) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 items-stretch">
            {/* LEFT PANEL: LEVEL CHALLENGES */}
            <section
              className="sb-challenge-panel-enter relative rounded-2xl border border-[#E11D38]/55 bg-[#051438]/86 backdrop-blur-xl overflow-hidden shadow-[0_22px_54px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,235,165,0.12)] flex flex-col"
              style={{ animationDelay: '60ms' }}
            >
              <PanelCornerBrackets colorClass="border-[#E11D38]/55" />

              {/* Crimson Championship Header Band */}
              <div className="relative px-4 sm:px-5 py-3.5 sm:py-4 bg-gradient-to-br from-[#3B0D1B]/95 via-[#2A0914]/92 to-[#140718]/90 border-b border-[#E11D38]/40 flex items-center justify-between gap-3 overflow-hidden">
                {/* Ambient crimson radial flare */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-10 -left-10 w-44 h-28 rounded-full bg-[#E11D38]/20 blur-2xl"
                />
                <div className="relative z-10 min-w-0">
                  <h2 className="font-display text-lg sm:text-2xl font-extrabold uppercase tracking-tight bg-gradient-to-r from-[#FFF0A6] via-[#ECC953] to-[#D9A735] bg-clip-text text-transparent leading-tight">
                    Level Challenges
                  </h2>
                  <p className="mt-0.5 text-xs sm:text-sm font-medium text-[#CBD5E1] tabular-nums">
                    {isMaxLevel
                      ? `Level ${currentLevelSpec.level} · Mastery`
                      : `Level ${currentLevelSpec.level} → Level ${nextLevelNumber}`}{' '}
                    <span aria-hidden="true" className="mx-1 opacity-55">·</span>
                    <span className="text-[#ECC953]/90 font-semibold">
                      {levelCompletedCount}/{levelChallengeResults.length} Done
                    </span>
                  </p>
                </div>

                {/* Tactile Gold Crown Crest */}
                <div
                  aria-hidden="true"
                  className="relative z-10 w-10 h-10 sm:w-11 sm:h-11 rounded-xl border border-[#ECC953]/45 bg-[#2A0914]/80 flex items-center justify-center shrink-0 shadow-[0_6px_16px_rgba(0,0,0,0.35)]"
                >
                  <Crown className="w-5 h-5 text-[#ECC953]" />
                </div>
              </div>

              {/* Challenge Cards + Level Up Reward Card */}
              <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3.5 sm:gap-4">
                <div className="space-y-3">
                  {levelChallengeResults.map(({ def, current, target, completed }, idx) => {
                    const pct = Math.min(
                      100,
                      Math.round((current / Math.max(1, target)) * 100)
                    );
                    return (
                      <button
                        key={def.id}
                        type="button"
                        onClick={() => !completed && handleLaunchLevelChallenge(def)}
                        disabled={completed}
                        title={
                          completed
                            ? `${def.title} completed`
                            : `${def.description} — Click to play`
                        }
                        style={{ animationDelay: `${130 + idx * 75}ms` }}
                        className={`sb-challenge-card-enter group relative w-full text-left rounded-xl border px-4 py-3.5 transition-all duration-200 overflow-hidden ${
                          completed
                            ? 'border-[#2563EB]/65 bg-gradient-to-r from-[#081F56]/95 to-[#051438]/95 cursor-default shadow-[inset_0_1px_0_rgba(96,165,250,0.18)]'
                            : 'border-[#2563EB]/40 bg-gradient-to-r from-[#041033]/95 to-[#051438]/95 hover:-translate-y-0.5 hover:border-[#E11D38]/75 hover:bg-[#081F56] hover:shadow-[0_12px_28px_rgba(0,0,0,0.38),0_0_18px_rgba(225,29,56,0.16)] cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="font-sans text-sm sm:text-[15.5px] font-semibold text-[#F1F5F9] leading-snug truncate group-hover:text-[#FFF0B3] transition-colors">
                            {def.title}
                          </span>
                          <span
                            className={`font-mono text-xs sm:text-sm font-bold tabular-nums shrink-0 ${
                              completed ? 'text-blue-300' : 'text-[#93C5FD]'
                            }`}
                          >
                            {current} / {target}
                          </span>
                        </div>

                        {/* Electric Blue / Crimson Progress Bar */}
                        <div className="mt-2.5 h-2.5 w-full rounded-full bg-[#020B24] p-[1.5px] shadow-[inset_0_1px_3px_rgba(0,0,0,0.65)] overflow-hidden">
                          <div
                            className="relative h-full rounded-full bg-gradient-to-r from-[#2563EB] via-[#3B82F6] to-[#E11D38] transition-all duration-500 ease-out overflow-hidden"
                            style={{ width: `${pct}%` }}
                          >
                            {pct > 0 && (
                              <span
                                aria-hidden="true"
                                className="sb-sheen-sweep absolute inset-y-0 w-10 bg-gradient-to-r from-transparent via-white/45 to-transparent"
                              />
                            )}
                          </div>
                        </div>

                        {/* Status Row */}
                        <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 text-[#93C5FD]">
                            {completed ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-blue-300 shrink-0 stroke-[2.6]" />
                                <span className="text-blue-200 font-medium">Completed</span>
                              </>
                            ) : (
                              <span>In progress</span>
                            )}
                          </span>
                          {!completed && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-display font-bold text-rose-300 group-hover:text-rose-200 transition-all">
                              <span>Play</span>
                              <ArrowRight className="w-3 h-3 transition-transform duration-200 group-hover:translate-x-0.5" />
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Bottom Level Up Reward Vault Card */}
                <button
                  type="button"
                  onClick={() => {
                    playCardPlace(settings.soundEnabled);
                    setShowLevelRewardModal(true);
                  }}
                  style={{ animationDelay: '280ms' }}
                  className="sb-challenge-card-enter group relative w-full text-left rounded-xl border border-[#C6A241]/80 bg-gradient-to-br from-[#3B0D1B]/95 via-[#2A0914]/95 to-[#160711]/95 hover:-translate-y-0.5 hover:border-[#F8DC78] px-4 py-3.5 sm:py-4 flex items-center gap-4 transition-all duration-200 cursor-pointer shadow-[0_14px_30px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,241,184,0.24)] overflow-hidden"
                >
                  {/* Subtle Gold Shimmer Sweep Across Vault */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-10 -bottom-10 w-44 h-32 rounded-full bg-[#ECC953]/18 blur-2xl group-hover:bg-[#ECC953]/28 transition-colors"
                  />

                  <RewardLightningCardIcon unlocked={isRewardUnlocked} />

                  <div className="relative z-10 min-w-0 flex-1">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.09em] text-[#E6CE88]">
                      <Sparkles className="w-3 h-3 text-[#ECC953] shrink-0" />
                      <span>Level Up Reward</span>
                    </div>
                    <div className="font-display text-base sm:text-xl font-extrabold text-white leading-tight mt-0.5 truncate group-hover:text-[#FFF2BE] transition-colors">
                      {levelRewardHeadline}
                    </div>
                    <div className="text-xs sm:text-[13px] text-[#E2D6AC] mt-1 truncate">
                      {levelRewardSubtext}
                    </div>
                  </div>

                  <ArrowRight className="relative z-10 w-4 h-4 text-[#ECC953]/70 group-hover:text-[#FFF0B3] group-hover:translate-x-0.5 transition-all shrink-0" />
                </button>
              </div>
            </section>

            {/* RIGHT PANEL: WEEKLY CHALLENGES */}
            <section
              className="sb-challenge-panel-enter relative rounded-2xl border border-[#2563EB]/60 bg-[#051438]/86 backdrop-blur-xl overflow-hidden shadow-[0_22px_54px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(96,165,250,0.14)] flex flex-col"
              style={{ animationDelay: '120ms' }}
            >
              <PanelCornerBrackets colorClass="border-[#60A5FA]/50" />

              {/* Deep Electric Blue Arena Header Band */}
              <div className="relative px-4 sm:px-5 py-3.5 sm:py-4 bg-gradient-to-br from-[#0B2D78]/95 via-[#081F56]/92 to-[#041033]/90 border-b border-[#2563EB]/45 flex items-center justify-between gap-3 overflow-hidden">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-10 -left-10 w-44 h-28 rounded-full bg-[#3B82F6]/20 blur-2xl"
                />
                <div className="relative z-10 min-w-0">
                  <h2 className="font-display text-lg sm:text-2xl font-extrabold uppercase tracking-tight bg-gradient-to-r from-[#E2ECFF] via-[#93C5FD] to-[#3B82F6] bg-clip-text text-transparent leading-tight">
                    Weekly Challenges
                  </h2>
                  <p className="mt-0.5 text-xs sm:text-sm font-medium text-[#BFDBFE] tabular-nums">
                    Resets in {resetCountdown}{' '}
                    <span aria-hidden="true" className="mx-1 opacity-55">·</span>
                    <span className="text-[#93C5FD] font-semibold">
                      {weeklyCompletedCount}/{weeklyItems.length} Done
                    </span>
                  </p>
                </div>

                {/* Tactile Blue Calendar Crest */}
                <div
                  aria-hidden="true"
                  className="relative z-10 w-10 h-10 sm:w-11 sm:h-11 rounded-xl border border-[#3B82F6]/45 bg-[#041033]/80 flex items-center justify-center shrink-0 shadow-[0_6px_16px_rgba(0,0,0,0.35)]"
                >
                  <Calendar className="w-5 h-5 text-[#60A5FA]" />
                </div>
              </div>

              {/* 3 Weekly Challenge Cards + Bottom Weekly Rewards CTA */}
              <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3.5 sm:gap-4">
                <div className="space-y-3">
                  {weeklyItems.map(({ item, tpl }, idx) => {
                    const pct = Math.min(
                      100,
                      Math.round((item.progress / Math.max(1, tpl.target)) * 100)
                    );
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => !item.completed && handleLaunchWeeklyChallenge(tpl)}
                        disabled={item.completed}
                        title={
                          item.completed
                            ? `${tpl.title} completed`
                            : `${tpl.description} — Click to play`
                        }
                        style={{ animationDelay: `${180 + idx * 75}ms` }}
                        className={`sb-challenge-card-enter group relative w-full text-left rounded-xl border px-4 py-3.5 transition-all duration-200 overflow-hidden ${
                          item.completed
                            ? 'border-[#2563EB]/70 bg-gradient-to-r from-[#081F56]/95 to-[#051438]/95 cursor-default shadow-[inset_0_1px_0_rgba(96,165,250,0.18)]'
                            : 'border-[#2563EB]/40 bg-gradient-to-r from-[#041033]/95 to-[#051438]/95 hover:-translate-y-0.5 hover:border-[#60A5FA]/70 hover:bg-[#081F56] hover:shadow-[0_12px_28px_rgba(0,0,0,0.38),0_0_18px_rgba(59,130,246,0.18)] cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="font-sans text-sm sm:text-[15.5px] font-semibold text-[#F1F5F9] leading-snug truncate group-hover:text-blue-200 transition-colors">
                            {tpl.title}
                          </span>
                          <span
                            className={`font-mono text-xs sm:text-sm font-bold tabular-nums shrink-0 ${
                              item.completed ? 'text-blue-300' : 'text-[#93C5FD]'
                            }`}
                          >
                            {item.progress} / {tpl.target}
                          </span>
                        </div>

                        {/* Electric Blue Progress Bar */}
                        <div className="mt-2.5 h-2.5 w-full rounded-full bg-[#020B24] p-[1.5px] shadow-[inset_0_1px_3px_rgba(0,0,0,0.65)] overflow-hidden">
                          <div
                            className="relative h-full rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#3B82F6] to-[#93C5FD] transition-all duration-500 ease-out overflow-hidden"
                            style={{ width: `${pct}%` }}
                          >
                            {pct > 0 && (
                              <span
                                aria-hidden="true"
                                className="sb-sheen-sweep absolute inset-y-0 w-10 bg-gradient-to-r from-transparent via-white/45 to-transparent"
                              />
                            )}
                          </div>
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 text-[#93C5FD] truncate">
                            {item.completed ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-blue-300 shrink-0 stroke-[2.6]" />
                                <span className="text-blue-200 font-medium">Completed</span>
                              </>
                            ) : (
                              <span className="truncate">
                                {tpl.rewardLabel} · +{tpl.xpReward} XP
                              </span>
                            )}
                          </span>
                          {!item.completed && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-display font-bold text-[#93C5FD] group-hover:text-white transition-all shrink-0">
                              <span>Play</span>
                              <ArrowRight className="w-3 h-3 transition-transform duration-200 group-hover:translate-x-0.5" />
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Bottom Full-Width Weekly Rewards CTA with Metallic Sheen */}
                <button
                  type="button"
                  onClick={() => {
                    playCardPlace(settings.soundEnabled);
                    setShowWeeklyRewardsModal(true);
                  }}
                  style={{ animationDelay: '360ms' }}
                  className="sb-challenge-card-enter group relative w-full h-12 sm:h-[58px] rounded-xl border border-[#3B82F6]/65 bg-gradient-to-r from-[#0B2D78] via-[#1D4ED8] to-[#0B2D78] hover:-translate-y-0.5 hover:border-[#93C5FD] hover:shadow-[0_12px_30px_rgba(0,0,0,0.42),0_0_22px_rgba(59,130,246,0.28)] text-[#E2ECFF] hover:text-white font-display text-sm sm:text-base font-extrabold uppercase tracking-[0.08em] transition-all duration-200 cursor-pointer flex items-center justify-center gap-2.5 overflow-hidden shadow-[inset_0_1px_0_rgba(191,219,254,0.2)]"
                >
                  <span
                    aria-hidden="true"
                    className="sb-sheen-sweep pointer-events-none absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white/15 to-transparent"
                  />
                  <Trophy className="relative z-10 w-4 h-4 text-[#ECC953] shrink-0 transition-transform duration-200 group-hover:scale-110" />
                  <span className="relative z-10">Weekly Rewards</span>
                  {dailyRewardStatus.canClaim && (
                    <span className="relative z-10 font-mono text-[10.5px] font-bold normal-case tracking-normal text-[#ECC953]">
                      · Daily Ready
                    </span>
                  )}
                </button>
              </div>
            </section>
          </div>

          {/* 11-MODE MASTERY PATH (118 CUMULATIVE WINS) */}
          <section className="sb-challenge-panel-enter relative rounded-2xl border border-[#2563EB]/50 bg-[#051438]/88 backdrop-blur-xl overflow-hidden shadow-[0_22px_54px_rgba(0,0,0,0.55)] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-base sm:text-xl font-extrabold uppercase tracking-tight text-[#ECC953]">
                    11-Mode Mastery Path
                  </h2>
                  {isDevUiEnabled() && testingCfg.testingMode && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-cyan-400/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-200 uppercase">
                      <FlaskConical className="w-3 h-3" />
                      Testing Access
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#93C5FD] mt-0.5">
                  Master each Game Mode in sequence to permanently unlock the next Mode &amp; Power Card.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold tabular-nums">
                <span className="rounded-lg border border-blue-400/45 bg-blue-950/60 px-2.5 py-1 text-blue-200">
                  {overallMastery.masteredCount}/11 Mastered
                </span>
                <span className="rounded-lg border border-rose-400/45 bg-rose-950/50 px-2.5 py-1 text-rose-200">
                  {overallMastery.totalWinsAcrossModes}/{overallMastery.totalRequiredWins} Wins
                </span>
                <span className="rounded-lg border border-amber-400/35 bg-amber-950/45 px-2.5 py-1 text-amber-200">
                  {overallMastery.permanentPowerCount}/11 Powers
                </span>
                <div className="flex items-center gap-1 pl-1">
                  <button
                    type="button"
                    onClick={() => scrollMasteryTrack(-320)}
                    aria-label="Scroll mastery modes left"
                    className="w-7 h-7 rounded-lg border border-white/15 bg-black/40 text-slate-200 hover:bg-white/15 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollMasteryTrack(320)}
                    aria-label="Scroll mastery modes right"
                    className="w-7 h-7 rounded-lg border border-white/15 bg-black/40 text-slate-200 hover:bg-white/15 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <div
              ref={masteryTrackRef}
              className="flex flex-nowrap items-stretch gap-3 overflow-x-auto sb-horiz-scroll pb-2 snap-x"
            >
              {GAME_MODES_REGISTRY.map((mode) => {
                const access = getModeAccessInfo(mode.id, spState);
                const pwrDef = POWER_CARD_BY_ID[mode.mastery.powerCardId];
                const nextMode = mode.mastery.unlocksModeId
                  ? GAME_MODE_BY_ID[mode.mastery.unlocksModeId]
                  : null;
                const nextPower = mode.mastery.unlocksPowerCardId
                  ? POWER_CARD_BY_ID[mode.mastery.unlocksPowerCardId]
                  : null;
                const canPlay = access.canLaunch;
                const isMastered = access.masteryStatus === 'MASTERED';
                const showDevUi = isDevUiEnabled();
                const isNaturallyUnlocked =
                  access.accessStatus === 'UNLOCKED' ||
                  (access.accessStatus === 'TESTING_ACCESS' && !showDevUi);
                const isTestingUnlocked = showDevUi && access.accessStatus === 'TESTING_ACCESS';

                return (
                  <div
                    key={mode.id}
                    className={`w-[265px] sm:w-[285px] shrink-0 snap-start rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 transition-all ${
                      isMastered
                        ? 'border-blue-400/60 bg-blue-950/40'
                        : isNaturallyUnlocked
                        ? 'border-[#ECC953]/45 bg-[#081F56]/95'
                        : isTestingUnlocked
                        ? 'border-cyan-400/40 bg-[#041033]/90'
                        : 'border-white/10 bg-black/35 opacity-75'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-bold uppercase text-[#93C5FD]">
                          Lv.{mode.level} · {mode.category}
                        </span>
                        {isMastered ? (
                          <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 bg-blue-400/20 text-blue-200 font-mono text-[9.5px] font-bold uppercase">
                            <CheckCircle2 className="w-3 h-3" />
                            Mastered
                          </span>
                        ) : isNaturallyUnlocked ? (
                          <span className="rounded px-1.5 py-0.5 bg-amber-400/20 text-amber-200 font-mono text-[9.5px] font-bold uppercase">
                            Unlocked
                          </span>
                        ) : isTestingUnlocked ? (
                          <span className="rounded px-1.5 py-0.5 bg-cyan-400/20 text-cyan-200 font-mono text-[9.5px] font-bold uppercase">
                            Testing Access
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 bg-white/10 text-slate-400 font-mono text-[9.5px] font-bold uppercase">
                            <Lock className="w-3 h-3" />
                            Locked
                          </span>
                        )}
                      </div>

                      <div className="font-display text-sm font-extrabold text-white leading-tight">
                        {mode.title}
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 font-mono text-[10.5px] pt-0.5">
                        <div className="rounded-lg bg-black/35 border border-white/10 px-2 py-1 flex items-center justify-between">
                          <span className="text-slate-400">Wins</span>
                          <span className="font-bold text-amber-300 tabular-nums">
                            {access.wins}/{access.requiredWins}
                          </span>
                        </div>
                        <div className="rounded-lg bg-black/35 border border-white/10 px-2 py-1 flex items-center justify-between gap-1">
                          <span className="text-slate-400 truncate">
                            {access.requiredPowerCount > 0
                              ? pwrDef.title.replace(' Power', '')
                              : 'KO Target'}
                          </span>
                          <span className="font-bold text-blue-300 tabular-nums shrink-0">
                            {access.requiredPowerCount > 0
                              ? `${access.powerCount}/${access.requiredPowerCount}`
                              : `${mode.koThreshold ?? 85} PTS`}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="h-1.5 w-full rounded-full bg-[#020B24] overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              isMastered ? 'bg-blue-400' : 'bg-[#ECC953]'
                            }`}
                            style={{ width: `${access.masteryPct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-300">
                          <span className="truncate">
                            {nextMode
                              ? `Unlocks: ${nextMode.title}`
                              : nextPower
                              ? `Unlocks: ${nextPower.title}`
                              : 'Final Mastery Tier'}
                          </span>
                          <span className="font-bold text-white tabular-nums shrink-0">
                            {access.masteryPct}%
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canPlay}
                      onClick={() => {
                        playCardPlace(settings.soundEnabled);
                        onPlayChallenge(mode.recommendedLeague, mode.id);
                      }}
                      className={`w-full h-8 rounded-lg font-display text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors ${
                        canPlay
                          ? 'bg-[#C8102E] hover:bg-[#E11D38] text-white cursor-pointer'
                          : 'bg-white/10 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      {canPlay ? (
                        <>
                          <Play className="w-3 h-3 fill-current" />
                          <span>Play {mode.recommendedLeague}</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3 h-3" />
                          <span>Master Prior Mode</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {/* LEVEL UP REWARD DETAILS MODAL */}
      {showLevelRewardModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Level Up Reward Details"
          onClick={() => setShowLevelRewardModal(false)}
          className="sb-modal-backdrop z-[85] bg-black/75 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="sb-modal-panel animate-overlay-pop max-w-md rounded-2xl border border-[#C6A241]/80 bg-[#051438] text-white shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-white/10 bg-gradient-to-r from-[#3B0D1B] via-[#2A0914] to-[#081F56] flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#E2CE92]">
                  Level {currentLevelSpec.level} Reward
                </div>
                <h3 className="font-display text-lg font-extrabold text-[#ECC953]">
                  {rewardPowerMeta?.title ??
                    rewardSpecialMeta?.card.name ??
                    levelRewardHeadline}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowLevelRewardModal(false)}
                aria-label="Close level reward details"
                className="w-8 h-8 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 flex flex-col items-center text-center gap-4 overflow-y-auto">
              <div className="relative flex items-center justify-center py-1">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute w-40 h-40 rounded-full bg-[radial-gradient(circle,rgba(236,201,83,0.38)_0%,transparent_72%)] blur-xl"
                />
                {currentLevelSpec.reward.powerCardUnlock ? (
                  <div className="sb-reward-float relative z-10 w-[132px] drop-shadow-[0_14px_26px_rgba(0,0,0,0.65)]">
                    <PowerTradingCard
                      kind={currentLevelSpec.reward.powerCardUnlock}
                      state="showcase"
                    />
                  </div>
                ) : rewardSpecialMeta ? (
                  <div className="sb-reward-float relative z-10 w-[132px] drop-shadow-[0_14px_26px_rgba(0,0,0,0.65)]">
                    <PlayerTradingCard card={rewardSpecialMeta.card} compact isSpecialMatch />
                  </div>
                ) : (
                  <RewardLightningCardIcon unlocked={isRewardUnlocked} />
                )}
              </div>

              <div className="space-y-1.5">
                <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                  {rewardPowerMeta?.architecturalNote ?? currentLevelSpec.subtitle}
                </p>
                <div className="font-mono text-xs font-bold text-[#ECC953] tabular-nums">
                  {currentLevelSpec.reward.bonusXp
                    ? `+${currentLevelSpec.reward.bonusXp} Bonus XP · `
                    : ''}
                  {spState.xp.toLocaleString()} / {currentLevelSpec.requiredXp.toLocaleString()} XP
                </div>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-white/10 bg-black/25 flex justify-end">
              <button
                type="button"
                onClick={() => setShowLevelRewardModal(false)}
                className="h-9 px-5 rounded-lg bg-[#C8102E] hover:bg-[#E11D38] text-white font-display text-xs font-extrabold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WEEKLY REWARDS MODAL */}
      {showWeeklyRewardsModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Weekly Rewards Breakdown"
          onClick={() => setShowWeeklyRewardsModal(false)}
          className="sb-modal-backdrop z-[85] bg-black/75 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="sb-modal-panel animate-overlay-pop max-w-lg rounded-2xl border border-[#2563EB]/65 bg-[#051438] text-white shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#2563EB]/40 bg-gradient-to-r from-[#0B2D78] via-[#081F56] to-[#041033] flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#93C5FD] tabular-nums">
                  {weeklyCompletedCount} / {weeklyItems.length} Completed · Resets in{' '}
                  {resetCountdown}
                </div>
                <h3 className="font-display text-lg font-extrabold text-[#93C5FD]">
                  Weekly Rewards
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowWeeklyRewardsModal(false)}
                aria-label="Close weekly rewards"
                className="w-8 h-8 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 overflow-y-auto">
              {weeklyItems.map(({ item, tpl }) => (
                <div
                  key={tpl.id}
                  className="rounded-xl border border-[#2563EB]/40 bg-[#041033] px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg border border-[#3B82F6]/50 bg-[#081F56] flex items-center justify-center shrink-0">
                      {tpl.unlockPowerCard ? (
                        <Zap className="w-4 h-4 text-[#ECC953]" />
                      ) : (
                        <Star className="w-4 h-4 text-[#60A5FA]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">
                        {tpl.rewardLabel}
                      </div>
                      <div className="text-xs text-[#93C5FD] truncate">
                        {tpl.title} · +{tpl.xpReward} XP
                      </div>
                    </div>
                  </div>
                  <span
                    className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                      item.completed ? 'text-[#60A5FA]' : 'text-[#93C5FD]'
                    }`}
                  >
                    {item.completed ? 'Claimed' : `${item.progress}/${tpl.target}`}
                  </span>
                </div>
              ))}

              {/* Daily Bonus Check-In inside Rewards Drawer */}
              <div className="rounded-xl border border-[#C6A241]/60 bg-gradient-to-r from-[#2A0914]/90 to-[#081F56]/90 px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg border border-[#ECC953]/50 bg-[#3B0D1B] flex items-center justify-center shrink-0">
                    <Gift className="w-4 h-4 text-[#ECC953]" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">
                      Daily Bonus · Day {dailyRewardStatus.activeDay}
                    </div>
                    <div className="text-xs text-[#E2CE92] truncate">
                      {dailyRewardStatus.claimedToday
                        ? `Claimed · Next: ${dailyRewardStatus.nextSpec.label}`
                        : dailyRewardStatus.todaySpec.label}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!dailyRewardStatus.canClaim}
                  onClick={handleClaimDaily}
                  className={`h-8 px-3.5 rounded-lg font-display text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors ${
                    dailyRewardStatus.canClaim
                      ? 'bg-blue-600 hover:bg-blue-500 text-white cursor-pointer'
                      : 'border border-white/15 bg-black/30 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {dailyRewardStatus.canClaim ? 'Claim' : 'Claimed'}
                </button>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-white/10 bg-black/25 flex justify-end">
              <button
                type="button"
                onClick={() => setShowWeeklyRewardsModal(false)}
                className="h-9 px-5 rounded-lg bg-[#081F56] hover:bg-[#0B2D78] border border-[#2563EB]/50 text-[#93C5FD] font-display text-xs font-extrabold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
