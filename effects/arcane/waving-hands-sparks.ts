// Golden sparks shed from two waving open hands: each sweep trails fire and flings a fan of sparks off the palm.
import { defineEffect, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { wavingHand } from '../../shapes/waving-hands-sparks.ts';

type Params =
  | 'handSize'
  | 'wave'
  | 'waves'
  | 'sparks'
  | 'sparkSpeed'
  | 'sparkSpread'
  | 'sparkSize'
  | 'sparkLife'
  | 'trailWidth'
  | 'glints';

const DUR = 2;
const RELEASE = 0.4;
// A small delay before the first burst so no particle is born exactly on the loop seam.
const LEAD = 0.025;
const BASE_TILT = 0.14;
const LIFE_CAP = 0.9;

/** Shared builder for normal and reduced-motion plays. `calm` slows the wave and narrows its swing. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.handSize;
  const wave = fx.p.wave;
  const waveCount = calm ? Math.max(1, Math.round(fx.p.waves / 2)) : Math.max(1, Math.round(fx.p.waves));
  const sway = wave * (calm ? 0.45 : 1);
  const baseTilt = BASE_TILT + (fx.rand.next() - 0.5) * 0.08;
  const shift = 0.35 * S;
  const dPalm = 0.34 * S;
  const dTrail = 0.5 * S;
  const wristX = 0.5 + 0.45 * S;
  const wristY = -0.22 - 0.42 * S;
  const period = DUR / waveCount;
  const spanU = 0.42 / waveCount;
  const top = fx.p.sparkSpeed;
  const sparkCount = Math.max(1, Math.round(fx.p.sparks * fx.intensity));
  const glintCount = Math.round(fx.p.glints * fx.intensity);
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;

  const phaseAt = (u: number): number => TAU * waveCount * u;
  const alphaAt = (u: number): number => baseTilt + sway * Math.sin(phaseAt(u));

  // A point on the hand at distance d above the wrist at layer time u, and which way it is sweeping.
  const pointAt = (side: -1 | 1, u: number, d: number): { pos: Vec2; dir: number } => {
    const ph = phaseAt(u);
    const sine = Math.sin(ph);
    const alpha = baseTilt + sway * sine;
    const wx = side * (wristX + shift * sine);
    const pos: Vec2 = [wx + side * Math.sin(alpha) * d, wristY + Math.cos(alpha) * d];
    const dAlpha = sway * TAU * waveCount * Math.cos(ph);
    const vx = side * (shift * Math.cos(ph) * TAU * waveCount + Math.cos(alpha) * d * dAlpha);
    const vy = -Math.sin(alpha) * d * dAlpha;
    const len = Math.hypot(vx, vy) || 1;
    const up = calm ? 0.62 : 0.82;
    const dir = Math.atan2(vy / len + up, vx / len);
    return { pos, dir };
  };
  const palmAt = (side: -1 | 1, u: number): { pos: Vec2; dir: number } => pointAt(side, u, dPalm);

  // ---- 1. Two open hands waving outward and inward in time, rocking about their wrists.
  for (const side of [-1, 1] as const) {
    fx.shape(wavingHand, {
      name: 'hands',
      pos: (u: number): Vec2 => [side * (wristX + shift * Math.sin(phaseAt(u))), wristY],
      size: S,
      rot: (u: number): number => -side * alphaAt(u),
      color: 'gold',
      color2: 'secondary',
      color3: 'core',
      glow: soft ? 0.35 : 0,
      alpha: 1,
      p: {
        flip: side > 0 ? 1 : 0,
        fan: (u: number): number => (calm ? 0.48 : 0.5 + 0.3 * Math.sin(phaseAt(u))),
        glowAmt: 1,
      },
      close: { size: (v: number): number => Math.max(0, 1 - v * 2) },
    });
  }

  // ---- 2. Comet trails the palms leave behind on each sweep.
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'trails',
      dur: DUR,
      path: (s: number, u: number): Vec2 => {
        const p = pointAt(side, u - spanU * (1 - s), dTrail).pos;
        return [p[0], p[1] + 0.2 * (calm ? 0.6 : 1) * Math.sin(Math.PI * s)];
      },
      head: 1,
      tail: 0,
      width: fx.p.trailWidth * k,
      taper: (s: number): number => Math.pow(s, 0.5),
      color: ['accent', 'accent', 'gold', 'core'],
      glow: soft ? 0.95 : 0.5,
      segments: 26,
      close: {
        size: (v: number): number => Math.max(0, 1 - v * 2.2),
        alpha: (v: number): number => Math.max(0, 1 - v * 2.2),
      },
    });
  }

  // ---- 3. Spark fans flung off each palm at the peak of every sweep.
  const sparkAt = (side: -1 | 1, move: 0 | 1): void => {
    const at = LEAD + (move === 0 ? 0 : period * 0.5);
    const { pos, dir } = palmAt(side, at / DUR);
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      count: sparkCount,
      at,
      dur: period,
      from: { shape: 'point', at: pos },
      dir,
      spread: fx.p.sparkSpread,
      speed: [top * 0.42, top],
      drag: 0.9,
      gravity: 3.4,
      life: [Math.min(0.45 * period * fx.p.sparkLife, LIFE_CAP), Math.min(0.86 * period * fx.p.sparkLife, LIFE_CAP)],
      size: [0.08 * k * fx.p.sparkSize, 0.125 * k * fx.p.sparkSize],
      aspect: [2.4, 4.4],
      sizeOver: fall(0.25),
      alphaOver: fade(0.03, 0.3),
      color: ['core', 'gold', 'secondary'],
      glow: 1,
      close: { size: (v: number): number => Math.max(0, 1 - v * 2.4) },
    });
  };
  for (const side of [-1, 1] as const) {
    sparkAt(side, 0);
    sparkAt(side, 1);
  }

  // ---- 4. Small buoyant glints drifting off the palm as the hand turns at the end of each sweep.
  const glintAt = (side: -1 | 1, extreme: 0 | 1): void => {
    const at = LEAD + period * (extreme === 0 ? 0.25 : 0.75);
    const { pos } = palmAt(side, at / DUR);
    const dir = side > 0 ? 1.15 : Math.PI - 1.15;
    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      count: glintCount,
      at,
      dur: period,
      from: { shape: 'point', at: pos },
      dir,
      spread: 1.1,
      speed: [0.3, 1.1],
      drag: 1.5,
      gravity: -0.5,
      life: [0.42, 0.64],
      size: [0.1 * k * fx.p.sparkSize, 0.16 * k * fx.p.sparkSize],
      aspect: 1,
      rot: [0, TAU],
      spin: [-1.6, 1.6],
      wobble: { amp: 0.04, freq: 5 },
      sizeOver: keys([0, 0.22], [0.22, 1], [1, 0]),
      alphaOver: fade(0.05, 0.35),
      color: 'accent',
      glow: 1,
      close: { size: (v: number): number => Math.max(0, 1 - v * 2.4) },
    });
  };
  for (const side of [-1, 1] as const) {
    glintAt(side, 0);
    glintAt(side, 1);
  }

  // ---- Sound: a soft magical chime and airy sweep while the hands wave.
  fx.sound('sparkle', { loop: true, volume: 0.5, pitch: 1.12 });
  fx.sound('whoosh', { loop: true, volume: 0.22, pitch: 0.95 });
}

export default defineEffect({
  id: 'arcane.waving-hands-sparks',
  title: 'Waving hand sparks',
  category: 'arcane',
  use: 'Play at a character\'s raised hands while they wave a spell or cheer: two open palms sweep side to side and shed a fan of golden sparks with every sweep.',
  find: {
    en: [
      'golden sparks from waving hands',
      'waving hands sparks',
      'golden hand wave',
      'spark shedding wave',
      'sparkling hand gesture',
      'waving palms sparkle',
      'spark wave cast',
    ],
    zh: ['挥手金色火花', '挥手洒金', '挥手冒出火花', '双手挥动火花', '金色火花从手中挥出'],
  },
  events: ['charge.gather', 'buff.luck'],
  timing: 'loop',
  duration: DUR,
  release: RELEASE,
  attack: 0.18,
  extent: 3.0,
  center: [0, -0.1],
  extentMax: 4.3,
  elemental: true,
  kind: 'spray',
  objects: ['hands'],
  params: {
    handSize: { default: 0.84, min: 0.62, max: 1.12, about: 'Size of each waving open hand in units.' },
    wave: { default: 0.55, min: 0.22, max: 0.9, about: 'How far each hand swings from side to side, in radians of tilt.' },
    waves: { default: 2, min: 1, max: 3, about: 'How many back-and-forth waves complete in one loop, rounded to a whole number.' },
    sparks: { default: 22, min: 6, max: 36, about: 'How many sparks fly off each hand at every sweep.' },
    sparkSpeed: { default: 3.6, min: 2.2, max: 5.6, about: 'Launch speed of the sparks in units per second; faster sparks fly further.' },
    sparkSpread: { default: 1.7, min: 0.7, max: 2.6, about: 'Width of the spark fan each sweep throws, in radians.' },
    sparkSize: { default: 1, min: 0.6, max: 1.5, about: 'Scale of the spark streaks and glints, as a share of their usual size.' },
    sparkLife: { default: 1, min: 0.8, max: 1.15, about: 'How long the sparks live, as a share of their usual lifetime.' },
    trailWidth: { default: 0.36, min: 0.14, max: 0.5, about: 'Width of the golden trail each palm leaves as it sweeps, in units.' },
    glints: { default: 12, min: 0, max: 22, about: 'How many buoyant glints drift off each palm at the end of a sweep; 0 for none.' },
  },
  variants: {
    royal: {
      about: 'A grand royal flourish in gold and violet: larger hands, wider sweeps and a dense shower of sparks.',
      colors: ['#ffd54a', '#8c3dff', '#ff6bd6', '#fff4c2'],
      params: { handSize: 0.96, wave: 0.68, sparks: 26, glints: 16, sparkSpeed: 4.6, trailWidth: 0.34 },
    },
    gentle: {
      about: 'A soft, slow wave with smaller hands, a narrow sway and only a few drifting sparks for calm scenes.',
      scale: 0.86,
      speed: 0.8,
      params: { handSize: 0.7, wave: 0.36, sparks: 9, glints: 6, sparkSpeed: 3.2, sparkSize: 0.88, trailWidth: 0.18 },
    },
    quick: {
      about: 'A brisk, lively wave that sweeps faster and throws wider, quicker fans of sparks.',
      speed: 1.35,
      params: { waves: 3, wave: 0.68, sparks: 20, sparkSpeed: 5.2, sparkSpread: 1.9, sparkLife: 1.05 },
    },
    frost: {
      about: 'A cool frost-blue wave shedding pale icy sparks for winter or spirit magic.',
      colors: ['#a8e4ff', '#3b7bff', '#e8ffff', '#ffffff'],
      params: { wave: 0.65, sparks: 22, glints: 15, sparkSpread: 2.0, trailWidth: 0.32, sparkSize: 1.05 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
