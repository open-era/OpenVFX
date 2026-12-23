import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { mirrorFrame, mirrorGleam, mirrorLand, mirrorSky, sleeveWrap } from '../../shapes/sleeve-mirror-hillside.ts';

type Params = 'radius' | 'crest' | 'sun' | 'sheen' | 'folds' | 'trim' | 'motes' | 'glints' | 'spread';

const DURATION = 2.6;
const UP = Math.PI / 2;
// Quad half-size in effect units at radius 1: the gold frame, glass and sleeve fit inside it.
const QUAD = 1.40;
// The mirror opens, holds and shrinks shut before DURATION so the play ends empty.
const MIRROR_DUR = DURATION * 0.9;
// Centre of the glass oval as a share of the quad half-size.
const GLASS_Y = 0.24;
const BASE = 0.965;
const oval = Array.from({ length: 36 }, (_, i) => {
  const a = i * Math.PI / 18;
  // Inset the lower edge inside the beaded rim in the foreshortened flat projection.
  return [0.526 * Math.cos(a), GLASS_Y + 0.015 + 0.645 * Math.sin(a)] as const;
});

/** Shared builder for the full and reduced-motion plays (`calm` stills the glint and slows the motes). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, crest, sun, sheen, folds, trim, motes, glints, spread } = fx.p as Record<Params, number>;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const salt = fx.rand.range(0.08, 0.92);
  const quad = QUAD * radius;
  const reach = Math.sqrt(radius);

  // The whole mirror pops open, holds while the hillside clears, then shrinks shut to nothing.
  const size = (u: number): number => {
    if (u < 0.12) return quad * (0.20 + 0.80 * ease.outBack(u / 0.12));
    if (u < 0.86) return quad;
    const s = 1 - ease.inCubic(Math.min(1, (u - 0.86) / 0.14));
    return flat && s < 0.22 ? 0 : quad * s;
  };
  const reveal = keys([0, 0], [0.14, 0], [0.58, 1], [0.93, 1], [1, 1]);
  const sweep = (u: number): number => -1.05 + 2.15 * ease.inOut(Math.min(1, Math.max(0, (u - 0.40) / 0.45)));

  // The silver and the gilding sit just proud of the bevel, centred on the play origin.
  const face = (z: number) => ({
    facing: 'upright' as const,
    pos: (u: number) => [0, 0, z * size(u)] as const,
  });
  const mounting = { name: 'frame', dur: MIRROR_DUR, size, color: 'accent', color2: 'secondary',
    color3: 'core', emissive: 0, fallback: 'none' } as const;
  fx.mesh({ ...mounting, geometry: { kind: 'extrude', outline: oval, depth: 0.16, bevel: 0.028 } });
  fx.mesh({ ...mounting, geometry: { kind: 'lathe', segments: 16, profile: [
    [0.11, 0.045 - BASE], [0.11, 0.14 - BASE], [0.038, 0.49 - BASE], [0.055, 0.505 - BASE], [0.055, 0.536 - BASE], [0.04, 0.68 - BASE],
  ] } });
  fx.mesh({ ...mounting, geometry: { kind: 'extrude', depth: 0.095, bevel: 0.012,
    outline: [[0, 1.84 - BASE], [0.06, 1.90 - BASE], [0, 1.96 - BASE], [-0.06, 1.90 - BASE]] } });

  // 1. The mirror glass: silver clearing from the top into sky and a rising sun.
  fx.shape(mirrorSky, {
    ...face(0.082),
    name: 'hillside',
    dur: MIRROR_DUR,
    size,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: 0,
    p: { reveal, sun, salt },
  });

  // 2. The miniature hills and the tarn holding the sky, rising from the bottom of the glass.
  fx.shape(mirrorLand, {
    ...face(0.087),
    name: 'hillside',
    dur: MIRROR_DUR,
    size,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0,
    p: { reveal, crest, salt },
  });

  // 3. A band of sheen crossing the glass once the hillside stands.
  fx.shape(mirrorGleam, {
    ...face(0.092),
    name: 'gleam',
    dur: MIRROR_DUR,
    size,
    color: 'core',
    color2: 'accent',
    glow: 0,
    p: { track: sweep, width: sheen },
  });

  // 4. The gilt frame, finial and grip of the hand mirror.
  fx.shape(mirrorFrame, {
    ...face(0.10),
    name: 'frame',
    dur: MIRROR_DUR,
    // Leave room to antialias the tip of the diamond without moving the rim.
    size: u => 1.08 * size(u),
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: 0,
    p: { glint: (u) => (calm ? Math.PI / 2 : 0.25 + 2.30 * ease.inOut(u)) },
  });

  // 5. The draped sleeve cuff wrapped around the grip.
  fx.mesh({ ...mounting, name: 'sleeve', color: 'primary', color3: 'accent',
    geometry: { kind: 'extrude', depth: 0.22, bevel: 0.025, outline: [
      [-0.575, 0.10 - BASE], [-0.485, 0.38 - BASE], [-0.27, 0.455 - BASE], [0, 0.49 - BASE], [0.27, 0.455 - BASE], [0.485, 0.38 - BASE],
      [0.575, 0.10 - BASE], [0.32, 0.045 - BASE], [0, -BASE], [-0.32, 0.045 - BASE],
    ] },
  });
  fx.shape(sleeveWrap, {
    ...face(0.115),
    name: 'sleeve',
    dur: MIRROR_DUR,
    size,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0,
    p: { folds, trim, salt },
  });

  // 6. Motes lifting out of the glass as the hillside opens, buoyant under negative gravity.
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    at: MIRROR_DUR * 0.17,
    emit: MIRROR_DUR * 0.36,
    count: Math.max(1, Math.round(motes * fx.intensity)),
    life: [0.5, 0.85],
    from: { shape: 'disc', r: 0.30 * quad, at: [0, 0.26 * quad] },
    depthOffset: p => quad * (0.10 + (0.12 + 0.35 * p.r[3]) * p.u),
    dir: UP,
    spread,
    speed: calm ? [0.25 * reach, 0.55 * reach] : [0.42 * reach, 0.92 * reach],
    gravity: -1.1,
    drag: 0.7,
    wobble: calm ? undefined : { amp: 0.07, freq: 1.6 },
    size: [0.055, 0.095],
    sizeOver: pix ? keys([0, 0.25], [0.18, 1], [0.76, 0.72], [1, 0]) : keys([0, 0.25], [0.2, 1], [0.82, 0.75], [1, 0.2]),
    alphaOver: pix ? undefined : keys([0, 0], [0.14, 1], [0.66, 1], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.95,
  });

  // 7. Twinkling glints across the glass and rim as the scene settles.
  fx.sprites({
    name: 'glints',
    sprite: 'spark',
    at: MIRROR_DUR * 0.34,
    emit: MIRROR_DUR * 0.42,
    count: Math.max(1, Math.round(glints * fx.intensity)),
    life: [0.18, 0.32],
    from: { shape: 'box', w: 0.84 * quad, h: 1.12 * quad, at: [0, GLASS_Y * quad] },
    depthOffset: p => quad * (0.11 + 0.035 * p.r[2]),
    speed: [0.05, 0.30],
    drag: 2.4,
    rot: [0, Math.PI],
    aspect: [1.25, 1.85],
    size: [0.055, 0.095],
    sizeOver: keys([0, 0.12], [0.2, 1], [0.68, 0.85], [1, 0]),
    alphaOver: pix ? undefined : keys([0, 0], [0.18, 1], [0.66, 1], [1, 0]),
    color: ['core', 'accent'],
    glow: 0.9,
  });

  // 8. Timed sounds and a light camera lift when the glass opens.
  fx.sound('shimmer', { at: MIRROR_DUR * 0.16, volume: 0.5, pitch: 1.05 });
  fx.sound('sweep', { at: MIRROR_DUR * 0.46, volume: 0.4, pitch: 1.2 });
  fx.sound('sparkle', { at: MIRROR_DUR * 0.62, volume: 0.62, pitch: 1.12 });
  if (!calm) fx.feel({ at: MIRROR_DUR * 0.12, shake: 0.05, zoom: 0.025 });
}

export default defineEffect({
  id: 'arcane.sleeve-mirror-hillside',
  title: 'Hillside in Sleeve Mirror',
  category: 'arcane',
  use: 'A small oval hand mirror clasped in a draped sleeve cuff clears its silver to show a miniature sunlit hillside and a pond that reflects the sky. Play it when a spell or charm reveals a hidden landscape in a pocket mirror.',
  find: {
    en: [
      'hillside appears in sleeve mirror',
      'hillside in sleeve mirror',
      'sleeve mirror',
      'miniature hillside reflection',
      'pocket mirror landscape',
      'hand mirror valley',
      'magic mirror scene',
    ],
    zh: ['袖中镜现山坡', '袖镜', '镜中山坡', '手镜风景', '迷你山景倒影', '魔镜映山'],
  },
  events: ['spell.cast', 'spawn', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  // Allow for the largest mirror opening above the planted cuff and the rising motes.
  extentMax: 3.25,
  elemental: true,
  kind: 'reflect',
  objects: ['frame', 'sleeve'],
  params: {
    radius: {
      default: 1.05,
      min: 0.78,
      max: 1.5,
      about: 'Half-size of the mirror, frame and sleeve in effect units.',
    },
    crest: {
      default: 0.55,
      min: 0.25,
      max: 0.85,
      about: 'How high the miniature hills rise inside the glass.',
    },
    sun: {
      default: 0.075,
      min: 0.045,
      max: 0.13,
      about: 'Radius of the sun inside the glass.',
    },
    sheen: {
      default: 0.04,
      min: 0.022,
      max: 0.07,
      about: 'Width of the travelling sheen band that crosses the glass.',
    },
    folds: {
      default: 3,
      min: 2,
      max: 5,
      about: 'Number of folds in the sleeve cloth; rounded to a whole number.',
    },
    trim: {
      default: 0.085,
      min: 0.045,
      max: 0.12,
      about: 'Width of the sleeve hem trim along the cuff opening.',
    },
    motes: {
      default: 14,
      min: 4,
      max: 28,
      about: 'How many motes lift out of the glass as the hillside appears.',
    },
    glints: {
      default: 9,
      min: 3,
      max: 20,
      about: 'How many glints twinkle across the glass and rim.',
    },
    spread: {
      default: 0.65,
      min: 0.25,
      max: 1.15,
      about: 'Fan angle in radians of the motes rising from the glass.',
    },
  },
  variants: {
    goldenHour: {
      about: 'A warm amber sunset hillside with a large low sun, wide trim and more glints.',
      colors: ['#ffb24a', '#7a3a28', '#ffe6a6', '#fff8dd'],
      speed: 0.9,
      params: { crest: 0.78, sun: 0.115, trim: 0.1, glints: 15, motes: 18 },
    },
    springMist: {
      about: 'A pale green morning with low soft ridges, a tiny sun, deep folds and many drifting motes.',
      colors: ['#6fe0b8', '#256b66', '#d8fff0', '#ffffff'],
      speed: 1.15,
      params: { crest: 0.32, sun: 0.05, sheen: 0.065, folds: 5, motes: 22, spread: 1.0 },
    },
    pocketTiny: {
      about: 'A compact quick hand mirror with a narrow sheen, two chunky folds and only a few glints.',
      speed: 1.3,
      params: { radius: 0.78, crest: 0.45, sun: 0.058, folds: 2, glints: 4, motes: 6 },
    },
    nightWell: {
      about: 'A deep indigo night mirror with a small pale sun, dense glints and no travelling sheen.',
      colors: ['#8fa8ff', '#1c2652', '#dfe9ff', '#ffffff'],
      params: { sun: 0.068, crest: 0.64, folds: 4, trim: 0.05, glints: 18, motes: 20 },
      parts: { gleam: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
