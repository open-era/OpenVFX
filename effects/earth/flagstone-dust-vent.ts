import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { flagstonePaving } from '../../shapes/flagstone-dust-vent.ts';

type Params =
  | 'radius' | 'joint' | 'crackLength' | 'crackWidth' | 'puffs' | 'puffSize' | 'motes' | 'moteSize' | 'rise';

/** Exact whole drawings at 15 fps (toon, 40) and 12 fps (pixel, 32). */
const DURATION = 8 / 3;

interface Branch {
  pts: Vec2[];
  root: number;
}

interface Segment {
  a: Vec2;
  b: Vec2;
  at: number;
}

/** A point a share `s` (0..1) along a polyline. */
function along(pts: Vec2[], s: number): Vec2 {
  const n = pts.length - 1;
  const k = Math.min(n - 1, Math.max(0, Math.floor(s * n)));
  const a = pts[k]!;
  const b = pts[k + 1]!;
  const f = s * n - k;
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}

/** Shared builder: the paving settles under growing cracks while fine pale dust vents up along them. */
function vent(fx: Fx<Params>, calm: boolean): void {
  const { radius, joint, crackLength, crackWidth, puffs, puffSize, motes, moteSize, rise } = fx.p;
  const R = radius;
  const quadH = 0.72 * R;
  const soft = fx.look.edge > 0.2;
  // Flat themes enlarge small marks themselves, so soften the paper sizes there to keep the same dust weight.
  const puffSpan = puffSize * (soft ? 1.3 : 0.85);
  const moteSpan = moteSize * (soft ? 1.25 : 0.95);
  const motion = calm ? 0.55 : 1;
  const rnd = fx.rand;

  // The whole patch swells in gently and shrinks smoothly away over the last third.
  const shrink = (u: number): number => 1 - clamp01((u - 0.68) / 0.28);
  const growIn = (u: number): number => 0.9 + 0.1 * ease.out(clamp01(u / 0.07));

  fx.shape(flagstonePaving, {
    name: 'stones',
    space: 'ground',
    size: [u => R * growIn(u) * shrink(u), u => quadH * growIn(u) * shrink(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0,
    p: { joint: joint / R, aspect: 0.72, wear: 0.55, bevel: 0.055 },
  });

  // A jagged main crack across the paving with three branching fissures off it.
  const mainN = 9;
  const mainPts: Vec2[] = [];
  const x0 = -0.84 * R * crackLength;
  const x1 = 0.84 * R * crackLength;
  const jag = 0.07 * R;
  for (let i = 0; i <= mainN; i += 1) {
    const s = i / mainN;
    const baseY = R * (0.08 * Math.sin(s * 4.2 - 0.5) - 0.02);
    const side = i % 2 === 0 ? 1 : -1;
    const taperEnd = i === 0 || i === mainN ? 0.35 : 1;
    mainPts.push([x0 + (x1 - x0) * s, Math.max(-0.3 * R, Math.min(0.3 * R, baseY + side * jag * (0.35 + 0.65 * rnd.next()) * taperEnd))]);
  }

  const branchPlan: readonly (readonly [number, number])[] = [[2, 1], [5, -1], [7, 1]];
  const branches: Branch[] = [];
  for (const [ri, dir] of branchPlan) {
    const root = mainPts[ri]!;
    const len = R * rnd.range(0.28, 0.42);
    let endY = Math.max(-0.44 * R, Math.min(0.44 * R, root[1] + dir * len));
    if (Math.abs(endY - root[1]) < 0.14 * R) {
      endY = Math.max(-0.44 * R, Math.min(0.44 * R, root[1] - dir * Math.min(len, 0.32 * R)));
    }
    const endX = Math.max(-0.82 * R, Math.min(0.82 * R, root[0] + rnd.range(-0.16, 0.16) * R));
    const n = 5;
    const pts: Vec2[] = [];
    for (let i = 0; i <= n; i += 1) {
      const s = i / n;
      const alongX = root[0] + (endX - root[0]) * s;
      const alongY = root[1] + (endY - root[1]) * s;
      const side = i % 2 === 0 ? 1 : -1;
      const off = i === 0 ? 0 : side * 0.05 * R * (0.35 + 0.65 * rnd.next()) * (1 - 0.5 * s);
      pts.push([Math.max(-0.83 * R, Math.min(0.83 * R, alongX + off)), Math.max(-0.46 * R, Math.min(0.46 * R, alongY))]);
    }
    branches.push({ pts, root: ri / mainN });
  }

  const crackStart = 0.06;
  const crackGrow = 0.42;
  const branchGrow = 0.24;
  const rootTime = (s: number): number => crackStart + crackGrow * s;
  const mainHead = (u: number): number => clamp01((u * DURATION - crackStart) / crackGrow);

  const groove: Role = fx.recoloured('cracks') ? 'secondary' : 'dark';
  const putCrack = (pts: Vec2[], width: number, head: (u: number) => number): void => {
    const n = pts.length - 1;
    fx.ribbon({
      name: 'cracks',
      space: 'ground',
      segments: n * 3,
      glow: 0,
      color: groove,
      head,
      tail: u => clamp01((u - 0.9) / 0.08),
      width: u => width * shrink(u),
      taper: s => (1 - 0.78 * s ** 1.2) * (0.88 + 0.12 * Math.sin(s * 26 + width * 110)),
      path: (s): Vec2 => along(pts, s),
    });
  };
  putCrack(mainPts, crackWidth, mainHead);
  for (const b of branches) {
    const start = rootTime(b.root) + 0.02;
    putCrack(b.pts, crackWidth * 0.82, u => clamp01((u * DURATION - start) / branchGrow));
  }

  // Dust vents from each length of crack just after the crack reaches it.
  const mid = 4;
  const tip = (b: Branch): Vec2 => b.pts[b.pts.length - 1]!;
  const puffsSegs: Segment[] = [
    { a: mainPts[0]!, b: mainPts[mid]!, at: 0.1 },
    { a: mainPts[mid]!, b: mainPts[mainN]!, at: 0.22 },
    ...branches.map(b => ({ a: b.pts[0]!, b: tip(b), at: rootTime(b.root) + 0.06 })),
  ];
  const moteSegs: Segment[] = [
    { a: mainPts[0]!, b: mainPts[mid]!, at: 0.08 },
    { a: mainPts[mid]!, b: mainPts[mainN]!, at: 0.2 },
    ...branches.map(b => ({ a: b.pts[0]!, b: tip(b), at: rootTime(b.root) + 0.05 })),
  ];

  const puffPer = Math.max(2, Math.round((puffs * fx.intensity) / puffsSegs.length));
  for (const [i, seg] of puffsSegs.entries()) {
    fx.sprites({
      name: 'puffs', space: 'ground', sprite: 'puff',
      from: { shape: 'line', from: seg.a, to: seg.b },
      at: seg.at, emit: 0.4, count: puffPer,
      life: [1.0, 1.65],
      dir: Math.PI / 2, spread: calm ? 0.3 : 0.65,
      speed: [0.4 * rise * motion, 1.15 * rise * motion],
      gravity: -(0.4 * rise),
      drag: 1.6,
      size: [puffSpan * 0.55, puffSpan * 1.1],
      sizeOver: keys([0, 0.55], [0.14, 0.95], [0.5, 1.12], [0.82, 0.9], [1, 0]),
      alpha: soft ? 0.72 : 0.85,
      alphaOver: keys([0, 0], [0.1, 0.85], [0.45, 0.8], [0.78, 0.45], [1, 0]),
      aspect: [0.95, 1.4],
      rot: [-0.7 + i * 0.18, 0.7 + i * 0.18],
      spin: [-0.2, 0.2],
      color: ['core', 'core', 'accent'],
      glow: 0.22,
    });
  }

  const motePer = Math.max(4, Math.round((motes * fx.intensity) / moteSegs.length));
  for (const seg of moteSegs) {
    fx.sprites({
      name: 'motes', space: 'ground', sprite: 'mote',
      from: { shape: 'line', from: seg.a, to: seg.b },
      at: seg.at, emit: 0.5, count: motePer,
      life: [0.7, 1.3],
      dir: Math.PI / 2, spread: calm ? 0.28 : 0.78,
      speed: [0.35 * rise * motion, 1.15 * rise * motion],
      gravity: -(0.25 * rise),
      drag: 1.2,
      wobble: { amp: calm ? 0.012 : 0.03, freq: 2.2 },
      size: [moteSpan * 0.65, moteSpan * 1.45],
      sizeOver: keys([0, 0.6], [0.12, 1], [0.6, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.08, 1], [0.5, 0.85], [0.8, 0.35], [1, 0]),
      color: ['core', 'core', 'accent'],
      glow: 0.28,
    });
  }

  fx.sound('hiss', { at: 0.1, volume: calm ? 0.18 : 0.24, pitch: 0.78 });
  fx.sound('whoosh', { at: 0.2, volume: calm ? 0.09 : 0.13, pitch: 0.62 });
}

export default defineEffect({
  id: 'earth.flagstone-dust-vent',
  title: 'Flagstone cracks venting pale dust',
  category: 'earth',
  use: 'Place centred on a paved floor when a tremor or old spell opens hairline cracks in the flagstones and fine pale dust begins to vent up along them.',
  find: {
    en: ['flagstone cracks releasing pale dust', 'paving joints venting dust', 'dust seeping from flagstones', 'cracked paving exhaling dust', 'pale dust rising through paving'],
    zh: ['石板裂缝冒出灰尘', '地砖缝隙冒白尘', '铺石裂缝扬尘', '石板路冒灰'],
  },
  events: ['break.stone', 'hit.heavy'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.3],
  extent: 2.4,
  extentMax: 3.4,
  kind: 'vapour',
  objects: ['stones'],
  elemental: true,
  params: {
    radius: { default: 2.1, min: 1.6, max: 2.6, about: 'Half the width of the paved patch the cracks cross.' },
    joint: { default: 0.07, min: 0.035, max: 0.115, about: 'Width of the joints between the flagstones.' },
    crackLength: { default: 0.88, min: 0.5, max: 1, about: 'How far the main crack runs across the paving.' },
    crackWidth: { default: 0.06, min: 0.032, max: 0.09, about: 'Width of the dark opening of each crack.' },
    puffs: { default: 40, min: 16, max: 70, about: 'Soft dust wisps venting up from the cracks.' },
    puffSize: { default: 0.27, min: 0.16, max: 0.4, about: 'Half-width of the soft dust wisps.' },
    motes: { default: 220, min: 60, max: 340, about: 'Fine pale motes of dust streaming out of the cracks.' },
    moteSize: { default: 0.034, min: 0.019, max: 0.05, about: 'Half-width of each fine dust mote.' },
    rise: { default: 1, min: 0.45, max: 1.5, about: 'How fast the pale dust lifts and drifts away.' },
  },
  variants: {
    courtyard: {
      about: 'Pale limestone slabs vent a thin, slow drift of fine cream dust.',
      colors: ['#e6d8bd', '#a08e75', '#fff2d4', '#fdf6e6'],
      params: { puffs: 20, puffSize: 0.2, motes: 100, moteSize: 0.026, rise: 0.75, joint: 0.09, crackWidth: 0.042 },
    },
    cellar: {
      about: 'Dark slate slabs pour out a thick, heavy haze that hangs low and wide.',
      colors: ['#8f9ab0', '#3f4759', '#cfd8e6', '#eef3fa'],
      speed: 0.85,
      params: { puffs: 66, puffSize: 0.4, motes: 300, moteSize: 0.05, rise: 0.7, crackWidth: 0.08, crackLength: 1, joint: 0.05 },
    },
    gust: {
      about: 'A small patch of paving breathes a quick, wind-blown burst of bright dust.',
      scale: 0.8,
      speed: 1.2,
      params: { radius: 1.7, puffs: 26, puffSize: 0.32, motes: 320, moteSize: 0.028, rise: 1.35, crackWidth: 0.038, joint: 0.05 },
    },
    seamsOnly: {
      about: 'Only the dark cracks and their pale dust, for a floor that already has its own flagstones.',
      parts: { stones: { off: true } },
      params: { crackLength: 1, crackWidth: 0.065, puffs: 30, motes: 200, rise: 1.1 },
    },
  },
  build(fx) { vent(fx, false); },
  reduced(fx) { vent(fx, true); },
});
