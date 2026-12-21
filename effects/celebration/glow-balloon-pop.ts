import { clamp01, defineEffect, ease, fall, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { glowBalloon } from '../../shapes/glow-balloon.ts';

type Param = 'count' | 'size' | 'riseSpeed' | 'spread' | 'sway' | 'halo' | 'pop' | 'sparkSpeed' | 'sparkLife';

const DURATION = 2.0;
// Sparks end before this moment so the last drawing before the duration is clean in every theme.
const LAST_SPARK = DURATION - 0.1;
const BODY_WIDTH = 0.60;
const ROLES = ['primary', 'secondary', 'accent'] as const;

interface Balloon {
  x0: number;
  y0: number;
  popAt: number;
  phase: number;
  freq: number;
  tilt: number;
  rotRate: number;
  scale: number;
  role: number;
}

/** Shared builder for full and reduced-motion versions: reduced motion calms the sway and bob but keeps the pops. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { count, size, riseSpeed, spread, sway, halo, pop, sparkSpeed, sparkLife } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(3, Math.min(8, Math.round(count * k)));
  const motion = calm ? 0.22 : 1;
  const swayAmt = sway * motion;
  const bobAmt = 0.075 * motion;
  const wind = 1.25 * Math.tanh(fx.look.wind * 0.06);
  const rise = riseSpeed * fx.look.gravity;
  const centerY = 0.32;
  const popStart = 0.25 * DURATION;
  const popSpan = 0.34 * DURATION;
  const spinDir = fx.rand.sign();
  const turn = fx.rand.angle();
  // Keep the bunch readable even at the tightest spread: adjacent balloons stay nearly touching.
  const pack = 0.55 + 0.55 * spread;

  const balloons: Balloon[] = [];
  for (let i = 0; i < n; i += 1) {
    const ang = turn + i * 2.399963229728653 + fx.rand.range(-0.1, 0.1);
    const radius = pack * size * 1.02 * Math.sqrt(i + 0.6);
    const jitter = fx.rand.range(-0.012, 0.012) * DURATION;
    balloons.push({
      x0: Math.cos(ang) * radius * fx.rand.range(0.94, 1.06),
      y0: centerY + Math.sin(ang) * radius * 0.76 * fx.rand.range(0.94, 1.06),
      popAt: popStart + popSpan * ((i + 0.5) / n) + jitter,
      phase: fx.rand.range(0, TAU),
      freq: fx.rand.range(1.5, 2.3),
      tilt: fx.rand.range(-0.1, 0.1),
      rotRate: spinDir * fx.rand.range(0.08, 0.22),
      scale: fx.rand.range(0.9, 1.08),
      role: i % 3,
    });
  }

  const xAt = (b: Balloon, t: number): number =>
    b.x0 + swayAmt * Math.sin(b.phase + b.freq * t) * clamp01(t / 0.4) + wind * (t / DURATION) ** 2;
  const bobAt = (b: Balloon, t: number): number => bobAmt * Math.sin(b.phase * 1.7 + 2.2 * t) * clamp01(t / 0.35);
  const yAt = (b: Balloon, t: number): number => b.y0 + rise * t + bobAt(b, t);
  const tautAt = (b: Balloon, t: number): number => clamp01((t - (b.popAt - 0.16)) / 0.16);
  const scaleAt = (b: Balloon, t: number): number => {
    if (t >= b.popAt) return 0;
    const appear = clamp01(t / 0.16);
    const grow = appear <= 0 ? 0 : ease.outBack(appear);
    return grow * (1 + 0.18 * ease.in(tautAt(b, t)));
  };

  // Draw the whole bunch first so every pop flash and spark flies in front of the remaining balloons.
  for (const b of balloons) {
    const r = size * b.scale;
    const role = ROLES[b.role]!;
    const nextRole = ROLES[(b.role + 1) % 3]!;

    // The balloon body: plump glowing latex that swells taut and vanishes at its pop moment.
    fx.shape(glowBalloon, {
      name: 'balloons',
      dur: DURATION,
      pos: u => [xAt(b, u * DURATION), yAt(b, u * DURATION)],
      rot: u => b.tilt + b.rotRate * motion * u * DURATION,
      size: u => (r * scaleAt(b, u * DURATION)) / BODY_WIDTH,
      color: role,
      color2: nextRole,
      color3: 'core',
      glow: 0.5,
      p: { halo, gloss: 0.9, taut: u => tautAt(b, u * DURATION) },
    });
  }

  let lastPop = 0;
  for (const b of balloons) {
    const r = size * b.scale;
    const popX = xAt(b, b.popAt);
    const popY = yAt(b, b.popAt) + 0.05;
    lastPop = Math.max(lastPop, b.popAt);
    const role = ROLES[b.role]!;
    const nextRole = ROLES[(b.role + 1) % 3]!;

    // The pop: a hot starburst flash.
    fx.shape(burst, {
      name: 'bursts',
      at: b.popAt,
      dur: 0.2,
      pos: [popX, popY],
      rot: b.phase,
      size: u => r * 2.0 * (0.62 + 0.55 * ease.outCubic(u)) * (1 - 0.18 * u),
      color: role,
      color2: 'core',
      alpha: fall(0.18, ease.out),
      glow: 0.9,
      p: { spikes: 6 + b.role * 2, sharp: 2.1, inner: ramp(0.34, 0.06), jitter: 0.5 },
    });

    // A thin ring racing out with the first sparks.
    fx.shape(ring, {
      name: 'rings',
      at: b.popAt + 0.015,
      dur: 0.32,
      pos: [popX, popY],
      size: u => r * (1.75 + 1.15 * ease.outCubic(u)),
      color: nextRole,
      color2: 'core',
      alpha: fall(0.12, ease.out),
      glow: 0.7,
      p: { radius: ramp(0.58, 0.92), width: ramp(0.15, 0.015, ease.out) },
    });

    // The sparks flung out of the burst, cooling as they fall under gravity.
    const life = Math.max(0.12, Math.min(sparkLife, LAST_SPARK - (b.popAt + 0.03)));
    fx.sprites({
      name: 'sparks',
      at: b.popAt + 0.02,
      sprite: 'spark',
      count: Math.max(2, Math.round(pop * fx.intensity)),
      emit: 0.03,
      life: [life * 0.55, life],
      from: { shape: 'disc', r: r * 0.34, at: [popX, popY] },
      speed: [sparkSpeed * 0.35, sparkSpeed],
      drag: 2.4,
      gravity: 5.5,
      size: [0.045, 0.075],
      sizeOver: fall(0.28),
      aspect: [2.4, 4.6],
      color: ['core', role, nextRole],
      glow: 1,
    });

    // Warm light thrown by the pop in hosts that support lighting.
    fx.light({
      name: 'bursts',
      at: b.popAt,
      dur: 0.22,
      pos: [popX, popY],
      color: role,
      intensity: u => 1.5 * (1 - u) * (1 - u),
      radius: r * 4.5,
    });

    fx.sound('pop', {
      at: b.popAt,
      volume: 0.38 / Math.sqrt(n),
      pitch: 0.9 + 0.14 * b.role + 0.18 * ((b.popAt - popStart) / popSpan),
    });
  }

  fx.sound('rise', { at: 0.03, volume: 0.32, pitch: 1.06 });
  fx.sound('sparkle', { at: lastPop + 0.06, volume: 0.34, pitch: 1.12 });
}

export default defineEffect({
  id: 'celebration.glow-balloon-pop',
  title: 'Glow balloon pop',
  category: 'celebration',
  use: 'Play when a bunch of glowing party balloons floats up and pops one by one into bright showers of sparks.',
  find: {
    en: ['glowing balloons popping into sparks', 'balloons popping into sparks', 'glowing balloons', 'balloon pop sparks', 'balloon burst', 'party balloons pop'],
    zh: ['发光气球炸成火花', '气球爆裂成火花', '发光气球', '气球爆破'],
  },
  events: ['level.complete', 'victory', 'reward.big'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.75],
  extent: 2.4,
  extentMax: 3.8,
  kind: 'bubbles',
  objects: ['balloons'],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of glowing balloons floating in the bunch.' },
    size: { default: 0.5, min: 0.34, max: 0.6, about: 'Half-width of each balloon in units; bigger balloons also make bigger pops.' },
    riseSpeed: { default: 0.6, min: 0.2, max: 0.9, about: 'How fast the bunch floats upward in units per second.' },
    spread: { default: 1.0, min: 0.55, max: 1.1, about: 'How openly the balloon bunch is spread out; smaller numbers bunch them tightly.' },
    sway: { default: 0.22, min: 0.04, max: 0.4, about: 'Side-to-side drift of each balloon as it floats; 0.04 is nearly steady.' },
    halo: { default: 0.85, min: 0.2, max: 1.35, about: 'Strength of the soft glow around each balloon and the brightening of its rim.' },
    pop: { default: 16, min: 4, max: 28, about: 'How many sparks fly out of each balloon pop.' },
    sparkSpeed: { default: 4.8, min: 2.4, max: 6.0, about: 'Launch speed of the pop sparks in units per second.' },
    sparkLife: { default: 0.62, min: 0.3, max: 0.7, about: 'Longest lifetime of the pop sparks in seconds.' },
  },
  variants: {
    party: {
      about: 'A full festive bunch of seven balloons popping into dense, bright spark showers.',
      colors: ['#ff5fa2', '#ffd23f', '#53d8ff', '#fff6d8'],
      params: { count: 7, pop: 26, halo: 1.15, spread: 1.1, size: 0.48 },
    },
    gentle: {
      about: 'Four larger balloons drifting slowly upward with soft halos and a few lazy sparks.',
      speed: 0.8,
      params: { count: 4, size: 0.6, riseSpeed: 0.35, sway: 0.1, halo: 0.55, pop: 7, sparkSpeed: 3.0 },
    },
    starburst: {
      about: 'Small balloons that pop quickly in a rapid volley of long, fast, bright sparks.',
      speed: 1.3,
      params: { count: 6, size: 0.4, riseSpeed: 0.85, pop: 27, sparkSpeed: 5.8, sparkLife: 0.68, halo: 0.7 },
    },
    neon: {
      about: 'A tight cluster of vividly coloured balloons with a strong neon halo and even pops.',
      colors: ['#ff2d95', '#7a3cff', '#5cff6b', '#fff36b'],
      glow: 1.2,
      params: { count: 5, size: 0.56, spread: 0.72, halo: 1.35, pop: 18, sparkSpeed: 4.5, sparkLife: 0.6 },
    },
    ribbons: {
      about: 'Balloons pop into long, shiny foil-gold, rose and silver streamers that hang and drift down.',
      colors: ['#ffb81f', '#ff5a9e', '#8fe8ff', '#fff6dc'],
      gravity: 0.45,
      wind: 1.5,
      glow: 1.25,
      params: { count: 5, size: 0.5, riseSpeed: 0.85, spread: 0.85, halo: 1.1, pop: 28, sparkSpeed: 5.6, sparkLife: 0.7 },
      parts: {
        sparks: { size: 2.3, glow: 1.2, colors: ['#ffd24a', '#ff6fa8', '#7fe8ff', '#ffd24a'], sprite: 'streak' },
        bursts: { size: 0.3, opacity: 0.2 },
        rings: { off: true },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
