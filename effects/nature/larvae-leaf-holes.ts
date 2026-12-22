import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { chewTrail, grub, leafBlade } from '../../shapes/leaf-chew-holes.ts';

const DURATION = 2.8;
const Y_BASE = 0.28;
const Y_TIP = 2.92;
const HALF_W = 0.98;
const STEM_W = 0.055;
const Y_MID = 1.48;
const QUAD = 1.56;
const Y_START = 0.68;
const SPAN_MAX = 1.86;
const Z_FACE = 0.036;
const Z_HOLE = 0.044;
const Z_GRUB = 0.058;

type Keys = 'count' | 'larva' | 'hole' | 'spacing' | 'bend' | 'chew' | 'reach' | 'crumbs';

/** Width of the blade at height y, matching the shape's bladeHalf(). */
function bladeHalf(y: number): number {
  const a = Math.min(1, Math.max(0, (y - Y_BASE) / (Y_TIP - Y_BASE)));
  const w = STEM_W + HALF_W * Math.pow(Math.max(Math.sin(Math.PI * a), 0), 0.62) * (1 - 0.25 * a);
  return w * Math.pow(1 - a, 0.15);
}

/** The leaf slab and blade outline, centre-shifted to the middle so the mesh scales around the leaf's middle. */
function leafOutline(): Vec2[] {
  const pts: [number, number][] = [[-STEM_W, -Y_MID], [STEM_W, -Y_MID], [STEM_W, Y_BASE - Y_MID]];
  const n = 28;
  for (let i = 1; i <= n; i++) {
    const y = Y_BASE + (Y_TIP - Y_BASE) * (i / n);
    pts.push([bladeHalf(y), y - Y_MID]);
  }
  for (let i = n - 1; i >= 1; i--) {
    const y = Y_BASE + (Y_TIP - Y_BASE) * (i / n);
    pts.push([-bladeHalf(y), y - Y_MID]);
  }
  pts.push([-STEM_W, Y_BASE - Y_MID]);
  return pts;
}

const LEAF_SOLID = { kind: 'extrude' as const, outline: leafOutline(), depth: 0.06, bevel: 0.015 };

/** Sideways offset of a larva trail at height y, matching the shape's trailX(). */
function trailX(y: number, lane: number, bend: number, phase: number): number {
  return lane * bladeHalf(y) + bend * (0.62 * Math.sin(6.1 * y + phase) + 0.26 * Math.sin(11.7 * y - phase));
}

function chew(fx: Fx<Keys>, calm: boolean) {
  const { count, larva, hole, spacing, bend, chew: chewShare, reach, crumbs } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const end = keys([0, 1], [0.89, 1], [0.98, 0]);
  const span = SPAN_MAX * reach;
  const spacingEff = Math.max(spacing, span / 8);
  const holeCount = Math.max(1, Math.min(8, Math.floor(span / spacingEff)));
  const lead = 0.06;
  const rows = Math.max(1, Math.min(4, Math.round(count * Math.min(2, k))));
  const lanes = rows === 1 ? [0] : rows === 2 ? [-0.4, 0.4] : rows === 3 ? [-0.5, 0, 0.5] : [-0.52, -0.17, 0.17, 0.52];

  fx.mesh({
    name: 'leaf', dur: DURATION, geometry: LEAF_SOLID, size: end, variation: 0,
    pos: [0, 0, Y_MID] as const, speed: 0, lift: 0, gravity: 0, spin: 0,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.12, fallback: 'none',
  });
  fx.shape(leafBlade, {
    name: 'leaf', dur: DURATION, pos: [0, Y_MID, Z_FACE] as const, facing: 'upright', size: QUAD,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05, alpha: end,
    p: { base: Y_BASE, tip: Y_TIP, width: HALF_W, stem: STEM_W, mid: Y_MID },
  });

  for (let i = 0; i < rows; i++) {
    const lane = (lanes[i] ?? 0) + (fx.rand.next() - 0.5) * 0.08;
    const bendAmp = Math.max(0, bend * (0.85 + 0.3 * fx.rand.next()));
    const phase = fx.rand.next() * 6.2831853;
    const salt = fx.rand.next() * 37 + i * 5.3;
    const lag = i * 0.014 + fx.rand.next() * 0.02;
    const head = (u: number): number => {
      if (calm) return 1;
      const t = Math.min(1, Math.max(0, (u - lead - lag) / chewShare));
      return ease.smooth(t);
    };
    const bodyLen = larva;
    const half = bodyLen / 1.9;
    const headLead = half * 0.9;
    const trailPoint = (t: number): [number, number] => {
      const y = Y_START + Math.max(0, Math.min(1.02, t)) * span;
      return [trailX(y, lane, bendAmp, phase), y];
    };
    const centreT = (u: number): number => head(u) - headLead / span;

    fx.shape(chewTrail, {
      name: 'holes', dur: DURATION, pos: [0, Y_MID, Z_HOLE] as const, facing: 'upright', size: QUAD,
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0.05, alpha: end,
      p: {
        base: Y_BASE, tip: Y_TIP, width: HALF_W, stem: STEM_W, mid: Y_MID,
        start: Y_START, span, lane, bend: bendAmp, phase,
        hole, spacing: spacingEff, holes: holeCount, head, salt,
      },
    });
    fx.shape(grub, {
      name: 'larvae', dur: DURATION, facing: 'upright', size: half, alpha: end,
      pos: (u: number): Vec3 => {
        const [x, y] = trailPoint(centreT(u));
        return [x, y, Z_GRUB];
      },
      rot: (u: number): number => {
        const t = centreT(u);
        const [x0, y0] = trailPoint(t - 0.012);
        const [x1, y1] = trailPoint(t + 0.012);
        return Math.atan2(y1 - y0, x1 - x0);
      },
      color: 'accent', color2: 'core', color3: 'primary',
      p: { wig: (u: number): number => (calm ? 0 : 1) * Math.sin(14 * u + phase) },
    });
  }

  fx.field({
    name: 'crumbs', sprite: 'shard', dur: 1.85, at: 0.1, rate: calm ? 0 : crumbs * k,
    life: [0.45, 0.8], size: [0.05, 0.1], aspect: [0.7, 1.3], spin: [-4, 4],
    from: { shape: 'box', w: 0.56, h: 1.35, at: [0, 1.55] },
    from3d: { shape: 'box', w: 0.56, h: 1.35, d: 0.045, at: [0, 1.55, 0.09] },
    speed: [0.15, 0.6], gravity: 3, gravityZ: 2.4, drag: 1.2, dragZ: 1,
    color: ['accent', 'primary', 'secondary'], alphaOver: fade(0.06, 0.55), glow: 0.2,
  });

  fx.sound('tick', { volume: 0.16, pitch: 0.85 });
  fx.sound('hiss', { volume: 0.07, pitch: 1.25, at: 0.04 });
}

export default defineEffect({
  id: 'nature.larvae-leaf-holes',
  title: 'Larvae chewing holes along a leaf',
  category: 'nature',
  use: 'Place on a broad leaf to show grubs crawl up the blade chewing a trail of ragged holes while crumbs drop off it.',
  find: {
    en: ['larvae chew holes along leaf', 'grubs eating holes in a leaf', 'caterpillars chewing a trail of holes',
      'chewed leaf trail', 'insects munching foliage'],
    zh: ['幼虫啃叶子', '虫子咬出叶洞', '叶片被啃出成排的洞', '毛虫啃叶'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 1.6,
  extentMax: 1.6,
  center: [0, 1.46],
  kind: 'trace',
  objects: ['leaf'],
  params: {
    count: { default: 2, min: 1, max: 4, about: 'Number of grubs chewing, each on its own trail.' },
    larva: { default: 0.46, min: 0.32, max: 0.58, about: 'Length of each grub in effect units.' },
    hole: { default: 0.11, min: 0.07, max: 0.15, about: 'Radius of each chewed hole in effect units.' },
    spacing: { default: 0.27, min: 0.18, max: 0.38, about: 'Distance between holes along a trail.' },
    bend: { default: 0.13, min: 0, max: 0.18, about: 'How far each trail wanders sideways; 0 for a straight row.' },
    chew: { default: 0.64, min: 0.4, max: 0.72, about: 'Share of the play the grubs spend chewing up the leaf.' },
    reach: { default: 1, min: 0.6, max: 1.15, about: 'How far up the leaf the trail is eaten.' },
    crumbs: { default: 36, min: 0, max: 60, about: 'Crumb bits dropping from the chewed leaf; 0 for none.' },
  },
  variants: {
    manyGrubs: {
      about: 'Four small grubs chew four narrow trails of little holes at once.',
      params: { count: 4, larva: 0.34, hole: 0.08, spacing: 0.2, bend: 0.15 }, speed: 1.05,
    },
    slowFeast: {
      about: 'Two fat grubs take most of the play to chew big deep holes slowly.',
      params: { hole: 0.15, spacing: 0.33, chew: 0.72, larva: 0.56, bend: 0.16 }, speed: 0.8,
    },
    cleanStrip: {
      about: 'A single grub eats one neat straight strip of holes with fewer crumbs.',
      params: { count: 1, bend: 0, spacing: 0.26, larva: 0.5, crumbs: 20 }, speed: 1.15,
    },
    autumn: {
      about: 'The chewed leaf is a warm autumn one with golden veins.',
      colors: ['#f0a238', '#8f3c1a', '#ffe08a'], params: { hole: 0.13, bend: 0.14 },
    },
  },
  build(fx) { chew(fx, false); },
  reduced(fx) { chew(fx, true); },
});
