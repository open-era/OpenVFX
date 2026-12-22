import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { seedBed } from '../../shapes/seedling-rows.ts';

type Params = 'rows' | 'perRow' | 'spacing' | 'rowRise' | 'height' | 'leafSize' | 'thickness' | 'stagger' | 'motes';

/** Whole play length in seconds: a whole number of drawings in toon (15 fps) and pixel (12 fps). */
const DURATION = 3;
/** Screen height of the first row's planting furrow, and the height of its terrace step. */
const H0 = 0.26;
/** Distance into depth between rows, and the depth of each terrace step. */
const ROW_DEPTH = 1.05;
/** Quads along one stem ribbon and along one leaf ribbon. */
const STEM_SEG = 5;
const LEAF_SEG = 5;

const smooth = (x: number): number => ease.smooth(clamp01(x));

interface Sprout {
  x: number;
  y: number;
  z: number;
  at: number;
  hVar: number;
  lVar: number;
  bow: number;
  zLean: number;
  tilt: number;
  sideZ: number;
}

/** A solid stepped seedbed: profile in (away, up) extruded across (right) from -halfW to +halfW, outward wound. */
function terracedBed(rows: number, rise: number, depth: number, first: number, halfW: number): { kind: 'custom'; positions: number[]; indices: number[] } {
  const hAt = (r: number): number => first + r * rise;
  const profile: [number, number][] = [[-0.5 * depth, 0], [-0.5 * depth, first], [0.5 * depth, first]];
  for (let r = 1; r < rows; r++) {
    profile.push([(r - 0.5) * depth, hAt(r)]);
    profile.push([(r + 0.5) * depth, hAt(r)]);
  }
  profile.push([(rows - 0.5) * depth, 0]);
  let area = 0;
  for (let i = 0; i < profile.length; i++) {
    const a = profile[i]!;
    const b = profile[(i + 1) % profile.length]!;
    area += a[0] * b[1] - b[0] * a[1];
  }
  const ring = area < 0 ? profile.slice().reverse() : profile;
  const positions: number[] = [];
  const indices: number[] = [];
  const v = (x: number, p: [number, number]): number => {
    positions.push(x, p[0], p[1]);
    return positions.length / 3 - 1;
  };
  const tri = (a: number, b: number, c: number): void => { indices.push(a, b, c); };
  // Front cap (+x) and back cap (-x), fanned from the first profile point.
  const f0 = v(halfW, ring[0]!);
  const b0 = v(-halfW, ring[0]!);
  for (let i = 1; i < ring.length - 1; i++) {
    tri(f0, v(halfW, ring[i]!), v(halfW, ring[i + 1]!));
    tri(b0, v(-halfW, ring[i + 1]!), v(-halfW, ring[i]!));
  }
  // Walls along the profile: risers face the viewer, shelves face up.
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % ring.length]!;
    const v1 = v(halfW, a), v2 = v(halfW, b), v3 = v(-halfW, b), v4 = v(-halfW, a);
    tri(v1, v3, v2);
    tri(v1, v4, v3);
  }
  return { kind: 'custom', positions, indices };
}

function compose(fx: Fx<Params>): void {
  const { rows, perRow, spacing, rowRise, height, leafSize, thickness, stagger, motes } = fx.p;
  const R = Math.max(2, Math.round(rows));
  const C = Math.max(2, Math.round(perRow));
  const k = Math.sqrt(fx.intensity);
  const weight = Math.pow(fx.intensity, 0.3);
  const spanW = (C - 1) * spacing;
  const bedHx = spanW * 0.5 + 0.42;
  const rowTop = H0 + (R - 1) * rowRise;
  const rowDur = DURATION * (1 - (R - 1) * stagger) * 0.94;

  // The rows are planted in 3D: row 0 is the nearest, its furrow at the front of the terraced bed; every farther
  // row sits one terrace higher (y) and deeper (z), so the 2D projection keeps its rows while the 3D view stands
  // each row on its own step of the soil bed.
  const sprouts: Sprout[] = [];
  for (let r = R - 1; r >= 0; r--) {
    const y = H0 + r * rowRise;
    const z = -r * ROW_DEPTH;
    const rowAt = r * stagger * DURATION;
    for (let c = 0; c < C; c++) {
      sprouts.push({
        x: (c - (C - 1) * 0.5) * spacing + fx.rand.range(-0.06, 0.06) * spacing,
        y,
        z,
        at: rowAt + fx.rand.range(0, 0.03) * rowDur,
        hVar: fx.rand.range(0.9, 1.08),
        lVar: fx.rand.range(0.86, 1.12),
        bow: fx.rand.range(-0.1, 0.1),
        zLean: fx.rand.range(-0.16, 0.16),
        tilt: fx.rand.range(-0.12, 0.12),
        sideZ: fx.rand.range(-0.34, 0.34),
      });
    }
  }

  // Everything settles to nothing before the play ends: the bed fades over its last stretch and every stem shrinks
  // and fades to zero, so no ghost or checker is left in the flat themes.
  const vanish = (u: number): number => 1 - smooth((u - 0.855) / 0.125);
  const rowT = (u: number, sp: Sprout): number => clamp01((u * DURATION - sp.at) / rowDur);
  const stemGrow = (u: number, sp: Sprout): number => ease.outCubic(clamp01(rowT(u, sp) / 0.5));
  const leafOpen = (u: number, sp: Sprout): number => ease.outCubic(clamp01((rowT(u, sp) - 0.16) / 0.48));

  // ---- 1. The terraced soil bed: a real stepped solid on the floor in 3D, drawn as the flat stepped rows in 2D.
  const bedTop = rowTop + 0.5 * rowRise + 0.03;
  const bedCy = bedTop * 0.5;
  const bedAlpha = (u: number): number => smooth(u / 0.05) * vanish(u);
  fx.mesh({
    name: 'soilBed',
    geometry: terracedBed(R, rowRise, ROW_DEPTH, H0, bedHx),
    size: 1,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: bedAlpha,
    rim: 0.35,
    emissive: 0.14,
    fallback: {
      shape: seedBed,
      spec: {
        name: 'soilBed',
        dur: DURATION,
        pos: [0, bedCy],
        size: [bedHx, bedCy],
        color: 'secondary',
        color2: 'primary',
        color3: 'accent',
        alpha: bedAlpha,
        glow: 0.08,
        p: { qx: bedHx, qy: bedCy, cy: bedCy, rows: R, first: H0, step: rowRise },
      },
    },
  });

  // ---- 2. Stems and paired leaves: upright ribbons standing on each row's terrace, row by row.
  // The rows are drawn back to front so nearer shoots cover the ones behind them in the 2D projection.
  for (const sp of sprouts) {
    const { x, y, z, bow, zLean, hVar, lVar, tilt, sideZ } = sp;
    const stemOn = (u: number): number => smooth(rowT(u, sp) * 22);
    const stemPath = (s: number, u: number): [number, number, number] => {
      const h = height * hVar * stemGrow(u, sp) * vanish(u);
      return [x + bow * s * s * h, y + h * s, z + zLean * s * s * h];
    };
    fx.ribbon({
      name: 'stems',
      dur: DURATION,
      segments: STEM_SEG,
      head: 1,
      tail: 0,
      path: stemPath,
      width: (u) => thickness * weight * stemGrow(u, sp) * vanish(u),
      taper: (s) => 1.16 - 0.46 * s,
      color: ['secondary', 'primary', 'accent'],
      alpha: (u) => vanish(u) * stemOn(u),
      glow: 0.12,
    });

    for (const sign of [-1, 1]) {
      const leafOn = (u: number): number => smooth((rowT(u, sp) - 0.15) * 22);
      const leafPath = (s: number, u: number): [number, number, number] => {
        const g = stemGrow(u, sp) * vanish(u);
        const h = height * hVar * g;
        const open = leafOpen(u, sp);
        const len = leafSize * lVar * (0.22 + 0.78 * open) * vanish(u) * (0.55 + 0.45 * stemGrow(u, sp));
        const bx = x + bow * 0.846 * h;
        const by = y + h * 0.92;
        const bz = z + zLean * 0.846 * h;
        const bend = sign * (0.34 + 0.46 * open + tilt + 0.22 * s * open);
        const along = s * len;
        return [
          bx + along * Math.sin(bend),
          by + along * Math.cos(bend) - 0.16 * len * s * s * open,
          bz + sign * sideZ * len * s * (0.7 + 0.3 * (1 - s)),
        ];
      };
      fx.ribbon({
        name: 'leaves',
        dur: DURATION,
        segments: LEAF_SEG,
        head: 1,
        tail: 0,
        path: leafPath,
        width: (u) => leafSize * lVar * 0.5 * weight * (0.2 + 0.8 * leafOpen(u, sp)) * vanish(u) * (0.45 + 0.55 * stemGrow(u, sp)),
        taper: (s) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 1.15) * (0.62 + 0.52 * s),
        color: ['primary', 'accent', 'core'],
        alpha: (u) => vanish(u) * leafOn(u),
        glow: 0.1,
      });
    }
  }

  // ---- 3. Soil crumbs and dew motes hopping up off the bed in three dimensions as the rows sprout.
  const bedR = 0.55 * Math.max(spanW * 0.5, (R - 1) * ROW_DEPTH * 0.5, rowTop * 0.5) + 0.15;
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    count: Math.max(0, Math.round(motes * fx.intensity)),
    life: [0.45, 0.85],
    emit: 1.5,
    from: { shape: 'box', w: spanW + 0.34, h: rowTop + 0.15, at: [0, Math.max(0.2, rowTop * 0.5 + 0.05)] },
    flight: {
      from3d: { shape: 'sphere', at: [0, bedR + 0.05, -((R - 1) * ROW_DEPTH) * 0.5], r: bedR },
      tilt: 0.25,
      dragZ: 1,
      flowZ: 0.1,
    },
    dir: Math.PI / 2,
    spread: 0.85,
    speed: [0.25 * k, 0.65 * k],
    gravity: -0.4,
    drag: 1.2,
    wobble: { amp: 0.05, freq: 1.4 },
    size: [0.034 * k, 0.075 * k],
    sizeOver: keys([0, 0], [0.16, 1], [0.66, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.64, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.6,
  });

  fx.sound('rise', { at: 0.02, volume: 0.24 });
  for (let r = 0; r < R; r++) {
    fx.sound('pop', { at: r * stagger * DURATION + rowDur * 0.32, volume: 0.16, pitch: 1.15 + 0.12 * r });
  }
}

export default defineEffect({
  id: 'nature.seedling-rows',
  title: 'Seedlings sprouting row by row',
  category: 'nature',
  use: 'Play over a garden bed or seed tray when rows of seedlings sprout one after another, each row pushing up stems and paired leaves in turn.',
  find: {
    en: [
      'seedlings sprouting row by row',
      'rows of seedlings growing',
      'sprouting rows in a garden bed',
      'seedlings popping up row by row',
      'plants sprouting in rows',
      'garden bed rows sprouting',
    ],
    zh: ['幼苗逐行发芽', '一排排幼苗破土而出', '成行幼苗依次生长', '菜畦里的幼苗发芽'],
  },
  events: ['pickup.health', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 1.75,
  extentMax: 2.65,
  center: [0, 1.15],
  kind: 'growth',
  objects: ['soilBed'],
  elemental: true,
  params: {
    rows: { default: 3, min: 2, max: 4, about: 'How many rows of seedlings are planted up the terraced bed, from the front row to the back.' },
    perRow: { default: 5, min: 3, max: 6, about: 'How many seedlings are spaced along each row.' },
    spacing: { default: 0.52, min: 0.4, max: 0.68, about: 'Distance in units between neighbouring seedlings across a row.' },
    rowRise: { default: 0.34, min: 0.24, max: 0.46, about: 'How much higher on screen each row recedes, and the height of its terrace step.' },
    height: { default: 1, min: 0.68, max: 1.35, about: 'Height in units that each seedling stem grows before its paired leaves.' },
    leafSize: { default: 0.46, min: 0.3, max: 0.55, about: 'Length in units of each leaf in the pair at the stem tip.' },
    thickness: { default: 0.12, min: 0.08, max: 0.17, about: 'Full width in units of a stem at its base.' },
    stagger: { default: 0.12, min: 0.04, max: 0.17, about: 'Fraction of the play between the starts of successive rows.' },
    motes: { default: 14, min: 0, max: 30, about: 'Soil crumbs and dew motes that hop up as the rows sprout; 0 for none.' },
  },
  variants: {
    spring: {
      about: 'A quick, dense flush of bright green shoots sprouting almost together for a lush bed.',
      colors: ['#65d968', '#16835d', '#d6f75a', '#f4ffe0'],
      speed: 1.12,
      params: { rows: 4, perRow: 6, spacing: 0.46, rowRise: 0.3, height: 0.84, leafSize: 0.48, thickness: 0.1, stagger: 0.06, motes: 20 },
    },
    saplings: {
      about: 'A few tall, broad-leaved saplings rise in slow rows for a woodland encounter.',
      colors: ['#26bf93', '#306978', '#a2f3ba', '#e8fff4'],
      params: { rows: 2, perRow: 3, spacing: 0.66, rowRise: 0.44, height: 1.34, leafSize: 0.55, thickness: 0.165, stagger: 0.15, motes: 8 },
    },
    crystal: {
      about: 'Icy blue crystal shoots rise in slow rows with slender blades and a frosty glow.',
      colors: ['#9affff', '#5324c9', '#70baff', '#e8ffff'],
      glow: 1.3,
      params: { rows: 4, perRow: 5, spacing: 0.6, rowRise: 0.4, height: 1.26, leafSize: 0.34, thickness: 0.09, stagger: 0.16, motes: 24 },
    },
    tiny: {
      about: 'A small compact patch of two short rows for a window box or a bedside garden.',
      params: { rows: 2, perRow: 4, spacing: 0.42, rowRise: 0.24, height: 0.7, leafSize: 0.3, thickness: 0.09, stagger: 0.08, motes: 6 },
    },
  },
  build(fx) { compose(fx); },
});
