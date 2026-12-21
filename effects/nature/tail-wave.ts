import { clamp01, defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { tailGround } from '../../shapes/tail-wave.ts';

type Params = 'tails' | 'length' | 'fan' | 'curl' | 'sway' | 'travel' | 'stagger' | 'tuft' | 'ripple' | 'fluff';

const TAU = Math.PI * 2;
// Fan geometry: tails root just above the ground point and rise in a depth-arranged fan.
const BASE_Y = 0.16;
const GROW_AT = 0.02;
const GROW_DUR = 0.27;
const WAVE_START = 0.22;
const WAVE_HUMPS = 0.95;

type Tail = {
  i: number; lean: number; baseX: number; baseAngle: number; curl: number;
  depth: number; scale: number; start: number; wPhase: number; phase: number;
};

function angleAt(q: Tail, s: number, t: number, travel: number, amp: number): number {
  // A slow idle sway keeps the fan alive before and after the wave passes.
  let a = q.baseAngle + q.curl * Math.pow(s, 1.35) + q.wPhase * s
    + amp * 0.16 * Math.pow(s, 1.55) * Math.sin(TAU * 0.5 * (t - WAVE_START) + q.phase);
  const tq = (t - q.start) / travel;
  if (tq > 0 && tq < 1) {
    const env = Math.pow(Math.sin(Math.PI * tq), 0.62);
    a += amp * env * (0.34 * Math.sin(TAU * tq)
      + 0.95 * Math.pow(s, 1.22) * Math.sin(TAU * (WAVE_HUMPS * s - tq)));
  } else if (tq >= 1) {
    // A soft decaying ring after the crest leaves the tip, so the tail settles instead of freezing.
    const d = tq - 1;
    a += amp * 0.24 * Math.pow(s, 1.5) * Math.exp(-3.2 * d) * Math.sin(TAU * 0.85 * d);
  }
  return a;
}

function makeFan(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(1, Math.round(p.tails));
  const L = p.length * k;
  const travel = p.travel;
  const stagger = p.stagger;
  const amp = p.sway * (calm ? 0.34 : 1);
  const D = fx.duration;
  const closeFrom = D - 0.4;
  const grow = (t: number) => ease.outCubic(clamp01((t - GROW_AT) / GROW_DUR));
  const shrink = (t: number) => ease.outCubic(clamp01((t - closeFrom) / (D - 0.05 - closeFrom)));
  const lenF = (t: number) => grow(t) * (1 - shrink(t));

  // Tails fan in depth: the outer tails sit further back and read slightly smaller, and are drawn first.
  const tails: Tail[] = [];
  for (let i = 0; i < n; i++) {
    const f = n > 1 ? i / (n - 1) : 0.5;
    const lean = 2 * f - 1;
    const depth = 0.55 * lean * lean + fx.rand.range(-0.08, 0.08);
    const scale = 1 - 0.16 * depth;
    tails.push({
      i, lean,
      baseX: lean * 0.3 * k * (0.82 + 0.18 * scale) + fx.rand.range(-0.035, 0.035),
      baseAngle: Math.PI / 2 - p.fan * lean + fx.rand.range(-0.07, 0.07),
      curl: -p.curl * (0.72 * lean + 0.17 * fx.rand.range(-1, 1)),
      depth, scale,
      start: WAVE_START + i * stagger + fx.rand.range(-0.012, 0.012),
      wPhase: fx.rand.range(-0.14, 0.14),
      phase: fx.rand.range(0, TAU),
    });
  }
  const order = [...tails].sort((a, b) => b.depth - a.depth || a.i - b.i);

  const point = (q: Tail, s: number, t: number): [number, number] => {
    const steps = 12;
    const ds = s / steps;
    let x = 0;
    let y = 0;
    for (let j = 0; j < steps; j++) {
      const a = angleAt(q, (j + 0.5) * ds, t, travel, amp);
      x += Math.cos(a) * ds;
      y += Math.sin(a) * ds;
    }
    const len = L * q.scale * lenF(t);
    return [q.baseX + len * x, BASE_Y + len * y];
  };

  // ---- 1. Tails and 2. wave crests: each tail is a bushy flexible strip, and a bright crest sweeps
  // down it while a travelling wave bends it. Far tails draw first so the fan overlaps correctly.
  for (const q of order) {
    fx.ribbon({
      name: 'tails', dur: D, segments: 22,
      path: (s, u) => point(q, s, u * D),
      width: u => p.tuft * k * q.scale * lenF(u * D),
      alpha: keys([0, 1], [0.93, 1], [0.982, 0], [1, 0]),
      taper: s => (0.24 + 0.76 * ease.smooth(clamp01(s / 0.52)))
        * (s > 0.84 ? Math.sqrt(Math.max(0, 1 - ((s - 0.84) / 0.16) ** 2)) : 1 + 0.07 * Math.sin(s * 26)),
      color: ['secondary', 'primary', 'accent'],
      glow: 0.10,
    });
    const headAt = (u: number) => clamp01(0.10 + 0.92 * Math.pow(u, 0.9));
    fx.ribbon({
      name: 'crest', at: q.start, dur: travel, segments: 14,
      path: (s, u) => point(q, s, q.start + u * travel),
      head: headAt,
      tail: u => clamp01(headAt(u) - 0.34),
      width: u => p.tuft * k * q.scale * lenF(q.start + u * travel) * 0.7
        * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.03)), 0.45),
      taper: s => 0.55 + 0.45 * Math.sin(Math.PI * s),
      color: ['primary', 'core', 'accent'],
      glow: 0.6,
    });
  }

  // ---- 3. Ground contact: contact shadow under the roots and a ring leaving each root as its tail starts.
  const rootHalf = 0.30 * k;
  const rippleR = p.ripple * k;
  const Rg = Math.max(0.95 * k, rippleR + rootHalf + 0.45 * k);
  fx.shape(tailGround, {
    name: 'ripple', space: 'ground', pos: [0, 0], dur: D,
    size: u => Rg * (0.22 + 0.78 * ease.outCubic(clamp01((u * D - GROW_AT) / GROW_DUR))),
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0.28,
    alpha: keys([0, 1], [0.86, 1], [0.96, 0], [1, 0]),
    p: {
      count: n,
      rootHalf: rootHalf / Rg,
      reach: rippleR / Rg,
      start: WAVE_START,
      stagger,
      travel,
      ringW: Math.max(0.05, 0.16 * k / Rg),
      poolW: 0.5 * k / Rg,
      poolD: 0.36 * k / Rg,
    },
  });

  // ---- 4. Shed fluff: motes drifting off the whipping tails in a 3D volume, with depth motion.
  const count = Math.max(1, Math.round(p.fluff * fx.intensity * (calm ? 0.55 : 1)));
  const emit = 0.32 + stagger * (n - 1);
  fx.field({
    name: 'fluff', sprite: 'puff', count, at: WAVE_START + 0.04, emit, life: [0.4, 0.66],
    from3d: { shape: 'box', w: 1.05 * L, h: 0.95 * L, d: 0.36 * L, at: [0, 0.52 * L, 0] },
    speed: [0.18 * k, 0.7 * k], drag: 1.35, dragZ: 1.0,
    gravity: 0.55, gravityZ: 0.25,
    flow: { strength: 0.22, z: 0.35, scale: 0.55, scroll: 0.8 },
    size: [0.052 * k, 0.094 * k], aspect: [1, 1.3],
    color: ['core', 'accent', 'primary', 'secondary'],
    sizeOver: keys([0, 0.75], [0.14, 1], [0.62, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.10, 1], [0.68, 0.95], [1, 0]),
    glow: 0.65,
  });

  fx.sound('whoosh', { at: 0.2, pitch: 1.12, volume: 0.55 });
  fx.sound('shimmer', { at: WAVE_START + travel * 0.55 + (n - 1) * stagger * 0.5, pitch: 1.2, volume: 0.3 });
}

export default defineEffect({
  id: 'nature.tail-wave',
  title: 'Wave motion down animal tails',
  category: 'nature',
  use: 'Play on a creature or emblem with a fan of animal tails when a ripple of motion runs from one tail to the next and down each tail to its tip.',
  find: {
    en: ['wave motion down animal tails', 'tails waving in sequence', 'animal tail wave', 'fan of tails swaying', 'tail whip ripple', 'creature tails wave'],
    zh: ['动物尾巴波浪', '尾巴依次摆动', '一排尾巴波动', '尾巴甩动波动', '动物尾群起伏'],
  },
  events: ['enemy.alert', 'spawn', 'ui.ready'],
  timing: 'once',
  duration: 2.5,
  extent: 3.0,
  center: [0, 1.25],
  extentMax: 4.1,
  kind: 'wave',
  objects: ['tails'],
  params: {
    tails: { default: 5, min: 3, max: 6, about: 'How many tails fan out from the root.' },
    length: { default: 2.35, min: 1.7, max: 3.0, about: 'Length of each tail.' },
    fan: { default: 0.6, min: 0.35, max: 0.8, about: 'Half-angle of the fan the tails spread across, in radians.' },
    curl: { default: 0.82, min: 0.35, max: 0.95, about: 'How far each tail curves outward toward its tip.' },
    sway: { default: 0.68, min: 0.25, max: 1.0, about: 'How strongly the travelling wave bends each tail.' },
    travel: { default: 0.62, min: 0.4, max: 0.85, about: 'Seconds the wave takes to run from base to tip.' },
    stagger: { default: 0.15, min: 0.05, max: 0.22, about: 'Seconds between neighbouring tails starting their wave.' },
    tuft: { default: 0.6, min: 0.36, max: 0.78, about: 'Thickness of the bushy part of each tail.' },
    ripple: { default: 0.85, min: 0.45, max: 1.1, about: 'How far each ground ring spreads from its tail root.' },
    fluff: { default: 26, min: 8, max: 48, about: 'Number of loose fluff motes shed by the tails.' },
  },
  variants: {
    rush: {
      about: 'A quick strong wave snaps through six tails with lots of shed fluff.',
      colors: ['#ffb347', '#b84f1c', '#ffe27a', '#fff8dc'],
      params: { tails: 6, travel: 0.46, stagger: 0.07, sway: 0.96, curl: 0.9, fluff: 44 },
      speed: 1.08,
    },
    lazy: {
      about: 'A slow heavy ripple rolls gently across three plump violet tails.',
      colors: ['#a98bff', '#4b2f96', '#ffd0f2', '#fff3ff'],
      params: { tails: 3, travel: 0.84, stagger: 0.22, sway: 0.46, tuft: 0.76, fan: 0.5, fluff: 14 },
      speed: 0.94,
    },
    minx: {
      about: 'Four narrow crisp tails with a low quiet wave and almost no fluff.',
      colors: ['#ff6f9c', '#8a2455', '#ffd36e', '#fff5e8'],
      params: { tails: 4, tuft: 0.38, sway: 0.52, stagger: 0.21, fan: 0.74, fluff: 10, ripple: 0.55 },
      hue: 18,
    },
  },
  build(fx) { makeFan(fx, false); },
  reduced(fx) { makeFan(fx, true); },
});
