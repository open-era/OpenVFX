import { defineEffect, fall, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { topplingMushrooms, topplingRipples } from '../../shapes/toppling-mushrooms.ts';

type Params = 'count' | 'stalk' | 'cap' | 'dome' | 'spots' | 'spacing' | 'sweep' | 'tumble' | 'lean' | 'puffs' | 'spores';

const DURATION = 3.0;
const START = 0.22;
const FADE_A = 2.38;
const FADE_B = 2.94;
const RING_DUR = 0.34;
const RIPPLE_END = 2.45;
const STEM_W = 0.3;
// Worst-case per-mushroom variation the shader takes from PLAY, so the quad covers every seed.
const V_STALK = 1.03;
const V_CAP = 1.06;
const V_DOME = 1.07;
const V_LEAN = 1.06;
const MARGIN = 0.14;
const RIPPLE_Y = 0.40;

interface Box { xmin: number; xmax: number; ymin: number; ymax: number }

interface Row { n: number; gap: number; stalk: number; cap: number; dome: number; lean: number }

/** The box that holds every toadstool of the row through its whole fall, with room for the ink and the soft edge. */
function rowBox(row: Row): Box {
  const { n, gap, stalk, cap, dome, lean } = row;
  const half = (n - 1) / 2;
  const H = stalk * V_STALK;
  const R = cap * V_CAP;
  const crownH = dome * V_DOME * R;
  const underH = 0.27 * R;
  const L = lean * V_LEAN;
  const sw = STEM_W * R * 1.48;
  const pts: [number, number][] = [
    [0, 0], [-sw, 0], [sw, 0], [-sw, H], [sw, H], [-R, H], [R, H], [0, H + crownH],
  ];
  for (let a = 1; a <= 5; a++) {
    const phi = (a / 6) * Math.PI;
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    pts.push([c * R, H + s * crownH]);
    pts.push([c * R, H - s * underH]);
  }
  let xmin = Infinity;
  let xmax = -Infinity;
  let ymin = Infinity;
  let ymax = -Infinity;
  for (let i = 0; i < n; i++) {
    const fx = (i - half) * gap;
    for (let step = 0; step <= 5; step++) {
      const th = (step / 5) * L;
      const ct = Math.cos(th);
      const st = Math.sin(th);
      for (const [px, py] of pts) {
        const x = fx + px * ct + py * st;
        const y = -px * st + py * ct;
        if (x < xmin) xmin = x;
        if (x > xmax) xmax = x;
        if (y < ymin) ymin = y;
        if (y > ymax) ymax = y;
      }
    }
  }
  return { xmin: xmin - MARGIN, xmax: xmax + MARGIN, ymin: ymin - MARGIN, ymax: ymax + MARGIN };
}

/** Shared builder for the plain play and the calm (reduced-motion) one. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.round(p.count);
  const half = (n - 1) / 2;
  const gap = p.spacing * k;
  const stalk = p.stalk * k;
  const cap = p.cap * k;
  const step = n > 1 ? p.sweep / (n - 1) : 0;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const glowPuff = flat ? 0 : 0.3;
  const glowSpore = soft ? 0.95 : 0;
  const f = cap / 0.55;

  // Where each cap lands on the ground, and the ripples that spread out from there.
  const ringRad = (0.36 + 0.55 * p.cap) * k;
  const reach = stalk * Math.sin(p.lean) + cap * Math.cos(p.lean);
  const contacts: number[] = [];
  for (let i = 0; i < n; i++) contacts.push((i - half) * gap + reach);

  // ---- 1. Ground ripples: one for every landing, drawn in one shape layer.
  const cMin = Math.min(...contacts);
  const cMax = Math.max(...contacts);
  const padX = ringRad * 1.15 + MARGIN;
  const padY = ringRad * 1.12 * RIPPLE_Y + MARGIN;
  const rx0 = cMin - padX;
  const rx1 = cMax + padX;
  const ry0 = 0.04 - padY;
  const ry1 = 0.04 + padY;
  const rcx = (rx0 + rx1) / 2;
  const rcy = (ry0 + ry1) / 2;
  fx.shape(topplingRipples, {
    name: 'ripples', dur: RIPPLE_END,
    pos: [rcx, rcy], size: [(rx1 - rx0) / 2, (ry1 - ry0) / 2],
    color: 'accent', color2: 'primary', glow: 0.3,
    p: {
      count: n, gap, reach, rad: ringRad, start: START, step, tumble: p.tumble,
      dur: RING_DUR, cx: rcx, cy: 0.04,
    },
  });

  // ---- 2. The row of toadstools: one shape layer draws every one of them, each tipping after the last.
  const row: Row = { n, gap, stalk, cap, dome: p.dome, lean: p.lean };
  const box = rowBox(row);
  const cx = (box.xmin + box.xmax) / 2;
  const cy = (box.ymin + box.ymax) / 2;
  fx.shape(topplingMushrooms, {
    name: 'mushrooms', dur: DURATION,
    pos: [cx, cy], size: [(box.xmax - box.xmin) / 2, (box.ymax - box.ymin) / 2],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    alpha: (u) => (u * DURATION >= FADE_B ? 0 : 1),
    p: {
      count: n, gap, stalk, capR: cap, dome: p.dome, stemW: STEM_W, spots: p.spots,
      start: START, step, tumble: p.tumble, lean: p.lean, bounce: calm ? 0 : 0.11,
      fadeA: FADE_A, fadeB: FADE_B, cx, cy,
    },
  });

  // ---- 3 & 4. Spore dust and drifting motes kicked up where each cap lands, with a soft pop.
  for (let i = 0; i < n; i++) {
    const landAt = START + i * step + p.tumble;
    const lx = contacts[i] ?? 0;
    const phase = n > 1 ? i / (n - 1) : 0;
    fx.sprites({
      name: 'puffs', at: landAt, sprite: 'puff',
      count: Math.max(1, Math.round(p.puffs * fx.intensity)), life: [0.26, 0.42],
      from: { shape: 'disc', r: 0.09, at: [lx, 0.14] },
      dir: Math.PI / 2, spread: 2.2, speed: [0.5, 1.3], gravity: -0.35, drag: 1.5,
      size: [0.085 * f, 0.18 * f], sizeOver: keys([0, 0.55], [0.35, 1.0], [1, 0.85]),
      alphaOver: fade(0.1, 0.5), rot: [0, TAU], spin: [-1.2, 1.2],
      color: ['accent', 'primary', 'secondary'], glow: glowPuff,
    });
    fx.sprites({
      name: 'spores', at: landAt, sprite: 'mote',
      count: Math.max(1, Math.round(p.spores * fx.intensity)), life: [0.36, 0.54],
      from: { shape: 'disc', r: 0.15, at: [lx, 0.2] },
      dir: Math.PI / 2, spread: 1.3, speed: [0.3, 0.9], gravity: -0.7, drag: 0.9,
      wobble: { amp: 0.05, freq: 2.6 },
      size: [0.04 * f, 0.085 * f], sizeOver: fall(0.3), alphaOver: fade(0.1, 0.5),
      color: ['core', 'accent', 'primary'], glow: glowSpore,
    });
    fx.sound('pop', { at: landAt, volume: 0.3, pitch: 0.85 + 0.32 * phase });
  }
}

export default defineEffect({
  id: 'nature.toppling-mushrooms',
  title: 'Mushrooms tipping over in sequence',
  category: 'nature',
  use: 'Play along a row of mushroom caps when a heavy landing or a small blast sends them toppling over one by one.',
  find: {
    en: ['mushrooms tipping one by one', 'mushrooms toppling in sequence', 'row of toadstools falling over', 'cap row tipping wave'],
    zh: ['蘑菇依次倒下', '蘑菇逐个倾倒', '一排毒蘑菇歪倒', '蘑菇接连翻倒'],
  },
  events: ['land.heavy', 'explode.small'],
  timing: 'once',
  duration: DURATION,
  extent: 3.25,
  extentMax: 5.4,
  center: [0.7, 0.72],
  kind: 'wave',
  objects: ['mushrooms'],
  params: {
    count: { default: 4, min: 3, max: 6, about: 'Number of mushrooms in the row.' },
    stalk: { default: 1, min: 0.72, max: 1.4, about: 'Height of each stem in units.' },
    cap: { default: 0.55, min: 0.36, max: 0.64, about: 'Half-width of each cap in units.' },
    dome: { default: 0.8, min: 0.5, max: 0.95, about: 'Height of the cap dome as a share of its half-width.' },
    spots: { default: 1, min: 0.6, max: 1.4, about: 'Size of the pale freckles on each cap.' },
    spacing: { default: 1.15, min: 0.9, max: 1.45, about: 'Distance between neighbouring stems in units.' },
    sweep: { default: 1.05, min: 0.55, max: 1.25, about: 'Seconds between the first mushroom tipping and the last.' },
    tumble: { default: 0.48, min: 0.3, max: 0.6, about: 'Seconds each mushroom takes to fall over.' },
    lean: { default: 1.38, min: 0.85, max: 1.46, about: 'How far each mushroom tips over, in radians.' },
    puffs: { default: 8, min: 1, max: 12, about: 'Dust puffs kicked up by each landing.' },
    spores: { default: 9, min: 1, max: 14, about: 'Glowing motes that drift up from each landing.' },
  },
  variants: {
    toadstools: {
      about: 'Broad red caps with big cream freckles topple in a quick, chunky wave.',
      colors: ['#ff5b47', '#8f2638', '#ffe9c4'],
      params: { cap: 0.63, dome: 0.9, spots: 1.35, stalk: 0.94, sweep: 0.9, lean: 1.28, puffs: 9 },
    },
    tallTowers: {
      about: 'Tall pale stalks lean far over in slow succession while many spores drift up.',
      colors: ['#c7ffe0', '#2f7f66', '#fff4b0'],
      params: { count: 5, stalk: 1.36, cap: 0.5, dome: 0.74, spacing: 1.18, sweep: 1.22, tumble: 0.58, lean: 1.44, puffs: 4, spores: 14 },
    },
    rush: {
      about: 'A tight cluster of small golden caps drops fast with only bright ripples and motes.',
      colors: ['#ffd45e', '#a4522b', '#fff8da'],
      params: { count: 6, stalk: 0.78, cap: 0.42, dome: 0.62, spacing: 0.95, sweep: 0.55, tumble: 0.32, lean: 1.38, spores: 6 },
      parts: { puffs: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
