import { clamp01, defineEffect, ease, keys, materialShape, TAU } from '../../core/index.ts';
import type { ShapeSpec } from '../../core/index.ts';
import { blisterCap, doughCushion, doughFoot, steamPuff } from '../../shapes/blister-dough.ts';

type Params = 'count' | 'size' | 'spread' | 'rise' | 'settle' | 'stagger' | 'steam' | 'flour';
type Builder = Parameters<typeof defineEffect>[0]['build'];

// Solid lathes in effect units: the low dough cushion and one hemisphere blister. Immutable, shared by every play.
const DOUGH_SOLID = {
  kind: 'lathe',
  profile: [[1.15, 0], [1.14, 0.07], [1.08, 0.16], [0.98, 0.23], [0.86, 0.28], [0.60, 0.31], [0, 0.32]],
  segments: 20,
} as const;
const BLISTER_SOLID = {
  kind: 'lathe',
  profile: [[1, 0], [0.93, 0.34], [0.72, 0.68], [0.38, 0.93], [0, 1]],
  segments: 16,
} as const;

const DURATION = 3.4;

/** Shared builder for the full and reduced-motion versions. */
function make(fx: Parameters<Builder>[0], calm: boolean): void {
  const { count, size, spread, rise, settle, stagger, steam, flour } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const D = DURATION;
  const BASE_Z = 0.23; // height at which every blister sits just under the dough's flat crown
  const FIRST = 0.12; // first blister starts once the dough has risen
  const LAST = D - 0.44; // last blister is gone before the dough settles away

  // The dough cushion rises out of the floor, swells a little, then sinks flat and vanishes.
  const doughScale = (u: number): number => {
    const t = u * D;
    const riseUp = ease.outCubic(clamp01(t / 0.26));
    const swell = 1 + 0.04 * ease.outCubic(clamp01(t / (D * 0.7)));
    const sink = ease.outCubic(clamp01((t - (D - 0.42)) / 0.42));
    return riseUp * swell * (1 - sink);
  };

  // 1. Floor contact: a thin floury ring on the floor round the dough's foot.
  fx.shape(doughFoot, {
    name: 'foot',
    space: 'ground',
    dur: D,
    pos: [0, 0, 0.004],
    size: (u: number): number => 1.36 * k * doughScale(u),
    color: 'accent',
    color2: 'secondary',
    color3: 'primary',
    glow: 0.15,
    p: { radius: 0.9, width: 0.055 },
  });

  // 2. The risen dough cushion: a lathe solid on the floor, with its top-down shape for flat hosts.
  const cushionSpec: ShapeSpec = {
    space: 'ground',
    dur: D,
    pos: [0, 0],
    size: (u: number): number => 1.15 * k * doughScale(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.18,
    p: { bulge: 1, sheen: 1 },
  };
  fx.mesh({
    name: 'dough',
    geometry: DOUGH_SOLID,
    dur: D,
    pos: [0, 0, 0],
    size: (u: number): number => k * doughScale(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.7,
    emissive: 0.05,
    fallback: { shape: doughCushion, spec: cushionSpec },
  });

  // 3. Gas blisters: each swells up out of the cushion and subsides again without tearing the skin.
  const n = Math.max(1, Math.round(count));
  const life = rise + settle;
  const maxStart = Math.max(FIRST, LAST - life);
  const step = n > 1 ? Math.min(stagger, (maxStart - FIRST) / (n - 1)) : 0;
  const turn = fx.rand.range(0, TAU);
  for (let i = 0; i < n; i += 1) {
    const ang = turn + i * 2.39996323 + fx.rand.range(-0.3, 0.3);
    const frac = Math.sqrt((i + 0.4) / n) * (0.85 + 0.25 * fx.rand.range(0, 1));
    const peak = size * k * (0.85 + 0.25 * fx.rand.range(0, 1));
    const capR = Math.max(0.06 * k, 0.94 * k - peak);
    const rad = Math.min(spread * k * frac, capR);
    const bx = Math.cos(ang) * rad;
    const by = Math.sin(ang) * rad;
    const start = FIRST + i * step;
    const pRise = rise / life;
    const sizeAt = (u: number): number => {
      if (u <= 0 || u >= 1) return 0;
      if (u < pRise) return peak * ease.smooth(u / pRise);
      return peak * (1 - ease.smooth((u - pRise) / (1 - pRise)));
    };
    const capSpec: ShapeSpec = {
      space: 'ground',
      at: start,
      dur: life,
      pos: [bx, by],
      size: sizeAt,
      color: 'core',
      color2: 'primary',
      color3: 'accent',
      glow: 0.26,
      p: { gloss: 1, tilt: i * 1.7 },
    };
    fx.mesh({
      name: 'blisters',
      geometry: BLISTER_SOLID,
      at: start,
      dur: life,
      pos: [bx, by, BASE_Z * k],
      size: sizeAt,
      color: 'core',
      color2: 'primary',
      color3: 'accent',
      rim: 0.72,
      emissive: 0.1,
      fallback: { shape: blisterCap, spec: capSpec },
    });
  }

  // 4. Warm floury steam drifting up behind the blisters; 0 for none.
  if (steam > 0) {
    const env = keys([0, 0], [0.16, 1], [0.6, 0.85], [0.86, 0.4], [1, 0]);
    fx.volume({
      name: 'steam',
      fallback: steamPuff,
      at: 0.06,
      dur: 2.88,
      pos: (u: number) => [0.09 * k * Math.sin(u * 4.0 + 0.6), (0.46 + 0.56 * ease.outCubic(clamp01(u / 0.85))) * k],
      size: (u: number): number => (0.28 + 0.22 * ease.outCubic(clamp01(u / 0.8))) * k,
      thickness: 0.88,
      turbulence: calm ? 0.35 : 0.78,
      flow: calm ? 0.2 : 0.45,
      ...materialShape('earth'),
      glow: 0.14,
      alpha: (u: number): number => Math.min(1, steam) * env(u),
      p: { lift: (u: number) => 0.4 + 0.5 * u },
    });
  }

  // 5. Flour dust drifting off the dough in space, and small floury puffs lifting as the skin settles.
  if (flour > 0) {
    fx.sprites({
      name: 'flour',
      sprite: 'mote',
      at: 0.10,
      emit: 1.35,
      count: Math.round(flour * fx.intensity),
      life: [0.85, 1.4],
      from: { shape: 'box', w: 1.6 * k, h: 0.12 * k, at: [0, 0.34] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.34, 0], r: 0.68 * k }, tilt: 0.3, dragZ: 0.7, flowZ: 0.06 },
      dir: Math.PI / 2,
      spread: 1.15,
      speed: [0.06 * k, 0.26 * k],
      gravity: -0.25 * k,
      drag: 0.55,
      size: [0.034 * k, 0.078 * k],
      sizeOver: keys([0, 0.25], [0.16, 1], [0.72, 0.86], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 0.9], [0.66, 0.75], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 0.45,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.9 * k * (0.3 + 0.7 * p.u),
    });
    fx.sprites({
      name: 'flour',
      sprite: 'puff',
      at: 0.16,
      emit: 1.3,
      count: Math.max(2, Math.round(flour * 0.09 * fx.intensity)),
      life: [0.65, 1.1],
      from: { shape: 'disc', r: 0.68 * k, at: [0, 0.34] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.34, 0], r: 0.66 * k }, tilt: 0.24, dragZ: 0.5, flowZ: 0.05 },
      dir: Math.PI / 2,
      spread: 1.0,
      speed: [0.08 * k, 0.28 * k],
      gravity: -0.12 * k,
      drag: 0.9,
      size: [0.08 * k, 0.18 * k],
      aspect: [1.15, 1.65],
      rot: [0, TAU],
      spin: [-0.5, 0.5],
      sizeOver: keys([0, 0.3], [0.2, 1], [0.66, 0.9], [1, 0]),
      alphaOver: keys([0, 0], [0.16, 0.62], [0.6, 0.42], [1, 0]),
      color: ['accent', 'primary', 'secondary'],
      glow: calm ? 0.12 : 0.26,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.85 * k * (0.25 + 0.75 * p.u),
    });
  }

  // 6. Calm kitchen sounds: dough lifting, two soft bubbles and a damp settle.
  fx.sound('rise', { volume: 0.5, pitch: 0.85 });
  fx.sound('bubble', { at: 0.62, volume: 0.3, pitch: 0.8 });
  fx.sound('bubble', { at: 1.32, volume: 0.26, pitch: 0.9 });
  fx.sound('pop', { at: 1.9, volume: 0.16, pitch: 0.62 });
}

export default defineEffect({
  id: 'liquid.blistering-dough',
  title: 'Rising dough blisters',
  category: 'liquid',
  use: 'Play on a patch of proofing dough on a worktop or tray as gas blisters swell under the skin and subside without tearing.',
  find: {
    en: ['blister bursts in rising dough', 'rising dough blisters', 'dough blisters', 'proofing dough bubbles', 'yeast blisters under dough skin', 'bread dough swelling'],
    zh: ['发酵面团鼓起水泡', '面团表面起泡', '醒发面团鼓泡', '面包面团气泡', '面团膨胀起泡'],
  },
  events: ['ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 1.55,
  center: [0, 0.12],
  kind: 'deform',
  objects: ['dough'],
  elemental: true,
  params: {
    count: { default: 6, min: 3, max: 9, about: 'Number of blisters that swell across the top of the dough.' },
    size: { default: 0.38, min: 0.28, max: 0.46, about: 'Peak radius and height of each blister dome.' },
    spread: { default: 0.42, min: 0.24, max: 0.52, about: 'Radius of the patch on the dough top where the blisters sit.' },
    rise: { default: 0.66, min: 0.42, max: 1.0, about: 'Seconds a blister takes to swell up to its crest.' },
    settle: { default: 0.78, min: 0.45, max: 1.2, about: 'Seconds a blister takes to subside back into the dough.' },
    stagger: { default: 0.24, min: 0.05, max: 0.3, about: 'Delay between successive blisters starting to swell.' },
    steam: { default: 0.55, min: 0, max: 1, about: 'Strength of the warm floury steam; 0 for none.' },
    flour: { default: 46, min: 0, max: 110, about: 'Number of drifting flour dust motes and puffs; 0 for none.' },
  },
  variants: {
    sourdough: {
      about: 'A slow rustic loaf with a few big dark blisters and thick floury steam.',
      colors: ['#d9975a', '#7b4426', '#f6d49a', '#fff3da'],
      speed: 0.85,
      params: { count: 4, size: 0.46, spread: 0.48, rise: 0.92, settle: 1.02, stagger: 0.3, steam: 0.95, flour: 26 },
    },
    airyRoll: {
      about: 'A quick, airy roll bubbling with many small pale blisters and a cloud of flour.',
      colors: ['#e8c78f', '#a97a4d', '#ffe6b8', '#fff6dc'],
      speed: 1.2,
      params: { count: 9, size: 0.29, spread: 0.52, rise: 0.5, settle: 0.58, stagger: 0.1, steam: 0.35, flour: 105 },
    },
    eggWash: {
      about: 'A glossy golden egg-washed roll with a few broad shiny blisters and no steam.',
      colors: ['#f0a23e', '#b95c1f', '#ffe08a', '#fff4cf'],
      params: { count: 5, size: 0.42, spread: 0.44, rise: 0.66, settle: 0.78, stagger: 0.22, steam: 0, flour: 18 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
