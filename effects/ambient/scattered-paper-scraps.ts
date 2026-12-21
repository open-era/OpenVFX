import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { paperScrap } from '../../shapes/scattered-paper-scraps.ts';

type Params =
  | 'count'
  | 'size'
  | 'spread'
  | 'throw'
  | 'spin'
  | 'flutter'
  | 'curl'
  | 'shadow'
  | 'fall'
  | 'flecks'
  | 'dust';

/** Whole play in seconds: a fast scatter, a slow flutter down, then the scraps crumple away. */
const DURATION = 2.6;

/** Three roles for each scrap: its lit paper, its shaded underside and the ink of its printed rules. */
const PAPERS: readonly (readonly [Role, Role, Role])[] = [
  ['primary', 'secondary', 'accent'],
  ['accent', 'primary', 'secondary'],
  ['core', 'primary', 'accent'],
  ['secondary', 'accent', 'primary'],
  ['accent', 'secondary', 'core'],
  ['primary', 'accent', 'secondary'],
];

interface Scrap {
  at: number;
  dur: number;
  x: (u: number) => number;
  y: (u: number) => number;
  rot: (u: number) => number;
  span: (u: number) => number;
  shadeX: (u: number) => number;
  shadeY: (u: number) => number;
  fold: (u: number) => number;
  w: number;
  h: number;
  tear: number;
  bend: number;
  lines: number;
  phase: number;
  colors: readonly [Role, Role, Role];
}

/** Shared builder for the full and the reduced-motion play, so the two never drift apart. */
function scatter(fx: Fx, calm: boolean): void {
  const { count, size, spread, throw: throwSpeed, spin, flutter, curl, shadow, fall, flecks, dust } = fx.p as Record<Params, number>;
  const D = DURATION;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(2, Math.min(10, Math.round(count * (0.72 + 0.28 * fx.intensity))));
  const S = size * k;
  const R = spread * k;
  const speed = throwSpeed * (calm ? 0.55 : 1);
  const drag = Math.max(0.55, speed / Math.max(0.45, R));
  const spinAmt = spin * (calm ? 0.22 : 1);
  const flut = flutter * (calm ? 0.35 : 1);
  const windDrift = fx.look.wind * 0.012;
  const liftDrift = fx.look.lift * 0.012;
  const gravity = fx.look.gravity;

  const scraps: Scrap[] = [];
  for (let i = 0; i < n; i += 1) {
    // Stratified angles keep the scraps from bunching up in one direction while the seed still varies the spray.
    const dir = ((i + 0.5) / n) * TAU + fx.rand.range(-0.42, 0.42);
    const reachF = fx.rand.range(0.64, 1.04);
    const a0 = fx.rand.angle();
    const spinDir = fx.rand.sign();
    const phase = fx.rand.range(0, TAU);
    const ph2 = fx.rand.range(0, TAU);
    const wide = fx.rand.range(0.74, 0.9);
    const narrow = fx.rand.range(0.42, 0.68);
    const tall = i % 3 === 2;
    const w = tall ? narrow : wide;
    const h = tall ? wide : narrow;
    const speedF = fx.rand.range(0.82, 1.14);
    const tear = fx.rand.range(0.34, 0.74);
    const foldF = fx.rand.range(0.62, 1.0);
    const bendF = fx.rand.range(0.5, 1.1);
    const lines = fx.rand.range(0, 0.85);
    const phaseN = fx.rand.range(0.1, 0.9);
    const at = fx.rand.range(0, 0.06);
    const shadeF = fx.rand.range(0.85, 1.15);
    const [c0, c1, c2] = PAPERS[i % PAPERS.length] as readonly [Role, Role, Role];

    const dur = D - at;
    const lambda = drag * speedF;
    const startR = R * 0.05;
    const targetR = R * reachF;
    const amp = flut * 0.62;
    const omega = 8.4 * (0.8 + 0.25 * speedF);
    const dirX = Math.cos(dir);
    const dirY = Math.sin(dir);
    const perpX = -dirY;
    const perpY = dirX;
    const t = (u: number): number => u * dur;
    const q = (u: number): number => 1 - Math.exp(-lambda * t(u));
    const grow = (u: number): number => ease.outCubic(clamp01(u / 0.07));
    const leave = (u: number): number => 1 - ease.in(clamp01((u - 0.8) / 0.17));
    const env = (u: number): number => grow(u) * leave(u);
    const dist = (u: number): number => startR + (targetR - startR) * q(u);
    const sway = (u: number): number => amp * (0.25 + 0.75 * q(u)) * Math.sin(omega * t(u) + phase);
    const pulse = (u: number): number => amp * 0.3 * Math.cos(omega * 0.7 * t(u) + ph2) * q(u);
    const x = (u: number): number => dirX * (dist(u) + pulse(u)) + perpX * sway(u) + windDrift * q(u) * t(u);
    const y = (u: number): number => dirY * (dist(u) + pulse(u)) + perpY * sway(u) - fall * gravity * q(u) + liftDrift * q(u) * t(u);
    const offX = shadow * S * 1.15 * shadeF;
    const offY = shadow * S * 1.4 * shadeF;
    const shadeK = (u: number): number => 0.62 + 0.38 * q(u);

    scraps.push({
      at,
      dur,
      x,
      y,
      rot: (u: number): number => a0 + spinDir * spinAmt * TAU * ease.outCubic(u)
        + 0.22 * (calm ? 0.25 : 1) * Math.sin(omega * t(u) + phase) * q(u),
      span: (u: number): number => S * env(u) * (1 + 0.05 * Math.sin(omega * t(u) + ph2) * q(u)),
      shadeX: (u: number): number => x(u) + offX * shadeK(u),
      shadeY: (u: number): number => y(u) - offY * shadeK(u),
      fold: (u: number): number => curl * foldF * (0.78 + 0.22 * Math.sin(2.3 * TAU * u + phase)),
      w,
      h,
      tear,
      bend: bendF * (0.35 + 0.65 * curl),
      lines,
      phase: phaseN,
      colors: [c0, c1, c2],
    });
  }

  // Soft cast shadows first, so every shadow lies under every scrap.
  for (const s of scraps) {
    fx.shape(paperScrap, {
      name: 'shadows',
      at: s.at,
      dur: s.dur,
      glow: 0,
      pos: (u) => [s.shadeX(u), s.shadeY(u)],
      size: (u) => s.span(u) * 1.03,
      rot: s.rot,
      color: 'dark',
      p: { w: s.w, h: s.h, tear: s.tear, fold: s.fold, bend: s.bend, lines: 0, phase: s.phase, pass: 0 },
    });
  }

  // Small torn paper bits kicked out in the same burst.
  const bitSize = S * 0.26;
  fx.sprites({
    name: 'flecks',
    sprite: 'shard',
    at: 0.01,
    count: Math.max(1, Math.round(flecks * fx.intensity)),
    from: { shape: 'disc', r: R * 0.1 },
    speed: [speed * 0.45, speed * 1.08],
    drag: 2.8,
    gravity: 3.0,
    life: [0.65, 1.55],
    size: [bitSize * 0.68, bitSize * 1.22],
    aspect: [1.15, 1.9],
    rot: [0, TAU],
    spin: [-9, 9],
    sizeOver: keys([0, 0.75], [0.12, 1], [0.78, 0.9], [1, 0.68]),
    alphaOver: keys([0, 0], [0.07, 1], [0.68, 1], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: soft ? 0.25 : 0.08,
  });

  // A little paper dust puffs out of the origin as the stack bursts.
  fx.sprites({
    name: 'puffs',
    sprite: 'puff',
    at: 0,
    count: Math.max(1, Math.round(dust * fx.intensity)),
    from: { shape: 'disc', r: R * 0.16 },
    speed: [speed * 0.12, speed * 0.42],
    drag: 3.4,
    gravity: -0.3,
    life: [0.5, 0.95],
    size: [S * 0.28, S * 0.6],
    sizeOver: keys([0, 0.6], [0.3, 1], [1, 1.3]),
    alphaOver: keys([0, 0], [0.12, 0.8], [0.62, 0.55], [1, 0]),
    color: ['accent', 'primary', 'secondary'],
    glow: soft ? 0.3 : 0.08,
  });

  // The scraps themselves on top.
  for (const s of scraps) {
    fx.shape(paperScrap, {
      name: 'scraps',
      at: s.at,
      dur: s.dur,
      glow: 0,
      pos: (u) => [s.x(u), s.y(u)],
      size: s.span,
      rot: s.rot,
      color: s.colors[0],
      color2: s.colors[1],
      color3: s.colors[2],
      p: { w: s.w, h: s.h, tear: s.tear, fold: s.fold, bend: s.bend, lines: s.lines, phase: s.phase, pass: 1 },
    });
  }

  fx.sound('whoosh', { at: 0.01, volume: 0.26, pitch: 1.35 });
  fx.sound('sweep', { at: 0.72, volume: 0.12, pitch: 1.28 });
}

export default defineEffect({
  id: 'ambient.scattered-paper-scraps',
  title: 'Scattered paper scraps',
  category: 'ambient',
  use: 'Play when a torn stack of paper bursts apart: scraps scatter and flutter down with dark drop shadows, then crumple away.',
  find: {
    en: ['scattered paper scraps', 'paper scraps with shadows', 'torn paper bits scattering', 'blown paper pieces', 'confetti paper with shadows'],
    zh: ['散落的纸片', '带阴影的碎纸', '纸屑飞散', '碎纸片散落'],
  },
  events: ['item.drop', 'spawn'],
  timing: 'once',
  duration: DURATION,
  center: [0, -0.51],
  extent: 3.1,
  extentMax: 4.5,
  kind: 'debris',
  objects: [],
  params: {
    count: { default: 5, min: 3, max: 6, about: 'Number of torn scraps thrown out, rounded to a whole number.' },
    size: { default: 0.56, min: 0.36, max: 0.78, about: 'Half-size of the paper scraps.' },
    spread: { default: 1.5, min: 0.85, max: 1.95, about: 'Radius the scraps scatter across.' },
    throw: { default: 3.6, min: 2.2, max: 5.2, about: 'How fast the scraps burst outward in units per second.' },
    spin: { default: 1.6, min: 0.4, max: 2.8, about: 'How many turns each scrap makes as it flies.' },
    flutter: { default: 0.32, min: 0.08, max: 0.62, about: 'Sideways flutter across each scrap\u2019s path.' },
    curl: { default: 0.45, min: 0, max: 1, about: 'How far a corner of each scrap folds back; 0 for flat paper.' },
    shadow: { default: 0.34, min: 0.1, max: 0.55, about: 'Distance each cast shadow falls from its scrap.' },
    fall: { default: 0.75, min: 0.25, max: 1.3, about: 'How far the scraps drop under gravity over the play.' },
    flecks: { default: 22, min: 6, max: 40, about: 'Number of tiny torn paper flecks in the burst.' },
    dust: { default: 7, min: 3, max: 14, about: 'Number of paper-dust puffs at the origin.' },
  },
  variants: {
    receipt: {
      about: 'A tidy flutter of pale receipt strips that drift out slowly with thin small shadows.',
      colors: ['#eef3f6', '#93a7b8', '#2f4f6b', '#c7d6e2'],
      speed: 0.95,
      params: { size: 0.44, spread: 1.2, throw: 2.8, spin: 0.9, flutter: 0.16, curl: 0.3, shadow: 0.2, flecks: 12 },
    },
    party: {
      about: 'A bright rush of colourful scraps and dense confetti flecks flying wide.',
      colors: ['#ff2d95', '#7a00ff', '#ffe14d', '#35d6ff'],
      params: { count: 6, size: 0.54, spread: 1.95, throw: 4.6, spin: 2.5, flutter: 0.5, curl: 0.8, shadow: 0.36, flecks: 38, dust: 11 },
    },
    heavy: {
      about: 'A few heavy brown cardboard scraps drop with broad dark shadows and almost no flutter.',
      colors: ['#c9a06a', '#6b4426', '#3a2a1c', '#f2d7a8'],
      speed: 0.85,
      params: { count: 4, size: 0.74, spread: 1.25, throw: 2.5, spin: 0.6, flutter: 0.12, curl: 0.25, shadow: 0.5, fall: 1.15, flecks: 8, dust: 5 },
    },
    mini: {
      about: 'A compact quick burst of small scraps for little UI hits.',
      scale: 0.75,
      speed: 1.35,
      params: { count: 5, size: 0.5, spread: 1.1, spin: 2.2, flutter: 0.24, flecks: 20, dust: 8 },
    },
  },
  build(fx) {
    scatter(fx, false);
  },
  reduced(fx) {
    scatter(fx, true);
  },
});
