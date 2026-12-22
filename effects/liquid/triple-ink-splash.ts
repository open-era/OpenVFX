import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { inkSplat } from '../../shapes/triple-ink-splash.ts';

type Params = 'size' | 'spacing' | 'gap' | 'droplets' | 'throw' | 'linger' | 'lobes' | 'gloss';

const DUR = 2.4;
const STAIN_DUR = 1.35;
const CROWN_DUR = 0.56;

// A raised three-prong ink splash crown: upright extruded outline [right, height] standing on the floor.
const CROWN = {
  kind: 'extrude' as const,
  outline: [
    [-0.44, 0.0], [-0.42, 0.10], [-0.36, 0.40], [-0.30, 0.56], [-0.22, 0.34], [-0.15, 0.22],
    [-0.09, 0.30], [0.0, 0.64], [0.09, 0.30], [0.15, 0.22], [0.22, 0.34], [0.30, 0.56],
    [0.36, 0.40], [0.42, 0.10], [0.44, 0.0],
  ] as const,
  depth: 0.24,
  bevel: 0.03,
};

// Three floor impacts in quick rhythm: left-far, centre-near, right-mid in floor coordinates (right, away).
const HITS = [
  { step: 0, x: -0.86, y: 0.62, turn: 0.35 },
  { step: 1, x: 0.05, y: -0.64, turn: 2.25 },
  { step: 2, x: 0.94, y: 0.52, turn: 4.05 },
] as const;

const CROWN_PAINT: readonly { color: Role; color2: Role; color3: Role }[] = [
  { color: 'primary', color2: 'secondary', color3: 'core' },
  { color: 'accent', color2: 'primary', color3: 'core' },
  { color: 'secondary', color2: 'accent', color3: 'core' },
];

const DROP_PAINT: readonly (readonly Role[])[] = [
  ['core', 'primary', 'secondary'],
  ['core', 'accent', 'primary'],
  ['core', 'secondary', 'accent'],
];

function make(fx: Fx<Params>, calm: boolean): void {
  const { size, spacing, gap, droplets, throw: fling, linger, lobes, gloss } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const hold = 0.30 + 0.45 * linger;
  const quad = size * 1.08 * k * (calm ? 0.85 : 1);
  const turns = [fx.rand.range(-0.4, 0.4), fx.rand.range(-0.4, 0.4), fx.rand.range(-0.4, 0.4)] as const;

  const places = HITS.map((h, i) => ({
    step: h.step,
    t: h.step * gap,
    x: h.x * spacing,
    y: h.y * spacing,
    turn: h.turn + (turns[i] ?? 0),
  }));

  // 1. Ground ink stains: three ragged trefoil pools opening on the floor at each impact.
  for (const p of places) {
    fx.shape(inkSplat, {
      name: 'stains', space: 'ground', at: p.t, dur: STAIN_DUR,
      pos: [p.x, p.y], rot: p.turn, size: quad,
      color: p.step === 1 ? 'accent' : 'primary', color2: 'core', color3: 'secondary',
      glow: soft ? 0.16 + 0.10 * gloss : 0.03,
      alpha: soft ? keys([0, 0.92], [0.05, 1], [0.84, 1], [1, 0]) : keys([0, 1], [0.92, 1], [0.98, 0]),
      p: {
        open: (u) => 0.24 + 0.76 * ease.outExpo(Math.min(1, u / (calm ? 0.12 : 0.07))),
        lobes: Math.max(4, Math.round(lobes)),
        ragged: 1,
        gloss,
        dry: soft ? keys([0, 0], [hold, 0], [1, 0.34]) : keys([0, 0], [hold, 0], [0.94, 1]),
        bloom: soft ? 0.35 : 0,
      },
    });
  }

  // 2. Raised ink crowns: an extruded three-prong splash solid popping up from each impact, rising, then eroding away.
  for (const p of places) {
    const paint = CROWN_PAINT[p.step] ?? CROWN_PAINT[0]!;
    const base = size * k * 0.98 * (calm ? 0.7 : 1);
    const rise = soft
      ? keys([0, 0.18], [0.13, 1.04], [0.55, 0.96], [1, 0.72])
      : keys([0, 0.18], [0.13, 1.04], [0.6, 0.94], [0.94, 0.44], [1, 0]);
    fx.mesh({
      name: 'crowns', at: p.t + 0.01, dur: CROWN_DUR,
      geometry: CROWN, pos: [p.x, p.y, 0], size: (u) => rise(u) * base,
      variation: 0.22, rot: p.turn + 0.6,
      erode: soft ? keys([0, 0], [0.42, 0], [0.74, 0.55], [1, 1]) : 0,
      rim: 0.55, emissive: soft ? 0.12 : 0.02, tilt: (p.step - 1) * 0.14,
      color: paint.color, color2: paint.color2, color3: paint.color3,
      fallback: 'none',
    });
  }

  // 3. Flung ink droplets: ballistic spray out of each impact in 3D (from3d sphere + per-particle depth).
  for (const p of places) {
    const drops = DROP_PAINT[p.step] ?? DROP_PAINT[0]!;
    const sq = Math.sqrt(size);
    fx.sprites({
      name: 'droplets', sprite: 'drop', at: p.t, emit: 0.035,
      count: Math.max(1, Math.round((calm ? 8 : droplets) * fx.intensity)),
      life: [0.4, 0.62],
      from: { shape: 'disc', r: 0.15 * size * k, at: [p.x, p.y] },
      dir: Math.PI / 2, spread: 2.3,
      speed: [1.2 * fling * sq, 3.2 * fling * sq],
      drag: 2.0, gravity: 11.5,
      size: [0.05 * sq, 0.095 * sq],
      aspect: [1.2, 1.85], rot: 'velocity',
      sizeOver: keys([0, 0.35], [0.2, 1], [0.72, 0.88], [1, 0.4]),
      alphaOver: keys([0, 1], [0.45, 1], [0.85, 0]),
      color: drops, glow: soft ? 0.42 : 0.04,
      flight: { from3d: { shape: 'sphere', at: [p.x, 0.05, -p.y], r: 0.13 * size * k }, tilt: 0.32, dragZ: 1.4 },
      depthOffset: (part) => (part.r[3] - 0.5) * 0.5 * part.u * size * k,
    });
  }

  // 4. Brief wet light where each splash lands (3D hosts with lighting only).
  for (const p of places) {
    fx.light({
      name: 'glow', at: p.t, dur: 0.42, pos: [p.x, 0.28, -p.y], color: 'primary',
      intensity: keys([0, 0.6], [0.2, 0.35], [1, 0]), radius: 1.8 * size * k + 0.4,
    });
  }

  // 5. Rhythmic hits: a rising trio of splashes and three beats of camera feel.
  for (const p of places) {
    const i = p.step;
    fx.sound('splash', { at: p.t, pitch: 0.84 + i * 0.16, volume: 0.62 + i * 0.14 });
    fx.feel({ at: p.t, shake: 0.05 + i * 0.03 });
  }
  fx.sound('whoosh', { at: 2 * gap, pitch: 1.2, volume: 0.32 });
  if (!calm) fx.feel({ at: 2 * gap, hitstop: 22 });
}

export default defineEffect({
  id: 'liquid.triple-ink-splash',
  title: 'Triple ink splash',
  category: 'liquid',
  use: 'Three ink splashes hit the floor in a quick rhythm, each opening a stain, popping a raised ink crown and flinging droplets; play it at the hit point for a three-hit combo or triple ink strike.',
  find: {
    en: ['triple hit ink splash', 'triple ink splash', 'three ink impacts', 'three timed ink blots', 'ink splatter combo', 'triple splash'],
    zh: ['三连击墨溅', '三重墨汁飞溅', '三次墨汁溅落', '三连墨溅', '墨汁连击'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: DUR,
  extent: 2.2,
  extentMax: 3.7,
  center: [0.04, 0.05],
  kind: 'liquid',
  objects: [],
  elemental: true,
  params: {
    size: { default: 1, min: 0.6, max: 1.5, about: 'Radius of each ink stain and crown; the flung droplets scale in proportion.' },
    spacing: { default: 1.08, min: 0.55, max: 1.9, about: 'How far apart the three floor impacts sit.' },
    gap: { default: 0.3, min: 0.12, max: 0.5, about: 'Seconds between the three impacts.' },
    droplets: { default: 20, min: 6, max: 36, about: 'Ink droplets flung from each impact.' },
    throw: { default: 1, min: 0.7, max: 1.35, about: 'How fast and far the droplets fly.' },
    linger: { default: 0.78, min: 0.3, max: 1, about: 'How long the stains hold before drying away.' },
    lobes: { default: 7, min: 4, max: 12, about: 'Ragged lobes around each stain.' },
    gloss: { default: 1, min: 0, max: 1.6, about: 'Wet specular shine on the ink; 0 is flat matte.' },
  },
  variants: {
    inkwash: {
      about: 'Matte calligraphy ink in deep indigo: sharp fingers, no gloss and a longer hold on the floor.',
      colors: ['#2c3560', '#10162f', '#93a6ff', '#e6ecff'],
      params: { gloss: 0, lobes: 5, droplets: 26, linger: 0.95 },
    },
    paint: {
      about: 'Vivid glossy paint splashes in magenta and gold: bright wet shine, more ragged arms and a wide spray.',
      colors: ['#ff2d78', '#a10d4b', '#ffe066', '#fff2c4'],
      params: { gloss: 1.5, lobes: 10, droplets: 32, throw: 1.2 },
    },
    rapid: {
      about: 'A quick triple tap: the three impacts land almost together in a tight cluster and dry fast.',
      params: { gap: 0.12, spacing: 0.9, size: 1.02, linger: 0.4, droplets: 14 },
    },
    wide: {
      about: 'A broad three-point splatter spread across the floor with heavy fast-flying droplets.',
      params: { spacing: 1.75, size: 1.18, throw: 1.3, gap: 0.36, droplets: 28 },
    },
  },
  build(fx) {
    make(fx, fx.reduced === true);
  },
});
