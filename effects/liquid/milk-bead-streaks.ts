import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { flourDough, milkBead } from '../../shapes/milk-dough.ts';

type Params = 'lanes' | 'bead' | 'run' | 'bend' | 'flour' | 'trail' | 'dough' | 'puffs' | 'splash';

// Whole play in seconds. The dough and its trails dissolve between WEAR_START and WEAR_END so the stepped themes
// have nothing left on their last drawing.
const DUR = 2.8;
const WEAR_START = 2.36;
const WEAR_END = 2.64;
// The dough and trails layers stop just after the dissolve completes, so no shape item lingers a frame at the end.
const LAYER_END = 2.66;
// Dough quad half-size over the dough parameter, leaving room round the patch for its ink outline.
const QUAD = 1.25;
// Radius of the bead's disc inside its own quad (-1..1 uv).
const DISK = 0.80;

interface Lane {
  sx: number;
  sy: number;
  ex: number;
  ey: number;
  amp: number;
  freq: number;
  ph: number;
}

const fract = (x: number): number => x - Math.floor(x);

/** One lane across the dough, in dough-quad uv units. Mirrored by the lane maths in shapes/milk-dough.ts. */
function laneOf(i: number, count: number, bend: number, phase: number): Lane {
  const u = count > 1 ? i / (count - 1) - 0.5 : 0;
  const sx = u * 0.66 + 0.055 * Math.sin(i * 2.3 + phase);
  const sy = 0.42 - 0.14 * (0.5 + 0.5 * Math.sin(i * 1.7 + phase * 2.0));
  const ex = sx * 0.88 + 0.08 * Math.sin(i * 1.9 + phase + 1.1);
  const ey = -0.42 + 0.16 * (0.5 + 0.5 * Math.sin(i * 2.7 + phase + 0.5));
  const amp = bend * (0.080 + 0.05 * (0.5 + 0.5 * Math.sin(i * 3.1 + phase)));
  const freq = 1.8 + 0.8 * Math.sin(i * 1.3 + phase * 0.7);
  const ph = phase + i * 1.4;
  return { sx, sy, ex, ey, amp, freq, ph };
}

/** A point along a lane, t 0 at the top/back of the dough to 1 at the front. */
function laneAt(l: Lane, t: number): readonly [number, number] {
  return [
    l.sx + (l.ex - l.sx) * t + l.amp * Math.sin(Math.PI * t) * Math.sin(l.freq * t + l.ph),
    l.sy + (l.ey - l.sy) * t,
  ];
}

/** Start and slide length of a lane's bead, as fractions of the whole play. */
function timingOf(i: number, run: number): readonly [number, number] {
  return [0.04 + 0.14 * fract(i * 0.618 + 0.17), (0.40 + 0.08 * fract(i * 0.53 + 0.31)) / run];
}

/** How far the bead has slid along its lane at play fraction u, 0 to 1. */
function progressAt(u: number, i: number, run: number, calm: boolean): number {
  if (calm) return 0.86;
  const [t0, slide] = timingOf(i, run);
  const tau = clamp01((u - t0) / slide);
  return 1 - Math.pow(1 - tau, 1.6);
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { lanes, bead, run, bend, flour, trail, dough, puffs, splash } = fx.p;
  const n = Math.max(2, Math.min(5, Math.round(lanes)));
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const S = dough * QUAD * k;
  const beadR = bead * k;
  const phase = fx.rand.angle();
  const seed = fx.rand.range(0.6, 9.4);
  const wearAt = (u: number): number => clamp01((u * DUR - WEAR_START) / (WEAR_END - WEAR_START));
  const shared = {
    seed, flour, wear: wearAt, lanes: n, bend, phase, run, calm: calm ? 1 : 0, bead: beadR, trailW: trail,
  };

  // 1. The floured dough patch lying on the work surface: flour dusting over folded dough.
  fx.shape(flourDough, {
    name: 'dough', space: 'ground', size: S, dur: LAYER_END,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { ...shared, pass: 0 },
  });

  // 2. The milky trails the beads cut through the flour, the displaced flour ridges and the contact shadows.
  fx.shape(flourDough, {
    name: 'trails', space: 'ground', pos: [0, 0, 0.006 * k], size: S, dur: LAYER_END,
    color: 'core', color2: 'primary', color3: 'accent', glow: soft ? 0.14 : 0.04,
    p: { ...shared, pass: 1 },
  });

  // 3. Glossy milk beads sliding down their lanes, held just above the dough surface in depth.
  const quad = beadR / DISK;
  for (let i = 0; i < n; i++) {
    const lane = laneOf(i, n, bend, phase);
    const [t0f] = timingOf(i, run);
    const begin = calm ? 0.05 : t0f * DUR;
    const grow = calm ? 0.18 : 0.09;
    const pos = (u: number): [number, number, number] => {
      const t = progressAt(u, i, run, calm);
      const [lx, ly] = laneAt(lane, t);
      const lift = beadR * (0.90 + 0.07 * Math.sin(t * 8.0 + i * 1.9));
      return [lx * S, ly * S, lift];
    };
    const size = (u: number): number => {
      const t = u * DUR;
      const appear = ease.outCubic(clamp01((t - begin) / grow));
      const gone = 1 - ease.in(clamp01((t - (WEAR_START - 0.03)) / (WEAR_END - WEAR_START - 0.07)));
      return quad * appear * gone;
    };
    fx.shape(milkBead, {
      name: 'beads', space: 'ground', facing: 'camera', pos, size, dur: DUR,
      color: 'core', color2: 'secondary', color3: 'accent', glow: soft ? 0.35 : 0.1,
    });
    fx.sound('drip', { at: calm ? 0.08 : begin, volume: 0.2, pitch: 1.05 + 0.09 * i });
  }

  // 4. Flour dust kicked up along the lanes as the beads push through the dusting, floating off the dough.
  fx.sprites({
    name: 'flour', space: 'ground', sprite: 'puff',
    at: calm ? 0.10 : 0.12, emit: calm ? 0.50 : 1.55,
    count: Math.max(2, Math.round(puffs * fx.intensity)),
    life: [0.50, 0.86],
    from: { shape: 'box', w: 0.98 * S, h: 0.82 * S },
    speed: [0.05 * k * (calm ? 0.35 : 1), 0.26 * k * (calm ? 0.50 : 1)],
    drag: 2.4,
    gravity: calm ? -0.06 : -0.18,
    size: [0.060 * k, 0.130 * k],
    sizeOver: keys([0, 0.38], [0.28, 1], [0.72, 0.90], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 0.92], [0.62, 0.78], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.4 : 0.15,
    depthOffset: (p) => (0.06 + 0.22 * p.r[3]) * Math.sin(Math.PI * Math.min(1, p.u * 1.02)) * k,
  });

  // 5. Small milk droplets flung off the sliding beads, hopping up and falling back onto the dough.
  fx.sprites({
    name: 'splash', space: 'ground', sprite: 'drop',
    at: calm ? 0.12 : 0.14, emit: calm ? 0.45 : 1.45,
    count: Math.max(2, Math.round(splash * fx.intensity)),
    life: [0.22, 0.48],
    from: { shape: 'box', w: 0.92 * S, h: 0.78 * S },
    speed: [0.14 * k * (calm ? 0.35 : 1), 0.50 * k * (calm ? 0.45 : 1)],
    drag: 2.6,
    gravity: calm ? 0.4 : 1.9,
    size: [0.048 * k, 0.090 * k],
    aspect: pixel ? [1.1, 1.55] : [1.4, 2.1],
    sizeOver: keys([0, 0.5], [0.22, 1], [1, 0.12]),
    alphaOver: fade(0.10, 0.50),
    color: ['core', 'primary', 'accent'],
    glow: soft ? 0.6 : 0.2,
    depthOffset: (p) => (0.04 + 0.26 * p.r[3]) * Math.sin(Math.PI * Math.min(1, p.u * 1.04)) * k,
  });

  fx.sound('water', { at: 0.05, volume: 0.3, pitch: 1.08 });
  fx.sound('splash', { at: calm ? 0.2 : 0.14, volume: 0.34, pitch: 1.16 });
}

export default defineEffect({
  id: 'liquid.milk-bead-streaks',
  title: 'Milk beads streaking floured dough',
  category: 'liquid',
  use: 'Place on a worktop where milk drops land on a floured patch of dough and slide across it, cutting wet milky trails through the flour.',
  find: {
    en: [
      'milk droplets streaking floured dough', 'milk beads sliding across flour', 'milk trails through flour on dough',
      'milky streaks on floured dough', 'beads cutting trails in flour',
    ],
    zh: ['牛奶滴划过面粉面团', '奶珠在撒粉面团上拖出痕迹', '面团上的牛奶轨迹', '牛奶穿过面粉'],
  },
  events: ['water.splash', 'item.drop'],
  timing: 'once',
  duration: DUR,
  extent: 2.1,
  extentMax: 2.4,
  kind: 'drops',
  objects: ['dough'],
  params: {
    lanes: { default: 4, min: 3, max: 5, about: 'Number of milk beads sliding down the dough.' },
    bead: { default: 0.135, min: 0.10, max: 0.19, about: 'Radius of each milk bead in units.' },
    run: { default: 1, min: 0.75, max: 1.6, about: 'Slide speed of the beads across the dough.' },
    bend: { default: 1, min: 0, max: 1.6, about: 'Sideways meander of the lanes; 0 leaves straight lanes.' },
    flour: { default: 1, min: 0.3, max: 1.6, about: 'Thickness of the flour dusting on the dough.' },
    trail: { default: 1, min: 0.65, max: 1.5, about: 'Width of the milky trail cut through the flour.' },
    dough: { default: 1.5, min: 1.15, max: 1.85, about: 'Half-size of the dough patch in units.' },
    puffs: { default: 34, min: 12, max: 60, about: 'Number of flour dust puffs kicked up along the lanes.' },
    splash: { default: 22, min: 8, max: 40, about: 'Number of milk droplets flung off the sliding beads.' },
  },
  variants: {
    skimMilk: {
      about: 'Thin quick skim milk: five small beads rush narrow streaks across lightly dusted golden dough.',
      colors: ['#d8b377', '#9a6b3a', '#fff5dc'],
      params: { lanes: 5, bead: 0.10, run: 1.5, trail: 0.72, flour: 0.55, puffs: 18, splash: 26 },
    },
    buttermilk: {
      about: 'Thick buttermilk: three fat beads crawl slowly, cutting wide wet lanes through heavy flour.',
      colors: ['#e0a84c', '#a05f1f', '#fff0c0'],
      params: { lanes: 3, bead: 0.185, run: 0.78, trail: 1.45, flour: 1.5, bend: 0.6, puffs: 52, splash: 12 },
    },
    ryeFlour: {
      about: 'Dark rye dough under coarse pale flour, with four heavy slow beads and few splashes.',
      colors: ['#8a5a36', '#4f2f1c', '#e9d9b4'],
      params: { lanes: 4, bead: 0.155, run: 0.85, bend: 1.4, flour: 1.35, trail: 1.15, puffs: 44, splash: 10 },
      speed: 0.92,
    },
    quickStreak: {
      about: 'A brisk scatter of narrow streaks with almost no dust or splashes.',
      colors: ['#e2b46b', '#b0783a', '#fff6e0'],
      params: { lanes: 5, bead: 0.115, run: 1.6, bend: 0.45, flour: 0.7, trail: 0.8, puffs: 12, splash: 8 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
