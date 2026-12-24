import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { incenseColumn } from '../../shapes/candle-circle-incense.ts';

type Knob =
  | 'candles' | 'radius' | 'candleHeight' | 'flame' | 'flicker'
  | 'smoke' | 'rise' | 'curl' | 'embers' | 'pool';

/** One period of the burning circle. A multiple of 1/3 s so stepped themes close the loop. */
const PERIOD = 2;

/** Wax pillar turned on the lathe: flared foot, tapered body and rounded melted top, [radius, height]. */
const CANDLE_PROFILE: readonly [number, number][] = [
  [0.3, 0], [0.32, 0.07], [0.24, 0.3], [0.21, 0.78], [0.14, 0.94], [0, 1],
];
const CANDLE_SOLID = { kind: 'lathe' as const, profile: CANDLE_PROFILE, segments: 8 };

/** Teardrop flame turned on the lathe, [radius, height]. */
const FLAME_PROFILE: readonly [number, number][] = [
  [0, 0], [0.3, 0.26], [0.25, 0.6], [0, 1],
];
const FLAME_SOLID = { kind: 'lathe' as const, profile: FLAME_PROFILE, segments: 6 };

/** A looping flicker in -1..1: whole cycles per period so the loop closes. */
const flick = (u: number, phase: number): number =>
  0.55 * Math.sin(TAU * 3 * u + phase) + 0.45 * Math.sin(TAU * 5 * u + phase * 1.7 + 1.3);

/** Shared builder for the burning ring and its calm reduced-motion counterpart. */
function burn(fx: Fx<Knob>, calm: boolean): void {
  const { candles, radius, candleHeight, flame, flicker, smoke, rise, curl, embers, pool } =
    fx.p as Record<Knob, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const motion = calm ? 0.35 : 1;
  const fk = (calm ? 0.25 : 1) * flicker;
  const n = Math.max(5, Math.round(candles));
  const R = radius;
  const H = candleHeight;
  const seedA = fx.rand.angle();
  const seedB = fx.rand.angle();
  const wick = H * 0.97;
  const flameH = flame * k;
  const smokeK = 0.72 + 0.28 * smoke;
  const topY = H + rise * 1.1;
  const embersRate = embers * k * motion;

  // ---- Warm light pooled on the floor beneath the ring, with the thin glowing circle bound into it.
  const poolR = R * 0.98 + 0.12 * pool;
  const breathe = (u: number): number => 1 + 0.04 * fk * flick(u, seedA + 0.6);
  if (flat) {
    // A flat style has no see-through light: a solid deep pool under the candles, drawn first.
    fx.shape(disc, {
      name: 'glow', space: 'ground', pos: [0, 0], size: (u) => poolR * breathe(u),
      color: 'accent', color2: 'primary', alpha: 0.2, glow: 0,
      p: { radius: 0.84, hole: -0.1, bloom: 0.4 },
      close: { size: keys([0, 1], [0.3, 0.8], [0.75, 0]), alpha: keys([0, 1], [0.35, 0], [1, 0]) },
    });
  } else {
    fx.shape(glow, {
      name: 'glow', space: 'ground', pos: [0, 0], size: (u) => poolR * breathe(u),
      color: 'accent', color2: 'core', alpha: (u) => 0.72 + 0.08 * fk * flick(u, seedA + 0.6), glow: 0.75,
      p: { radius: 1, power: 1.8 },
      close: { size: keys([0, 1], [0.4, 0.85], [0.85, 0]), alpha: keys([0, 1], [0.45, 0], [1, 0]) },
    });
  }
  const ringSize = (R * 1.04) / 0.84;
  fx.shape(ring, {
    name: 'glow', space: 'ground', pos: [0, 0], size: (u) => ringSize * (1 + 0.02 * fk * flick(u, seedB)),
    color: 'accent', color2: 'primary', alpha: 0.78, glow: soft ? 0.5 : 0,
    p: { radius: 0.84, width: 0.055 + 0.012 * Math.min(1, curl * 0.6), bloom: 1 },
    close: { size: keys([0, 1], [0.4, 0.85], [0.85, 0]), alpha: keys([0, 1], [0.45, 0], [1, 0]) },
  });

  // ---- Candles: the wax pillars in a true ring on the floor, lit from their own flames.
  fx.mesh({
    name: 'candles', geometry: CANDLE_SOLID, count: n, radius: R, pos: [0, 0, 0], rot: 0, tilt: 0, variation: 0,
    size: H, color: 'secondary', color2: 'primary', color3: 'accent',
    emissive: flat ? 0.08 : 0.16, rim: 0.6, fallback: 'none',
    close: { size: keys([0, 1], [0.4, 1], [0.85, 0]), alpha: keys([0, 1], [0.45, 0], [1, 0]) },
  });

  // ---- Flames: a solid teardrop above every wick, flickering and swaying together in the draught.
  fx.mesh({
    name: 'flames', geometry: FLAME_SOLID, count: n, radius: R, pos: [0, 0, wick], rot: 0,
    tilt: (u) => 0.1 * fk * Math.sin(TAU * 2 * u + seedA * 0.7) + 0.03 * fk * Math.sin(TAU * 3 * u + seedB),
    variation: 0, size: (u) => flameH * (1 + 0.17 * fk * flick(u, seedA)),
    color: 'core', color2: 'accent', color3: 'primary',
    emissive: flat ? 0.5 : 0.95, rim: 0.85, fallback: 'none',
    close: { size: keys([0, 1], [0.35, 0.9], [0.8, 0]), alpha: keys([0, 1], [0.5, 0], [1, 0]) },
  });

  // ---- Incense smoke: a thick central column that rises from the middle of the ring and tears apart above it.
  const colBase = H * 0.82;
  const colTop = topY;
  const colH = Math.max(0.24, colTop - colBase);
  const halfH = colH / 2;
  const colY = (colBase + colTop) / 2;
  const halfW = R * 0.46 * smokeK;
  const sizeW = (u: number): number => halfW * (0.72 + 0.34 * ease.outCubic(clamp01(u / 0.6)));
  const sizeH = (u: number): number => halfH * (0.72 + 0.34 * ease.outCubic(clamp01(u / 0.6)));
  fx.volume({
    name: 'smoke', material: 'smoke', fallback: incenseColumn,
    pos: [0, colY, 0],
    size: [sizeW, sizeH],
    thickness: 0.85,
    density: 0.6 + 0.8 * smoke,
    turbulence: 0.55 + 0.35 * curl,
    flow: (0.45 + 0.25 * curl) * motion,
    color: 'secondary', color2: 'primary', color3: 'core',
    alpha: keys([0, 0], [0.14, 1], [0.72, 0.85], [1, 0]),
    glow: soft ? 0.22 : 0,
    p: { age: (u) => clamp01(0.1 + 0.8 * u), sway: 0.6 + 0.5 * curl },
    close: { size: keys([0, 1], [0.45, 1], [0.9, 0]), alpha: keys([0, 1], [0.45, 0], [1, 0]) },
  });

  // ---- Incense puffs: soft puffs born around the ring at wick height, curling up and through the smoke.
  fx.field({
    name: 'smoke', sprite: 'puff',
    rate: 26 * smoke * k * (calm ? 0.6 : 1),
    life: [0.5, 1],
    from: { shape: 'ring', r: R * 0.98, at: [0, wick] },
    from3d: { shape: 'box', at: [0, wick, 0], w: R * 1.45, h: 0.16 * k, d: R * 1.45 },
    dir: Math.PI / 2, spread: 0.85, speed: [0.2 * k, 0.55 * k],
    gravity: -0.65 * motion, drag: 0.55, dragZ: 0.55,
    size: [0.18 * k * smokeK, 0.44 * k * smokeK],
    sizeOver: keys([0, 0.35], [0.2, 1], [0.65, 1.3], [1, 1.55]),
    alphaOver: keys([0, 0], [0.12, 0.92], [0.62, 0.75], [1, 0]),
    flow: { strength: 0.24 * curl * motion, scale: 0.7, scroll: 0.8, z: 0.16 * motion },
    spin: [-0.5, 0.5], color: ['core', 'primary', 'secondary'],
    glow: soft ? 0.3 : 0.05,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  // ---- Smoke threads: two helical ribbons that coil up out of the ring in space and thin shut each pass.
  const wispW = 0.12 * smokeK * k * (calm ? 0.85 : 1);
  const wisp = (phase: number, radScale: number, turns: number): void => {
    fx.ribbon({
      name: 'smoke', dur: PERIOD, segments: 20,
      head: (u) => clamp01(u * 1.3),
      tail: (u) => ease.inOut(clamp01((u - 0.35) / 0.45)),
      width: (u) => wispW * (0.5 + 0.5 * Math.sin(Math.PI * clamp01(u))),
      taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.65),
      alpha: 1, glow: soft ? 0.26 : 0.06,
      color: ['core', 'accent', 'secondary'],
      path: (s, u): [number, number, number] => {
        const a = phase + s * TAU * turns + 0.3 * motion * Math.sin(TAU * (u + s * 0.5));
        const rad = R * radScale * (0.86 + 0.2 * s);
        const h = wick + s * (topY - wick);
        return [Math.cos(a) * rad, h, Math.sin(a) * rad];
      },
      close: { size: keys([0, 1], [0.45, 0], [1, 0]), alpha: keys([0, 1], [0.45, 0], [1, 0]) },
    });
  };
  wisp(seedA, 0.62, 0.9 + 0.35 * curl);
  wisp(seedB, 0.36, 1.15 + 0.3 * curl);

  // ---- Embers: hot motes lifting off the wick ring and drifting up through the smoke in depth.
  if (embersRate > 0) {
    fx.field({
      name: 'embers', sprite: 'mote', rate: embersRate,
      life: [0.5, 1],
      from: { shape: 'ring', r: R * 0.98, at: [0, wick] },
      from3d: { shape: 'box', at: [0, wick, 0], w: R * 1.55, h: 0.12 * k, d: R * 1.55 },
      dir: Math.PI / 2, spread: 0.55, speed: [0.2 * k, 0.62 * k],
      gravity: -0.55 * motion, drag: 0.7, dragZ: 0.7,
      size: [0.025 * k, 0.062 * k],
      sizeOver: keys([0, 0.45], [0.18, 1], [0.72, 0.78], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 1], [0.66, 0.85], [1, 0]),
      spin: [-2.4, 2.4], color: ['core', 'accent', 'primary'],
      glow: soft ? 0.5 : 0.95,
      flow: { strength: 0.14 * curl * motion, scale: 0.5, scroll: 1.2, z: 0.08 * motion },
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  // ---- The warm light the ring throws, breathing with the flames.
  fx.light({
    name: 'glow', color: 'primary', radius: 2.8 * pool,
    pos: [0, H + rise * 0.35],
    intensity: (u) => (0.8 + 0.2 * Math.min(1, fk / 2) * flick(u, seedA + 1.9)) * (0.7 + 0.3 * smoke),
    close: { alpha: keys([0, 1], [0.45, 0], [1, 0]) },
  });

  // ---- Sound: the low crackle of burning candles while held, a hiss as the flames are snuffed out.
  fx.sound('fire', { loop: true, volume: 0.32, pitch: 0.95 });
  fx.sound('hiss', { when: 'stop', volume: 0.24, pitch: 0.8 });
}

export default defineEffect({
  id: 'ambient.candle-circle-incense',
  title: 'Circle of candles in incense',
  category: 'ambient',
  use: 'Play on a shrine, altar or ritual floor to light a ring of candles standing in rising incense smoke; it burns until the game stops it, then the flames gutter out.',
  find: {
    en: ['circle of candles in incense', 'circle of candles', 'candles in incense', 'incense candle circle', 'ritual candle ring', 'shrine candle ring', 'altar candles and incense'],
    zh: ['香炉中的蜡烛圈', '一圈蜡烛与香烟', '祭祀香烛环', '香薰蜡烛圈', '蜡烛圈'],
  },
  events: ['fire.burn'],
  timing: 'sustained',
  duration: PERIOD,
  release: 0.9,
  extent: 1.9,
  extentMax: 2.45,
  center: [0, 0.45],
  kind: 'vapour',
  objects: ['candles'],
  elemental: true,
  params: {
    candles: { default: 8, min: 5, max: 12, about: 'How many candles stand evenly in the ring.' },
    radius: { default: 1.12, min: 0.75, max: 1.55, about: 'Radius of the candle ring on the floor, in effect units.' },
    candleHeight: { default: 0.62, min: 0.4, max: 0.9, about: 'Height of each wax candle, in effect units.' },
    flame: { default: 0.25, min: 0.15, max: 0.4, about: 'Height of each candle flame, in effect units.' },
    flicker: { default: 1, min: 0, max: 2, about: 'How much the flames sway, breathe and pulse the glow; 0 for still, steady flames.' },
    smoke: { default: 1, min: 0.35, max: 1.6, about: 'Density and thickness of the incense smoke, its puffs and its curling threads.' },
    rise: { default: 1.15, min: 0.65, max: 1.7, about: 'How high the incense smoke climbs above the ring, in effect units.' },
    curl: { default: 1, min: 0.35, max: 1.8, about: 'How much the smoke curls and spirals as it rises.' },
    embers: { default: 14, min: 0, max: 32, about: 'How many glowing embers lift off the flames each second; 0 for none.' },
    pool: { default: 1, min: 0.55, max: 1.65, about: 'Size of the warm pool of light on the floor around the ring.' },
  },
  variants: {
    vigil: {
      about: 'A quiet, low vigil: fewer stubby candles in a narrow ring, thin steady smoke and a soft pool of light.',
      speed: 0.8,
      params: { candles: 6, radius: 0.9, candleHeight: 0.46, flame: 0.2, flicker: 0.35, smoke: 0.55, rise: 0.75, curl: 0.6, embers: 4, pool: 0.85 },
    },
    midnight: {
      about: 'A cold blue midnight rite: tall pale candles in a wide ring, thick curling smoke and many drifting embers.',
      colors: ['#9fe4ff', '#3b5cc4', '#eaffff'],
      params: { candles: 11, radius: 1.4, candleHeight: 0.82, flame: 0.3, flicker: 1.1, smoke: 1.35, rise: 1.45, curl: 1.6, embers: 24, pool: 1.25 },
    },
    emberRite: {
      about: 'A fiery red ritual: broad bright flames, heavy embers and a strong amber pool while the smoke thins.',
      colors: ['#ff9a3c', '#c22a12', '#ffe08a'],
      params: { candles: 9, radius: 1.15, candleHeight: 0.68, flame: 0.36, flicker: 1.7, smoke: 0.7, rise: 1.05, curl: 0.8, embers: 30, pool: 1.5 },
    },
    compact: {
      about: 'A small tight offering ring of ten short candles for a tabletop altar, with light smoke and a low glow.',
      params: { candles: 10, radius: 0.78, candleHeight: 0.42, flame: 0.18, flicker: 0.8, smoke: 0.7, rise: 0.75, curl: 0.9, embers: 8, pool: 0.7 },
    },
  },
  build(fx) { burn(fx, false); },
  reduced(fx) { burn(fx, true); },
});
