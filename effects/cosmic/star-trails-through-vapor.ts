import { clamp01, defineEffect, ease, keys, materialShape, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { billow } from '../../shapes/matter.ts';
import { poleStar } from '../../shapes/star-trails-through-vapor.ts';

type Param = 'count' | 'span' | 'reach' | 'width' | 'warp' | 'vapor' | 'drift' | 'sparkle';

interface Cloud {
  x: number;
  y: number;
  z: number;
  dir: number;
  speed: number;
  scale: number;
  phase: number;
}

const DURATION = 3.4;
/** Tilt of the celestial plane away from the viewer: circles about the pole project as foreshortened arcs. */
const TILT = 0.62;
const COS_T = Math.cos(TILT);
const SIN_T = Math.sin(TILT);
const POLE: Vec2 = [0.12, 0.38];
const GOLDEN = 2.399963229728653;

/** Two drifting vapour banks placed at their own depths in front of the star dome. */
function makeClouds(fx: Fx<Param>): Cloud[] {
  const spots: readonly (readonly [number, number, number, number])[] = [
    [-1.2, 1, 0.35, 1],
    [1.2, 0.12, -0.3, -1],
    [0.15, -1.25, 0.1, 1],
  ];
  const clouds: Cloud[] = [];
  for (let i = 0; i < spots.length; i += 1) {
    const spot = spots[i] as readonly [number, number, number, number];
    clouds.push({
      x: spot[0] + fx.rand.range(-0.12, 0.12),
      y: spot[1] + fx.rand.range(-0.14, 0.14),
      z: spot[2],
      dir: spot[3],
      speed: fx.rand.range(0.8, 1.08),
      scale: fx.rand.range(0.88, 1.12),
      phase: fx.rand.angle(),
    });
  }
  return clouds;
}

function build(fx: Fx<Param>): void {
  const { count, span, reach, width, warp, vapor, drift, sparkle } = fx.p as Record<Param, number>;
  const calm = fx.reduced === true;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const clouds = makeClouds(fx);
  const driftNow = drift * (calm ? 0.35 : 1);
  const warpNow = warp * (calm ? 0.45 : 1);
  const trailCount = Math.max(3, Math.min(9, Math.round(count)));

  const env = (u: number): number => keys([0, 0.16], [0.15, 1], [0.68, 0.95], [0.96, 0])(u);
  const cloudPos = (i: number, u: number): Vec2 => {
    const c = clouds[i] as Cloud;
    const travel = driftNow * 2 * c.speed;
    return [c.x + c.dir * travel * (u - 0.5), c.y + 0.26 * Math.sin(TAU * (u * 0.7 + c.phase))];
  };
  const cloudRadius = (i: number, u: number): number => {
    const c = clouds[i] as Cloud;
    return 0.95 * vapor * c.scale * (0.74 + 0.36 * ease.out(clamp01(u / 0.55)));
  };
  // The vapour acts as a soft lens on the three-dimensional sky: each trail point is twisted and swelled
  // about a cloud centre, strongest where its depth matches the bank's own depth.
  const warpPoint = (p: Vec2, depth: number, u: number): Vec2 => {
    let x = p[0];
    let y = p[1];
    for (let i = 0; i < clouds.length; i += 1) {
      const c = clouds[i] as Cloud;
      const centre = cloudPos(i, u);
      const rad = cloudRadius(i, u) * 1.55;
      const dx = x - centre[0];
      const dy = y - centre[1];
      const n2 = (dx * dx + dy * dy) / (rad * rad);
      if (n2 <= 3.6) {
        const depthMatch = 0.52 + 0.48 * Math.exp(-((depth - c.z) ** 2) / 2.4);
        const fall = Math.exp(-n2 * 1.35) * env(u) * warpNow * depthMatch;
        if (fall >= 0.003) {
          const ang = fall * 1.55 * (0.78 + 0.22 * Math.sin(TAU * (u + c.phase)));
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const swell = 1 + fall * 0.22;
          x = centre[0] + (dx * ca - dy * sa) * swell;
          y = centre[1] + (dx * sa + dy * ca) * swell;
        }
      }
    }
    return [x, y];
  };

  // ---- 1. The drifting vapour banks, upright volumes with a billow cloud fallback.
  const mist = materialShape('ice');
  for (let i = 0; i < clouds.length; i += 1) {
    const c = clouds[i] as Cloud;
    fx.volume({
      name: 'vapor',
      ...mist,
      fallback: billow,
      pos: (u: number) => cloudPos(i, u),
      size: [(u: number) => cloudRadius(i, u) * 1.2, (u: number) => cloudRadius(i, u) * 0.84],
      thickness: 0.62,
      density: (u: number) => flat ? 1 : env(u) * 0.9,
      turbulence: 0.85,
      flow: 0.4,
      alpha: (u: number) => env(u) * 0.66,
      glow: 0.14,
      p: {
        age: (u: number) => 0.1 + 0.62 * ease.in(clamp01(u / 0.9)),
        light: (u: number) => 2.25 + 0.4 * Math.sin(TAU * (u * 0.55 + c.phase)),
        relief: 1,
      },
    });
  }

  // ---- 2. Concentric star trails swept around the pole in the tilted celestial plane, bent by the vapour.
  const grow = (u: number): number => ease.smooth(clamp01(u / 0.64));
  const widthProfile = keys([0, 0.2], [0.09, 1], [0.78, 1], [0.95, 0]);
  const alphaProfile = keys([0, 0.55], [0.08, 1], [0.8, 1], [0.93, 0]);
  for (let i = 0; i < trailCount; i += 1) {
    const f = (i + 0.5) / trailCount;
    const r = reach * (0.24 + 0.76 * Math.pow(f, 0.86)) * fx.rand.range(0.95, 1.04);
    const start = i * GOLDEN + fx.rand.range(-0.6, 0.6);
    const arc = span * fx.rand.range(0.84, 1.12);
    const wMul = fx.rand.range(0.72, 1.18) * (i % 3 === 0 ? 1.12 : 0.94);
    const paint = (
      i % 3 === 0 ? ['secondary', 'primary', 'accent', 'core']
        : i % 3 === 1 ? ['secondary', 'accent', 'primary', 'core']
          : ['primary', 'secondary', 'accent', 'core']
    ) as readonly Role[];
    fx.ribbon({
      name: 'starTrails',
      path: (s: number, u: number): Vec2 => {
        const a = start + arc * s * grow(u);
        const base: Vec2 = [POLE[0] + r * Math.cos(a), POLE[1] + r * Math.sin(a) * COS_T];
        return warpPoint(base, r * Math.sin(a) * SIN_T, u);
      },
      head: 1,
      tail: flat ? keys([0, 0], [0.8, 0], [0.94, 1]) : 0,
      segments: 34,
      width: (u: number) => width * wMul * k * widthProfile(u),
      taper: (s: number) => 0.24 + 0.76 * Math.pow(s, 0.62),
      color: paint,
      alpha: flat ? 1 : alphaProfile,
      glow: soft ? 1 : 0.5,
    });
  }

  // ---- 3. Soft wisps of vapour in front of the trails, as three-dimensional puffs drifting across the sky.
  fx.field({
    name: 'vaporWisps',
    sprite: 'puff',
    count: Math.max(6, Math.round(30 * sparkle * fx.intensity)),
    emit: 1.25,
    life: [0.85, 1.35],
    from3d: { shape: 'box', at: [0, 0.55, 0.15], w: 4.8, h: 2.4, d: 1.7 },
    dir: 0.08,
    spread: 1.0,
    speed: [0.22, 0.8],
    gravity: -0.12,
    drag: 0.35,
    size: [0.3 * vapor * k, 0.6 * vapor * k],
    sizeOver: (u: number) => 0.72 + 0.72 * u,
    alphaOver: keys([0, 0], [0.2, 0.52], [0.68, 0.36], [1, 0]),
    color: ['secondary', 'primary', 'accent', 'core'],
    glow: 0.22,
    flow: { strength: 0.2, scale: 0.9, scroll: 0.45, z: 0.1 },
  });

  // ---- 4. The pole star the trails wheel around, with a four-point glint and a warm light on the scene.
  fx.shape(poleStar, {
    name: 'poleStar',
    pos: POLE,
    size: (u: number) => (0.62 + 0.08 * Math.sin(TAU * (u * 1.5 + 0.15))) * k,
    rot: (u: number) => 0.2 * Math.sin(TAU * (u * 0.8 + 0.3)),
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    alpha: keys([0, 0.35], [0.12, 1], [0.78, 1], [0.92, 0]),
    glow: 0.9,
    p: {
      core: 0.19,
      arm: (u: number) => 0.48 + 0.12 * Math.sin(TAU * (u * 1.6 + 0.6)),
      sharp: 1.9,
      spikes: 4,
    },
  });
  fx.light({
    name: 'poleStar',
    color: 'core',
    intensity: keys([0, 0.2], [0.14, 0.9], [0.74, 0.7], [0.94, 0]),
    radius: reach * 0.9,
    pos: POLE,
  });

  // ---- 5. Twinkling star motes carried in the vapour around the dome.
  fx.field({
    name: 'starMotes',
    sprite: 'mote',
    count: Math.max(12, Math.round(100 * sparkle * fx.intensity)),
    emit: 0.5,
    life: [0.85, 1.75],
    from3d: { shape: 'sphere', at: [0, 0.38, 0.25], r: 1.8 },
    dir: 0.1,
    spread: 1.1,
    speed: [0.12, 0.55],
    drag: 0.8,
    size: [0.035 * k, 0.085 * k],
    aspect: [0.85, 1.35],
    sizeOver: (u: number) => 0.72 + 0.34 * Math.sin(Math.PI * u),
    alphaOver: (u: number) => clamp01(Math.sin(Math.PI * u)) * (0.58 + 0.42 * Math.cos(TAU * u * 1.5)),
    color: ['core', 'accent', 'primary'],
    glow: 0.9,
    flow: { strength: 0.22, scale: 0.8, scroll: 0.6, z: 0.12 },
  });

  fx.sound('wind', { volume: 0.2, pitch: 0.85 });
  fx.sound('shimmer', { at: 0.06, volume: 0.3, pitch: 0.8 });
}

export default defineEffect({
  id: 'cosmic.star-trails-through-vapor',
  title: 'Star trails through vapor',
  category: 'cosmic',
  use: 'Play over a night sky or cosmic backdrop where long-exposure star trails bend and ripple as drifting vapor crosses them.',
  find: {
    en: ['star trails warping through vapor', 'long exposure star trails in mist', 'warped starlight arcs in fog',
      'night sky star circles through haze', 'concentric star streaks bending in vapour'],
    zh: ['星轨穿过雾气', '星轨在雾中扭曲', '长曝光星轨', '星光轨迹透过云雾', '夜空中弯曲的星轨'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 3.8,
  extentMax: 5.6,
  kind: 'trail',
  objects: [],
  params: {
    count: { default: 6, min: 3, max: 9, about: 'How many star trails circle the pole.' },
    span: { default: 1.3, min: 0.6, max: 2.2, about: 'Angular length of each star trail arc, in radians.' },
    reach: { default: 3, min: 1.9, max: 3.9, about: 'Radius of the outermost star trail in effect units.' },
    width: { default: 0.17, min: 0.09, max: 0.3, about: 'Thickness of the star trail ribbons.' },
    warp: { default: 1, min: 0.3, max: 1.8, about: 'How strongly the drifting vapour bends the star trails.' },
    vapor: { default: 1, min: 0.55, max: 1.45, about: 'Size of the drifting vapour clouds.' },
    drift: { default: 1, min: 0.35, max: 1.7, about: 'How far the vapour clouds travel across the sky.' },
    sparkle: { default: 1, min: 0.35, max: 1.8, about: 'Density of twinkling star motes and wisps in the vapour.' },
  },
  variants: {
    deepNight: {
      about: 'Cold blue trails wheel a full turn through thin dark mist in a slow, long exposure.',
      colors: ['#8fd0ff', '#2c52b8', '#ffe9a8', '#f6fbff'],
      params: { count: 8, span: 1.75, width: 0.13, warp: 1.4, vapor: 0.8, drift: 0.7, sparkle: 1.2 },
      speed: 0.85,
    },
    emberVeil: {
      about: 'A few thick golden trails bend gently through a dense amber-rose vapour bank.',
      colors: ['#ff7a3d', '#8e2f2a', '#ffd166', '#fff3d6'],
      params: { count: 4, span: 0.85, width: 0.25, warp: 0.65, vapor: 1.35, drift: 0.85, sparkle: 0.7 },
      glow: 1.25,
    },
    loomingStorm: {
      about: 'Fast sea-green vapour sweeps across the dome and twists a full fan of trails hard.',
      colors: ['#7dffd8', '#1f6b6b', '#f7ff9e', '#ffffff'],
      params: { count: 7, span: 1.1, width: 0.18, warp: 1.7, vapor: 1.45, drift: 1.55, sparkle: 1.5 },
      speed: 1.3,
    },
    goldenCalm: {
      about: 'Slow wide golden trails swing through a thin bright mist for a warm, calm sky.',
      colors: ['#ffcf6b', '#a35b1e', '#fff1b8', '#ffffff'],
      params: { count: 5, span: 2, width: 0.22, warp: 0.5, vapor: 1.05, drift: 0.5, sparkle: 0.9 },
      speed: 0.7,
    },
  },
  build,
  reduced: build,
});
