import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { clockHandBundle, clockHandGlints, clockPivot } from '../../shapes/bundled-clock-hand-glints.ts';

type Params = 'reach' | 'fan' | 'hands' | 'breadth' | 'passes' | 'glintSize' | 'trail' | 'shine' | 'hub';

const PERIOD = 3;
const RELEASE = 0.6;
const TILT = 0.09;
const CENTER_Y = 0.385;

function frameDims(reach: number, fan: number, breadth: number, glint: number): { q: number; lift: number } {
  const angle = TILT + fan / 2 + 0.02;
  const maxX = Math.sin(Math.min(1.25, angle)) * reach + breadth * 1.15;
  const top = reach + breadth * 0.5 + glint * 0.60 + 0.03;
  const bottom = -0.26 * reach - breadth * 1.15 - glint * 0.25 - 0.03;
  const side = maxX + glint * 0.90 + 0.03;
  const q = Math.ceil(Math.max(side, top - CENTER_Y, CENTER_Y - bottom) * 1000) / 1000;
  return { q, lift: CENTER_Y / q };
}

const DEFAULT_Q = frameDims(1, 0.34, 0.048, 0.15).q;
const MAX_Q = frameDims(1.28, 0.54, 0.07, 0.24).q;

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const reach = fx.p.reach * k;
  const fan = fx.p.fan;
  const hands = Math.max(3, Math.min(7, Math.round(fx.p.hands)));
  const breadth = fx.p.breadth * k;
  const passes = Math.max(1, Math.min(3, Math.round(fx.p.passes)));
  const glint = fx.p.glintSize * k;
  const hub = fx.p.hub * k;
  const soft = fx.look.edge > 0.2;
  const tilt = fx.rand.range(-TILT, TILT);
  const seed = fx.rand.next();
  const phase = fx.rand.next();
  const { q, lift } = frameDims(reach, fan, breadth, glint);
  const sweep = calm ? phase + 0.17 : (u: number): number => {
    const value = phase + passes * u;
    return value - Math.floor(value);
  };
  const pulse = calm ? (u: number): number => 0.92 + 0.08 * (0.5 + 0.5 * Math.cos(TAU * u)) : 1;
  const close = { size: keys([0, 1], [0.10, 1.04], [0.56, 0.44], [0.82, 0], [1, 0]) };
  const center: Vec2 = [0, CENTER_Y];
  const size: readonly [number, number] = [q, q];
  const handGeometry = {
    turn: tilt,
    fan,
    hands,
    reach: reach / q,
    breadth: breadth / q,
    lift,
    seed,
  };

  fx.shape(clockHandBundle, {
    name: 'hands',
    pos: center,
    size,
    close,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.10 : 0,
    p: { ...handGeometry, pass: 0, sweep: 0, sheen: 0.1, strength: 0, still: 0, floor: 0 },
  });

  fx.shape(clockHandBundle, {
    name: 'sheen',
    pos: center,
    size,
    close,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.38 : 0,
    p: {
      ...handGeometry,
      pass: 1,
      sweep,
      sheen: Math.max(0.05, (breadth / q) * 1.65),
      strength: calm ? fx.p.shine * 0.82 : fx.p.shine,
      still: calm ? 1 : 0,
      floor: calm ? 0.38 : 0,
    },
  });

  fx.shape(clockHandGlints, {
    name: 'glints',
    pos: center,
    size,
    close,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.45 : 0,
    p: {
      ...handGeometry,
      sweep,
      flare: glint / q,
      streak: fx.p.trail,
      pulse,
      still: calm ? 1 : 0,
      floor: calm ? 0.55 : 0,
    },
  });

  const hubSize = hub / 0.78;
  fx.shape(clockPivot, {
    name: 'hub',
    size: [hubSize, hubSize] as const,
    close,
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: soft ? 0.28 : 0,
    p: { radius: 0.78, gleam: 0.35 + 0.65 * fx.p.shine },
  });

  fx.sound('sparkle', { loop: true, volume: calm ? 0.2 : 0.3, pitch: calm ? 1.04 : 1.16 });
}

export default defineEffect({
  id: 'light.bundled-clock-hand-glints',
  title: 'Glints along bundled clock hands',
  category: 'light',
  use: 'Place at the pivot of a tight cluster of clock hands to send highlights and sharp glints running out along every pointer.',
  find: {
    en: ['glints along bundled clock hands', 'highlights travelling along clock hands', 'tight bundle of clock hands shining', 'clock hand glints', 'bundled pointers gleaming'],
    zh: ['成束时钟指针上的闪光', '沿钟表指针移动的高光', '紧束指针反光', '钟表指针束闪光', '指针流光'],
  },
  events: ['objective', 'ui.target'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  center: [0, CENTER_Y],
  extent: DEFAULT_Q,
  extentMax: MAX_Q,
  elemental: true,
  kind: 'glints',
  objects: ['hands', 'hub'],
  params: {
    reach: { default: 1, min: 0.78, max: 1.28, about: 'Length of the longest clock hand from the pivot.' },
    fan: { default: 0.34, min: 0.14, max: 0.54, about: 'Angular spread of the tight bundle in radians; 0.14 is nearly parallel and 0.54 opens the fan.' },
    hands: { default: 5, min: 3, max: 7, about: 'Number of overlapping clock hands in the bundle, rounded to a whole number.' },
    breadth: { default: 0.048, min: 0.032, max: 0.07, about: 'Half-width of each clock hand at its shoulder.' },
    passes: { default: 2, min: 1, max: 3, about: 'Complete glint runs along the bundle in each three-second loop, rounded to a whole number.' },
    glintSize: { default: 0.15, min: 0.095, max: 0.24, about: 'Reach of each four-point glint from its hot centre.' },
    trail: { default: 0.34, min: 0.14, max: 0.56, about: 'Length of the bright streak behind each glint as a share of the hand length.' },
    shine: { default: 0.78, min: 0.28, max: 1, about: 'Strength of the metallic sheen travelling out along the hands.' },
    hub: { default: 0.105, min: 0.07, max: 0.16, about: 'Radius of the central pivot cap.' },
  },
  variants: {
    brassCompass: {
      about: 'Warm brass hands open a wider fan under one broad sweep of sunlight.',
      colors: ['#ffc15a', '#7a3f1d', '#fff0b3'],
      params: { hands: 6, fan: 0.44, breadth: 0.06, passes: 1, glintSize: 0.19, trail: 0.42, shine: 0.94 },
    },
    rapidTick: {
      about: 'A narrow steel bundle fires three quick runs of small crisp glints.',
      colors: ['#8be9ff', '#2c5d9e', '#eaffff'],
      params: { hands: 7, fan: 0.22, reach: 1.22, breadth: 0.038, passes: 3, glintSize: 0.13, trail: 0.20, shine: 0.72 },
    },
    moonlitWatch: {
      about: 'Slow moonlit pointers open wide with large soft glints and long trails.',
      colors: ['#d7d2ff', '#52439b', '#c3f7ff'],
      speed: 0.7,
      params: { reach: 1.12, fan: 0.52, hands: 4, breadth: 0.065, passes: 1, glintSize: 0.22, trail: 0.55, shine: 0.55, hub: 0.14 },
    },
    rubySecond: {
      about: 'Three ruby pointers stand nearly parallel beneath long warm glints.',
      colors: ['#ff6a6a', '#6b1e3a', '#ffd27a'],
      params: { reach: 1.18, fan: 0.18, hands: 3, breadth: 0.042, passes: 2, glintSize: 0.17, trail: 0.44, shine: 0.88, hub: 0.13 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
