import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { mudClod, slidePool } from '../../shapes/mud-hill-slide.ts';

type Param = 'run' | 'height' | 'flow' | 'width' | 'clods' | 'spray' | 'pool' | 'wet';

const D = 3;
const START = 0.05;
const HILL_DEPTH = 1.8;
const SLAB_LEN = 0.72;
const SLAB_LIFT = 0.015;

/** Side profile of the hill: a toe on the right, the straight wet slope up to the crest, its rounded top and back. */
function hillOutline(run: number, height: number): Vec2[] {
  const pts: Vec2[] = [[0.2, 0]];
  const steps = 5;
  for (let i = 1; i <= steps; i++) {
    const s = i / steps;
    pts.push([-run * s, height * s]);
  }
  pts.push([-run - 0.12, height * 0.995]);
  pts.push([-run - 0.27, height * 0.95]);
  pts.push([-run - 0.43, height * 0.81]);
  pts.push([-run - 0.56, height * 0.56]);
  pts.push([-run - 0.65, height * 0.26]);
  pts.push([-run - 0.69, 0]);
  return pts;
}

/**
 * Tongue profile of the slid mud slab in slope-plane units (length 1): x runs downhill along the slope from its
 * tail to its fat lobed nose, z bulges out of the slope. `ratio` is the thickness over the unit length.
 */
function slabOutline(ratio: number): Vec2[] {
  const pts: Vec2[] = [[-0.42, 0], [0.53, 0]];
  const n = 28;
  for (let i = n; i >= 0; i--) {
    const t = i / n;
    const d = -0.42 + 0.95 * t;
    const body = Math.pow(Math.sin(Math.PI * t), 0.58);
    const head = 0.42 * Math.exp(-(((t - 0.68) / 0.2) ** 2));
    const hump = 0.12 * Math.exp(-(((t - 0.4) / 0.14) ** 2));
    const fold = 0.06 * Math.sin(13 * t + 0.5) * body;
    const h = ratio * (0.55 + 0.45 * body + head + hump + fold);
    pts.push([d, Math.max(0.012, h)]);
  }
  return pts;
}

/** Shared builder for the full play and the calm reduced-motion version. */
function slide(fx: Fx<Param>, calm: boolean): void {
  const { run, height, flow, width, clods: clodN, spray: sprayN, pool: poolN, wet } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const pace = flow * (calm ? 0.82 : 1);
  const fling = calm ? 0.4 : 1;
  const slopeLen = Math.hypot(run, height);
  const phi = Math.atan2(height, run);
  const sinP = height / slopeLen;
  const cosP = run / slopeLen;
  const tHit = 0.78 + 0.74 / pace;
  const dur = D - START;
  const uHit = clamp01((tHit - START) / dur);
  const poolR = 1.12 * poolN * k;
  const poolX = 0.48 * k;
  const poolY = -0.38 * k;
  const turn = fx.rand.angle();
  const clodTurn = fx.rand.angle();

  // The slid mud tongue grows as it runs down the slope and reaches the foot at tHit.
  const spreadCurve = keys([0, 0.64], [uHit * 0.62, 0.93], [uHit, 1.04], [Math.min(0.98, uHit + 0.08), 1], [1, 1]);
  const s0 = 1 - 0.42 * SLAB_LEN * 0.64;
  const s1 = 0.53 * SLAB_LEN * 1.04;
  const slideS = (u: number): number => s0 + (s1 - s0) * Math.pow(clamp01(u / Math.max(0.02, uHit)), 1.32);
  /** A point of the slope surface at fraction `s` from the foot to the crest, lifted along the slope normal. */
  const onSlope = (s: number, lift: number): Vec3 => [-run * s + lift * sinP, 0, height * s + lift * cosP];

  // 1. The hill itself (the object the mud runs down): a solid extruded side profile with real depth.
  const hillErode = (u: number): number => ease.inOut(clamp01((u - 0.8) / 0.16));
  fx.mesh({
    name: 'hill', geometry: { kind: 'extrude', outline: hillOutline(run, height), depth: HILL_DEPTH, bevel: 0.05 },
    size: k, rot: 0, tilt: 0, variation: 0, speed: 0, lift: 0, gravity: 0, spin: 0, drag: 0,
    erode: hillErode, color: 'accent', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.03,
    fallback: 'none',
  });

  // 2. The sliding mud sheet: a thick wet slab lying on the slope, sliding crest to foot, then dissolving into the pool.
  const ratio = 0.13 + 0.13 * width;
  const slabLen = SLAB_LEN * slopeLen * k;
  const eStart = Math.min(0.92, uHit + 0.1);
  const eEnd = Math.min(1, eStart + 0.36 / dur);
  const slabErode = (u: number): number => ease.inOut(clamp01((u - eStart) / Math.max(0.02, eEnd - eStart)));
  fx.mesh({
    name: 'mud', geometry: { kind: 'extrude', outline: slabOutline(ratio), depth: 0.45 * width, bevel: 0.035 },
    at: START, dur,
    pos: (u: number): Vec3 => onSlope(slideS(u), SLAB_LIFT),
    tilt: phi, rot: 0, variation: 0, speed: 0, lift: 0, gravity: 0, spin: 0, drag: 0,
    size: (u: number): number => slabLen * spreadCurve(u),
    erode: slabErode, color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.95, emissive: 0.12,
    fallback: 'none',
  });

  // 3. A smaller lead lobe breaks away and runs a little ahead of the main sheet, reaching the foot first.
  const atLead = 0.14;
  const durLead = Math.max(0.4, tHit + 0.1 - atLead);
  const uLHit = clamp01((tHit - 0.08 - atLead) / durLead);
  const leadS = (u: number): number => 0.78 + (0.24 - 0.78) * Math.pow(clamp01(u / Math.max(0.02, uLHit)), 1.25);
  const leadGrow = keys([0, 0.7], [uLHit * 0.6, 0.95], [uLHit, 1.06], [Math.min(0.98, uLHit + 0.08), 1], [1, 1]);
  const eLStart = Math.min(0.92, uLHit + 0.02);
  const eLEnd = Math.min(1, eLStart + 0.3 / durLead);
  const leadErode = (u: number): number => ease.inOut(clamp01((u - eLStart) / Math.max(0.02, eLEnd - eLStart)));
  fx.mesh({
    name: 'mud', geometry: { kind: 'extrude', outline: slabOutline(ratio * 0.92), depth: 0.36 * width, bevel: 0.03 },
    at: atLead, dur: durLead,
    pos: (u: number): Vec3 => onSlope(leadS(u), SLAB_LIFT * 1.6),
    tilt: phi, rot: 0, variation: 0, speed: 0, lift: 0, gravity: 0, spin: 0, drag: 0,
    size: (u: number): number => slabLen * 0.58 * leadGrow(u),
    erode: leadErode, color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.95, emissive: 0.12,
    fallback: 'none',
  });

  // 4. The wet mud apron that spreads on the ground as the slide pours out at the foot, in front of the hill.
  const atPool = Math.max(0.02, tHit - 0.16);
  const durPool = D - atPool;
  const uSpread = clamp01((tHit + 0.32 - atPool) / durPool);
  const grow = (u: number): number => 0.34 + 0.66 * ease.outCubic(clamp01(u / Math.max(0.08, uSpread)));
  const recede = (u: number): number => ease.inOut(clamp01((u - 0.8) / 0.17));
  fx.shape(slidePool, {
    name: 'pool', space: 'ground', at: atPool, dur: durPool,
    pos: [poolX, poolY],
    size: [(u: number): number => poolR * grow(u), (u: number): number => poolR * 0.72 * grow(u)],
    color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.22,
    alpha: keys([0, 1], [0.86, 1], [0.95, 0], [1, 0]),
    p: { recede, phase: (u: number) => 5.2 * u * pace, wet, turn },
  });

  // 5. The wet ripple ring on the ground spreading outward around the mud apron as the slide lands.
  const atRing = Math.max(0.02, tHit - 0.03);
  fx.shape(ring, {
    name: 'splash', space: 'ground', at: atRing, dur: 0.55,
    pos: [poolX, poolY], size: [poolR * 1.05, poolR * 0.77],
    color: 'accent', color2: 'core',
    alpha: keys([0, 0], [0.07, 0.88], [0.6, 0.8], [0.95, 0], [1, 0]),
    glow: 0.65,
    p: { radius: ramp(0.12, 0.9, ease.outCubic), width: ramp(0.16, 0.04, ease.outCubic) },
  });

  // 6. Heavy mud clods breaking loose at the nose of the slide and tumbling down ahead of the mud.
  const clodBase = (0.095 + 0.035 * width) * k;
  const atRide = 0.12;
  const durRide = Math.max(0.35, tHit - 0.04 - atRide);
  const noseS = (u: number): number => {
    const slabU = clamp01((u * durRide + atRide - START) / dur);
    return slideS(slabU) - 0.55 * SLAB_LEN * spreadCurve(slabU);
  };
  const rideFade = keys([0, 0.4], [0.1, 1], [0.85, 1], [0.97, 0], [1, 0]);
  fx.mesh({
    name: 'clods', geometry: 'chunks', count: Math.max(1, Math.round(clodN * 0.3 * fx.intensity)),
    at: atRide, dur: durRide,
    pos: (u: number): Vec3 => onSlope(noseS(u), 0.07 * k),
    radius: (u: number): number => 0.16 * k * (0.4 + 0.6 * u),
    speed: 0.3 * k, lift: 0.14 * k, gravity: 0, drag: 0.3, spin: 9, variation: 1,
    size: (u: number): number => clodBase * 0.85 * rideFade(u),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.06,
    fallback: {
      shape: mudClod,
      spec: {
        name: 'clods', at: atRide, dur: durRide,
        pos: (u: number): Vec2 => {
          const s = noseS(u);
          return [-run * s, (height * s) * 0.866];
        },
        size: (u: number): number => clodBase * 2.2 * rideFade(u),
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
        p: { turn: clodTurn + 1.1, wet },
      },
    },
  });

  // 7. Clods kicked up out of the foot when the slide arrives, arcing out and landing on the apron.
  const atClods = Math.max(0.02, tHit - 0.06);
  const durClods = D - atClods;
  // Shrink a clod away as it comes back down (by 0.78 s), so none falls through the ground on flat hosts.
  const clodSize = (t: number): number => {
    if (t <= 0) return 0;
    if (t < 0.07) return 0.4 + 0.6 * (t / 0.07);
    if (t < 0.36) return 1;
    return Math.max(0, 1 - (t - 0.36) / 0.42);
  };
  fx.mesh({
    name: 'clods', geometry: 'chunks', count: Math.max(1, Math.round(clodN * (calm ? 0.5 : 1) * fx.intensity)),
    at: atClods, dur: durClods, pos: [0.12 * k, 0.02 * k, 0.11 * k], radius: 0.24 * k,
    speed: 1.25 * k * fling, lift: 2.2 * k * fling, gravity: 7.5, drag: 0.35, spin: 8.5, variation: 0.5,
    size: (u: number): number => clodBase * 1.08 * clodSize(u * durClods),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.06,
    fallback: {
      shape: mudClod,
      spec: {
        name: 'clods', at: atClods, dur: durClods, pos: [0.36 * k, 0.24 * k],
        size: (u: number): number => clodBase * 2.8 * clodSize(u * durClods),
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
        p: { turn: clodTurn, wet },
      },
    },
  });

  // 8. Mud droplets flung up in a 3D spray where the slide lands, arcing out and falling.
  const atSpray = Math.max(0.02, tHit - 0.05);
  fx.field({
    name: 'spray', sprite: 'mote', at: atSpray, emit: 0.12,
    count: Math.max(1, Math.round(sprayN * (calm ? 0.55 : 1) * fx.intensity)),
    from3d: { shape: 'sphere', r: 0.18 * k, at: [0.1 * k, 0.12 * k, 0.06 * k] },
    dir: Math.PI / 2, spread: 1.9, tilt: 0.5,
    speed: [1.25 * k * fling, 2.8 * k * fling], gravity: 7.2, drag: 0.5,
    life: [0.28, 0.62], size: [0.055 * k, 0.115 * k], aspect: [1, 1.6],
    sizeOver: keys([0, 0.45], [0.14, 1], [0.62, 0.86], [1, 0]),
    alphaOver: keys([0, 0.92], [0.12, 1], [0.62, 0.95], [0.94, 0], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.14,
  });

  // 9. Wet glints twinkling on the fresh mud apron as the sheen catches the light.
  const atGlint = Math.max(0.02, tHit - 0.06);
  const glintEmit = Math.max(0.05, Math.min(0.55, D - 0.1 - atGlint - 0.62));
  fx.sprites({
    name: 'glints', sprite: 'mote', space: 'ground',
    at: atGlint, emit: glintEmit,
    count: Math.max(1, Math.round(20 * wet * fx.intensity)),
    from: { shape: 'box', w: poolR * 0.95, h: poolR * 0.75, at: [poolX, poolY] },
    speed: [0.02, 0.2], drag: 2, life: [0.28, 0.62],
    size: [0.028 * k, 0.055 * k], aspect: [1, 1.6], rot: [0, TAU],
    sizeOver: keys([0, 0.28], [0.16, 1], [0.5, 0.45], [0.74, 0.95], [1, 0]),
    alphaOver: keys([0, 0], [0.16, 1], [0.46, 0.25], [0.7, 0.95], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.85,
    depthOffset: (p) => (p.r[3] - 0.5) * 0.24 * k + 0.05 * k,
  });

  fx.signal('arrive', tHit);
  fx.feel({ at: tHit, shake: 0.16, hitstop: 12 });
  fx.sound('whoosh', { at: 0.04, volume: 0.38, pitch: 0.6 });
  fx.sound('heavy', { at: tHit - 0.02, volume: 0.5, pitch: 0.56 });
  fx.sound('splash', { at: tHit, volume: 0.7, pitch: 0.6 });
  fx.sound('bubble', { at: tHit + 0.16, volume: 0.34, pitch: 0.5 });
  fx.sound('drip', { at: tHit + 0.55, volume: 0.3, pitch: 0.7 });
}

export default defineEffect({
  id: 'earth.wet-mud-hill-slide',
  title: 'Wet mud sliding down hill',
  category: 'earth',
  use: 'Place at the foot of a hillside when rain-soaked earth slumps and slides, sending wet mud and clods down the slope onto the ground.',
  find: {
    en: ['wet mud sliding down hill', 'mudslide down a slope', 'mud slip on hillside', 'rain-soaked mud slump', 'clods rolling down hill'],
    zh: ['湿泥滑下山坡', '山坡泥流', '泥石流滑坡', '湿泥滑坡', '泥浆顺坡而下'],
  },
  events: ['land.heavy', 'water.splash'],
  timing: 'once',
  duration: D,
  extent: 2.05,
  extentMax: 2.45,
  center: [-0.3, 0.22],
  kind: 'liquid',
  objects: ['hill'],
  elemental: true,
  params: {
    run: { default: 1.5, min: 1.05, max: 2, about: 'Horizontal reach of the hillside from crest to foot.' },
    height: { default: 1.25, min: 0.85, max: 1.7, about: 'Height of the hill crest above its foot.' },
    flow: { default: 1, min: 0.65, max: 1.45, about: 'How fast the wet mud slides down the slope.' },
    width: { default: 0.95, min: 0.6, max: 1.3, about: 'How thick and wide across the hill the sliding mud lies.' },
    clods: { default: 12, min: 4, max: 24, about: 'Number of wet mud clods breaking loose and tumbling down.' },
    spray: { default: 44, min: 12, max: 88, about: 'Number of mud droplets flung up as the slide lands.' },
    pool: { default: 1, min: 0.7, max: 1.35, about: 'How far the wet mud apron spreads at the foot of the hill.' },
    wet: { default: 0.75, min: 0.25, max: 1, about: 'Wet gloss on the fresh mud and how many glints twinkle.' },
  },
  variants: {
    clay: {
      about: 'Thick red clay slumps slowly down the hill with heavy clods and little spray.',
      colors: ['#a8492a', '#5c2617', '#8a6a4c', '#ffd9ae'], speed: 0.9,
      params: { run: 1.45, height: 1.3, flow: 0.82, width: 1.16, clods: 20, spray: 26, pool: 1.12, wet: 0.58 },
    },
    trickle: {
      about: 'A thin shallow trickle of runny mud slips quickly down the slope with hardly any clods.',
      params: { run: 1.32, height: 1.02, width: 0.64, flow: 1.35, clods: 4, spray: 18, pool: 0.74, wet: 0.9 },
    },
    mudslide: {
      about: 'A huge fast surge of wet mud tears down the whole hillside, throwing heavy clods and a wide apron.',
      colors: ['#8b6a45', '#4a3320', '#6b5a43', '#fff1cf'], speed: 1.05,
      params: { run: 1.92, height: 1.62, width: 1.24, flow: 1.28, clods: 23, spray: 82, pool: 1.3, wet: 0.85 },
    },
    silt: {
      about: 'Pale grey rain-washed silt streams down the slope as a glossy shallow sheet.',
      colors: ['#8a9498', '#454e52', '#a7b3b7', '#f2f8fa'],
      params: { run: 1.62, height: 1.18, width: 1.06, flow: 1.15, clods: 8, spray: 68, pool: 1.22, wet: 1 },
    },
  },
  build(fx) { slide(fx, false); },
  reduced(fx) { slide(fx, true); },
});
