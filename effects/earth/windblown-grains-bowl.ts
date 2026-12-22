import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

type Controls =
  | 'grainCount' | 'grainSize' | 'speed' | 'spread' | 'arc'
  | 'bowlSize' | 'heap' | 'dust' | 'swirl';

/** Whole seconds: 4 s is a whole number of drawings at 12 and 15 fps, and long enough to rest. */
const DURATION = 4;
/** Layer-time window in which the bowl and its shadow fold shut before the end. */
const SHUT_FROM = 0.83;
const SHUT_SPAN = 0.09;

const BOWL_SEGMENTS = 24;
/**
 * Radial profile [radius, height] of the bowl wall, walked from the outer bottom, up the outer wall, over the rim
 * and back down the inside to the inner bottom: a genuine hollow bowl in space, not a closed top.
 */
const BOWL_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [0.30, 0], [0.345, 0.02], [0.45, 0.10], [0.535, 0.21], [0.58, 0.30], [0.585, 0.36],
  [0.56, 0.378], [0.535, 0.35], [0.505, 0.29], [0.46, 0.20], [0.37, 0.105], [0.22, 0.065], [0, 0.055],
] as const;

/** Turned pedestal foot under the bowl: a short lathe solid with a closing top. */
const BOWL_FOOT = {
  kind: 'lathe' as const,
  segments: 20,
  profile: [
    [0.33, 0], [0.355, 0.014], [0.35, 0.045], [0.31, 0.062], [0, 0.07],
  ] as readonly (readonly [number, number])[],
};

/** Revolves BOWL_PROFILE into a thick-walled hollow shell with smooth normals and counterclockwise faces. */
function bowlShell() {
  const P = BOWL_PROFILE;
  const last = P.length - 1;
  const segN: [number, number][] = [];
  for (let j = 0; j < last; j += 1) {
    const [r0, z0] = P[j]!;
    const [r1, z1] = P[j + 1]!;
    const dz = z1 - z0;
    const dr = r1 - r0;
    const len = Math.hypot(dz, dr) || 1;
    segN.push([dz / len, -dr / len]);
  }
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const rings: number[][] = [];
  for (let j = 0; j <= last; j += 1) {
    const [r, z] = P[j]!;
    const a = segN[Math.max(0, j - 1)]!;
    const b = segN[Math.min(last - 1, j)]!;
    const nr0 = a[0] + b[0];
    const nz0 = a[1] + b[1];
    const nl = Math.hypot(nr0, nz0) || 1;
    const nr = nr0 / nl;
    const nz = nz0 / nl;
    const ring: number[] = [];
    for (let i = 0; i < BOWL_SEGMENTS; i += 1) {
      const th = (i / BOWL_SEGMENTS) * TAU;
      const c = Math.cos(th);
      const s = Math.sin(th);
      ring.push(positions.length / 3);
      positions.push(r * c, r * s, z);
      normals.push(nr * c, nr * s, nz);
    }
    rings.push(ring);
  }
  for (let j = 0; j < last; j += 1) {
    const r0 = P[j]![0];
    const r1 = P[j + 1]![0];
    const A = rings[j]!;
    const B = rings[j + 1]!;
    for (let i = 0; i < BOWL_SEGMENTS; i += 1) {
      const k = (i + 1) % BOWL_SEGMENTS;
      const ai = A[i]!;
      const ak = A[k]!;
      const bi = B[i]!;
      const bk = B[k]!;
      if (r0 === 0 && r1 > 0) indices.push(ai, bk, bi);
      else if (r1 === 0 && r0 > 0) indices.push(ai, ak, bi);
      else if (r0 > 0 && r1 > 0) indices.push(ai, ak, bk, ai, bk, bi);
    }
  }
  return { kind: 'custom' as const, positions, indices, normals };
}
const BOWL_SHELL = bowlShell();

/** Height of the bowl shell above the floor, as a share of the bowl size. */
const BODY_LIFT = 0.06;
/** Height of the rim above the floor, as a share of the bowl size. */
const RIM_H = 0.438;

/** Shared builder for the full and calm (reduced-motion) versions, so their parts, colours and sounds never drift. */
function compose(fx: Fx<Controls>, calm: boolean): void {
  const { grainCount, grainSize, speed, spread, arc, bowlSize, heap, dust, swirl } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const S = bowlSize * k;
  const pace = calm ? 0.72 : 1;
  const rimY = RIM_H * S;

  // The bowl and its floor shadow fold shut together, leaving no ghost in the flat themes.
  const shut = (u: number): number => 1 - ease.inOut(clamp01((u - SHUT_FROM) / SHUT_SPAN));

  // Where the gust picks the grains up off the floor: upwind, to the left of the bowl.
  const startX = -(1.05 + 0.35 * spread) * S;
  const startY = (0.20 + 0.09 * spread) * S;
  const boxW = 0.85 * spread * S;
  const boxH = 0.36 * spread * S;
  const boxD = 0.95 * spread * S;
  const streamSpeed = speed * pace * S;

  // 1. Floor contact marks only: the bowl's cast shadow and the swept scuff where the gust lifts grains.
  const shade: Role = fx.recoloured('floor') ? 'secondary' : 'dark';
  fx.shape(disc, {
    name: 'floor', space: 'ground', size: [(u: number) => 0.76 * S * shut(u), (u: number) => 0.54 * S * shut(u)], pos: [0, 0, 0],
    color: shade, color2: shade, alpha: 0.62, glow: 0,
    p: { radius: 0.86, hole: -0.12, bloom: 0.6 },
  });
  fx.shape(ring, {
    name: 'floor', space: 'ground', at: 0.06, dur: 1.5, pos: [startX, 0, 0],
    size: [0.62 * spread * S, 0.42 * spread * S],
    color: 'primary', color2: 'secondary', alpha: keys([0, 0], [0.1, 1], [0.55, 0.65], [1, 0]), glow: 0.12,
    p: { radius: (u: number) => 0.26 + 0.66 * ease.outCubic(u), width: (u: number) => 0.24 * (1 - 0.86 * u), bloom: 0.55 },
  });

  // 2. The solid bowl: a hollow bowl shell lifted on a turned pedestal foot, standing on the floor in space.
  fx.mesh({
    name: 'bowl', geometry: BOWL_FOOT, size: (u: number) => S * shut(u), pos: [0, 0, 0], variation: 0,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.12, fallback: 'none',
  });
  fx.mesh({
    name: 'bowl', geometry: BOWL_SHELL, size: (u: number) => S * shut(u), pos: [0, 0, BODY_LIFT * S], variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.58, emissive: 0.14, fallback: 'none',
  });

  // 3. Gust ribbons: two bands of moving air in space, sweeping from the pickup upwind and curling over the rim.
  const widthEnv = keys([0, 0], [0.08, 1], [0.55, 1], [0.86, 0.1], [1, 0]);
  const gustPath = (phase: number, scale: number, zSide: number) => (s: number, u: number): Vec3 => {
    const hump = (0.16 + 0.36 * arc) * S * scale;
    const base = 0.07 * S + (rimY - 0.07 * S) * s;
    const lift = hump * Math.pow(Math.sin(Math.PI * clamp01(s)), 1.1) * (0.95 + 0.05 * Math.sin(TAU * u + phase));
    const x = startX * (1 - s) + 0.02 * S * s + 0.04 * S * Math.sin(TAU * 1.25 * s + phase) * Math.sin(Math.PI * clamp01(s));
    const depth = (0.42 + 0.20 * spread) * S * scale;
    const z = depth * (
      zSide * 0.7 * Math.sin(Math.PI * clamp01(s)) * Math.cos(phase)
      + 0.28 * Math.sin(TAU * 1.35 * s + phase) * (0.8 + 0.2 * Math.sin(TAU * u + phase * 0.5))
    );
    return [x, base + lift, z];
  };
  const gustRibbon = (phase: number, scale: number, zSide: number, wScale: number): void => {
    fx.ribbon({
      name: 'gust', at: 0.05, dur: 1.75, segments: 28,
      path: gustPath(phase, scale, zSide),
      head: (u: number) => ease.outCubic(clamp01(u / 0.42)),
      tail: (u: number) => ease.inOut(clamp01((u - 0.26) / 0.52)),
      width: (u: number) => (0.085 + 0.065 * arc) * S * wScale * widthEnv(u),
      taper: (s: number) => Math.pow(Math.sin(Math.PI * clamp01(s)), 0.6),
      color: ['secondary', 'core', 'primary', 'accent'], alpha: 0.9, glow: 0.34,
    });
  };
  gustRibbon(0.3, 1, 1, 1);
  gustRibbon(2.6, 0.78, -1, 0.74);

  // 4. Windblown grains: a spatial stream lifted off the floor upwind, curling through depth and arcing into the bowl.
  fx.field({
    name: 'grains', sprite: 'shard', at: 0.05, emit: calm ? 0.85 : 0.95, life: calm ? [1.1, 1.45] : [0.95, 1.35],
    count: Math.max(8, Math.round(grainCount * fx.intensity * (calm ? 0.55 : 1))),
    from: { shape: 'box', w: boxW, h: boxH, at: [startX, startY] },
    from3d: { shape: 'box', at: [startX, startY, 0], w: boxW, h: boxH, d: boxD },
    dir: 0, spread: 0.8, tilt: 0.2,
    speed: [0.95 * streamSpeed, 1.9 * streamSpeed],
    orbit: [-1.55 * swirl * pace, -2.15 * swirl * pace],
    pull: { to: [0.01 * S, (RIM_H + 0.14 + 0.04 * heap) * S], over: keys([0, 0], [0.3, 0.03], [0.6, 0.46], [0.84, 0.9], [1, 0.97]) },
    gravity: 2.2, gravityZ: -0.15, drag: 1.0, dragZ: 1.0,
    flow: { strength: 0.2 * pace, scale: 0.55, scroll: 1.9, z: 0.11 * pace },
    size: [0.042 * S * grainSize, 0.074 * S * grainSize],
    aspect: [1.1, 1.7], rot: [0, TAU], spin: [-5, 5],
    sizeOver: keys([0, 0.6], [0.1, 1], [0.82, 0.92], [1, 0.35]),
    alphaOver: keys([0, 0], [0.08, 1], [0.78, 0.95], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.28,
  });

  // 5. Fine dust caught in the same gust, drifting high over the bowl in depth.
  fx.field({
    name: 'dust', sprite: 'mote', at: 0.02, emit: calm ? 0.9 : 1.05, life: calm ? [0.9, 1.2] : [0.8, 1.25],
    count: Math.max(6, Math.round(dust * fx.intensity * (calm ? 0.5 : 1))),
    from: { shape: 'box', w: 1.05 * spread * S, h: 0.48 * spread * S, at: [startX, startY + 0.12 * S] },
    from3d: { shape: 'box', at: [startX, startY + 0.12 * S, 0], w: 1.05 * spread * S, h: 0.48 * spread * S, d: 1.25 * spread * S },
    dir: 0, spread: 1.0, tilt: 0.28,
    speed: [0.65 * streamSpeed, 1.45 * streamSpeed],
    orbit: [-1.45 * swirl * pace, -1.05 * swirl * pace],
    pull: { to: [0, (0.52 + 0.04 * heap) * S], over: keys([0, 0], [0.42, 0.08], [0.8, 0.62], [1, 0.82]) },
    gravity: 0.45, drag: 1.35, dragZ: 1.3,
    flow: { strength: 0.32 * pace, scale: 0.6, scroll: 2.2, z: 0.16 * pace },
    size: [0.016 * S, 0.034 * S], aspect: [1, 1.6], rot: [0, TAU], spin: [-4, 4],
    sizeOver: keys([0, 0.4], [0.12, 1], [0.8, 0.8], [1, 0.2]),
    alphaOver: keys([0, 0], [0.1, 0.85], [0.75, 0.65], [1, 0]),
    color: ['core', 'primary', 'accent', 'secondary'], glow: 0.6,
  });

  // 6. Resting heap: two waves of settled grains fill the bowl and rest there, then shrink away before the end.
  const heapWave = (opts: {
    at: number; emit: number; life: [number, number]; center: Vec3; r: number; count: number; paint: readonly Role[];
  }): void => {
    const fadeIn = 0.16 / opts.life[0];
    const holdTo = Math.max(fadeIn + 0.03, (opts.life[0] - 0.45) / opts.life[0]);
    fx.sprites({
      name: 'grains', sprite: 'shard', at: opts.at, emit: opts.emit, life: opts.life,
      count: Math.max(6, Math.round(opts.count * fx.intensity * (calm ? 0.6 : 1))),
      from: { shape: 'disc', r: opts.r, at: [opts.center[0], opts.center[1]] },
      flight: { from3d: { shape: 'sphere', at: opts.center, r: opts.r } },
      size: [0.042 * S * grainSize, 0.074 * S * grainSize],
      aspect: [1.1, 1.6], rot: [0, TAU],
      sizeOver: keys([0, 0.35], [fadeIn, 1], [holdTo, 1], [1, 0]),
      alphaOver: keys([0, 0], [fadeIn, 1], [holdTo, 1], [1, 0]),
      color: opts.paint, glow: 0.2,
    });
  };
  heapWave({
    at: 0.65, emit: 0.8, life: [2.0, 2.15], center: [0, 0.29 * S, 0], r: 0.27 * S, count: 110,
    paint: ['primary', 'accent', 'core', 'secondary'],
  });
  heapWave({
    at: 1.15, emit: 0.65, life: [1.65, 1.8],
    center: [0, rimY + 0.05 * heap * S, -0.01 * S], r: (0.10 + 0.06 * heap) * S, count: 85,
    paint: ['core', 'accent', 'primary', 'secondary'],
  });

  // Sounds: the gust arrives upwind, then the first grains tuck into the bowl.
  fx.sound('wind', { at: 0.04, volume: calm ? 0.2 : 0.3, pitch: 0.92 });
  fx.sound('sweep', { at: 0.55, volume: calm ? 0.16 : 0.22, pitch: 1.05 });
}

export default defineEffect({
  id: 'earth.windblown-grains-bowl',
  title: 'Windblown grains settle in bowl',
  category: 'earth',
  use: 'Place on a bowl sitting on the ground downwind of loose grain when a gust should sweep the grains across the floor, lift them over the rim and let them settle into a resting heap inside.',
  find: {
    en: [
      'windblown grains resting in bowl',
      'grains blown into a bowl',
      'wind sweeps grain into bowl',
      'seeds settle in bowl',
      'grain gust bowl',
      'wind drift grains settle',
    ],
    zh: ['风吹谷粒落入碗中', '风扬谷粒静落碗内', '风卷谷粒入碗', '风送谷粒聚于碗'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: DURATION,
  extent: 1.5,
  extentMax: 2.65,
  center: [-0.58, 0.45],
  kind: 'grains',
  objects: ['bowl'],
  params: {
    grainCount: { default: 260, min: 90, max: 420, about: 'How many windblown grains stream toward the bowl.' },
    grainSize: { default: 1, min: 0.65, max: 1.4, about: 'Size of each grain relative to the bowl; larger grains read as coarse seeds.' },
    speed: { default: 1, min: 0.6, max: 1.5, about: 'Strength of the gust pushing the grains in.' },
    spread: { default: 1, min: 0.65, max: 1.45, about: 'Width and depth of the windblown stream across the floor.' },
    arc: { default: 1, min: 0.55, max: 1.4, about: 'Height of the gust arc lifting the grains over the rim.' },
    bowlSize: { default: 1, min: 0.8, max: 1.3, about: 'Size of the bowl and the resting heap inside it.' },
    heap: { default: 1, min: 0.5, max: 1.35, about: 'How high the settled grains pile above the rim.' },
    dust: { default: 140, min: 50, max: 240, about: 'Number of fine dust motes carried in the gust.' },
    swirl: { default: 1, min: 0.5, max: 1.5, about: 'How tightly the grains curl round into the bowl.' },
  },
  variants: {
    gale: {
      about: 'A hard fast gust drives a dense stream of golden grains high over the rim in a wide sweep.',
      colors: ['#e8b34a', '#8a521d', '#fff0b0', '#ffe08a'],
      params: { grainCount: 400, speed: 1.45, spread: 1.35, arc: 1.35, dust: 200, swirl: 1.35 },
    },
    breeze: {
      about: 'A slow light breeze carries only a few small pale grains gently into a small bowl.',
      colors: ['#cfd8ff', '#5b6c9e', '#ffffff', '#e6ecff'],
      params: { grainCount: 110, grainSize: 0.8, speed: 0.65, spread: 0.75, arc: 0.6, bowlSize: 0.85, heap: 0.7, dust: 60, swirl: 0.6 },
    },
    fullBowl: {
      about: 'A broad terracotta bowl fills quickly with coarse grains and a tall heap at its centre.',
      colors: ['#d9864a', '#7b3d1c', '#ffd0a0', '#ffe8cf'],
      params: { grainCount: 330, grainSize: 1.3, speed: 0.85, arc: 0.75, bowlSize: 1.28, heap: 1.32, dust: 100 },
    },
    fineSands: {
      about: 'Fine pale sand streams in thick dust and settles into a low wide mound.',
      colors: ['#f0e0a8', '#9c7a3c', '#fffbe0', '#fff3c4'],
      params: { grainCount: 420, grainSize: 0.68, spread: 1.2, swirl: 1.25, heap: 0.8, bowlSize: 1.05, dust: 240 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
