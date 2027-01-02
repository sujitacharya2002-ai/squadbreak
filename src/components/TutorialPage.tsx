import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, X } from 'lucide-react';
import { MODE_SCORING_RULES, TEAMMATE_SYNERGY_RULES } from '../config/rulesConfig';
import {
  createPractice,
  loadDoneModes,
  saveDoneMode,
  squadPoints,
  toRoomSnapshot,
  type PracticeState,
  type TutorialMode,
} from '../tutorial/practiceMatch';
import type { ClientWsMessage } from '../types/multiplayer';
import type { GameSettings } from '../utils/gameSettings';
import modeAuctionPhoto from '../assets/images/mode_auction_realistic_1798302546781.jpg';
import modeMysteryPhoto from '../assets/images/mode_mystery_realistic_1798302546375.jpg';
import { MultiplayerArena } from './MultiplayerArena';
import { ArenaShell } from './ResponsiveLayout';
import { TutorialCoach } from './tutorial/TutorialCoach';
import { Stage, place } from './ui';

const BACKGROUND = '/assets/squadbreak/stadium-night.jpg';

const MODES: Record<TutorialMode, { name: string; text: string; photo: string }> = {
  mystery: { name: 'Mystery Mode', text: 'Draw cards, find the Hot Player, build 3 teammates', photo: modeMysteryPhoto },
  auction: { name: 'Auction Mode', text: 'Bid for players, use Transfer Roulette', photo: modeAuctionPhoto },
};
const CALLER_BONUS = { mystery: MODE_SCORING_RULES.MYSTERY.callerBonus, auction: 0 };

const doNothing = () => {};

interface PracticeMatchProps {
  mode: TutorialMode;
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onFinish: (points: number) => void;
  onExit: () => void;
}

/** One guided match: the real arena, fed by a script instead of the room server. */
const PracticeMatch: React.FC<PracticeMatchProps> = ({ mode, settings, onUpdateSettings, onFinish, onExit }) => {
  const practice = useMemo(() => createPractice(mode), [mode]);
  const [state, setState] = useState<PracticeState>(practice.start);
  const [index, setIndex] = useState(0);
  const stateRef = useRef(state);
  const step = practice.steps[index];

  const apply = useCallback((change?: (s: PracticeState) => Partial<PracticeState>) => {
    if (!change) return;
    stateRef.current = { ...stateRef.current, ...change(stateRef.current) };
    setState(stateRef.current);
  }, []);

  /** Leaves step `from` once, however many times it is called. */
  const doneRef = useRef(-1);
  const advance = useCallback(
    (from: number) => {
      if (doneRef.current >= from) return;
      doneRef.current = from;
      if (from + 1 < practice.steps.length) setIndex(from + 1);
      else onFinish(squadPoints(stateRef.current));
    },
    [practice, onFinish]
  );

  const sendWs = useCallback(
    (msg: ClientWsMessage) => {
      if (msg.type !== step.move?.type || doneRef.current >= index) return;
      apply(step.move.change);
      advance(index);
    },
    [step, index, apply, advance]
  );

  // Rivals take their turns by themselves
  useEffect(() => {
    if (!step.rivals) return;
    const timers: number[] = [];
    let at = 0;
    step.rivals.forEach(([ms, change], i) => {
      at += ms;
      timers.push(
        window.setTimeout(() => {
          apply(change);
          if (i === step.rivals!.length - 1) advance(index);
        }, at)
      );
    });
    return () => timers.forEach(window.clearTimeout);
  }, [step, index, apply, advance]);

  // Buttons that only open or close something never reach the server, so listen for the tap itself
  useEffect(() => {
    if (!step.tap || !step.target) return;
    let timer = 0;
    const onClick = (event: MouseEvent) => {
      const at = event.target;
      if (!(at instanceof Element) || !at.closest(step.target!)) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => advance(index), 120);
    };
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.clearTimeout(timer);
    };
  }, [step, index, advance]);

  // Nobody runs out of time here: hold the bidding clock at 10 seconds
  const bidding = state.lot?.phase === 'BIDDING';
  useEffect(() => {
    if (!bidding) return;
    const id = window.setInterval(() => apply((s) => ({ lot: s.lot && { ...s.lot } })), 900);
    return () => window.clearInterval(id);
  }, [bidding, apply]);

  const room = useMemo(() => toRoomSnapshot(state), [state]);
  const coachMode = step.rivals ? 'wait' : step.tap || step.move ? 'tap' : 'next';

  return (
    <ArenaShell>
      <MultiplayerArena
        room={room}
        wsConnected
        serverError={null}
        onDismissError={doNothing}
        sendWs={sendWs}
        onLeaveRoom={onExit}
        settings={settings}
        onUpdateSettings={onUpdateSettings}
        onOpenSettings={doNothing}
        onOpenProfile={doNothing}
        onReturnHome={onExit}
      />
      <TutorialCoach
        step={index + 1}
        total={practice.steps.length}
        title={step.title}
        text={step.text}
        target={step.target}
        also={step.also}
        mode={coachMode}
        onNext={() => {
          if (doneRef.current >= index) return;
          apply(step.onNext ?? step.move?.change);
          advance(index);
        }}
        onExit={onExit}
      />
    </ArenaShell>
  );
};

interface TutorialPageProps {
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  /** True while a practice match fills the screen */
  onPlayingChange: (playing: boolean) => void;
  onCreateRoom: () => void;
  onClose: () => void;
}

export const TutorialPage: React.FC<TutorialPageProps> = ({
  settings,
  onUpdateSettings,
  onPlayingChange,
  onCreateRoom,
  onClose,
}) => {
  const [playing, setPlaying] = useState<TutorialMode | null>(null);
  const [result, setResult] = useState<{ mode: TutorialMode; points: number } | null>(null);
  const [done, setDone] = useState<TutorialMode[]>(loadDoneModes);

  useEffect(() => {
    onPlayingChange(playing !== null);
    return () => onPlayingChange(false);
  }, [playing, onPlayingChange]);

  const finish = useCallback(
    (points: number) => {
      if (!playing) return;
      setDone(saveDoneMode(playing));
      setResult({ mode: playing, points });
      setPlaying(null);
    },
    [playing]
  );

  const start = (mode: TutorialMode) => {
    setResult(null);
    setPlaying(mode);
  };

  if (playing) {
    return (
      <PracticeMatch
        key={playing}
        mode={playing}
        settings={settings}
        onUpdateSettings={onUpdateSettings}
        onFinish={finish}
        onExit={() => setPlaying(null)}
      />
    );
  }

  const closeButton = (
    <button
      type="button"
      className="sbp-b sbp-btn sbp-book-x"
      style={place([1180, 36, 52, 52, 22], [786, 14, 38, 38, 15])}
      onClick={onClose}
      aria-label="Close tutorial"
    >
      <X />
    </button>
  );

  if (result) {
    const other: TutorialMode = result.mode === 'mystery' ? 'auction' : 'mystery';
    const bonus = CALLER_BONUS[result.mode];
    return (
      <Stage image={BACKGROUND} shadeClass="sbp-book-shade" className="tut-page" label="Tutorial finished">
        {closeButton}
        <h1 className="sbp-b sbp-title tut-center" style={place([190, 150, 900, 80, 72], [122, 62, 600, 50, 44])}>
          YOU ARE READY!
        </h1>
        <p className="sbp-b tut-center tut-sub" style={place([190, 242, 900, 40, 24], [122, 114, 600, 24, 15])}>
          You finished your {MODES[result.mode].name} practice
        </p>
        <dl className="sbp-b sbp-panel tut-score" style={place([290, 312, 700, 140, 24], [192, 152, 460, 90, 15])}>
          <div>
            <dt>Squad</dt>
            <dd>{result.points}</dd>
          </div>
          {bonus > 0 && (
            <div>
              <dt>Whistle</dt>
              <dd>+{bonus}</dd>
            </div>
          )}
          <div>
            <dt>Total</dt>
            <dd className="tut-total">{result.points + bonus}</dd>
          </div>
        </dl>
        <button
          type="button"
          className="sbp-b sbp-gold"
          style={place([290, 492, 342, 72, 24], [192, 266, 224, 50, 16])}
          onClick={onCreateRoom}
          autoFocus
        >
          Create Room <ArrowRight />
        </button>
        <button
          type="button"
          className="sbp-b sbp-btn"
          style={place([648, 492, 342, 72, 22], [428, 266, 224, 50, 15])}
          onClick={() => start(other)}
        >
          Practice {MODES[other].name}
        </button>
      </Stage>
    );
  }

  return (
    <Stage image={BACKGROUND} shadeClass="sbp-book-shade" className="tut-page" label="Tutorial">
      {closeButton}
      <h1 className="sbp-b sbp-title" style={place([48, 36, 1000, 56, 46], [20, 14, 600, 32, 26])}>
        TUTORIAL
      </h1>
      <p className="sbp-b tut-sub" style={place([48, 96, 1000, 34, 22], [20, 48, 600, 22, 14])}>
        Play a short practice match. We show you every move.
      </p>
      {(Object.keys(MODES) as TutorialMode[]).map((mode, i) => (
        <button
          key={mode}
          type="button"
          className="sbp-b sbp-mode tut-mode"
          style={place([48 + i * 600, 158, 584, 514, 40], [20 + i * 408, 84, 396, 286, 26])}
          onClick={() => start(mode)}
          autoFocus={i === 0}
        >
          <img src={MODES[mode].photo} alt="" />
          <i aria-hidden="true" />
          <span className="tut-done">
            {done.includes(mode) && (
              <>
                <Check /> Done
              </>
            )}
          </span>
          <span className="tut-mode-foot">
            <span>
              <strong>{MODES[mode].name}</strong>
              <small>{MODES[mode].text}</small>
            </span>
            <span className="sbp-gold tut-play">
              {done.includes(mode) ? 'Play again' : 'Start'} <ArrowRight />
            </span>
          </span>
        </button>
      ))}
    </Stage>
  );
};
