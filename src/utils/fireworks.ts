/** The fireworks for a new hot teammate. Each mode has its own, all drawn on one canvas over the arena. */
export type FireworkStyle = 'AUCTION' | 'MYSTERY' | 'TRIVIA';

interface Point {
  x: number;
  y: number;
}

interface Particle extends Point {
  kind: 'spark' | 'star' | 'coin' | 'confetti' | 'flash';
  vx: number;
  vy: number;
  gravity: number;
  /** Share of its speed kept after a second */
  drag: number;
  size: number;
  color: string;
  /** Seconds until it appears, then seconds it lives */
  wait: number;
  life: number;
  age: number;
  spin: number;
}

const GOLD = ['#fff3b0', '#ffd23f', '#ffb020', '#ff8a1c'];
const VIOLET = ['#f5d0fe', '#c084fc', '#a855f7', '#7c3aed'];
const CYAN = ['#ecfeff', '#67e8f9', '#22d3ee', '#0ea5e9'];
/** Easy, Medium, Hard and the arena's blue */
const TRIVIA_COLORS = ['#22c55e', '#facc15', '#fb3b64', '#38bdf8'];

const TAU = Math.PI * 2;
const between = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];

export function createFireworks(canvas: HTMLCanvasElement) {
  let particles: Particle[] = [];
  let frame = 0;
  let last = 0;

  const add = (p: Partial<Particle> & Point & { life: number }) =>
    particles.push({
      kind: 'spark', vx: 0, vy: 0, gravity: 0, drag: 1, size: 2, color: '#fff', wait: 0, age: 0, spin: 0, ...p,
    });

  /** Sparks in every direction from one point; an even ring when all leave at the same speed. */
  const burst = (at: Point, unit: number, wait: number, options: {
    count: number; colors: readonly string[]; speed: number; ring?: number; gravity: number; life: number; kind?: Particle['kind']; drag?: number;
  }) => {
    add({ ...at, kind: 'flash', size: unit * 0.65, color: options.colors[0], wait, life: 0.22 });
    for (let i = 0; i < options.count; i++) {
      const angle = options.ring === undefined ? Math.random() * TAU : (i / options.count) * TAU;
      const speed = unit * options.speed * (options.ring === undefined ? between(0.35, 1) : between(0.96, 1));
      const vx = Math.cos(angle) * speed;
      // A ring seen from an angle
      const vy = Math.sin(angle) * speed * (options.ring ?? 1);
      add({
        ...at, vx, vy, wait, kind: options.kind, gravity: unit * options.gravity, drag: options.drag ?? 0.12,
        size: unit * between(0.011, 0.02), color: pick(options.colors), life: options.life * between(0.7, 1),
      });
    }
  };

  /** A rocket climbs from the bottom and arrives after `flight` seconds. */
  const rocket = (from: Point, to: Point, unit: number, wait: number, flight: number, color: string) => {
    for (let i = 0; i < 3; i++) {
      add({
        ...from, vx: (to.x - from.x) / flight, vy: (to.y - from.y) / flight, size: unit * (0.024 - i * 0.006), color,
        wait: wait + i * 0.025, life: flight - i * 0.025,
      });
    }
  };

  /** Auction: coins jump out of the card, and slow golden willows fall over the pitch. */
  const auction = (card: Point, unit: number, w: number, h: number) => {
    burst(card, unit, 0, { count: 60, colors: GOLD, speed: 3.4, gravity: 1.2, life: 0.9 });
    for (let i = 0; i < 26; i++) {
      add({
        ...card, kind: 'coin', vx: unit * between(-2.1, 2.1), vy: -unit * between(2.2, 5.2), gravity: unit * 6.4, drag: 0.75,
        size: unit * between(0.085, 0.13), color: '#ffc21f', wait: between(0, 0.18), life: between(1.5, 2.1), spin: between(7, 13),
      });
    }
    [[0.3, 0.24, 0.15], [0.66, 0.2, 0.45], [0.48, 0.32, 0.8]].forEach(([x, y, wait]) => {
      const to = { x: w * x, y: h * y };
      rocket({ x: to.x + unit * between(-0.6, 0.6), y: h }, to, unit, wait, 0.45, '#ffe89a');
      burst(to, unit, wait + 0.45, { count: 130, colors: GOLD, speed: 4.6, gravity: 1.5, life: 1.7, drag: 0.08 });
    });
  };

  /** Mystery: light is pulled into the card, then rings and stars open out of nowhere. */
  const mystery = (card: Point, unit: number, w: number, h: number) => {
    for (let i = 0; i < 46; i++) {
      const angle = Math.random() * TAU;
      const reach = unit * between(1.1, 2.4);
      const life = between(0.32, 0.5);
      add({
        x: card.x + Math.cos(angle) * reach, y: card.y + Math.sin(angle) * reach, vx: (-Math.cos(angle) * reach) / life,
        vy: (-Math.sin(angle) * reach) / life, size: unit * 0.015, color: pick(VIOLET), wait: 0.5 - life, life,
      });
    }
    burst(card, unit, 0.5, { count: 80, colors: VIOLET, speed: 4.6, ring: 1, gravity: 0.15, life: 1.1 });
    burst(card, unit, 0.58, { count: 60, colors: CYAN, speed: 3, ring: 1, gravity: 0.15, life: 1.1 });
    [[0.26, 0.28, 0.85, 0.42], [0.7, 0.24, 1.1, 0.9], [0.5, 0.42, 1.35, 0.3]].forEach(([x, y, wait, tilt], i) => {
      const at = { x: w * x, y: h * y };
      burst(at, unit, wait, { count: 76, colors: i % 2 ? CYAN : VIOLET, speed: 4.4, ring: tilt, gravity: 0.1, life: 1.2 });
      burst(at, unit, wait, { count: 16, colors: ['#ffffff', ...(i % 2 ? VIOLET : CYAN)], speed: 3.2, gravity: 0.3, life: 1.5, kind: 'star' });
    });
  };

  /** Trivia: a quick run of pops in the colours of the questions, with confetti from both corners. */
  const trivia = (card: Point, unit: number, w: number, h: number) => {
    burst(card, unit, 0, { count: 70, colors: TRIVIA_COLORS, speed: 3.8, gravity: 0.9, life: 1 });
    for (let i = 0; i < 96; i++) {
      const left = i % 2 === 0;
      add({
        x: left ? 0 : w, y: h * 0.96, kind: 'confetti', vx: (left ? 1 : -1) * w * between(0.15, 0.95), vy: -h * between(0.75, 1.75),
        gravity: h * 1.25, drag: 0.3, size: unit * between(0.06, 0.1), color: pick(TRIVIA_COLORS), wait: between(0, 0.2),
        life: between(1.9, 2.7), spin: between(5, 12),
      });
    }
    [[0.18, 0.3], [0.38, 0.18], [0.6, 0.3], [0.8, 0.18], [0.5, 0.4]].forEach(([x, y], i) => {
      const at = { x: w * x, y: h * y };
      const wait = 0.1 + i * 0.24;
      rocket({ x: at.x, y: h }, at, unit, wait, 0.32, '#ffffff');
      burst(at, unit, wait + 0.32, {
        count: 96, colors: ['#ffffff', TRIVIA_COLORS[i % 4], TRIVIA_COLORS[i % 4], TRIVIA_COLORS[i % 4]], speed: 4.4, gravity: 0.7, life: 1.1,
      });
    });
  };

  const draw = (ctx: CanvasRenderingContext2D, p: Particle) => {
    const left = 1 - p.age / p.life;
    ctx.fillStyle = p.color;
    ctx.strokeStyle = p.color;
    if (p.kind === 'coin' || p.kind === 'confetti') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = Math.min(1, left * 4);
      const turn = Math.cos(p.age * p.spin);
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.kind === 'confetti') {
        ctx.rotate(p.spin + p.age * p.spin * 0.4);
        ctx.fillRect(-p.size, (-p.size * turn) / 2, p.size * 2, p.size * turn);
      } else {
        ctx.scale(Math.max(0.14, Math.abs(turn)), 1);
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, TAU);
        ctx.fillStyle = '#b45309';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.84, 0, TAU);
        ctx.fillStyle = turn > 0 ? '#ffd23f' : '#f5a512';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(-p.size * 0.25, -p.size * 0.25, p.size * 0.28, 0, TAU);
        ctx.fillStyle = '#fff3b0';
        ctx.fill();
      }
      ctx.restore();
      return;
    }
    // Light adds up where it crosses
    ctx.globalCompositeOperation = 'lighter';
    if (p.kind === 'flash') {
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * (1.4 - left * 0.4));
      glow.addColorStop(0, '#fff');
      glow.addColorStop(0.3, p.color);
      glow.addColorStop(1, 'transparent');
      ctx.globalAlpha = left * 0.8;
      ctx.fillStyle = glow;
      ctx.fillRect(p.x - p.size * 1.4, p.y - p.size * 1.4, p.size * 2.8, p.size * 2.8);
      return;
    }
    if (p.kind === 'star') {
      const size = p.size * 8 * (0.45 + 0.55 * Math.abs(Math.sin(p.age * 9 + p.size)));
      ctx.globalAlpha = Math.min(1, left * 2);
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const reach = i % 2 ? size * 0.2 : size;
        ctx.lineTo(p.x + Math.cos((i * Math.PI) / 4) * reach, p.y + Math.sin((i * Math.PI) / 4) * reach);
      }
      ctx.fill();
      return;
    }
    const tail = 0.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x - p.vx * tail, p.y - p.vy * tail);
    ctx.lineTo(p.x, p.y);
    ctx.globalAlpha = Math.min(1, left * 1.6) * 0.3;
    ctx.lineWidth = p.size * 4;
    ctx.stroke();
    ctx.globalAlpha = Math.min(1, left * 1.6);
    ctx.lineWidth = p.size * 1.3;
    ctx.stroke();
  };

  const tick = (now: number) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    // A slow frame may skip ahead a little, but never far enough to miss a burst
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    particles = particles.filter((p) => {
      if (p.wait > 0) {
        p.wait -= dt;
        return true;
      }
      p.age += dt;
      if (p.age >= p.life) return false;
      const keep = Math.pow(p.drag, dt);
      p.vx *= keep;
      p.vy = p.vy * keep + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      draw(ctx, p);
      return true;
    });
    frame = particles.length > 0 ? requestAnimationFrame(tick) : 0;
    if (!frame) ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  };

  return {
    /** `cards` are the centres of the new teammates and `unit` the height of a card, in the canvas's own pixels. */
    fire(style: FireworkStyle, cards: Point[], unit: number) {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!frame) {
        const scale = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
        canvas.getContext('2d')?.scale(scale, scale);
      }
      const show = { AUCTION: auction, MYSTERY: mystery, TRIVIA: trivia }[style];
      cards.forEach((card) => show(card, unit, w, h));
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    },
    stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      particles = [];
    },
  };
}
