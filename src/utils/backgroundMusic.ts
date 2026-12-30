/**
 * Procedural upbeat stadium-lounge background music engine (Web Audio API).
 * - 108 BPM groove in A minor / C major
 * - 8-bar evolving A/B chord progression with syncopated Rhodes chords,
 *   warm melodic bass, tight lo-fi drums, shimmer pad, and breathing lead hook.
 * - Synthetic room reverb + dotted-eighth delay + master gentle limiter.
 * - Precise lookahead scheduler that pauses when volume is 0 or tab is hidden.
 */

const BPM = 108;
const STEP_SEC = 60 / BPM / 4; // 16th note duration (~0.1389s)
const TOTAL_STEPS = 128; // 8 bars × 16 steps
const LOOKAHEAD_SEC = 0.22;
const SCHEDULER_INTERVAL_MS = 60;

// Convert MIDI note number to frequency (Hz)
const midi = (n: number): number => 440 * Math.pow(2, (n - 69) / 12);

interface BarDef {
  root: number;
  bassLine: readonly (readonly [number, number, number])[]; // [stepOffset, midiNote, durSteps]
  chord: readonly number[];
  chordHits: readonly (readonly [number, number, number])[]; // [stepOffset, durSteps, vel]
  melody: readonly (readonly [number, number, number, number])[]; // [stepOffset, midiNote, durSteps, vel]
}

// 8-bar warm stadium-lounge progression (Am9 -> Fmaj7 -> Cmaj7 -> G6 -> Dm9 -> Em7 -> Fmaj7 -> G13sus4)
const BARS: readonly BarDef[] = [
  // Bar 1: Am9
  {
    root: 45,
    bassLine: [
      [0, 45, 3],
      [6, 45, 2],
      [8, 48, 2],
      [10, 52, 2],
      [14, 50, 2],
    ],
    chord: [57, 60, 64, 67, 71],
    chordHits: [
      [0, 6, 0.85],
      [7, 4, 0.55],
      [12, 4, 0.7],
    ],
    melody: [
      [0, 76, 3, 0.7],
      [4, 72, 2, 0.6],
      [8, 74, 4, 0.65],
      [14, 72, 2, 0.55],
    ],
  },
  // Bar 2: Fmaj7
  {
    root: 41,
    bassLine: [
      [0, 41, 3],
      [6, 41, 2],
      [8, 45, 2],
      [10, 48, 2],
      [14, 43, 2],
    ],
    chord: [53, 57, 60, 64, 69],
    chordHits: [
      [0, 6, 0.8],
      [6, 3, 0.5],
      [11, 5, 0.68],
    ],
    melody: [
      [0, 69, 4, 0.65],
      [6, 72, 2, 0.6],
      [10, 76, 4, 0.72],
      [14, 74, 2, 0.5],
    ],
  },
  // Bar 3: Cmaj7
  {
    root: 48,
    bassLine: [
      [0, 48, 3],
      [6, 48, 2],
      [8, 43, 2],
      [10, 47, 2],
      [14, 48, 2],
    ],
    chord: [55, 59, 60, 64, 67],
    chordHits: [
      [0, 5, 0.82],
      [7, 4, 0.58],
      [12, 4, 0.65],
    ],
    melody: [
      [0, 79, 3, 0.75],
      [4, 76, 2, 0.62],
      [8, 72, 3, 0.68],
      [12, 74, 4, 0.6],
    ],
  },
  // Bar 4: G6
  {
    root: 43,
    bassLine: [
      [0, 43, 3],
      [6, 43, 2],
      [8, 47, 2],
      [10, 50, 2],
      [12, 47, 2],
      [14, 45, 2],
    ],
    chord: [55, 59, 62, 64, 69],
    chordHits: [
      [0, 6, 0.8],
      [8, 4, 0.62],
      [13, 3, 0.55],
    ],
    melody: [
      [0, 74, 4, 0.7],
      [6, 71, 2, 0.58],
      [8, 69, 2, 0.55],
      [12, 71, 3, 0.62],
    ],
  },
  // Bar 5: Dm9 (B-section lift)
  {
    root: 38,
    bassLine: [
      [0, 38, 3],
      [6, 38, 2],
      [8, 41, 2],
      [10, 45, 2],
      [14, 43, 2],
    ],
    chord: [53, 57, 60, 64, 69],
    chordHits: [
      [0, 6, 0.88],
      [6, 4, 0.62],
      [12, 4, 0.72],
    ],
    melody: [
      [0, 77, 3, 0.78],
      [4, 76, 2, 0.65],
      [6, 74, 4, 0.72],
      [12, 72, 2, 0.6],
      [14, 74, 2, 0.65],
    ],
  },
  // Bar 6: Em7
  {
    root: 40,
    bassLine: [
      [0, 40, 3],
      [6, 40, 2],
      [8, 43, 2],
      [10, 47, 2],
      [14, 45, 2],
    ],
    chord: [55, 59, 62, 64, 71],
    chordHits: [
      [0, 6, 0.82],
      [7, 4, 0.56],
      [11, 5, 0.7],
    ],
    melody: [
      [0, 76, 4, 0.76],
      [6, 79, 2, 0.72],
      [10, 76, 2, 0.65],
      [12, 74, 4, 0.62],
    ],
  },
  // Bar 7: Fmaj7
  {
    root: 41,
    bassLine: [
      [0, 41, 3],
      [6, 41, 2],
      [8, 45, 2],
      [10, 48, 2],
      [12, 45, 2],
      [14, 43, 2],
    ],
    chord: [53, 57, 60, 64, 69],
    chordHits: [
      [0, 5, 0.85],
      [6, 4, 0.62],
      [12, 4, 0.74],
    ],
    melody: [
      [0, 72, 3, 0.7],
      [4, 74, 2, 0.68],
      [6, 76, 4, 0.75],
      [12, 79, 4, 0.8],
    ],
  },
  // Bar 8: G13sus4 -> resolves smoothly to Am9
  {
    root: 43,
    bassLine: [
      [0, 43, 3],
      [6, 43, 2],
      [8, 45, 2],
      [10, 47, 2],
      [12, 50, 2],
      [14, 47, 2],
    ],
    chord: [55, 60, 62, 64, 69],
    chordHits: [
      [0, 6, 0.86],
      [8, 4, 0.7],
      [12, 4, 0.68],
    ],
    melody: [
      [0, 81, 4, 0.78],
      [6, 79, 2, 0.68],
      [8, 76, 3, 0.72],
      [12, 74, 4, 0.66],
    ],
  },
];

let ctxRef: AudioContext | null = null;
let masterGain: GainNode | null = null;
let reverbSend: GainNode | null = null;
let delaySend: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let schedulerTimer: number | null = null;
let nextStepTime = 0;
let currentStep = 0;
let cycleCount = 0;
let targetVolume = 0; // 0..1 scaled
let isRunning = false;
let visibilityBound = false;

const clampVol = (v: number): number =>
  Math.max(0, Math.min(100, Number.isFinite(v) ? v : 0)) / 100;

function createNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * 1.2);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function createReverbImpulse(ctx: AudioContext, duration = 2.0, decay = 2.4): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * duration);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      // Warm gentle low-pass filtered noise tail
      lp = lp * 0.62 + (Math.random() * 2 - 1) * 0.38;
      data[i] = lp * env;
    }
  }
  return impulse;
}

function setupBus(ctx: AudioContext): void {
  if (ctxRef === ctx && masterGain) return;
  ctxRef = ctx;

  // Soft compressor keeps the mix cohesive & broadcast-smooth
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.setValueAtTime(-18, ctx.currentTime);
  comp.knee.setValueAtTime(18, ctx.currentTime);
  comp.ratio.setValueAtTime(3.2, ctx.currentTime);
  comp.attack.setValueAtTime(0.015, ctx.currentTime);
  comp.release.setValueAtTime(0.18, ctx.currentTime);

  const warmthFilter = ctx.createBiquadFilter();
  warmthFilter.type = 'lowpass';
  warmthFilter.frequency.setValueAtTime(6200, ctx.currentTime);

  masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(targetVolume, ctx.currentTime);

  warmthFilter.connect(comp);
  comp.connect(masterGain);
  masterGain.connect(ctx.destination);

  // Room reverb send
  const convolver = ctx.createConvolver();
  convolver.buffer = createReverbImpulse(ctx, 1.9, 2.5);
  const reverbReturn = ctx.createGain();
  reverbReturn.gain.setValueAtTime(0.28, ctx.currentTime);
  reverbSend = ctx.createGain();
  reverbSend.gain.setValueAtTime(1, ctx.currentTime);
  reverbSend.connect(convolver);
  convolver.connect(reverbReturn);
  reverbReturn.connect(warmthFilter);

  // Dotted-eighth delay send (gives lead melody spacious lounge sparkle)
  const delayNode = ctx.createDelay(1.0);
  delayNode.delayTime.setValueAtTime(STEP_SEC * 3, ctx.currentTime);
  const delayFeedback = ctx.createGain();
  delayFeedback.gain.setValueAtTime(0.32, ctx.currentTime);
  const delayFilter = ctx.createBiquadFilter();
  delayFilter.type = 'lowpass';
  delayFilter.frequency.setValueAtTime(2200, ctx.currentTime);
  const delayReturn = ctx.createGain();
  delayReturn.gain.setValueAtTime(0.22, ctx.currentTime);

  delaySend = ctx.createGain();
  delaySend.gain.setValueAtTime(1, ctx.currentTime);
  delaySend.connect(delayNode);
  delayNode.connect(delayFilter);
  delayFilter.connect(delayFeedback);
  delayFeedback.connect(delayNode);
  delayFilter.connect(delayReturn);
  delayReturn.connect(warmthFilter);

  // Store dry target on masterGain via helper closure
  dryDestination = warmthFilter;
  noiseBuffer = createNoiseBuffer(ctx);
}

let dryDestination: AudioNode | null = null;

function playKick(ctx: AudioContext, time: number, vel: number): void {
  if (!dryDestination) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(118, time);
  osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);
  gain.gain.setValueAtTime(0.001, time);
  gain.gain.linearRampToValueAtTime(0.34 * vel, time + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.24);
  osc.connect(gain);
  gain.connect(dryDestination);
  osc.start(time);
  osc.stop(time + 0.25);
}

function playClap(ctx: AudioContext, time: number, vel: number): void {
  if (!dryDestination || !noiseBuffer || !reverbSend) return;
  // Crisp mellow noise snare/clap
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1350, time);
  filter.Q.setValueAtTime(0.95, time);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, time);
  gain.gain.linearRampToValueAtTime(0.11 * vel, time + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.13);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(dryDestination);
  gain.connect(reverbSend);
  src.start(time);
  src.stop(time + 0.15);

  // Subtle soft body snap
  const body = ctx.createOscillator();
  const bg = ctx.createGain();
  body.type = 'triangle';
  body.frequency.setValueAtTime(195, time);
  body.frequency.exponentialRampToValueAtTime(125, time + 0.055);
  bg.gain.setValueAtTime(0.055 * vel, time);
  bg.gain.exponentialRampToValueAtTime(0.001, time + 0.065);
  body.connect(bg);
  bg.connect(dryDestination);
  body.start(time);
  body.stop(time + 0.075);
}

function playHat(ctx: AudioContext, time: number, vel: number, open = false): void {
  if (!dryDestination || !noiseBuffer) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(open ? 6200 : 7600, time);
  const gain = ctx.createGain();
  const dur = open ? 0.18 : 0.05;
  gain.gain.setValueAtTime(0.001, time);
  gain.gain.linearRampToValueAtTime((open ? 0.045 : 0.036) * vel, time + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
  src.connect(hp);
  hp.connect(gain);
  gain.connect(dryDestination);
  src.start(time);
  src.stop(time + dur + 0.02);
}

function playBass(ctx: AudioContext, time: number, midiNote: number, durSec: number): void {
  if (!dryDestination) return;
  const freq = midi(midiNote);
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc1.type = 'triangle';
  osc1.frequency.setValueAtTime(freq, time);
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(freq, time);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(560, time);
  filter.frequency.exponentialRampToValueAtTime(220, time + durSec * 0.85);

  gain.gain.setValueAtTime(0.001, time);
  gain.gain.linearRampToValueAtTime(0.24, time + 0.012);
  gain.gain.setValueAtTime(0.18, time + durSec * 0.55);
  gain.gain.exponentialRampToValueAtTime(0.001, time + durSec);

  osc1.connect(filter);
  osc2.connect(filter);
  filter.connect(gain);
  gain.connect(dryDestination);

  osc1.start(time);
  osc2.start(time);
  osc1.stop(time + durSec + 0.02);
  osc2.stop(time + durSec + 0.02);
}

function playRhodesChord(
  ctx: AudioContext,
  time: number,
  notes: readonly number[],
  durSec: number,
  vel: number
): void {
  if (!dryDestination || !reverbSend) return;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1650, time);
  filter.frequency.exponentialRampToValueAtTime(780, time + durSec);

  const bus = ctx.createGain();
  bus.gain.setValueAtTime(0.001, time);
  bus.gain.linearRampToValueAtTime(0.055 * vel, time + 0.02);
  bus.gain.exponentialRampToValueAtTime(0.022 * vel, time + Math.min(0.22, durSec * 0.5));
  bus.gain.exponentialRampToValueAtTime(0.0008, time + durSec + 0.25);

  filter.connect(bus);
  bus.connect(dryDestination);
  bus.connect(reverbSend);

  notes.forEach((n, idx) => {
    const f = midi(n);
    const osc = ctx.createOscillator();
    osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
    // Tiny analog warmth detune
    osc.frequency.setValueAtTime(f, time);
    osc.detune.setValueAtTime((idx - 2) * 2.5, time);
    osc.connect(filter);
    osc.start(time);
    osc.stop(time + durSec + 0.3);
  });
}

function playLeadPluck(
  ctx: AudioContext,
  time: number,
  midiNote: number,
  durSec: number,
  vel: number
): void {
  if (!dryDestination || !reverbSend || !delaySend) return;
  const freq = midi(midiNote);
  const osc = ctx.createOscillator();
  const harmonic = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, time);
  harmonic.type = 'sine';
  harmonic.frequency.setValueAtTime(freq * 2, time);

  const hGain = ctx.createGain();
  hGain.gain.setValueAtTime(0.18, time);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(2800, time);
  filter.frequency.exponentialRampToValueAtTime(920, time + durSec);

  gain.gain.setValueAtTime(0.001, time);
  gain.gain.linearRampToValueAtTime(0.075 * vel, time + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0008, time + durSec + 0.22);

  osc.connect(filter);
  harmonic.connect(hGain);
  hGain.connect(filter);
  filter.connect(gain);
  gain.connect(dryDestination);
  gain.connect(reverbSend);
  gain.connect(delaySend);

  osc.start(time);
  harmonic.start(time);
  osc.stop(time + durSec + 0.28);
  harmonic.stop(time + durSec + 0.28);
}

function scheduleStep(ctx: AudioContext, step: number, time: number): void {
  const barIdx = Math.floor(step / 16) % BARS.length;
  const s = step % 16;
  const bar = BARS[barIdx];
  const isGrooveFull = cycleCount > 0 || barIdx >= 1; // gentle intro on very first bar
  const playMelodyThisBar = cycleCount % 3 !== 2 || barIdx >= 4; // melody breathes out occasionally

  // Subtle swing on off-16th hats
  const swingOffset = s % 2 === 1 ? STEP_SEC * 0.14 : 0;

  // Drums
  if (s === 0 || s === 6 || s === 8 || (barIdx % 2 === 1 && s === 14)) {
    playKick(ctx, time, s === 0 ? 1 : s === 8 ? 0.92 : 0.62);
  }
  if (isGrooveFull && (s === 4 || s === 12)) {
    playClap(ctx, time, s === 4 ? 0.85 : 0.92);
  }
  if (s % 2 === 0 || (isGrooveFull && s === 11)) {
    const isOpen = s === 14 && barIdx % 4 === 3;
    const hatVel = s % 4 === 0 ? 0.85 : s % 4 === 2 ? 0.62 : 0.45;
    playHat(ctx, time + swingOffset, hatVel, isOpen);
  }

  // Bass
  for (const [offset, note, dur] of bar.bassLine) {
    if (offset === s) {
      playBass(ctx, time, note, dur * STEP_SEC);
    }
  }

  // Electric piano chords
  for (const [offset, dur, vel] of bar.chordHits) {
    if (offset === s) {
      playRhodesChord(ctx, time, bar.chord, dur * STEP_SEC, vel);
    }
  }

  // Catchy breathing lead melody
  if (playMelodyThisBar) {
    for (const [offset, note, dur, vel] of bar.melody) {
      if (offset === s) {
        playLeadPluck(ctx, time + swingOffset, note, dur * STEP_SEC, vel);
      }
    }
  }
}

function runScheduler(): void {
  if (!ctxRef || !isRunning || ctxRef.state !== 'running') return;
  if (typeof document !== 'undefined' && document.hidden) {
    nextStepTime = ctxRef.currentTime + 0.08;
    return;
  }
  while (nextStepTime < ctxRef.currentTime + LOOKAHEAD_SEC) {
    scheduleStep(ctxRef, currentStep, nextStepTime);
    nextStepTime += STEP_SEC;
    currentStep += 1;
    if (currentStep >= TOTAL_STEPS) {
      currentStep = 0;
      cycleCount += 1;
    }
  }
}

function bindVisibility(): void {
  if (visibilityBound || typeof document === 'undefined') return;
  visibilityBound = true;
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && ctxRef && isRunning) {
      nextStepTime = ctxRef.currentTime + 0.08;
    }
  });
}

export function startBackgroundMusic(ctx: AudioContext, volumePercent: number): void {
  targetVolume = clampVol(volumePercent) * 0.62;
  setupBus(ctx);
  if (masterGain) {
    masterGain.gain.setTargetAtTime(targetVolume, ctx.currentTime, 0.08);
  }
  if (targetVolume <= 0) {
    stopBackgroundMusic();
    return;
  }
  bindVisibility();
  if (!isRunning) {
    isRunning = true;
    nextStepTime = ctx.currentTime + 0.06;
    runScheduler();
    schedulerTimer = window.setInterval(runScheduler, SCHEDULER_INTERVAL_MS);
  }
}

export function updateBackgroundMusicVolume(ctx: AudioContext | null, volumePercent: number): void {
  targetVolume = clampVol(volumePercent) * 0.62;
  if (ctx && masterGain) {
    try {
      masterGain.gain.setTargetAtTime(targetVolume, ctx.currentTime, 0.08);
    } catch {
      // Ignore audio ramp errors
    }
  }
  if (targetVolume <= 0) {
    stopBackgroundMusic();
  } else if (ctx && ctx.state === 'running') {
    startBackgroundMusic(ctx, volumePercent);
  }
}

export function stopBackgroundMusic(): void {
  isRunning = false;
  if (schedulerTimer !== null && typeof window !== 'undefined') {
    window.clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
}
