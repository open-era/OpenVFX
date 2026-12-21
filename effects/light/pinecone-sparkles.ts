import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';

type Param = 'size' | 'girth' | 'scales' | 'flare' | 'turns' | 'sparkles' | 'twinkle' | 'motes' | 'rise' | 'halo';

interface Row {
  /** Height of the row in base units. */
  z: number;
  /** Ring radius in base units. */
  r: number;
  /** Scale radius in base units. */
  s: number;
  /** Outward lean in radians. */
  lean: number;
  /** Share of the base scale count in this row. */
  share: number;
}

/** Seven spiral rows of scales: a compact ovoid cone, broadest just below the middle. */
const ROWS: readonly Row[] = [
  { z: 0.28, r: 0.17, s: 0.19, lean: 2.22, share: 0.90 },
  { z: 0.48, r: 0.24, s: 0.22, lean: 2.06, share: 0.98 },
  { z: 0.69, r: 0.29, s: 0.235, lean: 1.90, share: 1.00 },
  { z: 0.90, r: 0.29, s: 0.235, lean: 1.72, share: 1.00 },
  { z: 1.10, r: 0.24, s: 0.22, lean: 1.52, share: 0.96 },
  { z: 1.28, r: 0.17, s: 0.20, lean: 1.28, share: 0.86 },
  { z: 1.44, r: 0.09, s: 0.17, lean: 1.02, share: 0.74 },
];

const GOLDEN = 2.39996;
const MID = 0.78;

/** Face, shade and rim roles for a row: darker scales at the foot, bright ones at the tip. */
function rowRoles(j: number): { color: 'primary' | 'secondary' | 'accent'; color2: 'primary' | 'secondary' | 'accent'; color3: 'primary' | 'secondary' | 'accent' } {
  if (j < 2) return { color: 'secondary', color2: 'primary', color3: 'accent' };
  if (j < 5) return { color: 'primary', color2: 'secondary', color3: 'accent' };
  return { color: 'accent', color2: 'secondary', color3: 'primary' };
}

function builder(calm: boolean) {
  return function build(fx: Fx<Param>): void {
    make(fx, calm);
  };
}

/** Shared by the normal and reduced-motion builds so parts, colours and sounds never drift apart. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { size, girth, scales, flare, turns, sparkles, twinkle, motes, rise, halo } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  // Flat themes swell marks smaller than 0.8 units by up to `chunk`; scale them back so glints stay crisp stars.
  const mark = flat ? 1 / Math.max(1, fx.look.chunk) : 1;
  const lightGlow = flat ? 0.45 : 0.9;
  const twist = fx.rand.range(0, TAU);
  const spin = calm ? 0 : Math.round(turns);
  const lift = rise * (calm ? 0.5 : 1);
  const closeSize = { size: keys([0, 1], [0.55, 0]) };

  // The pinecone: a stack of spiral rows of faceted scales, every row turning about the vertical axis together.
  // A solid heart tucked inside the scales is drawn first so the scales cover it in flat hosts too.
  fx.mesh({
    name: 'pinecone',
    geometry: 'column',
    count: 1,
    pos: [0, 0, 0.52 * size],
    radius: 0,
    size: 0.72 * size * girth,
    tilt: 0,
    variation: 0,
    color: 'secondary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.2,
    emissive: 0.04,
    fallback: 'none',
    close: closeSize,
  });
  for (let j = 0; j < ROWS.length; j += 1) {
    const row = ROWS[j]!;
    const count = Math.max(3, Math.round(scales * row.share));
    const phase = twist + j * GOLDEN;
    const roles = rowRoles(j);
    fx.mesh({
      name: 'pinecone',
      geometry: 'chunks',
      count,
      pos: [0, 0, row.z * size],
      radius: row.r * girth * size,
      size: row.s * size,
      tilt: row.lean * flare,
      rot: (u: number) => phase + TAU * spin * u,
      speed: 0,
      lift: 0,
      gravity: 0,
      spin: 0,
      variation: 0.24,
      color: roles.color,
      color2: roles.color2,
      color3: roles.color3,
      rim: 0.5,
      emissive: 0.16,
      fallback: 'none',
      close: closeSize,
    });
  }
  // A short stalk at the foot swings round as the cone turns, so the rotation reads at a glance.
  fx.mesh({
    name: 'pinecone',
    geometry: 'column',
    count: 1,
    pos: [0, 0, 0.27 * size],
    radius: 0.13 * size * girth,
    size: 0.34 * size,
    tilt: 2.45,
    rot: (u: number) => twist + 1.3 + TAU * spin * u,
    variation: 0,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.42,
    emissive: 0.12,
    fallback: 'none',
    close: closeSize,
  });

  // Twinkling glints scattered over and around the scales in three dimensions.
  fx.field({
    name: 'sparkles',
    sprite: 'flare',
    rate: sparkles * 1.6 * fx.intensity,
    life: calm ? [0.75, 1] : [0.5, 0.75],
    from3d: { shape: 'sphere', r: 0.52 * size * girth, at: [0, MID * size, 0] },
    speed: 0,
    size: [twinkle * 0.5 * k * mark, twinkle * 1.3 * k * mark],
    sizeOver: keys([0, 0], [0.2, 1], [0.6, 1], [1, 0]),
    alphaOver: keys([0, 0], [0.16, 1], [0.56, 0.95], [1, 0]),
    color: ['core', 'core', 'accent'],
    glow: lightGlow,
    close: closeSize,
  });

  // Loose sparkle motes that lift off the scales and float upward.
  fx.field({
    name: 'motes',
    sprite: 'mote',
    rate: motes * 1.6 * fx.intensity,
    life: calm ? [0.75, 1] : [0.6, 0.75],
    from3d: { shape: 'sphere', r: 0.4 * size * girth, at: [0, (MID - 0.06) * size, 0] },
    speed: [0.05 * lift, 0.3 * lift],
    gravity: -1.5 * lift,
    drag: 0.4,
    size: [twinkle * 0.38 * k * mark, twinkle * 0.78 * k * mark],
    sizeOver: keys([0, 0.5], [0.3, 1], [1, 0.35]),
    alphaOver: keys([0, 0], [0.2, 0.85], [0.7, 0.6], [1, 0]),
    color: ['accent', 'core', 'core'],
    glow: flat ? 0.45 : 0.7,
    close: closeSize,
  });

  // Soft halo: a light in 3D hosts, a glow in soft styles and a fine ring in flat ones.
  if (soft) {
    fx.shape(glow, {
      name: 'halo',
      pos: [0, MID * size],
      size: (u: number) => 0.92 * halo * size * k * (1 + 0.03 * Math.sin(TAU * 2 * u)),
      color: 'secondary',
      color2: 'primary',
      alpha: 0.34,
      glow: 0.75,
      p: { radius: 1, power: 2 },
      close: { size: keys([0, 1], [0.78, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'halo',
      pos: [0, MID * size],
      size: 0.88 * halo * size * k,
      color: 'primary',
      color2: 'accent',
      alpha: 0.4,
      p: { radius: 0.84, width: 0.045, bloom: 0.3 },
      close: { size: keys([0, 1], [0.78, 0]) },
    });
  }
  fx.light({
    name: 'halo',
    color: 'primary',
    intensity: (u: number) => 0.42 + 0.16 * Math.sin(TAU * 2 * u),
    radius: 1.7 * size,
    pos: [0, MID * size],
    close: { alpha: keys([0, 1], [0.6, 0]) },
  });

  // A ground shadow anchors the cone on the floor.
  fx.shape(disc, {
    name: 'shadow',
    space: 'ground',
    pos: [0, 0.02],
    size: [0.58 * size * girth, 0.16 * size * girth],
    color: 'dark',
    color2: 'dark',
    alpha: 0.42,
    glow: 0,
    p: { radius: 0.9, hole: -0.1, bloom: 0 },
    close: { size: keys([0, 1], [0.72, 0]) },
  });

  fx.sound('sparkle', { loop: true, volume: 0.32, pitch: 1.15 });
}

export default defineEffect({
  id: 'light.pinecone-sparkles',
  title: 'Pinecone sparkles',
  category: 'light',
  use: 'Place at ground level as a small display piece or pickup: a pinecone turning slowly on its axis with glints twinkling across its scales.',
  find: {
    en: ['sparkles on rotating pinecone', 'turning pinecone glints', 'twinkling pine cone', 'glittering pinecone ornament', 'spinning cone sparkles'],
    zh: ['旋转松果上的闪光', '松果闪烁', '旋转松果', '松果亮片'],
  },
  events: ['ambient.fireflies', 'ui.target'],
  timing: 'loop',
  duration: 3,
  release: 0.6,
  attack: 0,
  extent: 1.08,
  extentMax: 1.7,
  center: [0, 0.86],
  kind: 'glints',
  objects: ['pinecone'],
  params: {
    size: { default: 1, min: 0.75, max: 1.3, about: 'Overall height of the pinecone in units.' },
    girth: { default: 1, min: 0.8, max: 1.35, about: 'How broad the pinecone is relative to its height.' },
    scales: { default: 8, min: 5, max: 11, about: 'Scales around each spiral row of the cone.' },
    flare: { default: 1, min: 0.82, max: 1.18, about: 'How far the scales open outward: low tucks them close, high splays them wide.' },
    turns: { default: 1, min: 1, max: 2, about: 'Full revolutions the pinecone makes each loop.' },
    sparkles: { default: 56, min: 16, max: 74, about: 'Glints twinkling over the scales at once.' },
    twinkle: { default: 0.14, min: 0.09, max: 0.2, about: 'Half-width of each glint in units.' },
    motes: { default: 16, min: 5, max: 38, about: 'Sparkle motes drifting off the cone each second.' },
    rise: { default: 0.42, min: 0.2, max: 0.8, about: 'How briskly the loose motes float upward.' },
    halo: { default: 0.9, min: 0.55, max: 1.2, about: 'Size of the soft glow round the pinecone.' },
  },
  variants: {
    glassy: {
      about: 'A cool glass ornament turning twice as fast with bright, wide glints.',
      colors: ['#9fe8ff', '#3b6fd6', '#ffffff'],
      params: { turns: 2, flare: 0.9, sparkles: 70, twinkle: 0.17, motes: 22, halo: 1.05 },
    },
    festive: {
      about: 'A warm red-and-gold pinecone with a quick turn and a dense glitter of sparkles.',
      colors: ['#ff3b3b', '#8a1220', '#ffd166'],
      params: { turns: 2, scales: 9, flare: 1.1, sparkles: 72, twinkle: 0.15, motes: 24 },
    },
    bare: {
      about: 'Only the glints, rising motes and halo, for a game that draws its own pinecone.',
      objects: false,
      colors: ['#ffe9a8', '#b05a1a', '#fff6c8'],
      params: { turns: 2, sparkles: 52, motes: 20, halo: 0.6 },
    },
    mini: {
      about: 'A small, slowly turning pinecone for a trinket or inventory icon.',
      params: { size: 0.78, scales: 6, sparkles: 28, motes: 7, twinkle: 0.095, turns: 1 },
    },
  },
  build: builder(false),
  reduced: builder(true),
});
