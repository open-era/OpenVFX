import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { backlitOtter, pondGlare } from '../../shapes/backlit-otters-surfacing.ts';

type Params = 'count' | 'size' | 'spread' | 'sequence' | 'lift' | 'ripple' | 'droplets' | 'glare';

const DURATION = 4.2;
const SURF = 1.5;
const BACKLIGHT = 3.85;

interface Spot {
  x: number;
  y: number;
  t0: number;
  face: number;
  phase: number;
}

const between = (u: number, a: number, b: number): number => ease.smooth(clamp01((u - a) / Math.max(1e-4, b - a)));

function make(fx: Fx<Params>, calm: boolean): void {
  const { count, size, spread, sequence, lift, ripple, droplets, glare } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(1, Math.round(count));
  const sizeK = size * k;
  const gap = 1.16 * spread * k;
  const rowHalf = gap * (n - 1) * 0.5;
  const sway = fx.rand.range(0, TAU);

  // Each otter surfaces at its place in the row, left to right, with its own seed of jitter and timing.
  const spots: Spot[] = [];
  for (let i = 0; i < n; i++) {
    const f = n === 1 ? 0.5 : i / (n - 1);
    const ahead = n === 1 ? 0.42 : f;
    const jx = fx.rand.range(-0.10, 0.10) * sizeK;
    const jy = fx.rand.range(-0.12, 0.12) * sizeK;
    const ja = fx.rand.range(-0.20, 0.20);
    const jp = fx.rand.range(0, TAU);
    const jt = fx.rand.range(-0.02, 0.05);
    spots.push({
      x: (2 * f - 1) * rowHalf + jx,
      y: (0.10 + 0.20 * Math.sin(Math.PI * f) + (i % 2 === 0 ? -0.09 : 0.11) + jy) * sizeK,
      t0: Math.max(0, sequence * ahead + jt),
      face: -0.26 + 0.52 * f + ja,
      phase: jp,
    });
  }

  // 1. The low backlight lying on the water behind the row.
  fx.shape(pondGlare, {
    name: 'backlight', space: 'ground', at: 0, dur: BACKLIGHT,
    pos: [0, 1.08 * sizeK], size: [2.05 * glare * k, 1.05 * glare * k],
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.8,
    p: {
      shimmer: u => 2.4 * u + sway,
      open: keys([0, 0], [0.13, 1], [0.74, 1], [0.97, 0], [1, 0]),
      reach: 0.9,
    },
  });
  fx.light({
    name: 'backlight', color: 'accent', at: 0, dur: BACKLIGHT,
    pos: [0, 1.1 * sizeK], radius: 3.2 * glare * k,
    intensity: keys([0, 0], [0.16, 1.1], [0.74, 1.0], [0.98, 0]),
  });

  // 2. Ripple rings spreading from each surfacing head, on the water plane. Bands toward the backlight
  // catch its light in their core; each ring is two broken arcs, the far one and the near one.
  const rippleR = (0.72 + 0.40 * ripple) * (0.72 + 0.28 * size) * k * (calm ? 0.85 : 1);
  const rings = [
    { lead: 0.05, dur: 1.14, rm: 1.0, w: 1.0 },
    { lead: 0.37, dur: 1.20, rm: 0.94, w: 0.86 },
    { lead: 0.70, dur: 0.96, rm: 0.76, w: 0.70 },
  ];
  for (let i = 0; i < spots.length; i++) {
    const sp = spots[i]!;
    for (let r = 0; r < rings.length; r++) {
      const ring = rings[r]!;
      const R = rippleR * ring.rm;
      const seam = sp.phase + r * 0.62 + i * 0.4;
      for (let a = 0; a < 2; a++) {
        const mid = a === 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        const span = 2.30 + 0.25 * Math.sin(sp.phase + r);
        const a0 = mid - span * 0.5 + 0.12 * seam;
        const a1 = mid + span * 0.5 + 0.12 * seam;
        fx.ribbon({
          name: 'ripples', space: 'ground', at: sp.t0 + ring.lead, dur: ring.dur, segments: 10,
          path: (s, u) => {
            const th = a0 + (a1 - a0) * s;
            const rad = R * (0.24 + 0.76 * ease.out(u) + 0.012 * Math.sin(5 * th + sp.phase));
            return [sp.x + rad * Math.cos(th), sp.y + rad * 0.93 * Math.sin(th)];
          },
          width: u => R * 0.105 * ring.w * between(u, 0, 0.10) * (1 - between(u, 0.42, 0.95)),
          taper: s => Math.pow(Math.sin(Math.PI * s), 0.5),
          color: a === 0 ? ['secondary', 'primary', 'accent', 'core', 'accent', 'primary', 'secondary']
            : ['secondary', 'secondary', 'primary', 'secondary', 'secondary'],
          glow: 0.22,
        });
      }
    }
  }

  // 3. The otters themselves: each head rises out of the water with a turn and a bob, then slips under.
  const R0 = 0.76 * sizeK;
  for (const sp of spots) {
    const rise = (u: number): number => between(u, 0.04, 0.38);
    const sink = (u: number): number => between(u, 0.70, 0.95);
    const env = (u: number): number => rise(u) * (1 - sink(u));
    const liftAt = (u: number): number =>
      -0.35 + (lift + 0.35) * env(u) + 0.045 * env(u) * Math.sin(TAU * u * 1.35 + sp.phase);
    const turnAt = (u: number): number => 0.72 * Math.sin(TAU * u * 0.92 + sp.phase * 1.7) * Math.min(1, 2.0 * env(u));
    fx.shape(backlitOtter, {
      name: 'otters', space: 'ground', at: sp.t0, dur: SURF, pos: [sp.x, sp.y], rot: sp.face,
      size: u => R0 * (0.90 + 0.14 * env(u)),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.14,
      p: { lift: liftAt, turn: turnAt, bob: u => TAU * u * 1.2 + sp.phase },
    });
  }

  // 4. Droplets flung up from each head as it breaks the water: launched out of the water plane in 3D
  // and pulled back down to it by gravity.
  const dropK = calm ? 0.7 : 1;
  for (const sp of spots) {
    fx.field({
      name: 'droplets', space: 'ground', at: sp.t0 + 0.24, emit: 0.24,
      from: { shape: 'box', w: 0.60 * sizeK, h: 0.46 * sizeK, at: [sp.x, sp.y] },
      from3d: { shape: 'box', w: 0.60 * sizeK, h: 0.46 * sizeK, d: 0.10 * sizeK, at: [sp.x, sp.y, 0.03 * sizeK] },
      sprite: 'drop', count: Math.max(2, Math.round(droplets * fx.intensity)),
      life: [0.32, 0.62], speed: [0.85 * dropK * k, 2.0 * dropK * k], tilt: 1.0,
      gravityZ: -5.5 * k, drag: 1.15, dragZ: 1.3,
      size: [0.07 * sizeK, 0.13 * sizeK], sizeOver: keys([0, 0.35], [0.18, 1], [1, 0.3]),
      alphaOver: keys([0, 0], [0.1, 1], [0.72, 0.9], [1, 0]),
      color: ['core', 'accent', 'secondary'], glow: 0.5,
    });
    fx.sound('water', { at: sp.t0 + 0.30, volume: sp === spots[0] ? 0.22 : 0.16, pitch: 0.97 + 0.07 * spots.indexOf(sp) - 0.4 * size });
  }
}

export default defineEffect({
  id: 'water.backlit-otters-surfacing',
  title: 'Backlit otters surfacing',
  category: 'water',
  use: 'Play on dark water at dusk when a row of otters pops up one after another against a low backlight.',
  find: {
    en: ['backlit otters surfacing in sequence', 'otters popping up one after another', 'heads breaking dark water in a row', 'river otters surfacing in backlight', 'successive otter heads in a pond'],
    zh: ['逆光下水獭依次浮出水面', '水獭一只接一只探头', '暗水中依次露头的水獭', '夕照水面的水獭'],
  },
  events: ['water.splash'],
  timing: 'once', duration: DURATION, extent: 2.9, extentMax: 5.5, center: [0, 0.4],
  elemental: true, kind: 'rings', objects: ['otters'],
  params: {
    count: { default: 4, min: 1, max: 6, about: 'How many otters surface in the sequence.' },
    size: { default: 1, min: 0.72, max: 1.35, about: 'Scale of each otter head and its rings.' },
    spread: { default: 1, min: 0.7, max: 1.35, about: 'How wide the row of otters is.' },
    sequence: { default: 1.9, min: 0.8, max: 2.45, about: 'Seconds between the first and last otter surfacing.' },
    lift: { default: 0.86, min: 0.55, max: 1, about: 'How far each head rises out of the water at its highest.' },
    ripple: { default: 1, min: 0.7, max: 1.4, about: 'Reach of the spreading ripple rings.' },
    droplets: { default: 26, min: 6, max: 44, about: 'Water droplets flung up by each surfacing.' },
    glare: { default: 1, min: 0.65, max: 1.3, about: 'Size of the backlit glare band behind the row.' },
  },
  variants: {
    lone: { about: 'One otter rises alone in slow, wide rings under a dim warm backlight.', speed: 0.82,
      colors: ['#8a5b35', '#2b1c16', '#ffd27a', '#fff3d2'],
      params: { count: 1, lift: 0.92, ripple: 1.22, droplets: 14, sequence: 1.4 } },
    dusk: { about: 'A broad sunset glare spreads wide rings while the row surfaces slowly.', speed: 0.86,
      colors: ['#b85f2e', '#3a1730', '#ffb85c', '#ffefc4'],
      params: { glare: 1.24, ripple: 1.28, sequence: 2.3, lift: 0.94 } },
    moonlit: { about: 'A cool silver backlight rims a small tight row of heads.', speed: 1.08,
      colors: ['#7d95b9', '#18233c', '#cfe4ff', '#f4fbff'],
      params: { glare: 0.86, size: 0.88, ripple: 1.1, droplets: 18, spread: 0.85 } },
    swift: { about: 'A quick flurry of smaller otters bursts up one after another in a tight splash.', speed: 1.32,
      colors: ['#a35f3c', '#2e1d26', '#ffcf8c', '#fffaf0'],
      params: { sequence: 0.84, droplets: 38, size: 0.86, lift: 1, ripple: 0.8, count: 5, spread: 1.18 } },
  },
  build(fx) {
    make(fx, fx.reduced === true);
  },
});
