import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { crowdFloor, crowdRows, hatSparkles } from '../../shapes/crowd-raised-hats.ts';

type Params = 'count' | 'spacing' | 'lift' | 'hatSize' | 'travel' | 'sway' | 'depth' | 'sparkles';

const D = 3.0;
const BASE = 0.16;
const RISE_K = 3.2;
const BASE_Z = 1.34;
const CARD_H = 0.92;
const CARD_Y = 0.8;
const FD = 1.15;
const GLINT_Y = 2.35;
const GLINT_H = 1.35;

function smooth(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

// Each hat pops up off a spectator's head, rises fast and settles at its raised height as the wave reaches it. At
// the end every hat shrinks back into the crowd while the crowd card ducks down to the ground. The same timing
// drives the trail of floor rings and the sparkles that pop above the hats. `calm` is the reduced-motion play.
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, spacing, lift: liftIn, hatSize, travel, sway: swayIn, depth, sparkles } = fx.p as Record<Params, number>;
  const n = Math.max(2, Math.round(count));
  const den = n - 1;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.solid > 0 ? 0 : 1;
  const calmLift = calm ? 0.55 : 1;
  const calmSway = calm ? 0.35 : 1;
  const W = den * 0.5 * spacing + 0.5 * spacing + 0.43;
  const phase = fx.rand.range(0, 1);

  const revealC = (u: number): number => smooth((u * D) / 0.32);
  const showC = (u: number): number => {
    const t = u * D;
    return smooth(t / 0.26) * (1 - smooth((t - (D - 0.32)) / 0.28));
  };
  const closeS = (u: number): number => {
    const t = u * D;
    return 1 - smooth((t - (D - 0.36)) / 0.3);
  };
  const openT = (t: number): number => smooth(t / 0.16);
  const closeT = (t: number): number => 1 - smooth((t - (D - 0.34)) / 0.3);

  // 1. Soft contact shadows and a ring pulsing forward on the floor as the wave passes each spectator.
  fx.shape(crowdFloor, {
    name: 'floorWave',
    space: 'ground',
    dur: D,
    pos: [0, -0.35],
    size: [W, FD],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: keys([0, 1], [0.86, 1], [0.94, 0], [1, 0]),
    glow: soft ? 0.16 : 0,
    p: { count: n, step: spacing / FD, travel, base: BASE, soft, show: showC },
  });

  // 2. The crowd: three staggered rows of spectator silhouettes standing upright, wiping up from the ground line
  // as the play opens and sinking back as it ends.
  fx.shape(crowdRows, {
    name: 'crowd',
    dur: D,
    pos: (u) => [0, CARD_Y * closeS(u)],
    size: [(u) => W * closeS(u), (u) => CARD_H * closeS(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.12 : 0,
    p: { count: n, step: spacing / CARD_H, travel, base: BASE, bob: 0.08 * (calm ? 0.4 : 1), reveal: revealC },
  });

  // 3. Solid top hats in three dimensions: a tall cylindrical crown and a rolled circular brim, raised one after
  // another off the heads they cover, each at its own depth in the row so the line recedes and turns as the camera
  // orbits.
  for (let i = 0; i < n; i++) {
    const idx = n === 1 ? 0 : i / den;
    const start = BASE + travel * idx;
    const x = (i - den * 0.5) * spacing + fx.rand.range(-0.05, 0.05);
    const away = 0.02 + depth * idx + fx.rand.range(-0.03, 0.03);
    const sz = hatSize * fx.rand.range(0.94, 1.06);
    const crownH = sz / 0.22;
    const brimR = sz * 1.5;
    const liftV = liftIn * calmLift * fx.rand.range(0.92, 1.05) * RISE_K;
    const tipDir = i % 2 === 0 ? 1 : -1;
    const tipAmp = swayIn * calmSway * tipDir * fx.rand.range(0.75, 1.1);
    const rest = fx.rand.range(-0.28, 0.28);
    const yaw = fx.rand.range(-0.5, 0.5);
    const bz = BASE_Z + fx.rand.range(-0.03, 0.03);
    const dur = Math.max(0.2, D - start);
    const sizeC = (u: number): number => {
      const t = start + u * dur;
      return Math.max(0, openT(t - start) * closeT(t));
    };
    const tiltC = (u: number): number => {
      const t = u * dur;
      return rest + tipAmp * (Math.exp(-1.5 * t) * Math.sin(5.4 * t) + 0.32 * Math.sin(Math.PI * Math.min(1, t / 0.9)));
    };
    const crownColor: 'primary' | 'accent' = i % 2 === 0 ? 'primary' : 'accent';
    fx.mesh({
      name: 'hats',
      geometry: 'column',
      at: start,
      dur,
      pos: [x, away, bz],
      size: (u: number): number => crownH * sizeC(u),
      color: crownColor,
      color2: 'secondary',
      color3: 'core',
      lift: liftV,
      drag: RISE_K,
      gravity: 0,
      tilt: tiltC,
      rot: yaw,
      rim: 0.3,
      emissive: 0.04,
      fallback: 'none',
    });
    fx.mesh({
      name: 'hats',
      geometry: 'ring3',
      at: start,
      dur,
      pos: [x, away, bz + 0.01],
      size: (u: number): number => brimR * sizeC(u),
      color: i % 2 === 0 ? 'secondary' : 'primary',
      color2: 'secondary',
      color3: 'core',
      lift: liftV,
      drag: RISE_K,
      gravity: 0,
      tilt: tiltC,
      rot: yaw,
      rim: 0.24,
      emissive: 0.03,
      fallback: 'none',
    });
    fx.sound('pop', { at: start + 0.05, pitch: 1.08 + 0.09 * i, volume: calm ? 0.12 : 0.17 });
    fx.sound('sparkle', { at: start + 0.36, pitch: 1.0 + 0.07 * i, volume: calm ? 0.09 : 0.13 });
  }

  // 4. Four-point sparkles popping above each hat as it reaches the top of its lift, running along the row.
  const starY = (BASE_Z + liftIn * calmLift + hatSize / 0.22 + 0.1 - GLINT_Y) / GLINT_H;
  fx.shape(hatSparkles, {
    name: 'glints',
    dur: D,
    pos: [0, GLINT_Y],
    size: [W, GLINT_H],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    alpha: keys([0, 1], [0.92, 1], [0.97, 0], [1, 0]),
    glow: soft ? 0.62 : 0.1,
    p: {
      count: n,
      step: spacing / GLINT_H,
      travel,
      base: BASE,
      phase,
      size: 0.14 * Math.min(1.4, 0.75 + 0.25 * k),
      height: starY,
      sparkles: Math.round(sparkles),
    },
  });
}

export default defineEffect({
  id: 'ambient.crowd-raised-hats',
  title: 'Crowd raising hats in sequence',
  category: 'ambient',
  use: 'Play over a row of spectators or a grandstand when fans lift their hats one after another in a rolling cheer.',
  find: {
    en: ['crowd raising hats in sequence', 'hats lifted in a wave', 'fans raise hats one after another', 'stadium hat wave', 'spectators lift hats in turn'],
    zh: ['人群依次举起帽子', '观众举帽人浪', '看台帽子依次举起', '人群中帽子接连高举'],
  },
  events: ['spawn', 'victory'],
  timing: 'once',
  duration: D,
  extent: 2.75,
  extentMax: 3.1,
  center: [0, 0.62],
  kind: 'wave',
  objects: ['hats', 'crowd'],
  params: {
    count: { default: 4, min: 2, max: 4, about: 'Number of spectators lifting a hat in the wave.' },
    spacing: { default: 1.02, min: 0.8, max: 1.18, about: 'Distance between neighbouring spectators in units.' },
    lift: { default: 0.46, min: 0.3, max: 0.72, about: 'How high each hat rises above its spectator in units.' },
    hatSize: { default: 0.17, min: 0.13, max: 0.21, about: 'Radius of each hat crown in units.' },
    travel: { default: 0.95, min: 0.5, max: 1.4, about: 'Seconds the wave takes to reach the last spectator.' },
    sway: { default: 0.26, min: 0.08, max: 0.4, about: 'How far each hat tips sideways as it settles, in radians.' },
    depth: { default: 0.42, min: 0.1, max: 0.8, about: 'How far the row recedes from front-left to back-right, in units.' },
    sparkles: { default: 3, min: 1, max: 3, about: 'Sparkles popping above each hat as it rises.' },
  },
  variants: {
    stadiumWave: {
      about: 'Five tightly packed hats jump up quickly in a dense stadium wave with lively sparkles.',
      params: { count: 4, spacing: 0.86, travel: 0.55, lift: 0.62, hatSize: 0.16, sway: 0.34, depth: 0.6, sparkles: 3 },
      speed: 1.08,
    },
    slowParade: {
      about: 'Three widely spaced hats rise slowly and gently with a small tilt and a single sparkle each.',
      params: { count: 3, spacing: 1.14, travel: 1.35, lift: 0.38, hatSize: 0.15, sway: 0.12, depth: 0.25, sparkles: 1 },
      speed: 0.86,
    },
    tallBowler: {
      about: 'Big round bowler hats lift high with a jaunty tip and a bright gold gleam.',
      colors: ['#ffd166', '#4a2c6d', '#ff7b3d'],
      params: { count: 4, spacing: 1.06, lift: 0.7, hatSize: 0.21, sway: 0.38, travel: 0.82, sparkles: 2 },
    },
    twilightRow: {
      about: 'A cool blue-violet crowd lifts its hats against the evening lights.',
      colors: ['#7df9ff', '#243b6b', '#ff5d8f'],
      params: { count: 4, spacing: 0.98, travel: 1.1, lift: 0.5, hatSize: 0.17, sway: 0.22, depth: 0.5, sparkles: 3 },
      speed: 0.94,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
