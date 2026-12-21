import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { materialPaint } from '../../core/materials.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { snowCrater } from '../../shapes/snow-ground-impact-spark.ts';

type Params =
  | 'radius'
  | 'sparks'
  | 'sparkSpeed'
  | 'sparkFan'
  | 'spray'
  | 'clumpSize'
  | 'shards'
  | 'shardSize'
  | 'glints';

const DURATION = 0.94;

function make(fx: Fx<Params>): void {
  const { radius, sparks, sparkSpeed, sparkFan, spray, clumpSize, shards, shardSize, glints } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const R = radius * k;
  const calm = fx.reduced === true;
  const motion = calm ? 0.62 : 1;
  const turn = fx.rand.angle();
  const tilt = fx.rand.range(-0.12, 0.12);

  // 1. Impact flash: sharp starburst, warm core glow and a brief local light.
  const burstSize = 1.18 * k * (0.72 + 0.28 * radius / 1.3);
  fx.shape(burst, {
    name: 'flash', dur: 0.16, pos: [0, 0.08], size: ramp(0.32 * burstSize, burstSize, ease.outExpo), rot: turn,
    color: 'secondary', color2: 'core', alpha: fall(0.3), glow: 0.95,
    p: { spikes: 9, sharp: 2.2, inner: ramp(0.36, 0.1), jitter: 0.55 },
  });
  fx.shape(glow, {
    name: 'flash', dur: 0.14, pos: [0, 0.08], size: ramp(0.55 * burstSize, 1.4 * burstSize, ease.outCubic),
    color: 'accent', color2: 'core', alpha: fall(0.18), glow: 1, p: { power: 1.7 },
  });
  fx.light({
    name: 'flash', color: 'primary', pos: [0, 0.12], radius: 4.2 * k * (0.7 + 0.3 * radius),
    intensity: u => 2.1 * (1 - u) ** 2, dur: 0.16,
  });

  // 2. Torn snow-crust crater ring spreading across the ground.
  const grow = (u: number) => 0.55 + 0.45 * ease.outCubic(clamp01(u / 0.35));
  const close = (u: number) => 1 - ease.in(clamp01((u - 0.62) / 0.38));
  fx.shape(snowCrater, {
    name: 'crater', space: 'ground', at: 0.005, dur: 0.6, rot: turn,
    size: u => 1.16 * R * grow(u) * (flat ? close(u) : 1),
    color: 'accent', color2: 'primary', color3: 'secondary', glow: flat ? 0 : 0.35,
    alpha: flat ? 1 : keys([0, 1], [0.66, 1], [1, 0]),
    p: { radius: 0.86, width: 0.13, cracks: 11, jag: 0.2, frost: 0.6, progress: u => ease.outCubic(clamp01(u / 0.55)) },
  });

  // 3. Hot sparks: three unequal jets fanning out over the snow.
  const sparkCount = Math.max(1, Math.round(sparks * fx.intensity));
  const sparkWidth = 0.098 * k;
  const jets = [
    { offset: -0.31, share: 0.46, power: 1 },
    { offset: 0.26, share: 0.31, power: 0.84 },
    { offset: 0.06, share: 0.23, power: 0.64 },
  ] as const;
  const c0 = Math.round(sparkCount * 0.46);
  const c1 = Math.round(sparkCount * 0.31);
  for (const [i, jet] of jets.entries()) {
    const count = i === 0 ? c0 : i === 1 ? c1 : sparkCount - c0 - c1;
    const top = sparkSpeed * k * jet.power * fx.rand.range(0.92, 1.13);
    if (count > 0) {
      fx.sprites({
        name: 'sparks', at: 0.015, count, sprite: 'spark', from: { shape: 'point', at: [0, 0] },
        flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.028 * k }, tilt: jet.offset * 1.4, dragZ: 2.0 },
        emit: 0.045, life: [0.28, 0.47],
        dir: Math.PI / 2 + tilt + jet.offset * sparkFan, spread: sparkFan * 0.26,
        speed: [0.68 * top, top], drag: 2.0, gravity: 13 * k,
        size: [0.52 * sparkWidth, sparkWidth], sizeOver: fall(0.19), rot: 'velocity',
        aspect: calm ? 1.5 : 2.3, velocityStretch: { amount: 0.52, max: 5.6 },
        color: materialPaint('embers'), glow: 0.88,
      });
    }
  }

  // 4. Frozen crust shards torn loose and tumbling back down.
  const shardCount = Math.max(1, Math.round(shards * fx.intensity));
  const shardSpeed = (3.4 + 1.25 * radius) * k;
  const shardW = 0.1 * shardSize * k;
  const big = Math.ceil(shardCount / 3);
  for (const large of [true, false]) {
    const count = large ? big : Math.max(1, shardCount - big);
    const w = large ? shardW : shardW * 0.54;
    fx.sprites({
      name: 'shards', at: large ? 0.02 : 0.03, count, sprite: 'shard',
      from: { shape: 'disc', r: 0.12 * R }, dir: Math.PI / 2 + tilt, spread: 2.05,
      emit: 0.06, life: [0.44, 0.72],
      speed: [0.63 * shardSpeed, shardSpeed * (large ? 0.93 : 1.21)], drag: 0.92, gravity: 12.5 * k,
      size: [w * 0.64, w], aspect: [1.32, 2.45], sizeOver: fall(0.54),
      rot: [0, TAU], spin: [-11, 11],
      color: materialPaint('ice'), glow: 0.05,
    });
  }

  // 5. Snow powder: soft clumps billowing out and loose flakes drifting down.
  const speedScale = k * motion;
  const puffs = Math.max(1, Math.round(spray * 0.4 * fx.intensity));
  const flakes = Math.max(1, Math.round(spray * 0.6 * fx.intensity));
  fx.sprites({
    name: 'snow', sprite: 'puff', at: 0.008, count: puffs, emit: 0.06 * motion,
    from: { shape: 'disc', r: 0.22 * R }, dir: Math.PI / 2 + tilt, spread: 2.9,
    speed: [(2.8 + 1.2 * radius) * speedScale, (4.8 + 2.0 * radius) * speedScale],
    drag: 3.0, gravity: 3.8 * motion, life: [0.34, 0.64],
    size: [0.11 * clumpSize * k, 0.23 * clumpSize * k],
    sizeOver: keys([0, 0.5], [0.32, 1.12], [0.68, 0.9], [1, 0]),
    rot: [0, TAU], spin: [-1.4, 1.4],
    color: ['core', 'core', 'accent', 'secondary'],
    alpha: flat ? 0.95 : 0.82, alphaOver: fade(0.08, 0.5), glow: 0.2,
  });
  fx.sprites({
    name: 'snow', sprite: 'mote', at: 0.015, count: flakes, emit: 0.075 * motion,
    from: { shape: 'disc', r: 0.24 * R }, dir: Math.PI / 2 + tilt, spread: 2.9,
    speed: [(2.8 + 0.9 * radius) * speedScale, (4.8 + 1.4 * radius) * speedScale],
    drag: 2.6, gravity: 7.2 * motion, life: [0.44, 0.8],
    size: [0.055 * clumpSize * k, 0.11 * clumpSize * k], sizeOver: fall(0.45),
    color: ['core', 'core', 'accent', 'secondary'],
    alphaOver: fade(0.04, 0.42), glow: 0.32,
  });

  // 6. Cold glints blinking above the crater rim.
  const glitter = Math.max(1, Math.round(glints * fx.intensity));
  fx.sprites({
    name: 'glints', sprite: 'flare', at: 0.04, count: glitter, emit: 0.1 * motion,
    from: { shape: 'ring', r: 0.62 * R }, speed: [0.5 * speedScale, 1.9 * speedScale],
    drag: 3.6, gravity: 1.4 * motion, life: [0.32, 0.58],
    size: [0.035 * k, 0.075 * k], sizeOver: keys([0, 0.5], [0.3, 1], [0.75, 0.8], [1, 0]),
    color: ['core', 'accent'], alphaOver: fade(0.12, 0.4), glow: 0.95,
  });

  fx.feel({ shake: 0.24, hitstop: 26, zoom: 0.035 });
  fx.sound('hit', { volume: 0.85, pitch: 1.05 });
  fx.sound('sparkle', { at: 0.025, volume: 0.4, pitch: 1.35 });
}

export default defineEffect({
  id: 'impact.snow-ground-spark',
  title: 'Snowy ground impact spark',
  category: 'impact',
  use: 'Play where a weapon, foot or heavy object strikes snowy ground, throwing a torn snow crust, powder and a fan of sparks.',
  find: {
    en: ['snowy ground impact spark', 'strike on snow', 'snow ground hit sparks', 'sparks off frozen ground', 'snow crust impact'],
    zh: ['雪地撞击火花', '雪面打击火星', '雪地重击飞溅', '冰壳迸裂火花'],
  },
  events: ['hit.heavy', 'hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 3.2,
  extentMax: 4.6,
  center: [0, 0.35],
  kind: 'spray',
  objects: [],
  needs: ['light'],
  params: {
    radius: { default: 1.15, min: 0.7, max: 1.65, about: 'Radius of the torn snow-crust crater in units.' },
    sparks: { default: 30, min: 8, max: 56, about: 'How many hot sparks fly off the strike.' },
    sparkSpeed: { default: 7.5, min: 4, max: 11.5, about: 'Top speed of the sparks in units per second; faster sparks reach further.' },
    sparkFan: { default: 2.4, min: 0.9, max: 3, about: 'Width of the upward spark fan in radians.' },
    spray: { default: 40, min: 12, max: 72, about: 'How many snow clumps and flakes are kicked up.' },
    clumpSize: { default: 1, min: 0.6, max: 1.6, about: 'Scale of the snow clumps and loose flakes.' },
    shards: { default: 14, min: 4, max: 30, about: 'How many frozen crust shards are thrown loose.' },
    shardSize: { default: 1, min: 0.6, max: 1.6, about: 'Scale of the frozen crust shards.' },
    glints: { default: 12, min: 4, max: 24, about: 'How many cold glints sparkle above the crater rim.' },
  },
  variants: {
    heavy: {
      about: 'A heavy slam tears a wide crater and throws dense golden sparks and thick crust chunks.',
      colors: ['#ffd23f', '#ff7a1a', '#fff6cf'],
      params: { radius: 1.55, sparks: 46, sparkSpeed: 10.5, sparkFan: 2.8, spray: 62, shards: 24, clumpSize: 1.2, shardSize: 1.25 },
      shake: 2,
    },
    frost: {
      about: 'A cold strike on bare ice: a broad blue-white ring, extra flying shards and only a few sparks.',
      colors: ['#6fd3ff', '#1d5fb8', '#e8fbff'],
      params: { radius: 1.5, sparks: 14, sparkSpeed: 6.5, sparkFan: 1.8, spray: 56, shards: 28, shardSize: 1.35, glints: 20 },
    },
    sparkFountain: {
      about: 'A metal scrape on frozen rock: a tall narrow fountain of long hot sparks, with sparse snow and shards.',
      colors: ['#ff9a2e', '#c92f12', '#ffe6a8'],
      params: { radius: 0.85, sparks: 56, sparkSpeed: 11.5, sparkFan: 1.05, spray: 16, clumpSize: 0.7, shards: 8, glints: 6 },
      parts: { snow: { opacity: 0.7 } },
    },
    mini: {
      about: 'A quick light tap: a small ring, few sparks and a small puff of powder.',
      scale: 0.76,
      params: { radius: 0.86, sparks: 14, sparkSpeed: 5.8, sparkFan: 1.6, spray: 26, clumpSize: 0.78, shards: 8, glints: 8 },
      speed: 1.25,
    },
  },
  build: make,
});
