import { defineEffect, keys, materialPaint, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { coalBed, coalBedGeometry } from '../../shapes/coals-under-pot.ts';

type P = 'bed' | 'coal' | 'potSize' | 'beats' | 'flare' | 'rattle' | 'embers' | 'steam';

// One pulse loop in seconds: a whole number of drawings in the stepped themes (45 at 15 a second, 36 at 12),
// and a multiple of every particle layer's longest life (0.75 s for embers, 1.5 s for steam), so the loop closes.
const PERIOD = 3;
const UP = Math.PI / 2;
// Fraction of each beat where the coals flare brightest; the spark pop fires then too.
const PEAK = 0.12;

/** Turned cauldron profile (radius, height), bottom to top: flat base, rounded belly, narrow neck and flared rim. */
const potProfile: readonly Vec2[] = [
  [0, 0], [0.24, 0], [0.31, 0.03], [0.43, 0.09], [0.55, 0.24], [0.60, 0.44],
  [0.585, 0.60], [0.53, 0.70], [0.46, 0.76], [0.50, 0.79], [0.52, 0.83], [0.48, 0.86], [0, 0.86],
];

/** Domed lid with a turned knob (radius, height), bottom to top. */
const lidProfile: readonly Vec2[] = [
  [0, 0], [0.50, 0], [0.49, 0.035], [0.44, 0.075], [0.35, 0.13], [0.24, 0.175],
  [0.14, 0.21], [0.095, 0.235], [0.10, 0.27], [0.13, 0.30], [0.12, 0.345], [0.06, 0.38], [0, 0.385],
];

/** Ear handle cut from an open C outline (right, up), rooted inside the pot wall and sticking outward. */
const earOutline: readonly Vec2[] = [
  [-0.02, 0.155], [0.10, 0.17], [0.22, 0.12], [0.25, 0.02], [0.23, -0.10], [0.14, -0.17], [-0.02, -0.145],
  [0.02, -0.075], [0.09, -0.07], [0.14, -0.03], [0.15, 0.03], [0.13, 0.075], [0.07, 0.09], [0.02, 0.08],
];

/** Shared builder; `calm` is the reduced-motion play: a steady bed and a lid that rests. */
function cook(fx: Fx<P>, calm: boolean): void {
  const { bed, coal, potSize, beats, flare, rattle, embers, steam } = fx.p as Record<P, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const motion = calm ? 0 : 1;
  const cycles = Math.max(1, Math.round(beats));

  // One heartbeat of the coals: a quick flare that peaks early in the beat and cools slowly back.
  const beat = (x: number): number => {
    const t = x - Math.floor(x);
    if (t < PEAK) {
      const a = t / PEAK;
      return a * a * (3 - 2 * a);
    }
    const d = (t - PEAK) / (1 - PEAK);
    return (1 - d) * (1 - d);
  };
  const breath = (u: number): number => beat(u * cycles);
  const heat = (u: number): number => (calm ? 0.62 : 0.18 + flare * (0.22 + 0.68 * breath(u)));
  const hop = (u: number): number => motion * breath(u) ** 1.5;
  const rock = (u: number): number => motion * hop(u) * Math.sin(TAU * 2 * cycles * u + 0.7);

  const bedR = bed * k;
  const coalR = coal * k;
  const P = potSize * k;
  const baseY = (0.15 + 0.02 * (potSize - 1)) * k;
  const handleY = baseY + 0.5 * P;
  const potWall = 0.56 * P;
  const lidY = baseY + 0.862 * P;
  const airy = flat ? 1 / Math.sqrt(fx.look.chunk) : 1;
  const shut = keys([0, 1], [0.68, 1], [0.95, 0], [1, 0]);
  const fader = keys([0, 1], [0.62, 1], [1, 0]);

  // ---- 1. Floor contact: the warm pool the coals throw on the ground, pulsing with each breath, and the pot's shadow.
  const poolR = bedR * 1.38;
  const coreR = bedR * 0.74;
  fx.shape(soft ? glow : disc, {
    name: 'coalGlow', space: 'ground', pos: [0, 0, 0.006 * k],
    size: [(u: number) => poolR * (0.78 + 0.3 * heat(u)), (u: number) => poolR * (0.78 + 0.3 * heat(u))],
    color: 'secondary', color2: 'primary',
    alpha: flat ? 1 : (u: number) => 0.2 + 0.52 * heat(u),
    glow: soft ? 0.76 : 0,
    p: soft ? { radius: 1, power: 1.6 } : { radius: 0.88, hole: -0.1, bloom: 0 },
    close: { size: shut, alpha: flat ? 1 : fader },
  });
  fx.shape(soft ? glow : disc, {
    name: 'coalGlow', space: 'ground', pos: [0, 0, 0.01 * k],
    size: [(u: number) => coreR * (0.66 + 0.46 * heat(u)), (u: number) => coreR * (0.66 + 0.46 * heat(u))],
    color: 'accent', color2: 'core',
    alpha: flat ? 1 : (u: number) => 0.26 + 0.56 * heat(u),
    glow: soft ? 0.88 : 0,
    p: soft ? { radius: 1, power: 1.4 } : { radius: 0.86, hole: -0.1, bloom: 0 },
    close: { size: shut, alpha: flat ? 1 : fader },
  });
  fx.shape(disc, {
    name: 'pot', space: 'ground', pos: [0, 0, 0.016 * k],
    size: [0.72 * P, 0.72 * P],
    color: 'dark', color2: 'dark', glow: 0, alpha: flat ? 1 : 0.5,
    p: { radius: 0.86, hole: -0.1, bloom: soft ? 1 : 0 },
    close: { size: shut, alpha: flat ? 1 : fader },
  });

  // ---- 2. Coal bed: a baked solid of glowing lumps ringing the pot and heaped under its base, with its 2D drawing.
  fx.mesh({
    name: 'coals', geometry: coalBedGeometry(bedR, coalR), size: 1, pos: [0, 0, 0],
    variation: 0, speed: 0, lift: 0, gravity: 0, spin: 0,
    color: 'primary', color2: 'accent', color3: 'core', rim: 0.56, emissive: 0.55,
    close: { size: shut },
    fallback: {
      shape: coalBed,
      spec: {
        name: 'coals', space: 'ground', pos: [0, 0, 0.03 * k], size: [bedR * 1.3, bedR * 0.96],
        color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.35 : 0,
        p: { pulse: (u: number) => heat(u) },
        close: { size: shut },
      },
    },
  });
  // A pulsing hot core over the coals in soft styles: the glow breathes through the gaps between the lumps.
  if (soft) {
    fx.shape(glow, {
      name: 'coalGlow', space: 'ground', pos: [0, 0, 0.13 * k],
      size: [(u: number) => coreR * (0.7 + 0.42 * heat(u)), (u: number) => coreR * (0.7 + 0.42 * heat(u))],
      color: 'accent', color2: 'core',
      alpha: (u: number) => 0.12 + 0.5 * heat(u),
      glow: 0.85,
      p: { radius: 1, power: 1.5 },
      close: { size: shut, alpha: fader },
    });
  }

  // ---- 3. The pot: a turned cauldron standing over the coals, two ear handles and a lid that jumps with each pulse.
  fx.mesh({
    name: 'pot', geometry: { kind: 'lathe', profile: potProfile, segments: 18 },
    pos: [0, 0, baseY], size: P,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.05,
    close: { size: shut },
    fallback: 'none',
  });
  fx.mesh({
    name: 'pot', geometry: { kind: 'extrude', outline: earOutline, depth: 0.15, bevel: 0.02 },
    pos: [0, 0, handleY], size: P, count: 2, radius: potWall, variation: 0,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.46, emissive: 0.05,
    close: { size: shut },
    fallback: 'none',
  });
  fx.mesh({
    name: 'pot', geometry: { kind: 'lathe', profile: lidProfile, segments: 18 },
    pos: (u: number) => [0.024 * k * rock(u), 0, lidY + rattle * hop(u) * k],
    tilt: (u: number) => 0.9 * rattle * rock(u),
    size: P,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.52, emissive: 0.05,
    close: { size: shut },
    fallback: 'none',
  });

  // ---- 4. Embers: a rising stream off the coals through the depth of the heap, and a spark pop on each pulse.
  fx.field({
    name: 'embers', sprite: 'spark', rate: embers * 24 * k, life: [0.45, 0.75],
    from: { shape: 'box', w: bedR * 1.5, h: 0.12 * k, at: [0, 0.16 * k] },
    from3d: { shape: 'box', w: bedR * 1.5, h: 0.12 * k, d: bedR * 1.5, at: [0, 0.16 * k, 0] },
    dir: UP, spread: 0.7, speed: [0.18 * k, 0.55 * k], drag: 0.6,
    gravity: -(0.3 + 0.15 * flare) * k, gravityZ: 0,
    size: [0.028 * k, 0.062 * k], aspect: [1.05, 1.9],
    sizeOver: keys([0, 0.1], [0.16, 1], [0.62, 0.72], [1, 0]),
    alphaOver: keys([0, 0.06], [0.12, 1], [0.6, 0.8], [1, 0]),
    color: materialPaint('embers'), glow: soft ? 0.85 : 0.25,
    flow: { strength: 0.12 * k, scale: 0.6 * k, scroll: 0.5, z: 0.08 * k },
    close: { size: shut },
  });
  fx.sprites({
    name: 'embers', sprite: 'spark', sheet: 'ember', dur: PERIOD / cycles, at: PEAK * PERIOD / cycles, loop: true,
    count: Math.max(2, Math.round((0.35 + embers) * 8 * fx.intensity)), emit: 0.08,
    life: [0.3, 0.5],
    from: { shape: 'disc', r: bedR * 0.62, at: [0, 0.2 * k] },
    dir: UP, spread: 0.85, speed: [0.75 * k, 1.65 * k], drag: 1.3,
    gravity: -(0.3 + 0.1 * flare) * k,
    size: [0.032 * k, 0.06 * k], aspect: [1.15, 2.2], rot: 'velocity',
    depthOffset: (p) => (p.r[3] - 0.5) * 0.7 * k,
    sizeOver: keys([0, 0.12], [0.18, 1], [0.65, 0.75], [1, 0]),
    alphaOver: keys([0, 0.08], [0.12, 1], [0.62, 0.8], [1, 0]),
    color: materialPaint('embers'), glow: soft ? 0.85 : 0.22,
    close: { size: shut },
  });

  // ---- 5. Steam: warm puffs slipping out around the lid rim and climbing through the space above the pot.
  fx.sprites({
    name: 'steam', sprite: 'puff', sheet: 'steam', rate: steam * 8 * k, life: [0.75, 1.5],
    from: { shape: 'ring', r: 0.44 * P, at: [0, lidY + 0.06 * P] },
    flight: { from3d: { shape: 'sphere', at: [0, lidY + 0.06 * P, 0], r: 0.44 * P }, tilt: 0.18, dragZ: 1.4, flowZ: 0.12 * k },
    dir: UP, spread: 0.65, speed: [0.42 * k, 0.88 * k], drag: 2.2,
    gravity: -(0.22 + 0.1 * steam) * k,
    size: flat ? [0.09 * k * airy, 0.16 * k * airy] : [0.16 * k, 0.3 * k],
    aspect: flat ? [1.2, 1.8] : [1.05, 1.55],
    rot: flat ? 0 : [-0.2, 0.2], spin: flat ? 0 : [-0.35, 0.35],
    sizeOver: keys([0, 0.16], [0.22, 1], [0.62, 1.25], [0.9, 1.15], [1, 0.9]),
    alpha: flat ? 1 : 0.6,
    alphaOver: flat ? keys([0, 0.15], [0.16, 1], [0.68, 0.85], [0.9, 0.3], [1, 0])
      : keys([0, 0.1], [0.16, 1], [0.66, 0.72], [0.94, 0], [1, 0]),
    color: materialPaint('steam'), glow: soft ? 0.16 : 0,
    close: { size: shut },
  });
  fx.light({
    name: 'coalGlow', color: 'primary',
    intensity: (u: number) => (0.6 + 0.9 * heat(u)) * k * (calm ? 0.85 : 1),
    radius: bedR * 2.2, pos: [0, 0.35 * k, 0.2 * k],
  });

  fx.sound('fire', { loop: true, volume: 0.16, pitch: 0.8 });
  fx.sound('hiss', { loop: true, volume: 0.05, pitch: 1.08 });
}

export default defineEffect({
  id: 'fire.coals-under-pot',
  title: 'Coals under pot',
  category: 'fire',
  use: 'Place under a cooking pot on a hearth or campfire: glowing coals breathe and pulse, the lid jumps with each flare and embers and steam rise around it.',
  find: {
    en: ['glowing coals under pot pulsing', 'pulsing coals under a cooking pot', 'pot lid rattling on glowing embers', 'simmering pot over coals', 'hearth coals under cauldron'],
    zh: ['锅下炭火明灭', '锅底发光炭火跳动', '锅盖被炭火顶得轻响', '炭火上炖锅', '炉火余烬忽明忽暗'],
  },
  events: ['fire.burn'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.6,
  extent: 1.85,
  extentMax: 2.4,
  center: [0, 0.35],
  elemental: true,
  kind: 'glow',
  objects: ['pot'],
  params: {
    bed: { default: 0.95, min: 0.66, max: 1.26, about: 'Radius of the coal bed spread around the pot.' },
    coal: { default: 0.165, min: 0.11, max: 0.23, about: 'Size of each glowing coal lump.' },
    potSize: { default: 1.06, min: 0.84, max: 1.28, about: 'Overall size of the pot and its lid.' },
    beats: { default: 3, min: 1, max: 4, about: 'Pulses per loop, rounded to whole breaths.' },
    flare: { default: 0.9, min: 0.35, max: 1.15, about: 'Strength of the glow swell on each pulse.' },
    rattle: { default: 0.075, min: 0.025, max: 0.14, about: 'How high the lid jumps and rocks on each pulse.' },
    embers: { default: 0.85, min: 0.3, max: 1.5, about: 'Amount of rising embers and spark pops.' },
    steam: { default: 0.8, min: 0.25, max: 1.4, about: 'Amount of steam puffing out around the lid.' },
  },
  variants: {
    simmer: {
      about: 'A lazy low simmer: one slow soft breath and a dozing lid under thin wisps of steam.',
      params: { beats: 1, flare: 0.45, rattle: 0.028, embers: 0.45, steam: 0.55 },
      speed: 0.8,
    },
    rollingBoil: {
      about: 'A hard rolling boil: rapid heavy pulses, the lid clattering and thick steam pouring off.',
      params: { beats: 4, flare: 1.1, rattle: 0.135, embers: 1.4, steam: 1.35, potSize: 1.12 },
      colors: ['#ff7a16', '#b32408', '#ffd45a'],
      speed: 1.15,
    },
    spiritBlue: {
      about: 'Cold blue coals pulse under a steel-blue pot with pale frost-blue steam.',
      params: { beats: 3, flare: 0.85, rattle: 0.06, steam: 1, potSize: 1, bed: 1.08 },
      colors: ['#39d9f0', '#2b3fb8', '#c9fbff'],
    },
    emberBed: {
      about: 'A wide low bed of cooling embers with sparse sparks and hardly any steam under a small pot.',
      params: { bed: 1.2, coal: 0.2, potSize: 0.9, beats: 2, flare: 0.55, rattle: 0.04, embers: 0.6, steam: 0.3 },
      colors: ['#e2562a', '#7d2320', '#ffb154'],
    },
  },
  build(fx) {
    cook(fx, false);
  },
  reduced(fx) {
    cook(fx, true);
  },
});
