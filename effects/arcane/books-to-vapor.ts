import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { vaporCurl, vaporPuff } from '../../shapes/books-to-vapor.ts';

type P = 'books' | 'height' | 'width' | 'dissolve' | 'rise' | 'plume' | 'motes' | 'swirl' | 'lean';

const DURATION = 2.05;
const STAGGER = 0.17;

/** A closed rounded plate in the extrude plane [right, up]. */
function plate(x0: number, x1: number, y0: number, y1: number, r: number, seg = 2): Vec2[] {
  const w = x1 - x0;
  const h = y1 - y0;
  const rr = Math.max(0.004, Math.min(r, w / 2 - 0.004, h / 2 - 0.004));
  const corners: readonly (readonly [number, number, number])[] = [
    [x1 - rr, y0 + rr, -Math.PI / 2],
    [x1 - rr, y1 - rr, 0],
    [x0 + rr, y1 - rr, Math.PI / 2],
    [x0 + rr, y0 + rr, Math.PI],
  ];
  const pts: Vec2[] = [];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= seg; i += 1) {
      const a = a0 + (i / seg) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
  }
  return pts;
}

/** A plain rectangle outline, counterclockwise. */
function rect(x0: number, x1: number, y0: number, y1: number): Vec2[] {
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
}

function make(fx: Fx<P>, calm: boolean): void {
  const { books, height, width, dissolve, rise, plume, motes, swirl, lean } = fx.p as Record<P, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const swirlEff = swirl * (calm ? 0.35 : 1);
  const riseEff = rise * (calm ? 0.78 : 1);
  const leanEff = lean * k * (calm ? 0.35 : 1);

  const n = Math.max(1, Math.min(3, Math.round(books)));
  const W = width * k;
  const H = height * k;
  const D = W * 0.42;
  const spacing = W * 1.22 + 0.04 * k;
  const rowHalf = ((n - 1) / 2) * spacing + W / 2;
  const phase = fx.rand.range(0, TAU);

  // Floor contact: a soft ring of glowing mist where the row stands, swelling as the books give way.
  const ringW = (rowHalf + 0.2 + 0.28 * plume) / 0.66;
  const ringD = (0.34 + 0.38 * plume) * k / 0.66;
  fx.shape(ring, {
    name: 'floorRing', space: 'ground',
    dur: DURATION * 0.9,
    pos: [0, 0, 0.012],
    size: [(u) => ringW * (0.82 + 0.28 * ease.outCubic(u)), (u) => ringD * (0.82 + 0.28 * ease.outCubic(u))],
    color: 'primary', color2: 'accent', color3: 'core',
    glow: soft ? 0.5 : 0.14,
    alpha: keys([0, 0], [0.07, 0.7], [0.34, 0.5], [0.72, 0.2], [1, 0]),
    p: { radius: 0.66, width: (u) => 0.1 * (1 - 0.88 * u * u), bloom: 0.5 + 0.45 * swirl },
  });

  // One upright book per slot in the row, each solid from two extruded plates: the cover board and the
  // page block showing at the fore-edge. All books share the part 'books'; each dissolves on its own clock.
  const xs: number[] = [];
  const dzs: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const x = (i - (n - 1) / 2) * spacing;
    const dz = (i - (n - 1) / 2) * 0.15 * k + fx.rand.range(-0.035, 0.035);
    xs.push(x);
    dzs.push(dz);
    const start = 0.1 + i * STAGGER + fx.rand.range(0, 0.04);
    const yaw = fx.rand.range(-0.08, 0.08) + (i - (n - 1) / 2) * 0.12;
    const baseTilt = fx.rand.range(-0.025, 0.025);
    const leanSign = n > 1 ? (i < (n - 1) / 2 ? 1 : -1) : fx.rand.sign();
    const sway = fx.rand.range(-1, 1) * 0.05;
    const progress = (u: number): number => clamp01((u * DURATION - start) / dissolve);
    const erode = (u: number): number => ease.smooth(progress(u));
    const rot = (u: number): number => yaw + sway * progress(u);
    const tilt = (u: number): number => baseTilt + leanSign * leanEff * Math.pow(progress(u), 1.35);
    const pos = (u: number): [number, number, number] => [x, dz, H * 0.16 * ease.outCubic(progress(u))];

    const cut = W * 0.19;
    const cover = { kind: 'extrude' as const, outline: plate(-W / 2, W / 2 - cut, 0, H, 0.035 * k, 2), depth: D, bevel: 0.012 * k };
    const pages = { kind: 'extrude' as const, outline: rect(W / 2 - cut - 0.01 * k, W / 2, H * 0.035, H * 0.965), depth: D * 0.9 };
    fx.mesh({
      name: 'books', geometry: pages, size: 1, pos, rot, tilt, erode, variation: 0,
      color: 'core', color2: 'accent', color3: 'primary',
      rim: 0.24, emissive: soft ? 0.07 : 0.03, fallback: 'none',
    });
    fx.mesh({
      name: 'books', geometry: cover, size: 1, pos, rot, tilt, erode, variation: 0,
      color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.3, emissive: soft ? 0.05 : 0.02, fallback: 'none',
    });

    // A billowing plume lifts off each book as it erodes.
    const startV = 0.1 + i * STAGGER * 0.95;
    const durV = Math.max(0.6, Math.min(1.7, DURATION - startV - 0.16));
    const drift = fx.rand.range(-0.2, 0.2) * k;
    fx.volume({
      name: 'vapor', material: 'steam', fallback: vaporPuff,
      at: startV, dur: durV,
      pos: (u) => [
        x + drift * u + Math.sin(phase + u * 2.4) * 0.08 * k * u * (0.4 + swirlEff),
        H * 0.32 + (H * 0.5 + riseEff * 0.78) * ease.outCubic(u),
        dz - 0.03 * u,
      ],
      size: (u) => plume * k * (0.42 + 1.06 * ease.outCubic(u)) * (1 - u ** 5),
      thickness: 0.82, density: 1, turbulence: (0.45 + 0.6 * swirl) * (calm ? 0.6 : 1), flow: 0.35 + 0.3 * swirl,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.08 : 0,
      alpha: keys([0, 0], [0.16, 0.92], [0.58, 0.72], [1, 0]),
      p: { age: (u) => clamp01(u * 1.02), light: (u) => 2.1 - 1.4 * u, relief: 0.6 + 0.55 * swirl },
    });
  }

  // One tall curl of flowing vapor climbs out of the middle of the row.
  const wispX = (fx.rand.range(-0.2, 0.2)) * k;
  const wispZ = fx.rand.range(-0.08, 0.08);
  fx.volume({
    name: 'vapor', material: 'steam', fallback: vaporCurl,
    at: 0.32, dur: Math.min(1.68, DURATION - 0.32 - 0.12),
    pos: (u) => [
      wispX + Math.sin(phase + 3.1 * u) * 0.1 * k * u * (0.4 + swirlEff),
      H * 0.45 + (H * 0.45 + riseEff * 0.62) * ease.outCubic(u),
      wispZ - 0.04 * u,
    ],
    size: [
      (u) => plume * k * (0.75 + 0.45 * ease.outCubic(u)) * (1 - u ** 4),
      (u) => (H * 0.28 + riseEff * 0.34) * (0.42 + 0.58 * ease.outCubic(u)) * (1 - u ** 4),
    ],
    thickness: 0.95, density: 0.95, turbulence: (0.5 + 0.6 * swirl) * (calm ? 0.55 : 1), flow: 0.4 + 0.3 * swirl,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.07 : 0,
    alpha: keys([0, 0], [0.16, 0.85], [0.58, 0.68], [1, 0]),
    p: { age: (u) => clamp01(u * 1.03), sway: 0.55 + 0.55 * swirl, width: 0.62 + 0.2 * plume },
  });

  // Luminous motes boil off the dissolving books, filling a box through the row and drifting upward.
  const span = rowHalf * 2 + 0.12 * k;
  fx.field({
    name: 'motes', sprite: 'mote',
    count: Math.round(motes * fx.intensity),
    emit: 0.58,
    life: [0.85, 1.28],
    from3d: { shape: 'box', w: span * 0.94, h: H * 0.82, d: 0.5 * k + 0.12, at: [0, H * 0.56, 0] },
    dir: Math.PI / 2, spread: 1.05,
    speed: [0.2 * k, (calm ? 0.7 : 1.15) * k],
    gravity: -(0.45 + 0.2 * riseEff) * k,
    drag: 0.85,
    flow: { strength: (0.12 + 0.28 * swirl) * (calm ? 0.4 : 1), scale: 0.55, scroll: 1.25, z: 0.25 },
    size: [0.038 * k, 0.085 * k],
    aspect: [0.8, 1.5],
    sizeOver: keys([0, 0.15], [0.14, 1], [0.62, 0.78], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.58, 0.72], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'],
    rot: [0, TAU],
    spin: [-1.6, 1.6],
    glow: soft ? 0.9 : 0.4,
  });

  fx.light({
    name: 'vapor', color: 'accent',
    pos: [0, H * 0.62, 0.18],
    radius: (rowHalf + 1.3 + rise * 0.3) * k,
    intensity: keys([0, 0.15], [0.25, 0.65], [0.72, 0.35], [1, 0]),
  });

  fx.sound('hiss', { at: 0.05, volume: 0.42, pitch: 1.05 });
  fx.sound('shimmer', { at: 0.3, volume: 0.16, pitch: 1.35 });
}

export default defineEffect({
  id: 'arcane.books-to-vapor',
  title: 'Books turning into vapor',
  category: 'arcane',
  use: 'Place at a shelf or row of books when a spell or curse dissolves them into rising vapor and drifting motes.',
  find: {
    en: ['books turning into vapor', 'books dissolve into mist', 'vanishing books', 'library books evaporate', 'spellbook turns to steam'],
    zh: ['书本化成水汽', '书籍溶解成雾', '书变成蒸汽', '书页蒸发'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 1.85,
  extentMax: 2.7,
  center: [0, 1.22],
  kind: 'vapour',
  objects: ['books'],
  params: {
    books: { default: 3, min: 1, max: 3, about: 'How many upright books stand in the row and dissolve, rounded to a whole number.' },
    height: { default: 1.25, min: 0.95, max: 1.55, about: 'Height of the books in units.' },
    width: { default: 0.56, min: 0.42, max: 0.72, about: 'Width of each book cover.' },
    dissolve: { default: 0.78, min: 0.45, max: 1.15, about: 'Seconds each book takes to erode into vapor.' },
    rise: { default: 1.65, min: 1.05, max: 2.35, about: 'How far the vapor climbs above the books.' },
    plume: { default: 0.42, min: 0.28, max: 0.62, about: 'Half-size of each rising vapor plume.' },
    motes: { default: 200, min: 60, max: 360, about: 'Number of glowing motes boiling off the books.' },
    swirl: { default: 0.75, min: 0.25, max: 1.25, about: 'How strongly the vapor billows and the motes curl as they rise.' },
    lean: { default: 0.16, min: 0, max: 0.42, about: 'How far the books tip over as they dissolve; 0 keeps them upright.' },
  },
  variants: {
    tome: {
      about: 'One tall heavy grimoire slowly exhales a broad violet plume into its own rising mist.',
      colors: ['#9a6bff', '#3d1f8f', '#ffd27a', '#fff4e0'],
      params: { books: 1, height: 1.5, width: 0.68, dissolve: 1.05, rise: 1.9, plume: 0.52, motes: 200, swirl: 0.7, lean: 0.1 },
      speed: 0.9,
    },
    quickSteam: {
      about: 'Two thin books flash away in a fast cold burst of cyan steam and sharp bright motes.',
      colors: ['#8ff3ff', '#1d6aa8', '#e8ffff', '#ffffff'],
      params: { books: 2, dissolve: 0.48, rise: 1.15, plume: 0.36, motes: 360, swirl: 1.15, lean: 0.22 },
      speed: 1.35,
    },
    thickBank: {
      about: 'Three books sink into a heavy rose-gold bank of billowing cloud with a dense drift of motes.',
      colors: ['#ffb3d9', '#8f2a6b', '#ffe7a8', '#fff6f0'],
      params: { books: 3, dissolve: 0.95, rise: 1.5, plume: 0.6, swirl: 1.2, motes: 340, lean: 0.14 },
      speed: 0.85,
    },
    bareMist: {
      about: 'Only the rising vapor, motes and floor ring, for a game that already draws its own books.',
      parts: { books: { off: true } },
      params: { books: 3, plume: 0.5, motes: 300, rise: 1.75 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
