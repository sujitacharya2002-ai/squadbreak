import {
  startBackgroundMusic,
  stopBackgroundMusic,
  updateBackgroundMusicVolume,
} from './backgroundMusic';

let audioCtx: AudioContext | null = null;
let sfxVolumeScale = 0.75;
let pendingMusicPercent = 50;
let musicAllowed = true;

const clampVol = (v: number): number =>
  Math.max(0, Math.min(100, Number.isFinite(v) ? v : 0)) / 100;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function setSfxVolume(volumePercent: number): void {
  sfxVolumeScale = clampVol(volumePercent);
}

export function setMusicAllowed(allowed: boolean): void {
  musicAllowed = allowed;
  if (!allowed) {
    if (audioCtx) {
      updateBackgroundMusicVolume(audioCtx, 0);
    } else {
      stopBackgroundMusic();
    }
    return;
  }
  if (pendingMusicPercent > 0 && audioCtx && audioCtx.state === 'running') {
    startBackgroundMusic(audioCtx, pendingMusicPercent);
  }
}

export function setMusicVolume(volumePercent: number): void {
  pendingMusicPercent = Math.max(0, Math.min(100, Number.isFinite(volumePercent) ? volumePercent : 0));
  if (!musicAllowed || pendingMusicPercent <= 0) {
    if (audioCtx) {
      updateBackgroundMusicVolume(audioCtx, 0);
    } else {
      stopBackgroundMusic();
    }
    return;
  }
  if (audioCtx) {
    updateBackgroundMusicVolume(audioCtx, pendingMusicPercent);
  }
}

export function unlockAudio(musicPercent: number, sfxPercent: number): void {
  setSfxVolume(sfxPercent);
  pendingMusicPercent = Math.max(0, Math.min(100, Number.isFinite(musicPercent) ? musicPercent : 0));
  try {
    const ctx = getCtx();
    if (!ctx) return;
    if (!musicAllowed || pendingMusicPercent <= 0) {
      updateBackgroundMusicVolume(ctx, 0);
      return;
    }
    if (ctx.state === 'running') {
      startBackgroundMusic(ctx, pendingMusicPercent);
    } else {
      ctx
        .resume()
        .then(() => {
          if (musicAllowed && pendingMusicPercent > 0) {
            startBackgroundMusic(ctx, pendingMusicPercent);
          }
        })
        .catch(() => {});
    }
  } catch {
    // Ignore restricted environments
  }
}

export function playPreviewTick(volumePercent: number): void {
  const level = clampVol(volumePercent);
  if (level <= 0) return;
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.05);
    gain.gain.setValueAtTime(0.08 * level, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.07);
  } catch {
    // Ignore audio context errors
  }
}

export function playCardDraw(enabled: boolean): void {
  if (!enabled || sfxVolumeScale <= 0) return;
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(460, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.09 * sfxVolumeScale, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.09);
  } catch {
    // Ignore audio context errors in restricted environments
  }
}

export function playCardPlace(enabled: boolean): void {
  if (!enabled || sfxVolumeScale <= 0) return;
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(540, ctx.currentTime + 0.07);
    gain.gain.setValueAtTime(0.1 * sfxVolumeScale, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.08);
  } catch {
    // Ignore audio context errors
  }
}

export function playCardDiscard(enabled: boolean): void {
  if (!enabled || sfxVolumeScale <= 0) return;
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(160, ctx.currentTime + 0.09);
    gain.gain.setValueAtTime(0.08 * sfxVolumeScale, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.1);
  } catch {
    // Ignore audio context errors
  }
}

export function playGameUpChime(enabled: boolean): void {
  if (!enabled || sfxVolumeScale <= 0) return;
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const start = ctx.currentTime + idx * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.1 * sfxVolumeScale, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.25);
    });
  } catch {
    // Ignore audio context errors
  }
}

/** Soft firework pops, one at each time given in seconds. */
export function playFireworks(enabled: boolean, times: readonly number[]): void {
  if (!enabled || sfxVolumeScale <= 0) return;
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const length = Math.floor(ctx.sampleRate * 0.45);
    const noise = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3);
    times.forEach((time) => {
      const start = ctx.currentTime + time;
      const source = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      source.buffer = noise;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1500, start);
      filter.frequency.exponentialRampToValueAtTime(220, start + 0.4);
      gain.gain.setValueAtTime(0.16 * sfxVolumeScale, start);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start(start);
    });
  } catch {
    // Ignore audio context errors
  }
}
