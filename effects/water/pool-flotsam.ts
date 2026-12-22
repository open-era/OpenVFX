import { defineEffect, ease, keys, TAU, type Fx } from '../../core/index.ts';
import { driftPool, driftScrap, driftWake, shoalMist } from '../../shapes/water-pool-flotsam.ts';

type Param = 'radius' | 'depth' | 'count' | 'size' | 'eddy' | 'turn' | 'wake' | 'waves' | 'mist' | 'islets';

function drift(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const w = p.radius * Math.sqrt(fx.intensity);
  const h = w * p.depth;
  const flat = fx.look.solid > 0 && !fx.recoloured();
  const water = { color: flat ? 'accent' : 'secondary', color2: 'primary', color3: flat ? 'secondary' : 'accent' } as const;
  const contour = fx.rand.angle();
  const close = { size: keys([0, 1], [0.23, 0.96], [0.6, 0.31], [0.84, 0]) };
  const settle = { size: keys([0, 1], [0.14, 0.76], [0.33, 0]) };
  const cycle = (u: number) => calm ? 0.12 * Math.sin(TAU * u) : TAU * u;
  const ground = { space: 'ground' as const, dur: 8, glow: 0 };
  const bob = (u: number) => p.islets * h * 0.082 * Math.sin(cycle(u) + contour);
  fx.shape(driftPool, {
    ...ground, name: 'pool', close, size: [w, h], pos: u => [0, bob(u)],
    ...water,
    p: { phase: cycle, waves: p.waves, contour },
  });
  // The small satellite pools ride different phases of the swell.
  if (p.islets > 0) {
    for (const side of [-1, 1]) {
      fx.shape(driftPool, {
        ...ground, name: 'pool', close, size: [w * 0.32 * p.islets, h * 0.27 * p.islets],
        pos: u => [side * 0.68 * w, side * 0.99 * h - bob(u) * 0.6],
        ...water,
        p: { phase: u => cycle(u) + side, waves: p.waves, contour: contour + side },
      });
    }
  }

  const n = Math.max(3, Math.round(p.count * Math.sqrt(fx.intensity)));
  const wakeScale = p.wake * Math.min(1, Math.sqrt(11 / n));
  const start = fx.rand.range(0, 1);
  for (let i = 0; i < n; i++) {
    // Interleave the lanes: neighbouring scraps reach opposite shores at different times.
    const lane = (1.12 - 0.16 * p.size / p.depth) * ((i + 0.5) / n - 0.5);
    const offset = (start + i * 0.618 + fx.rand.range(-0.065, 0.065)) % 1;
    const spin = fx.rand.angle();
    const bend = fx.rand.range(-0.32, 0.32);
    const span = Math.sqrt(0.59 - lane * lane);
    const form = i % 4 === 0 ? 2 : i % 4 === 2 ? 1 : 0;
    const radius = w * p.size * fx.rand.range(0.84, 1.12) * (form === 2 ? 1.12 : 1);
    const travel = (u: number) => calm ? 0.1 + offset * 0.8 + 0.016 * Math.sin(TAU * u + spin) : (u + offset) % 1;
    const phase = (u: number) => spin + cycle(u) * 2;
    const pos = (u: number): [number, number] => {
      const l = travel(u);
      const along = 2 * l - 1 + 0.065 * Math.sin(l * TAU);
      return [w * span * along, h * (lane + p.eddy * Math.sin(phase(u)) * Math.sin(Math.PI * l)) + bob(u)];
    };
    const size = (u: number) => radius * ease.smooth(Math.min(1, 8 * Math.min(travel(u), 1 - travel(u))));
    // The broad, waterlogged wood pushes up a bow wave; leaves skim the surface.
    if (form !== 0) {
      fx.shape(driftWake, {
        ...ground, name: 'wakes', pos, close: settle,
        size: u => size(u) * wakeScale, color: 'primary', color2: 'core', p: { phase },
      });
    }
    fx.shape(driftScrap, {
      ...ground, name: form === 0 ? 'leaves' : 'wood', pos, size, close: settle,
      rot: u => spin + p.turn * (travel(u) - 0.5 + 0.19 * Math.sin(phase(u))),
      color: flat ? 'secondary' : 'accent', color2: 'secondary', color3: 'core', p: { bend, form },
    });
  }
  if (p.mist > 0) {
    for (const i of [-1, 1]) {
      const a = i * 1.47 + contour;
      const x = i * (0.33 + 0.09 * Math.sin(a));
      fx.shape(shoalMist, {
        ...ground, name: 'mist', close: settle, color: 'primary', color2: 'core',
        size: [w * (0.32 + 0.48 * p.mist), h * 0.38 * p.mist],
        pos: u => [w * (x + 0.11 * Math.cos(cycle(u) + a)), h * ((0.48 + 0.36 * p.mist) * i + 0.06 * Math.sin(cycle(u) + a))],
        p: { phase: u => cycle(u) + a },
      });
    }
  }
  fx.sound('rain', { loop: true, volume: 0.09, pitch: 0.66 });
}

export default defineEffect({
  id: 'water.pool-flotsam',
  title: 'Floating debris drifting across a pool',
  category: 'water',
  use: 'Centre on a quiet pool and aim along the current to carry leaves, twigs and bark from bank to bank.',
  find: {
    en: ['floating debris drifting across pool', 'pond flotsam', 'twigs on water', 'leaves drifting across a puddle', 'floating bark'],
    zh: ['水池漂浮杂物', '水面漂浮物', '随水漂流的枯枝落叶', '池塘浮木'],
  },
  events: ['water.splash'],
  timing: 'loop', duration: 8, release: 0.8, extent: 3.3, extentMax: 4.9,
  kind: 'debris', objects: [],
  params: {
    radius: { default: 3, min: 2, max: 4, about: 'Half the length of the stretch of water in units.' },
    depth: { default: 0.64, min: 0.46, max: 0.83, about: 'Front to back span relative to the length.' },
    count: { default: 6, min: 3, max: 8, about: 'Number of pieces carried by the current.' },
    size: { default: 0.185, min: 0.1, max: 0.22, about: 'Typical length of a scrap relative to the pool.' },
    eddy: { default: 0.087, min: 0.016, max: 0.19, about: 'Sideways drift across each lane of water.' },
    turn: { default: 2.8, min: 0.3, max: 5.8, about: 'Radians a piece turns on its way across.' },
    wake: { default: 1.56, min: 1.1, max: 2.1, about: 'Bow wave reach in multiples of the scrap size.' },
    waves: { default: 0.72, min: 0.18, max: 1.28, about: 'Strength of the broken reflections across the water.' },
    mist: { default: 0.24, min: 0, max: 1, about: 'Thickness of the banks of vapour, 0 for none.' },
    islets: { default: 0, min: 0, max: 1, about: 'Scale of the smaller hovering pools, 0 for a single still basin.' },
  },
  variants: {
    mistPools: {
      about: 'Small floating pools bob in a bank of cool mist above a hidden spring.',
      params: { islets: 1, mist: 1, depth: 0.51, count: 5, waves: 1.13 },
      parts: { wood: { off: true }, leaves: { off: true }, wakes: { off: true } },
      colors: ['#4ec3ce', '#174990', '#95eddf', '#e8ffff'], speed: 0.7,
    },
    autumn: {
      about: 'Copper leaves crowd a deep green pond in a slow autumn current.',
      colors: ['#489d8b', '#0c3943', '#ec822a', '#ffe6a5'],
      params: { count: 8, size: 0.21, turn: 4.2, mist: 0, eddy: 0.15 }, speed: 0.8,
    },
    flood: {
      about: 'Large splinters race through silty floodwater with broad wakes.',
      colors: ['#b99765', '#483442', '#eecc83', '#fff4d4'],
      params: { depth: 0.47, size: 0.2, wake: 2, count: 8, waves: 1.1, turn: 5 }, speed: 1.6,
      parts: { leaves: { off: true } },
    },
    mineralRafts: {
      about: 'Thin chalk-white mineral crusts bob gently on a still limestone pool.',
      colors: ['#2f97a8', '#062a40', '#edf5f0', '#ffffff'],
      params: { count: 8, size: 0.22, eddy: 0.065, turn: 0.8, waves: 0.3, mist: 0, depth: 0.6 },
      parts: { wood: { off: true }, wakes: { off: true } },
      speed: 0.45,
    },
  },
  build: fx => drift(fx, false),
  reduced: fx => drift(fx, true),
});
