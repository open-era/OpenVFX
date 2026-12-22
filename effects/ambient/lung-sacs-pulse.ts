import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Curve, Fx, Vec2, Vec3 } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';

type Params = 'span' | 'sacSize' | 'swap' | 'motes' | 'moteSize' | 'reach' | 'tube' | 'halo';

// One air sac, turned around its axis: a pear-shaped pouch, full in the lower belly and tapering to a neck.
const SAC_PROFILE: readonly Vec2[] = [
  [0, 0], [0.22, 0.02], [0.42, 0.08], [0.56, 0.19], [0.62, 0.33], [0.62, 0.47],
  [0.57, 0.62], [0.48, 0.75], [0.36, 0.86], [0.24, 0.93], [0.13, 0.97], [0, 1],
];
const SAC = { kind: 'lathe', profile: SAC_PROFILE, segments: 16 } as const;

const DURATION = 2;
const RELEASE = 0.55;
// The sacs stand on the floor at this height so the pulse pool shows under them.
const BOTTOM = 0.08;
// Flat 2D hosts draw ground meshes under a 30° downward view, so a mesh height H lands at H * sin(60°). Billboards
// (airway ribbons, glow, motes) use the same projected height so every part lines up in both views.
const SKEW = Math.sin(Math.PI / 3);
// Release: the sacs empty and the airway narrows shut, all gone before the release ends.
const CLOSE: Curve = keys([0, 1], [0.45, 0.84], [0.86, 0]);

/** Shared builder for the normal and reduced-motion versions, so parts, colours and sounds never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { span, sacSize, swap, motes, moteSize, reach, tube, halo } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const rnd = (a: number, b: number): number => a + (b - a) * fx.rand.next();
  // Reduced motion keeps the same shared rhythm with a gentler trade and no wide sway.
  const amp = swap * (calm ? 0.55 : 1);
  const kick = amp / swap;
  const shift = rnd(-0.05, 0.05);
  const xL = -span + shift + rnd(-0.03, 0.03);
  const xR = span + shift + rnd(-0.03, 0.03);
  // One lobe sits a touch further back, so the pair reads as two rounded solids in space.
  const awayL = 0.14 + rnd(-0.04, 0.04);
  const awayR = -0.14 + rnd(-0.04, 0.04);
  const zL = -awayL;
  const zR = -awayR;

  // Shared breath clock. At u = 0.25 the right sac is full and the left is empty; at u = 0.75 they have traded.
  const trade = (u: number): number => Math.sin(TAU * u);
  const sizeL = (u: number): number => sacSize * (1 - amp * trade(u));
  const sizeR = (u: number): number => sacSize * (1 + amp * trade(u));
  // Both sacs brighten together at each extreme of the trade (u = 0.25 and 0.75), in sync with the floor ring.
  const beat = (u: number): number => {
    const s = Math.sin(TAU * u);
    return s * s * s * s;
  };
  const sacSizeAt = (side: -1 | 1, u: number): number => (side < 0 ? sizeL(u) : sizeR(u));
  const sacX = (side: -1 | 1): number => (side < 0 ? xL : xR);
  const sacZ = (side: -1 | 1): number => (side < 0 ? zL : zR);

  // Projected (billboard) heights of the sacs, the airway shoulders and the central junction.
  const centreY = (s: number): number => SKEW * (BOTTOM + 0.52 * s);
  const shoulderY = (s: number): number => SKEW * (BOTTOM + 0.82 * s);
  const junctionY = SKEW * (BOTTOM + (1.12 + swap * 1.04) * sacSize);
  const stemTopY = junctionY + 0.42 * sacSize;
  const attach = (side: -1 | 1, u: number): Vec3 => {
    const s = sacSizeAt(side, u);
    return [sacX(side) - side * 0.38 * s, shoulderY(s), sacZ(side) * 0.72];
  };

  // ---- The two sacs: solid turned lobes trading volume, one shrinking as the other fills.
  const posOf = (side: -1 | 1) => (u: number): Vec3 => {
    const s = sacSizeAt(side, u);
    return [sacX(side), side < 0 ? awayL : awayR, BOTTOM + 0.5 * s];
  };
  fx.mesh({
    name: 'sacs', geometry: SAC, pos: posOf(-1), size: sizeL, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.38,
    close: { size: CLOSE }, fallback: 'none',
  });
  fx.mesh({
    name: 'sacs', geometry: SAC, pos: posOf(1), size: sizeR, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.38,
    close: { size: CLOSE }, fallback: 'none',
  });

  // ---- The airway: a Y of real 3D tubes running from each shoulder to a central stem, swelling with the air.
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'airway', segments: 12,
      path: (s: number, u: number): Vec3 => {
        const a = attach(side, u);
        const b = Math.sin(Math.PI * s);
        return [
          a[0] + (shift - a[0]) * s - side * 0.1 * b,
          a[1] + (junctionY - a[1]) * s + 0.05 * b,
          a[2] + (0 - a[2]) * s + 0.14 * b,
        ];
      },
      width: (u: number): number => tube * (1 + 0.24 * kick * trade(u) * side),
      taper: (s: number): number => 1.08 - 0.32 * s,
      color: ['primary', 'accent', 'core'],
      glow: 0.55, close: { size: CLOSE, alpha: CLOSE },
    });
  }
  fx.ribbon({
    name: 'airway', segments: 10,
    path: (s: number): Vec3 => {
      const b = Math.sin(Math.PI * s);
      return [shift + 0.02 * b, junctionY + (stemTopY - junctionY) * s, 0.12 * b - 0.05 * s];
    },
    width: (u: number): number => tube * (1.1 + 0.24 * kick * beat(u)),
    taper: (s: number): number => 1.05 - 0.35 * s,
    color: ['core', 'accent', 'primary'],
    glow: 0.6, close: { size: CLOSE, alpha: CLOSE },
  });

  // ---- Glow around each sac, brightening together on every shared beat.
  for (const side of [-1, 1] as const) {
    const x = sacX(side), z = sacZ(side);
    const at = (u: number): Vec3 => [x, centreY(sacSizeAt(side, u)), z];
    if (flat) {
      // Flat themes get an ink-ringed halo just outside each squashed sac outline, pulsing on the shared beat.
      const wide = (u: number): number => sacSizeAt(side, u) * (0.7 + 0.05 * halo) * (0.94 + 0.08 * beat(u));
      fx.shape(ring, {
        name: 'halos', pos: at,
        size: [wide, (u): number => wide(u) * 0.76],
        color: 'accent', color2: 'primary', color3: 'core',
        alpha: (u): number => 0.55 + 0.4 * beat(u),
        glow: 0.35, close: { size: CLOSE, alpha: keys([0, 1], [0.6, 0.7], [1, 0]) },
        p: { radius: 0.88, width: 0.04 + 0.07 * halo, bloom: 0.4 },
      });
    } else {
      fx.shape(glow, {
        name: 'halos', pos: at,
        size: (u): number => sacSizeAt(side, u) * (0.46 + 0.15 * halo) * (0.92 + 0.12 * beat(u)),
        color: 'primary', color2: 'accent',
        alpha: (u): number => (0.14 + 0.36 * beat(u)) * (0.45 + 0.55 * halo),
        glow: 0.9, close: { size: CLOSE, alpha: keys([0, 1], [0.6, 0.6], [1, 0]) },
        p: { radius: 1, power: 1.7 },
      });
    }
  }

  // ---- Floor pulse: a soft pool under the pair and an expanding ring on every beat, laid on the ground.
  fx.shape(disc, {
    name: 'pulse', space: 'ground', pos: [0, 0, 0.012],
    size: (u): number => reach * 0.82 * (0.94 + 0.1 * beat(u)),
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: (u): number => (flat ? 0.72 : 0.5) * (0.45 + 0.55 * beat(u)),
    glow: 0.4, close: { size: CLOSE, alpha: keys([0, 1], [0.6, 0.6], [1, 0]) },
    p: { radius: 0.84, hole: -0.1, bloom: 0.9 },
  });
  fx.shape(ring, {
    name: 'pulse', space: 'ground', pos: [0, 0, 0.03], dur: 1, at: 0.5,
    size: reach * 1.1,
    color: 'accent', color2: 'primary', color3: 'core',
    alpha: keys([0, 0.9], [0.2, 1], [1, 0]),
    glow: 0.65, close: { alpha: keys([0, 1], [0.5, 0], [1, 0]) },
    p: {
      radius: (u): number => 0.2 + 0.68 * ease.outCubic(clamp01(u)),
      width: (u): number => 0.13 * (1 - clamp01(u)) + 0.02,
    },
  });

  // ---- Air motes: on each half of the breath they stream from the shrinking sac into the filling one,
  // arcing out through space with real depth.
  const moteY = SKEW * (BOTTOM + 0.52 * sacSize);
  const flow = (fromSide: -1 | 1, toSide: -1 | 1, at: number): void => {
    const x0 = sacX(fromSide), x1 = sacX(toSide);
    const z0 = sacZ(fromSide), z1 = sacZ(toSide);
    const dir = x1 > x0 ? 0 : Math.PI;
    fx.sprites({
      name: 'air', at, sprite: 'mote', count: Math.max(1, Math.round(motes * k)),
      emit: 0.55, life: [0.3, 0.45],
      from: { shape: 'disc', r: 0.42 * sacSize, at: [x0, moteY] },
      dir, spread: 0.55, speed: [1, 2.6], drag: 0.8,
      pull: { to: [x1, moteY], over: keys([0, 0], [0.15, 0.04], [1, 0.72]) },
      size: [moteSize * 0.7, moteSize * 1.35],
      sizeOver: keys([0, 0.6], [0.45, 1.1], [1, 0.4]),
      alphaOver: keys([0, 0], [0.1, 1], [0.72, 1], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.9,
      depthOffset: (p) => z0 + (z1 - z0) * p.u + Math.sin(Math.PI * p.u) * (0.14 + 0.44 * p.r[3]),
      close: { size: keys([0, 1], [0.65, 0.12], [1, 0]) },
    });
  };
  flow(1, -1, 0.5);
  flow(-1, 1, 1.5);

  // ---- Ending: on stop the sacs empty (CLOSE) and one last breath leaves the stem.
  const stemTop: Vec3 = [shift, stemTopY, 0];
  fx.sprites({
    name: 'air', when: 'stop', at: 0.02, sprite: 'mote',
    count: Math.max(2, Math.round(motes * 0.7 * k)),
    life: [0.24, 0.42], from: { shape: 'disc', r: 0.16 * sacSize, at: [stemTop[0], stemTop[1]] },
    dir: Math.PI / 2, spread: 1.1, speed: [0.5, 1.5], drag: 2.2, gravity: -0.5,
    size: [moteSize * 0.7, moteSize * 1.3],
    alphaOver: keys([0, 0], [0.15, 1], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.8,
    depthOffset: (p) => (p.r[3] - 0.5) * 0.35 * p.u + stemTop[2],
  });
  fx.shape(ring, {
    name: 'pulse', when: 'stop', space: 'ground', pos: [0, 0, 0.03],
    size: reach * 1.1,
    color: 'accent', color2: 'primary', color3: 'core',
    alpha: keys([0, 1], [0.9, 0]),
    glow: 0.65,
    p: {
      radius: (u): number => 0.32 + 0.56 * ease.outCubic(clamp01(u)),
      width: (u): number => 0.11 * (1 - clamp01(u)) + 0.015,
    },
  });

  fx.sound('hum', { loop: true, volume: 0.45 });
  fx.sound('hiss', { when: 'stop', volume: 0.4, pitch: 0.9 });
}

export default defineEffect({
  id: 'ambient.lung-sacs-pulse',
  title: 'Lung air sacs pulsing together',
  category: 'ambient',
  use: 'Play over a creature or its chest to show a pair of air sacs trading air in one shared, steady breathing rhythm.',
  find: {
    en: ['lung air sacs pulsing together', 'paired air sacs trading air', 'breathing lungs in sync', 'two sacs inflating and deflating', 'pulsing air bladders'],
    zh: ['肺气囊同步脉动', '成对气囊交替胀缩', '呼吸气囊一起搏动'],
  },
  events: ['heal', 'buff.regen'],
  timing: 'sustained',
  duration: DURATION,
  release: RELEASE,
  center: [0, 1.15],
  extent: 2.5,
  extentMax: 3.45,
  elemental: true,
  kind: 'glow',
  objects: ['sacs', 'airway'],
  params: {
    span: { default: 1, min: 0.82, max: 1.22, about: 'Distance from the midline to each sac centre, in units.' },
    sacSize: { default: 1.45, min: 1.28, max: 1.92, about: 'Height of each resting sac, in units.' },
    swap: { default: 0.32, min: 0.12, max: 0.44, about: 'Share of its size each sac gives up as the other fills.' },
    motes: { default: 22, min: 4, max: 40, about: 'Air motes that travel from the shrinking sac into the filling one on each half breath.' },
    moteSize: { default: 0.1, min: 0.06, max: 0.15, about: 'Size of one air mote, in units.' },
    reach: { default: 1.35, min: 0.9, max: 1.9, about: 'Reach of the pulse pool and ring on the floor, in units.' },
    tube: { default: 0.19, min: 0.1, max: 0.3, about: 'Width of the airway tubes, in units.' },
    halo: { default: 1, min: 0.7, max: 1.45, about: 'How far and how brightly the glow around each sac reaches, in sac heights.' },
  },
  variants: {
    rapid: {
      about: 'Quick, shallow breaths with a strong trade between two small warm sacs.',
      colors: ['#ff9b52', '#c2392b', '#ffe6b0'], speed: 1.65,
      params: { span: 0.86, sacSize: 1.32, swap: 0.42, motes: 30, moteSize: 0.09, reach: 1.15, tube: 0.16, halo: 0.8 },
    },
    deep: {
      about: 'Slow, deep lungfuls trade almost half a sac at a time in cool ocean blue.',
      colors: ['#63d3ff', '#1a5aa6', '#dcf7ff'], speed: 0.62,
      params: { span: 1.16, sacSize: 1.84, swap: 0.4, motes: 10, moteSize: 0.12, reach: 1.8, tube: 0.27, halo: 1.35 },
    },
    verdant: {
      about: 'A gentle mossy green breath where the floor pulse is held back so the sacs carry the rhythm.',
      colors: ['#9cf07a', '#2f7a3a', '#f4ffe0'], speed: 0.85,
      params: { span: 1.05, sacSize: 1.6, swap: 0.26, motes: 34, moteSize: 0.12, reach: 1.2, tube: 0.24, halo: 1.1 },
      parts: { pulse: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
