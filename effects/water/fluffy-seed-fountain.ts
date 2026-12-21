import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { fluffSeed, fountainPool, sprayPlume } from '../../shapes/fluffy-seed-fountain.ts';

type Params = 'height' | 'spread' | 'count' | 'seedSize' | 'spray' | 'drift' | 'flutter' | 'jetWidth';

const PERIOD = 2;
const RELEASE = 0.6;
const UP = Math.PI / 2;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

/** Both versions share this builder; `calm` is the reduced-motion one: fewer droplets, still air, steady jets. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { height, spread, count, seedSize, spray, drift, flutter, jetWidth } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const H = height * k;
  const S = spread * k;
  const R = seedSize * k;
  const W = 0.16 * jetWidth * k;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const phase = fx.rand.range(0, TAU);

  const shapeClose = {
    size: keys([0, 1], [0.2, 0.86], [0.56, 0], [1, 0]),
    alpha: soft ? keys([0, 1], [0.34, 1], [0.56, 0], [1, 0]) : undefined,
  };
  const jetClose = flat
    ? { size: keys([0, 1], [0.14, 0.68], [0.22, 0]), alpha: keys([0, 1], [0.2, 1], [0.22, 0]) }
    : { size: keys([0, 1], [0.2, 0.5], [0.36, 0]), alpha: keys([0, 1], [0.28, 1], [0.36, 0]) };
  const particleClose = { size: keys([0, 1], [0.34, 0]) };

  // ---- pool: shallow water at the base with two ripple rings spreading out from the splash and froth at the nozzle.
  const poolQuad = S * 1.16;
  fx.shape(fountainPool, {
    name: 'pool', space: 'ground', size: poolQuad,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.4 : 0,
    p: { width: 0.048 + (flat ? 0.02 * Math.max(1, chunk * 0.5) : 0) },
    close: shapeClose,
  });

  // ---- jets: a tall central spray column and two falling side arcs, all rising out of the nozzle.
  const jetTaper = (s: number): number => Math.pow(Math.max(0, 1 - s), 0.3) * (0.78 + 0.35 * Math.sin(Math.PI * s));
  const sway = (calm ? 0.008 : 0.022) * k;
  fx.ribbon({
    name: 'jets',
    path: (s, u) => [sway * Math.sin(u * TAU + phase) * s * s, 0.03 + (H - 0.03) * s],
    head: 1, tail: 0,
    width: (u) => W * (0.92 + (calm ? 0.03 : 0.08) * Math.sin(u * TAU * 2 + phase)),
    taper: jetTaper, color: ['primary', 'secondary', 'core'], alpha: 1,
    glow: soft ? 0.72 : 0, segments: 22, close: jetClose,
  });
  const arcTaper = (s: number): number => Math.pow(1 - s, 0.45) * (0.52 + 0.72 * Math.sin(Math.PI * Math.pow(s, 0.72)));
  const arcs = [
    { reach: 0.96, rise: 0.6, thick: 0.72, seg: 20 },
    { reach: 0.5, rise: 0.42, thick: 0.5, seg: 16 },
  ];
  for (const arc of arcs) {
    const arcPeak = H * arc.rise;
    for (const side of [-1, 1]) {
      const sx = side * 0.055 * k;
      const lx = side * S * arc.reach;
      const arcPhase = phase + (side > 0 ? 0 : 1.7) + arc.reach * 3;
      const arcRipple = calm ? 0 : 0.03 * k;
      fx.ribbon({
        name: 'jets',
        path: (s, u) => {
          const rip = arcRipple * Math.sin(s * 2 * TAU - u * TAU + arcPhase) * s * (1 - s);
          return [sx + (lx - sx) * s + side * rip, 0.05 + 4 * arcPeak * s * (1 - s) + rip * 0.6];
        },
        head: 1, tail: 0,
        width: (u) => W * arc.thick * (0.94 + (calm ? 0.02 : 0.08) * Math.sin(u * TAU * 2 + arcPhase)),
        taper: arcTaper, color: ['primary', 'secondary', 'accent'], alpha: 1,
        glow: soft ? 0.68 : 0, segments: arc.seg, close: jetClose,
      });
    }
  }

  // ---- plume: the frothy fan of spray bursting from the tip of the central column.
  const plumeSize = 0.62 * k * (0.72 + 0.42 * spread);
  fx.shape(sprayPlume, {
    name: 'plume', pos: [0, H * 0.93], size: plumeSize,
    color: 'primary', color2: 'core', color3: 'accent', glow: soft ? 0.55 : 0,
    p: { fan: 1, flow: calm ? 0 : 1 },
    close: shapeClose,
  });

  // ---- spray: water droplets flung up along the jets, falling back under gravity and vanishing at the pool.
  const dropG = 13 * H;
  const dropSpeed = Math.sqrt(2 * dropG * H);
  const dropSpread = 0.6 * Math.min(2.4, S / Math.max(0.3, H));
  const dropNominal = 0.058 + 0.02 * jetWidth;
  const dropSizeOver = flat
    ? keys([0, 0.42], [0.16, 1], [0.8, 0.74], [1, 0])
    : keys([0, 0.3], [0.18, 1], [0.8, 0.7], [1, 0]);
  fx.sprites({
    name: 'spray', sprite: 'drop', rate: spray * fx.intensity * (calm ? 0.38 : 1),
    life: [0.8, 1], from: { shape: 'disc', r: 0.07 * k, at: [0, 0.07] }, dir: UP, spread: dropSpread,
    speed: [dropSpeed * 0.72, dropSpeed * 1.02], gravity: dropG, drag: 0.3,
    rot: 'velocity', size: [dropNominal * 0.62 * k, dropNominal * 1.12 * k], aspect: [1.35, 2.1],
    sizeOver: dropSizeOver, alphaOver: flat ? undefined : fade(0.06, 0.3),
    color: ['core', 'primary', 'accent'], glow: soft ? 0.72 : 0, close: particleClose,
    each: (p) => {
      if (p.y < 0.03) p.alpha = 0;
    },
  });

  // ---- seeds: fluffy seeds carried up the spray, then peeling off its crown to drift away on the breeze.
  const n = Math.max(1, Math.round(count * Math.sqrt(fx.intensity)));
  const seedClose = {
    size: keys([0, 1], [0.18, 0.88], [0.52, 0], [1, 0]),
    alpha: soft ? keys([0, 1], [0.32, 1], [0.52, 0], [1, 0]) : undefined,
  };
  const seedEnv = keys([0, 0], [0.06, 0.7], [0.13, 1], [0.8, 0.95], [0.93, 0.5], [1, 0]);
  const seedFade = keys([0, 0], [0.07, 1], [0.85, 1], [0.97, 0.3], [1, 0]);
  const topY = H * 0.93;
  const flutK = calm ? 0.22 : flutter;
  const driftSpan = 0.18 * S + 0.92 * drift * k + 0.08 * k;
  const riseSpan = (0.12 + 0.18 * drift) * k;
  const rideEnd = 0.48;
  for (let i = 0; i < n; i += 1) {
    const phaseI = ((i + 0.5) / n + fx.rand.range(-0.26, 0.26) / n) % 1;
    const side = i % 2 === 0 ? 1 : -1;
    const spin0 = fx.rand.range(-Math.PI, Math.PI);
    const spinRate = side * (calm ? 0.3 : 0.7 + 0.9 * flutter);
    const lane = fx.rand.range(-0.14, 0.14);
    const sizeVar = fx.rand.range(0.86, 1.14);
    const phaseOffset = phaseI * TAU;
    const ageOf = (u: number): number => {
      const a = (u + phaseI) % 1;
      return a < 0 ? a + 1 : a;
    };
    const seedPath = (u: number): readonly [number, number] => {
      const a = ageOf(u);
      const rideE = ease.out(clamp01(a / rideEnd));
      const topX = side * (0.05 + 0.11 * S) * (0.4 + 0.6 * rideE) + lane * 0.06 * S;
      const rideY = 0.14 + (topY - 0.14) * rideE;
      const outE = ease.out(clamp01((a - rideEnd) / (1 - rideEnd)));
      const blend = ease.smooth(clamp01((a - rideEnd + 0.06) / 0.22));
      const wave = a * TAU * 1.35 + phaseOffset;
      return [
        topX + side * driftSpan * outE + side * 0.11 * flutK * k * Math.sin(wave) * blend,
        rideY + riseSpan * outE + 0.055 * flutK * k * Math.sin(wave * 2 + 0.6) * blend,
      ];
    };
    fx.shape(fluffSeed, {
      name: 'seeds',
      pos: seedPath,
      size: (u) => R * sizeVar * seedEnv(ageOf(u)),
      rot: (u) => spin0 + ageOf(u) * spinRate,
      color: 'core', color2: 'accent', color3: 'secondary', glow: soft ? 0.55 : 0,
      alpha: (u) => seedFade(ageOf(u)),
      p: { fan: 1 },
      close: seedClose,
    });
  }

  // ---- light & sound: soft glow on the water pool and the steady splash of the fountain loop.
  fx.light({
    name: 'pool', pos: [0, H * 0.3], color: 'primary',
    intensity: (u) => (calm ? 0.5 : 0.78 + 0.1 * Math.cos(u * TAU)), radius: S * 2.2 + 0.8,
    close: { alpha: keys([0, 1], [0.6, 0]) },
  });
  fx.sound('rain', { loop: true, volume: 0.38, pitch: 1.32 });
  fx.sound('whoosh', { when: 'stop', volume: 0.26, pitch: 0.9 });
}

export default defineEffect({
  id: 'water.fluffy-seed-fountain',
  title: 'Fluffy seed fountain',
  category: 'water',
  use: 'Place on a fountain or garden spout: a bright water spray lifts a handful of fluffy dandelion-like seeds that peel off the crown and drift away on the breeze.',
  find: {
    en: ['fluffy seeds riding fountain spray', 'dandelion seeds in fountain spray', 'seeds lifted by water jet', 'seed fluff on a fountain', 'fluffy seed fountain'],
    zh: ['绒球种子乘喷泉水花', '蒲公英种子随喷泉飘', '喷泉托起绒毛种子', '水花里的飞絮种子'],
  },
  events: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  elemental: true,
  kind: 'spray',
  objects: [],
  extent: 1.9,
  center: [0, 0.65],
  extentMax: 2.8,
  params: {
    height: { default: 1.9, min: 1.1, max: 2.7, about: 'Height the central water column climbs and the seeds ride up, in units.' },
    spread: { default: 1.0, min: 0.55, max: 1.5, about: 'How far the side arcs and drifting seeds fan out from the nozzle, in units.' },
    count: { default: 6, min: 3, max: 8, about: 'Number of fluffy seeds carried up by the spray; rounded to a whole number.' },
    seedSize: { default: 0.32, min: 0.18, max: 0.42, about: 'Radius of each fluffy seed head in units.' },
    spray: { default: 40, min: 14, max: 60, about: 'Water droplets flung out along the fountain per second.' },
    drift: { default: 0.65, min: 0.3, max: 1.1, about: 'How far the seeds drift sideways after they lift off the spray.' },
    flutter: { default: 0.8, min: 0.2, max: 1.5, about: 'How much each seed flutters, tumbles and sways in the air.' },
    jetWidth: { default: 1.0, min: 0.55, max: 1.6, about: 'Thickness of the fountain water streams.' },
  },
  variants: {
    dandelion: {
      about: 'A gentle low spring with a few oversized ivory seed puffs drifting slowly over pale ripples.',
      colors: ['#ffe9b0', '#6fa8a0', '#ffd76a'],
      speed: 0.75,
      params: { height: 1.35, spread: 1.2, count: 4, seedSize: 0.36, spray: 16, drift: 0.95, flutter: 0.5, jetWidth: 0.7 },
    },
    geyser: {
      about: 'A tall fast jet throws dense bright spray high while smaller seeds are flung far out.',
      colors: ['#b4f1ff', '#2c6ed8', '#e8ffff'],
      speed: 1.3,
      params: { height: 2.7, spread: 1.35, count: 8, seedSize: 0.18, spray: 60, drift: 0.5, flutter: 1.5, jetWidth: 1.5 },
    },
    willow: {
      about: 'A wide low misty fountain under a slow cloud of many drifting seeds.',
      colors: ['#e6ffe9', '#3d9c7c', '#fff1a6'],
      speed: 0.85,
      params: { height: 1.4, spread: 1.5, count: 8, seedSize: 0.25, spray: 54, drift: 1.1, flutter: 0.9, jetWidth: 1.25 },
    },
    goldenHour: {
      about: 'A warm amber fountain at sunset with sunlit ivory seeds gliding downwind.',
      colors: ['#ffe08c', '#c57b1a', '#fff7c7'],
      params: { height: 2.15, spread: 1.15, count: 7, seedSize: 0.3, spray: 40, drift: 0.8, flutter: 1.05, jetWidth: 1.1 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
