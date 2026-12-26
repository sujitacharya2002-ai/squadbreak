import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Coins,
  Flame,
  Gavel,
  Layers,
  Lock,
  RotateCcw,
  Shuffle,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import { AUCTION_BID_INCREMENT, AUCTION_TRANSFER_ROULETTE_COST } from '../../config/auctionConfig';
import { CARD_TIER_RULES, MODE_SCORING_RULES } from '../../config/rulesConfig';
import type { PlayerCard } from '../../data/gddData';
import { getCardRarityKey } from '../../data/playerMetadata';
import { POWER_CARD_BY_ID } from '../../data/powerCardsRegistry';
import {
  getTutorialFixtures,
  type TutorialFixtureDeck,
  type TutorialLessonId,
} from '../../data/tutorialData';
import {
  playCardDiscard,
  playCardDraw,
  playCardPlace,
  playGameUpChime,
} from '../../utils/soundFx';
import { RouletteCardBack, SnatchCardBack } from '../AbilityStage';
import { PlayerTradingCard } from '../PlayerTradingCard';
import { SpecPowerTradingCard } from '../PowerTradingCard';

export interface TutorialDrillProps {
  lessonId: TutorialLessonId;
  soundEnabled: boolean;
  onComplete: () => void;
}

function getTierPoints(card: PlayerCard): number {
  return CARD_TIER_RULES[getCardRarityKey(card)].points;
}

function getTierLabel(card: PlayerCard): string {
  return CARD_TIER_RULES[getCardRarityKey(card)].label;
}

/* -------------------------------------------------------------------------- */
/* Drill 1: Squad Ranks & Legal Position Swap                                 */
/* -------------------------------------------------------------------------- */
const SquadRanksDrill: React.FC<{
  fx: TutorialFixtureDeck;
  soundEnabled: boolean;
  onComplete: () => void;
}> = ({ fx, soundEnabled, onComplete }) => {
  const [swapped, setSwapped] = useState(false);
  const [wrongSlot, setWrongSlot] = useState<string | null>(null);

  const slots = useMemo(
    () =>
      fx.sampleLineup4.map((s) =>
        s.position === 'ATK' && swapped ? { ...s, card: fx.eliteAtk } : s
      ),
    [fx.sampleLineup4, fx.eliteAtk, swapped]
  );

  const baseOtherSevenPts = 31;
  const shownPts = slots.reduce((sum, s) => sum + getTierPoints(s.card), 0);
  const totalPts = baseOtherSevenPts + shownPts;
  const delta = getTierPoints(fx.eliteAtk) - getTierPoints(fx.bronzeAtk);

  const handleSlotClick = (slotKey: string, pos: string) => {
    if (swapped) return;
    if (pos === 'ATK') {
      playCardPlace(soundEnabled);
      playGameUpChime(soundEnabled);
      setWrongSlot(null);
      setSwapped(true);
      onComplete();
    } else {
      playCardDiscard(soundEnabled);
      setWrongSlot(`${pos} cannot take an ATK player — click the highlighted ATK slot.`);
    }
  };

  return (
    <div className="tut-drill">
      <div className="tut-drill-bar">
        <div className="tut-stat-line">
          <span>
            Squad Points: <strong className="tabular-nums text-[#FFD23F]">{totalPts} PTS</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Incoming: <strong className="text-[#C9A2FF]">{fx.eliteAtk.name} ({getTierLabel(fx.eliteAtk)} · {getTierPoints(fx.eliteAtk)} PTS)</strong>
          </span>
        </div>
        {swapped && (
          <button
            type="button"
            className="tut-mini-btn"
            onClick={() => {
              setSwapped(false);
              setWrongSlot(null);
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Replay</span>
          </button>
        )}
      </div>

      <div className="tut-ranks-strip" aria-label="Card tier points">
        {(['BRONZE', 'SILVER', 'GOLD', 'ELITE', 'LEGEND'] as const).map((tier) => (
          <div key={tier} className={`tut-rank-item tut-rank-item--${tier.toLowerCase()}`}>
            <span className="tut-rank-name">{CARD_TIER_RULES[tier].label}</span>
            <strong className="tabular-nums">{CARD_TIER_RULES[tier].points} pt{CARD_TIER_RULES[tier].points === 1 ? '' : 's'}</strong>
          </div>
        ))}
      </div>

      <div className="tut-swap-arena">
        <div className="tut-incoming-box">
          <span className="tut-zone-label">Incoming Card</span>
          <div className={`tut-card-frame ${swapped ? 'is-dim' : 'is-glow'}`}>
            <PlayerTradingCard card={swapped ? fx.bronzeAtk : fx.eliteAtk} disableInspect />
          </div>
          <span className="tut-zone-sub">
            {swapped ? `Replaced (${getTierPoints(fx.bronzeAtk)} pts)` : `ATK · ${getTierPoints(fx.eliteAtk)} pts`}
          </span>
        </div>

        <div className="tut-arrow-mid" aria-hidden="true">
          <ArrowLeftRight className="w-5 h-5" />
        </div>

        <div className="tut-pitch-slots">
          <span className="tut-zone-label">Your Pitch Lineup — Click the legal ATK slot</span>
          <div className="tut-cards-row tut-cards-row--4">
            {slots.map((slot) => {
              const isLegal = slot.position === 'ATK' && !swapped;
              return (
                <button
                  key={slot.slotKey}
                  type="button"
                  onClick={() => handleSlotClick(slot.slotKey, slot.position)}
                  className={`tut-slot-btn ${isLegal ? 'is-legal' : ''} ${swapped && slot.position === 'ATK' ? 'is-done' : ''}`}
                >
                  <span className="tut-slot-pos">{slot.position}</span>
                  <div className="tut-card-frame tut-card-frame--sm">
                    <PlayerTradingCard card={slot.card} pitchSize disableInspect />
                  </div>
                  <span className="tut-slot-pts tabular-nums">{getTierPoints(slot.card)} pts</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {wrongSlot && <p className="tut-feedback tut-feedback--warn">{wrongSlot}</p>}
      {swapped && (
        <p className="tut-feedback tut-feedback--ok">
          <Check className="w-4 h-4 shrink-0" />
          <span>
            Clean upgrade! Swapping {fx.bronzeAtk.name} for {fx.eliteAtk.name} added +{delta} points while keeping a legal 11-player formation.
          </span>
        </p>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Drill 2: Hot Player & Club Teammates                                       */
/* -------------------------------------------------------------------------- */
const HotPlayerDrill: React.FC<{
  fx: TutorialFixtureDeck;
  soundEnabled: boolean;
  onComplete: () => void;
}> = ({ fx, soundEnabled, onComplete }) => {
  const [signedId, setSignedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const candidates = useMemo(() => {
    const rightCard = fx.hotClubTeammates[0];
    const decoys = fx.nonHotPool.slice(0, 2);
    return [decoys[0], rightCard, decoys[1]].filter(Boolean);
  }, [fx.hotClubTeammates, fx.nonHotPool]);

  const rightCard = fx.hotClubTeammates[0];
  const isComplete = signedId === rightCard.athleteId;
  const teammateCount = isComplete ? 3 : 2;

  const handlePick = (card: PlayerCard) => {
    if (isComplete) return;
    if (card.club === fx.hotPlayer.club) {
      playCardPlace(soundEnabled);
      playGameUpChime(soundEnabled);
      setSignedId(card.athleteId);
      setFeedback(null);
      onComplete();
    } else {
      playCardDiscard(soundEnabled);
      setFeedback(`${card.name} plays for ${card.club} — look for a ${fx.hotPlayer.club} teammate!`);
    }
  };

  return (
    <div className="tut-drill">
      <div className="tut-drill-bar">
        <div className="tut-stat-line">
          <span>
            Hot Club: <strong className="text-[#FFD23F]">{fx.hotPlayer.club}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Hot Teammates: <strong className={`tabular-nums ${isComplete ? 'text-[#2EE8B5]' : 'text-[#C9A2FF]'}`}>{teammateCount}/3</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span className="text-slate-300">4 teammates = +10 pts · 5+ = +20 pts</span>
        </div>
        {isComplete && (
          <button
            type="button"
            className="tut-mini-btn"
            onClick={() => {
              setSignedId(null);
              setFeedback(null);
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Replay</span>
          </button>
        )}
      </div>

      <div className="tut-hot-arena">
        <div className="tut-hot-anchor">
          <span className="tut-zone-label text-[#FFD23F]">Match Hot Player (Unownable)</span>
          <div className="tut-card-frame tut-card-frame--hot">
            <PlayerTradingCard card={fx.hotPlayer} isSpecialMatch disableInspect />
          </div>
          <span className="tut-zone-sub">{fx.hotPlayer.name} · {fx.hotPlayer.club}</span>
        </div>

        <div className="tut-candidates-wrap">
          <span className="tut-zone-label">
            You already have 2 {fx.hotPlayer.club} players — pick the 3rd teammate
          </span>
          <div className="tut-cards-row tut-cards-row--3">
            {candidates.map((card) => {
              const isMatch = card.club === fx.hotPlayer.club;
              const picked = signedId === card.athleteId;
              return (
                <button
                  key={card.athleteId}
                  type="button"
                  onClick={() => handlePick(card)}
                  className={`tut-slot-btn ${picked ? 'is-done' : ''}`}
                >
                  <div className="tut-card-frame tut-card-frame--sm">
                    <PlayerTradingCard card={card} isTeammate={picked && isMatch} pitchSize disableInspect />
                  </div>
                  <span className="tut-slot-club">{card.club}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {feedback && <p className="tut-feedback tut-feedback--warn">{feedback}</p>}
      {isComplete && (
        <p className="tut-feedback tut-feedback--ok">
          <Check className="w-4 h-4 shrink-0" />
          <span>
            3/3 Hot Teammates locked in! Adding a 4th {fx.hotPlayer.club} player awards +10 bonus points, and a 5th awards +20.
          </span>
        </p>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Drill 3: Power Cards & Clubside Legend Trade                               */
/* -------------------------------------------------------------------------- */
const PowerCardsDrill: React.FC<{
  fx: TutorialFixtureDeck;
  soundEnabled: boolean;
  onComplete: () => void;
}> = ({ fx, soundEnabled, onComplete }) => {
  const [step, setStep] = useState<'ready' | 'pick-sacrifice' | 'traded'>('ready');
  const [sacrificedIdx, setSacrificedIdx] = useState<number | null>(null);

  const clubName = fx.clubTrio[0]?.club ?? 'Club';
  const beforePts = fx.clubTrio.reduce((s, c) => s + getTierPoints(c), 0);
  const afterPts =
    sacrificedIdx === null
      ? beforePts
      : beforePts - getTierPoints(fx.clubTrio[sacrificedIdx]) + 10;

  const handleActivateClubside = () => {
    playCardDraw(soundEnabled);
    setStep('pick-sacrifice');
  };

  const handleSelectSacrifice = (idx: number) => {
    if (step !== 'pick-sacrifice') return;
    playCardPlace(soundEnabled);
    playGameUpChime(soundEnabled);
    setSacrificedIdx(idx);
    setStep('traded');
    onComplete();
  };

  return (
    <div className="tut-drill">
      <div className="tut-drill-bar">
        <div className="tut-stat-line">
          <span>
            Trio Value: <strong className="tabular-nums text-[#FFD23F]">{afterPts} PTS</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Active Club: <strong className="text-sky-300">{clubName} (3 players)</strong>
          </span>
        </div>
        {step === 'traded' && (
          <button
            type="button"
            className="tut-mini-btn"
            onClick={() => {
              setStep('ready');
              setSacrificedIdx(null);
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Replay</span>
          </button>
        )}
      </div>

      <div className="tut-power-arena">
        <div className="tut-power-left">
          <span className="tut-zone-label">Trade Power Card</span>
          <button
            type="button"
            disabled={step !== 'ready'}
            onClick={handleActivateClubside}
            className={`tut-power-trigger ${step === 'ready' ? 'is-ready' : ''}`}
          >
            <div className="tut-power-card-wrap">
              <SpecPowerTradingCard
                powerId="LEGEND_TRADE"
                runtimeStatus={step === 'traded' ? 'USED' : 'READY'}
                glowMode={step === 'ready' ? 'ready' : 'activated'}
                matchPlayerAspect
              />
            </div>
            <span className="tut-power-cta">
              {step === 'ready'
                ? 'Click to Activate Clubside'
                : step === 'pick-sacrifice'
                ? 'Pick 1 player to trade →'
                : 'Legend Signed!'}
            </span>
          </button>
        </div>

        <div className="tut-power-right">
          <span className="tut-zone-label">
            {step === 'pick-sacrifice'
              ? `Choose 1 of your 3 ${clubName} players to swap for ${fx.legendReward.name} (10 PTS)`
              : `Your 3 ${clubName} Teammates (other 2 always stay)`}
          </span>
          <div className="tut-cards-row tut-cards-row--3">
            {fx.clubTrio.map((card, idx) => {
              const isLegendSlot = step === 'traded' && sacrificedIdx === idx;
              const shown = isLegendSlot ? fx.legendReward : card;
              return (
                <button
                  key={card.athleteId}
                  type="button"
                  disabled={step !== 'pick-sacrifice'}
                  onClick={() => handleSelectSacrifice(idx)}
                  className={`tut-slot-btn ${step === 'pick-sacrifice' ? 'is-legal' : ''} ${isLegendSlot ? 'is-done' : ''}`}
                >
                  <div className="tut-card-frame tut-card-frame--sm">
                    <PlayerTradingCard card={shown} pitchSize disableInspect />
                  </div>
                  <span className="tut-slot-pts tabular-nums">
                    {isLegendSlot ? 'LEGEND · 10 pts' : `${getTierLabel(card)} · ${getTierPoints(card)} pts`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="tut-bonus-strip">
        <span className="tut-zone-label">Passive Bonus Powers (Auto-Score While Met)</span>
        <div className="tut-bonus-grid">
          {fx.bonusPowerPreview.map((id) => {
            const def = POWER_CARD_BY_ID[id];
            return (
              <div key={id} className="tut-bonus-item">
                <strong>{def.shortLabel}</strong>
                <span>{def.activationCondition.split('(')[0].trim()}</span>
                <em className="tabular-nums">+{def.baseBonusPoints} pts</em>
              </div>
            );
          })}
        </div>
      </div>

      {step === 'traded' && (
        <p className="tut-feedback tut-feedback--ok">
          <Check className="w-4 h-4 shrink-0" />
          <span>
            {fx.legendReward.name} (10 PTS) joined your squad while your other two {clubName} players stayed on the pitch!
          </span>
        </p>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Drill 4: Mystery Mode — Draw, 5 Gold+ Reveal, Manual Whistle               */
/* -------------------------------------------------------------------------- */
const MysteryLoopDrill: React.FC<{
  fx: TutorialFixtureDeck;
  soundEnabled: boolean;
  onComplete: () => void;
}> = ({ fx, soundEnabled, onComplete }) => {
  const [phase, setPhase] = useState<'draw' | 'drawn' | 'revealed' | 'won'>('draw');

  const goldPlusCount = phase === 'draw' || phase === 'drawn' ? 4 : 5;
  const squadPts = phase === 'draw' || phase === 'drawn' ? 82 : 88;
  const hotRevealed = phase === 'revealed' || phase === 'won';

  const handleDrawDeck = () => {
    if (phase !== 'draw') return;
    playCardDraw(soundEnabled);
    setPhase('drawn');
  };

  const handleSlotCard = () => {
    if (phase !== 'drawn') return;
    playCardPlace(soundEnabled);
    setPhase('revealed');
  };

  const handleCallWhistle = () => {
    if (phase !== 'revealed') return;
    playGameUpChime(soundEnabled);
    setPhase('won');
    onComplete();
  };

  return (
    <div className="tut-drill">
      <div className="tut-drill-bar">
        <div className="tut-stat-line">
          <span>
            Gold+ Cards: <strong className={`tabular-nums ${goldPlusCount >= 5 ? 'text-[#2EE8B5]' : 'text-[#FFD23F]'}`}>{goldPlusCount}/5</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Squad Points: <strong className="tabular-nums text-[#FFD23F]">{squadPts} PTS</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Hot Teammates: <strong className="tabular-nums text-[#C9A2FF]">{hotRevealed ? '3/3' : 'Hidden'}</strong>
          </span>
        </div>
        {phase === 'won' && (
          <button
            type="button"
            className="tut-mini-btn"
            onClick={() => setPhase('draw')}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Replay</span>
          </button>
        )}
      </div>

      <div className="tut-mystery-stage">
        {/* Step 1: 4 Position Decks */}
        <div className="tut-mystery-col">
          <span className="tut-zone-label">1. Shared Position Decks</span>
          <div className="tut-deck-grid">
            {(['GK', 'DEF', 'MID', 'ATK'] as const).map((pos) => (
              <button
                key={pos}
                type="button"
                disabled={phase !== 'draw'}
                onClick={handleDrawDeck}
                className={`tut-deck-btn ${phase === 'draw' && pos === 'MID' ? 'is-legal' : ''}`}
              >
                <Layers className="w-4 h-4" />
                <strong>{pos}</strong>
                <span>{pos === 'MID' && phase === 'draw' ? 'Draw' : 'Deck'}</span>
              </button>
            ))}
          </div>
          <span className="tut-zone-sub">Draw from any deck or the Discard pile on your turn.</span>
        </div>

        {/* Step 2: Drawn Card / Swap */}
        <div className="tut-mystery-col tut-mystery-col--center">
          <span className="tut-zone-label">2. {phase === 'draw' ? 'Waiting for Draw' : 'Drawn Card'}</span>
          {phase === 'draw' ? (
            <button type="button" onClick={handleDrawDeck} className="tut-card-placeholder">
              <span>Click MID Deck to Draw</span>
            </button>
          ) : (
            <div className="tut-card-frame tut-card-frame--sm">
              <PlayerTradingCard card={fx.mysteryDrawCard} pitchSize disableInspect />
            </div>
          )}
          {phase === 'drawn' && (
            <button type="button" className="tut-action-btn tut-action-btn--gold" onClick={handleSlotCard}>
              Swap into XI (Hits 5/5 Gold+)
            </button>
          )}
          {phase === 'revealed' && (
            <span className="tut-turn-note">5/5 Gold+ hit — Hot Player revealed &amp; turn ends!</span>
          )}
        </div>

        {/* Step 3: Hidden -> Revealed Hot Player + Manual Whistle */}
        <div className="tut-mystery-col tut-mystery-col--center">
          <span className="tut-zone-label">3. Match Hot Player</span>
          {hotRevealed ? (
            <div className="tut-card-frame tut-card-frame--sm tut-card-frame--hot">
              <PlayerTradingCard card={fx.hotPlayer} isSpecialMatch pitchSize disableInspect />
            </div>
          ) : (
            <div className="tut-hidden-hot">
              <Lock className="w-6 h-6 text-[#C9A2FF]" />
              <strong>Hidden</strong>
              <span>Need 5 Gold+</span>
            </div>
          )}

          <button
            type="button"
            disabled={phase !== 'revealed'}
            onClick={handleCallWhistle}
            className={`tut-action-btn ${phase === 'revealed' ? 'tut-action-btn--emerald' : 'tut-action-btn--muted'}`}
          >
            <Trophy className="w-4 h-4" />
            <span>
              {phase === 'won'
                ? 'Final Whistle Blown! (+20 PTS)'
                : `Blow Final Whistle (${MODE_SCORING_RULES.MYSTERY.winningPointsTarget}+ PTS)`}
            </span>
          </button>
        </div>
      </div>

      {phase === 'won' && (
        <p className="tut-feedback tut-feedback--ok">
          <Check className="w-4 h-4 shrink-0" />
          <span>
            Victory! Mystery Mode never auto-ends — whether you hit 85+ PTS with 3 Hot Teammates or 100+ KO PTS, you press the whistle yourself.
          </span>
        </p>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Drill 5: Mystery Mode — Hot Rush & Snatch                                  */
/* -------------------------------------------------------------------------- */
const MysteryAbilitiesDrill: React.FC<{
  fx: TutorialFixtureDeck;
  soundEnabled: boolean;
  onComplete: () => void;
}> = ({ fx, soundEnabled, onComplete }) => {
  const [tab, setTab] = useState<'hotrush' | 'snatch'>('hotrush');
  const [hotRushDone, setHotRushDone] = useState(false);
  const [snatchDone, setSnatchDone] = useState(false);

  // Hot Rush mini state
  const [hrPickedIdx, setHrPickedIdx] = useState<number | null>(null);
  const [hrSigned, setHrSigned] = useState(false);

  // Snatch mini state
  const [snatchPhase, setSnatchPhase] = useState<'pick-rival' | 'choose-swap' | 'done'>('pick-rival');
  const [snatchRival, setSnatchRival] = useState<string>('');
  const [chosenGiveId, setChosenGiveId] = useState<string>(fx.snatchOwnGold.athleteId);

  const hrCards = useMemo(() => fx.hotClubTeammates.slice(0, 3), [fx.hotClubTeammates]);

  const markBothCheck = (hr: boolean, sn: boolean) => {
    if (hr && sn) onComplete();
  };

  const handleHotRushSign = () => {
    playCardPlace(soundEnabled);
    setHrSigned(true);
    setHotRushDone(true);
    markBothCheck(true, snatchDone);
    if (!snatchDone) {
      playGameUpChime(soundEnabled);
    }
  };

  const handlePickRival = (name: string) => {
    playCardDraw(soundEnabled);
    setSnatchRival(name);
    setSnatchPhase('choose-swap');
  };

  const handleConfirmSnatchSwap = () => {
    playCardPlace(soundEnabled);
    playGameUpChime(soundEnabled);
    setSnatchPhase('done');
    setSnatchDone(true);
    markBothCheck(hotRushDone, true);
  };

  return (
    <div className="tut-drill">
      <div className="tut-drill-bar">
        <div className="tut-subtabs" role="tablist" aria-label="Mystery Mode Abilities">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'hotrush'}
            className={`tut-subtab ${tab === 'hotrush' ? 'is-active' : ''}`}
            onClick={() => setTab('hotrush')}
          >
            <Flame className="w-3.5 h-3.5 text-rose-400" />
            <span>1. Hot Rush {hotRushDone ? '✓' : ''}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'snatch'}
            className={`tut-subtab ${tab === 'snatch' ? 'is-active' : ''}`}
            onClick={() => setTab('snatch')}
          >
            <Target className="w-3.5 h-3.5 text-amber-300" />
            <span>2. Snatch {snatchDone ? '✓' : ''}</span>
          </button>
        </div>

        <span className="tut-stat-line">
          <span>
            Try both abilities: <strong className="tabular-nums text-[#FFD23F]">{(hotRushDone ? 1 : 0) + (snatchDone ? 1 : 0)}/2</strong>
          </span>
        </span>
      </div>

      {tab === 'hotrush' && (
        <div className="tut-ability-box">
          <p className="tut-ability-lead">
            <strong>Hot Rush</strong> unlocks after you reveal your Hot Player (once per match, free). Only positions are shown until you pick one card.
          </p>
          <div className="tut-cards-row tut-cards-row--3">
            {hrCards.map((card, i) => {
              const revealed = hrPickedIdx === i;
              return (
                <button
                  key={card.athleteId}
                  type="button"
                  disabled={hrPickedIdx !== null}
                  onClick={() => {
                    playCardDraw(soundEnabled);
                    setHrPickedIdx(i);
                  }}
                  className={`tut-slot-btn ${hrPickedIdx === null ? 'is-legal' : ''} ${revealed ? 'is-done' : ''}`}
                >
                  {revealed ? (
                    <div className="tut-card-frame tut-card-frame--sm">
                      <PlayerTradingCard card={card} isTeammate pitchSize disableInspect />
                    </div>
                  ) : (
                    <div className="tut-hotrush-back">
                      <Flame className="w-6 h-6 text-rose-400" />
                      <strong>{card.position}</strong>
                      <span>Mystery Teammate</span>
                    </div>
                  )}
                  <span className="tut-slot-pts">
                    {revealed ? `${card.club} · ${getTierPoints(card)} pts` : `Click to Reveal`}
                  </span>
                </button>
              );
            })}
          </div>
          {hrPickedIdx !== null && !hrSigned && (
            <div className="tut-inline-actions">
              <button type="button" className="tut-action-btn tut-action-btn--gold" onClick={handleHotRushSign}>
                Sign {hrCards[hrPickedIdx].name} into Legal Slot
              </button>
              <button
                type="button"
                className="tut-mini-btn"
                onClick={() => {
                  playCardDiscard(soundEnabled);
                  setHrSigned(true);
                  setHotRushDone(true);
                  markBothCheck(true, snatchDone);
                }}
              >
                Return to Deck (Skip)
              </button>
            </div>
          )}
          {hrSigned && (
            <p className="tut-feedback tut-feedback--ok">
              <Check className="w-4 h-4 shrink-0" />
              <span>
                Hot Rush mastered! {!snatchDone ? 'Now switch to the Snatch tab above to test stealing from a rival.' : 'Both Mystery Mode abilities completed!'}
              </span>
            </p>
          )}
        </div>
      )}

      {tab === 'snatch' && (
        <div className="tut-ability-box">
          <p className="tut-ability-lead">
            <strong>Snatch</strong> unlocks with Hot Player revealed + <strong>2/2 active Bonus Powers</strong> (Clubside &amp; Countrymen don’t count). Pick a rival, then choose which equal-or-higher-tier player to exchange!
          </p>

          {snatchPhase === 'pick-rival' && (
            <div className="tut-rivals-row">
              {['Rival Aria', 'Rival Mateo', 'Rival Kenji'].map((rival) => (
                <button
                  key={rival}
                  type="button"
                  className="tut-rival-card"
                  onClick={() => handlePickRival(rival)}
                >
                  <div className="tut-snatch-back-mini">
                    <SnatchCardBack footer="TARGET" />
                  </div>
                  <strong>{rival}</strong>
                  <span>Teammates Hidden · Tap to Snatch</span>
                </button>
              ))}
            </div>
          )}

          {snatchPhase === 'choose-swap' && (
            <div className="tut-snatch-exchange">
              <div className="tut-snatch-incoming">
                <span className="tut-zone-label text-[#2EE8B5]">Acquired from {snatchRival}</span>
                <div className="tut-card-frame tut-card-frame--sm">
                  <PlayerTradingCard card={fx.snatchTargetCard} isTeammate pitchSize disableInspect />
                </div>
                <span className="tut-zone-sub">
                  {getTierLabel(fx.snatchTargetCard)} · {fx.snatchTargetCard.position}
                </span>
              </div>

              <div className="tut-snatch-choices">
                <span className="tut-zone-label">Choose an equal-or-higher-tier card from your XI to send back:</span>
                <div className="tut-cards-row tut-cards-row--3">
                  {[
                    { card: fx.snatchOwnGold, allowed: true, note: 'Eligible tier' },
                    { card: fx.snatchOwnElite, allowed: true, note: 'Higher tier' },
                    { card: fx.snatchOwnBronze, allowed: false, note: 'Tier too low' },
                  ].map(({ card, allowed, note }) => {
                    const selected = chosenGiveId === card.athleteId;
                    return (
                      <button
                        key={card.athleteId}
                        type="button"
                        disabled={!allowed}
                        onClick={() => {
                          playCardPlace(soundEnabled);
                          setChosenGiveId(card.athleteId);
                        }}
                        className={`tut-slot-btn ${selected ? 'is-legal' : ''} ${!allowed ? 'is-locked' : ''}`}
                      >
                        <div className="tut-card-frame tut-card-frame--sm">
                          <PlayerTradingCard card={card} pitchSize disableInspect />
                        </div>
                        <span className="tut-slot-pts">{note}</span>
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  className="tut-action-btn tut-action-btn--gold"
                  onClick={handleConfirmSnatchSwap}
                >
                  Confirm Equal-or-Higher Exchange
                </button>
              </div>
            </div>
          )}

          {snatchPhase === 'done' && (
            <div className="tut-inline-actions">
              <p className="tut-feedback tut-feedback--ok">
                <Check className="w-4 h-4 shrink-0" />
                <span>
                  Snatch complete! You acquired {fx.snatchTargetCard.name} without consuming your 2 active bonus power cards.
                </span>
              </p>
              <button
                type="button"
                className="tut-mini-btn"
                onClick={() => setSnatchPhase('pick-rival')}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Replay</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Drill 6: Auction Mode — Nominate, Bid, Open Discard                        */
/* -------------------------------------------------------------------------- */
const AuctionBiddingDrill: React.FC<{
  fx: TutorialFixtureDeck;
  soundEnabled: boolean;
  onComplete: () => void;
}> = ({ fx, soundEnabled, onComplete }) => {
  const minPrice = getCardRarityKey(fx.auctionTarget) === 'ELITE' ? 200 : 100;
  const [phase, setPhase] = useState<'nominate' | 'rival-bid' | 'won'>('nominate');
  const [currentBid, setCurrentBid] = useState<number>(minPrice);
  const [coins, setCoins] = useState<number>(1500);

  const handleNominate = () => {
    playCardDraw(soundEnabled);
    setCurrentBid(minPrice + AUCTION_BID_INCREMENT);
    setPhase('rival-bid');
  };

  const handleRaiseAndWin = () => {
    const winningBid = currentBid + AUCTION_BID_INCREMENT;
    playCardPlace(soundEnabled);
    playGameUpChime(soundEnabled);
    setCurrentBid(winningBid);
    setCoins(1500 - winningBid);
    setPhase('won');
    onComplete();
  };

  return (
    <div className="tut-drill">
      <div className="tut-drill-bar">
        <div className="tut-stat-line">
          <span>
            Your Budget: <strong className="tabular-nums text-[#FFD23F]">{coins.toLocaleString()} Coins</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Min Bids: <strong className="tabular-nums text-slate-200">Bronze 25 · Silver 50 · Gold 100 · Elite 200</strong>
          </span>
        </div>
        {phase === 'won' && (
          <button
            type="button"
            className="tut-mini-btn"
            onClick={() => {
              setPhase('nominate');
              setCurrentBid(minPrice);
              setCoins(1500);
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Replay</span>
          </button>
        )}
      </div>

      <div className="tut-auction-stage">
        <div className="tut-auction-lot">
          <span className="tut-zone-label">Live Auction Lot</span>
          <div className="tut-card-frame tut-card-frame--sm">
            <PlayerTradingCard
              card={fx.auctionTarget}
              isTeammate={fx.auctionTarget.club === fx.hotPlayer.club}
              pitchSize
              disableInspect
            />
          </div>
          <span className="tut-zone-sub">
            {fx.auctionTarget.name} · {getTierLabel(fx.auctionTarget)} ({getTierPoints(fx.auctionTarget)} pts)
          </span>
        </div>

        <div className="tut-auction-desk">
          {phase === 'nominate' && (
            <>
              <h4>Step 1: Nominate from the Position Table</h4>
              <p>
                On your turn, pick any available player from a position table to open bidding at their minimum tier price ({minPrice} coins).
              </p>
              <button
                type="button"
                className="tut-action-btn tut-action-btn--gold"
                onClick={handleNominate}
              >
                <Gavel className="w-4 h-4" />
                <span>Open Auction at {minPrice} Coins</span>
              </button>
            </>
          )}

          {phase === 'rival-bid' && (
            <>
              <h4>Step 2: Rival Outbid You!</h4>
              <p>
                Rival Manager raised to <strong className="tabular-nums text-[#FFD23F]">{currentBid} coins</strong>. Each turn gives you 10 seconds to raise by at least +{AUCTION_BID_INCREMENT} coins or pass.
              </p>
              <div className="tut-inline-actions">
                <button
                  type="button"
                  className="tut-action-btn tut-action-btn--gold"
                  onClick={handleRaiseAndWin}
                >
                  <Coins className="w-4 h-4" />
                  <span>Bid {currentBid + AUCTION_BID_INCREMENT} Coins (+{AUCTION_BID_INCREMENT})</span>
                </button>
              </div>
            </>
          )}

          {phase === 'won' && (
            <>
              <h4>Lot Won for {currentBid} Coins!</h4>
              <p>
                {fx.auctionTarget.name} joins your XI, and the player you replaced moves into <strong>Open Discard</strong> where opponents can bid on them. Reach 85+ PTS and 3 Hot Teammates before running out of coins!
              </p>
              <p className="tut-feedback tut-feedback--ok">
                <Check className="w-4 h-4 shrink-0" />
                <span>Auction bidding &amp; Open Discard flow mastered.</span>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Drill 7: Auction Mode — Transfer Roulette (Sign or Decline All)            */
/* -------------------------------------------------------------------------- */
const TransferRouletteDrill: React.FC<{
  fx: TutorialFixtureDeck;
  soundEnabled: boolean;
  onComplete: () => void;
}> = ({ fx, soundEnabled, onComplete }) => {
  const [phase, setPhase] = useState<'idle' | 'revealed' | 'signed' | 'declined'>('idle');
  const [selectedIdx, setSelectedIdx] = useState<number>(1);
  const [coins, setCoins] = useState<number>(1150);

  const handleSpin = () => {
    playCardDraw(soundEnabled);
    setCoins(1150 - AUCTION_TRANSFER_ROULETTE_COST);
    setPhase('revealed');
  };

  const handleConfirmSign = () => {
    playCardPlace(soundEnabled);
    playGameUpChime(soundEnabled);
    setPhase('signed');
    onComplete();
  };

  const handleDeclineAll = () => {
    playCardDiscard(soundEnabled);
    playGameUpChime(soundEnabled);
    setPhase('declined');
    onComplete();
  };

  const picked = fx.rouletteOptions[selectedIdx];

  return (
    <div className="tut-drill">
      <div className="tut-drill-bar">
        <div className="tut-stat-line">
          <span>
            Coins: <strong className="tabular-nums text-[#FFD23F]">{coins.toLocaleString()}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Entry Fee: <strong className="tabular-nums text-sky-300">{AUCTION_TRANSFER_ROULETTE_COST} Coins (Once per match)</strong>
          </span>
        </div>
        {(phase === 'signed' || phase === 'declined') && (
          <button
            type="button"
            className="tut-mini-btn"
            onClick={() => {
              setPhase('idle');
              setCoins(1150);
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Replay</span>
          </button>
        )}
      </div>

      <div className="tut-roulette-stage">
        <div className="tut-cards-row tut-cards-row--3">
          {fx.rouletteOptions.map((card, idx) => {
            const isSelected = phase !== 'idle' && selectedIdx === idx;
            const isHotTm = card.club === fx.hotPlayer.club;
            return (
              <button
                key={card.athleteId}
                type="button"
                disabled={phase !== 'revealed'}
                onClick={() => {
                  playCardPlace(soundEnabled);
                  setSelectedIdx(idx);
                }}
                className={`tut-slot-btn ${isSelected ? 'is-legal' : ''}`}
              >
                {phase === 'idle' ? (
                  <div className="tut-roulette-back-mini">
                    <RouletteCardBack footer={`CARD ${idx + 1}`} />
                  </div>
                ) : (
                  <div className="tut-card-frame tut-card-frame--sm">
                    <PlayerTradingCard card={card} isTeammate={isHotTm} pitchSize disableInspect />
                  </div>
                )}
                <span className="tut-slot-pts">
                  {phase === 'idle'
                    ? 'Random Pool Card'
                    : `${getTierLabel(card)} · ${getTierPoints(card)} pts${isHotTm ? ' · Hot Teammate' : ''}`}
                </span>
              </button>
            );
          })}
        </div>

        <div className="tut-inline-actions tut-inline-actions--center">
          {phase === 'idle' && (
            <button type="button" className="tut-action-btn tut-action-btn--gold" onClick={handleSpin}>
              <Shuffle className="w-4 h-4" />
              <span>Spin Transfer Roulette (-{AUCTION_TRANSFER_ROULETTE_COST} Coins)</span>
            </button>
          )}
          {phase === 'revealed' && (
            <>
              <button type="button" className="tut-action-btn tut-action-btn--gold" onClick={handleConfirmSign}>
                <Sparkles className="w-4 h-4" />
                <span>Sign {picked.name}</span>
              </button>
              <button type="button" className="tut-action-btn tut-action-btn--ghost" onClick={handleDeclineAll}>
                Decline All (Lose 200 Coins Only)
              </button>
            </>
          )}
        </div>

        {phase === 'signed' && (
          <p className="tut-feedback tut-feedback--ok">
            <Check className="w-4 h-4 shrink-0" />
            <span>
              Signed {picked.name}! The other two cards and your replaced player return to the league pool—and your Direct Purchase allowance stays untouched.
            </span>
          </p>
        )}

        {phase === 'declined' && (
          <p className="tut-feedback tut-feedback--ok">
            <Check className="w-4 h-4 shrink-0" />
            <span>
              Smart discipline! All 3 cards returned to the league pool, your XI stayed intact, and only the 200-coin spin fee was spent.
            </span>
          </p>
        )}
      </div>
    </div>
  );
};

export const TutorialDrillStage: React.FC<TutorialDrillProps> = ({
  lessonId,
  soundEnabled,
  onComplete,
}) => {
  const fx = useMemo(() => getTutorialFixtures(), []);

  switch (lessonId) {
    case 'squad-ranks':
      return <SquadRanksDrill fx={fx} soundEnabled={soundEnabled} onComplete={onComplete} />;
    case 'hot-player':
      return <HotPlayerDrill fx={fx} soundEnabled={soundEnabled} onComplete={onComplete} />;
    case 'power-cards':
      return <PowerCardsDrill fx={fx} soundEnabled={soundEnabled} onComplete={onComplete} />;
    case 'mystery-loop':
      return <MysteryLoopDrill fx={fx} soundEnabled={soundEnabled} onComplete={onComplete} />;
    case 'mystery-abilities':
      return <MysteryAbilitiesDrill fx={fx} soundEnabled={soundEnabled} onComplete={onComplete} />;
    case 'auction-bidding':
      return <AuctionBiddingDrill fx={fx} soundEnabled={soundEnabled} onComplete={onComplete} />;
    case 'auction-roulette':
      return <TransferRouletteDrill fx={fx} soundEnabled={soundEnabled} onComplete={onComplete} />;
  }
};
