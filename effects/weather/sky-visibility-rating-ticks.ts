import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { claritySky } from '../../shapes/sky-visibility-rating.ts';

type Param = 'ticks' | 'rating' | 'span' | 'tickHeight' | 'depth' | 'orbSize' | 'sweep' | 'haze';

const DURATION = 2.6;
/** Half-angle of the tick arc on the ground, in radians. */
const ARC = 1.0;
/** Seconds after the start when the first rated tick lights. */
const START = 0.34;
/** Seconds one tick bar takes to rise to its rated height. */
const FILL = 0.26;
/** The whole effect sinks and clears between these two fractions of its play. */
const OUT0 = 0.84;
const OUT1 = 0.97;

/** A vertical rating bar standing on the floor: bottom at up 0, one unit tall before `size`. */
const TICK_BAR = {
  kind: 'extrude' as const,
  outline: [[-0.085, 0], [0.085, 0], [0.085, 1], [-0.085, 1]] as [number, number][],
  depth: 0.11,
  bevel: 0.02,
};

/** Append a closed box in mesh-local axes [right, away, up], every face wound outward. */
function pushBox(positions: number[], indices: number[], x0: number, x1: number, a0: number, a1: number, u0: number, u1: number): void {
  const b = positions.length / 3;
  positions.push(
    x0, a0, u0, x1, a0, u0, x1, a1, u0, x0, a1, u0,
    x0, a0, u1, x1, a0, u1, x1, a1, u1, x0, a1, u1,
  );
  const f = [
    0, 3, 2, 0, 2, 1,
    4, 5, 6, 4, 6, 7,
    0, 1, 5, 0, 5, 4,
    3, 7, 6, 3, 6, 2,
    0, 4, 7, 0, 7, 3,
    1, 2, 6, 1, 6, 5,
  ];
  for (const v of f) indices.push(b + v);
}

function build(fx: Fx<Param>): void {
  const { ticks, rating, span, tickHeight, depth, orbSize, sweep, haze } = fx.p;
  const n = Math.max(2, Math.round(ticks));
  const calm = fx.reduced === true;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const sinA = Math.sin(ARC);
  const cosA = Math.cos(ARC);

  const skyY = 1.15 + 0.45 * orbSize + 0.30 * tickHeight;
  const env = (u: number): number => ease.smooth(clamp01(u / 0.06)) * (1 - ease.smooth(clamp01((u - OUT0) / (OUT1 - OUT0))));
  const clearAt = (t: number): number => clamp01(rating) * ease.outCubic(clamp01((t - START) / Math.max(0.15, sweep + 0.28)));
  const arrival = (i: number): number => START + sweep * (i / Math.max(1, n - 1));
  const targetOf = (i: number): number => clamp01(rating * n - i);
  const growOf = (i: number, t: number): number => ease.outCubic(clamp01((t - arrival(i)) / FILL));

  // Tick positions on a ground arc: the centre tick stands nearest the viewer, the ends bow back.
  const point = (i: number): { x: number; away: number } => {
    const t = n === 1 ? 0 : -1 + (2 * i) / (n - 1);
    const a = t * ARC;
    const x = (span * Math.sin(a)) / sinA;
    const zToward = depth * ((Math.cos(a) - cosA) / (1 - cosA) - 0.5);
    return { x, away: -zToward };
  };

  // 1. The glowing sky orb stands in the distance behind the tick row.
  fx.shape(claritySky, {
    name: 'sky', dur: DURATION, pos: [0, skyY, -1.1], facing: 'camera',
    size: orbSize, color: 'primary', color2: 'core', color3: 'accent', glow: 0.85,
    alpha: (u) => env(u),
    p: { clear: (u) => clearAt(u * DURATION), spin: calm ? 0 : 0.16 },
  });

  // 2. A pool of light on the floor under the arc, growing brighter as the rating rises.
  const poolW = span * 0.95 + 0.12;
  const poolD = span * 0.3 + 0.12;
  const poolSize: [number, number] = soft ? [poolW, poolD] : [poolW * 0.92, poolD * 0.4];
  const poolPos: [number, number] = soft ? [0, 0] : [0, -0.3];
  const poolA = (u: number): number => env(u) * (0.22 + 0.62 * clearAt(u * DURATION));
  if (soft) {
    fx.shape(glow, {
      name: 'groundGlow', space: 'ground', pos: poolPos, dur: DURATION, size: poolSize,
      color: 'primary', color2: 'secondary', glow: 0.8, alpha: poolA, p: { radius: 0.92, power: 1.8 },
    });
  } else {
    fx.shape(disc, {
      name: 'groundGlow', space: 'ground', pos: poolPos, dur: DURATION, size: poolSize,
      color: 'primary', color2: 'secondary', glow: 0.15, alpha: poolA, p: { radius: 0.86, hole: -0.1 },
    });
  }

  // 3. Dim socket bars for every graduation, as one solid batch standing on the floor.
  const sockH = tickHeight * 0.42;
  const sp: number[] = [];
  const si: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const { x, away } = point(i);
    pushBox(sp, si, x - 0.065, x + 0.065, away - 0.035, away + 0.035, 0, sockH);
  }
  fx.mesh({
    name: 'ticks', dur: DURATION, pos: [0, 0, 0],
    geometry: { kind: 'custom', positions: sp, indices: si },
    size: (u) => env(u), alpha: (u) => env(u),
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.3, emissive: 0.12,
    fallback: 'none',
  });

  // 4. Lit bars: each rated tick grows out of the floor as the lighting wave reaches it.
  for (let i = 0; i < n; i += 1) {
    const target = targetOf(i);
    if (target > 0.001) {
      const { x, away } = point(i);
      fx.mesh({
        name: 'ticks', dur: DURATION, pos: [x, away, 0], geometry: TICK_BAR,
        size: (u) => tickHeight * target * growOf(i, u * DURATION) * env(u),
        alpha: (u) => env(u),
        color: 'accent', color2: 'primary', color3: 'core', rim: 0.9, emissive: 0.8,
        fallback: 'none',
      });
    }
  }

  // 5. Haze puffs drifting between the orb and the ticks, thinning out as the rating clears the sky.
  const hz = haze > 0 ? Math.max(1, Math.round(haze * fx.intensity)) : 0;
  if (hz > 0) {
    fx.field({
      name: 'haze', sprite: 'puff', dur: DURATION, count: hz, emit: 0.55, life: [0.75, 1.35],
      from: { shape: 'box', at: [0, skyY * 0.96], w: span * 1.1, h: orbSize * 0.86 },
      from3d: { shape: 'box', at: [0, skyY * 0.96, -0.75], w: span * 1.1, h: orbSize * 0.86, d: 0.9 },
      dir: 0, spread: 0.55, tilt: 0.22, speed: [0.1, 0.3], drag: 0.7,
      size: [0.16, 0.32], sizeOver: keys([0, 0.6], [0.25, 1], [0.8, 1.12], [1, 0.85]),
      alphaOver: flat
        ? keys([0, 0], [0.06, 1], [0.68, 1], [0.9, 0], [1, 0])
        : keys([0, 0], [0.1, 0.95], [0.55, 0.75], [1, 0]),
      color: 'accent', glow: soft ? 0.45 : 0,
    });
  }

  // 6. A light cast from the orb that swells with the rating.
  fx.light({
    name: 'sky', dur: DURATION, color: 'primary', radius: span * 1.25, pos: [0, skyY],
    intensity: (u) => env(u) * (0.35 + 0.95 * clearAt(u * DURATION)),
  });

  fx.sound('sweep', { at: 0.12, volume: 0.28, pitch: 0.9 });
  fx.sound('chime', { at: START + sweep, volume: 0.36, pitch: 1.12 });
}

export default defineEffect({
  id: 'weather.sky-visibility-rating-ticks',
  title: 'Sky visibility rating ticks',
  category: 'weather',
  use: 'Place over a weather or stargazing station as a curved row of glowing rating ticks lights up and clears a hazy sky.',
  find: {
    en: ['glowing sky visibility rating ticks', 'sky clarity rating gauge', 'visibility ticks under a clear sky', 'stargazing forecast meter', 'sky visibility meter'],
    zh: ['天空能见度评级刻度', '发光能见度刻度', '晴空评级', '天空清晰度刻度'],
  },
  events: ['ui.confirm', 'level.start'],
  timing: 'once',
  duration: DURATION,
  center: [0, 1.3],
  extent: 1.9,
  extentMax: 2.7,
  kind: 'lamprow',
  objects: [],
  params: {
    ticks: { default: 8, min: 4, max: 10, about: 'How many rating ticks stand along the arc. Rounded to a whole number.' },
    rating: { default: 0.7, min: 0.25, max: 1, about: 'The visibility rating shown: the share of ticks that light.' },
    span: { default: 1.55, min: 1.1, max: 2.1, about: 'Half-width of the tick arc in units.' },
    tickHeight: { default: 1.15, min: 0.75, max: 1.55, about: 'Height of a fully lit tick bar in units.' },
    depth: { default: 0.6, min: 0, max: 1.2, about: 'How far the arc bows toward the viewer in the middle; 0 is a straight row.' },
    orbSize: { default: 1.15, min: 0.8, max: 1.55, about: 'Half-size of the glowing sky orb behind the ticks.' },
    sweep: { default: 0.55, min: 0.2, max: 1.1, about: 'Seconds the lighting wave takes to run across the ticks.' },
    haze: { default: 10, min: 0, max: 18, about: 'How many haze puffs drift across the orb; 0 for none.' },
  },
  variants: {
    lowVisibility: {
      about: 'A smothered amber sky: thick haze hangs while only a few dim ticks light.',
      colors: ['#ffb35c', '#7a4a2a', '#ffe08a'],
      params: { rating: 0.3, haze: 16, orbSize: 0.92, sweep: 0.85, tickHeight: 1 },
    },
    crystalClear: {
      about: 'A full clear-sky rating: every tick burns bright, the orb opens wide rays and no haze remains.',
      colors: ['#7fe9ff', '#2f7bd0', '#f2fdff'],
      params: { rating: 1, haze: 0, orbSize: 1.4, sweep: 0.35, tickHeight: 1.35 },
    },
    nightCalm: {
      about: 'A slow violet night rating with a large soft orb and only a trace of haze.',
      colors: ['#b592ff', '#3f2a86', '#ffeab0'],
      params: { rating: 0.85, sweep: 1, orbSize: 1.3, haze: 3, tickHeight: 1.05 },
    },
    mini: {
      about: 'A compact quick rating for a small sky spot.',
      scale: 0.72, speed: 1.35,
      params: { ticks: 5, span: 1.25, rating: 0.65, tickHeight: 0.95, orbSize: 0.95, sweep: 0.35 },
    },
  },
  build,
});
