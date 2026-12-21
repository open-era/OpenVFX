import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

const DUR = 1.7;
const PI = Math.PI;

type Param = 'width' | 'height' | 'sway' | 'sways' | 'curl' | 'drops' | 'kick' | 'ripple' | 'blade';

/** Smooth 0..1 ramp. */
function smooth(x: number): number {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

/** Rounded blade silhouette along a ribbon. */
const bladeTaper = keys([0, 0.28], [0.1, 0.8], [0.36, 1], [0.72, 0.98], [0.92, 0.62], [1, 0.22]);

const sheetGrads: readonly (readonly Role[])[] = [
  ['secondary', 'secondary', 'primary', 'accent'],
  ['secondary', 'primary', 'primary', 'accent'],
  ['primary', 'primary', 'accent', 'core'],
  ['primary', 'accent', 'core', 'core'],
  ['primary', 'accent', 'core', 'primary'],
  ['primary', 'primary', 'accent', 'core'],
  ['secondary', 'primary', 'accent', 'primary'],
];

function splash(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const raw = Math.sqrt(fx.intensity);
  const k = raw;
  const flat = fx.look.solid > 0;
  const W = p.width * k;
  const H = p.height * k;
  const curl = p.curl * k;
  const swayAmp = p.sway * k * (calm ? 0.35 : 1);
  const cycles = p.sways * (calm ? 0.45 : 1);
  const phase = fx.rand.range(0, TAU);
  const cols = 7;
  const jitter: number[] = [];
  for (let j = 0; j < cols; j++) jitter.push(fx.rand.range(-0.075, 0.075));

  const hEnv = keys([0, 0], [0.18, 0.72], [0.36, 1], [0.58, 0.95], [0.72, 0.52], [0.8, 0]);
  const wEnv = keys([0, 0], [0.08, 1], [0.6, 1], [0.72, 0.6], [0.8, 0]);
  const swayEnv = keys([0, 0], [0.24, 1], [0.64, 1], [0.8, 0]);
  const crestW = keys([0, 0], [0.1, 1], [0.62, 1], [0.78, 0]);

  const jitterAt = (v: number): number => {
    const x = clamp01(v) * (cols - 1);
    const i0 = Math.floor(x);
    const i1 = Math.min(cols - 1, i0 + 1);
    const f = x - i0;
    return (jitter[i0] ?? 0) * (1 - f) + (jitter[i1] ?? 0) * f;
  };

  const swayAt = (v: number, s: number, u: number): number => {
    const ang = phase + TAU * cycles * u + 0.7 * v + 1.4 * s;
    const bend = s ** 1.3 * (0.78 + 0.22 * Math.sin(PI * v));
    return swayAmp * swayEnv(u) * bend * (Math.sin(ang) + 0.24 * Math.sin(1.9 * ang + 0.6));
  };
  const footX = (v: number): number => 0.05 * k + v * W * 0.88;
  const sheetX = (v: number, s: number, u: number): number =>
    footX(v) + (curl * s ** 2.5 * (0.55 + 0.45 * v) + 0.16 * k * s * s) * hEnv(u) + swayAt(v, s, u);
  const sheetY = (v: number, s: number, u: number): number =>
    H * (0.4 + 0.6 * v ** 0.9) * (1 + jitterAt(v)) * hEnv(u) * s ** 0.92;

  // Ground rings where the blade bites and where the falling sheet empties back.
  const rr = p.ripple * k;
  const rings: readonly { at: number; dur: number; pos: Vec2; reach: number }[] = [
    { at: 0.05, dur: 1.25, pos: [-0.05 * k, 0], reach: rr },
    { at: 0.6, dur: 0.95, pos: [0.6 * k, 0], reach: rr * 0.62 },
  ];
  for (const g of rings) {
    const radiusAt = (u: number): number => g.reach * (0.12 + 0.88 * (1 - (1 - u) ** 1.7)) * (calm ? 0.85 : 1);
    const widthAt = (u: number): number =>
      0.09 * k * keys([0, 0.4], [0.1, 1], [0.68, 0.8], [0.9, 0])(u);
    const fade = keys([0, 0], [0.08, 1], [0.58, 0.85], [0.9, 0], [1, 0]);
    const box = (u: number): number => radiusAt(u) * (flat ? 1 : 1.06) + (flat ? 1.35 : 3.8) * widthAt(u);
    fx.shape(ring, {
      name: 'ripples', space: 'ground', at: g.at, dur: g.dur, pos: g.pos,
      size: [box, (u: number) => 0.46 * box(u)],
      color: 'primary', color2: 'secondary', glow: 0.36, alpha: fade,
      p: {
        radius: (u: number) => radiusAt(u) / box(u),
        width: (u: number) => widthAt(u) / box(u),
        bloom: 1.3,
      },
    });
  }

  // The paddle: one prop that sweeps through the water and lifts away as the sheet empties.
  const blade = p.blade * k;
  const pull = (u: number): number => smooth(clamp01(u / 0.3)) * (calm ? 0.35 : 1);
  const lift = (u: number): number => smooth(clamp01((u - 0.3) / 0.32)) * (calm ? 0.35 : 1);
  const exit = (u: number): number => 1 - smooth(clamp01((u - 0.74) / 0.2));
  const rix = -1.28 * k;
  const riy = 1.32 * k;
  const paddlePt = (f: number, side: number, u: number): Vec2 => {
    const pu = pull(u);
    const lu = lift(u);
    const ex = exit(u);
    const tilt = 0.52 - 0.16 * pu - 0.32 * lu;
    const dx = Math.sin(tilt);
    const dy = -Math.cos(tilt);
    const ox = rix + k * (0.48 * pu - 0.06 * lu);
    const oy = riy + k * (0.18 * pu + 0.52 * lu);
    const len = 1.92 * k * ex;
    const sa = side * ex;
    return [ox + dx * len * f - dy * sa, oy + dy * len * f + dx * sa];
  };
  // The sheet itself: a fan of flowing columns that rise, sway and fold back into the water.
  const colSpacing = W / cols;
  const sheetA = keys([0, 1], [0.68, 1], [0.82, 0]);
  const crestA = keys([0, 1], [0.64, 1], [0.8, 0]);
  const paddleA = keys([0, 1], [0.74, 1], [0.94, 0]);
  for (let j = 0; j < cols; j++) {
    const v = (j + 0.5) / cols;
    const grad = sheetGrads[j % sheetGrads.length] ?? ['primary', 'accent', 'core'];
    fx.ribbon({
      name: 'sheet', dur: DUR, segments: 24,
      path: (s, u) => [sheetX(v, s, u), sheetY(v, s, u)],
      width: u => colSpacing * 1.42 * wEnv(u),
      taper: s => 1.18 - 0.34 * s,
      color: grad, alpha: sheetA, glow: 0.3,
    });
  }

  // Foam lip and running glints along the crest.
  fx.ribbon({
    name: 'crest', dur: DUR, segments: 26,
    path: (s, u) => [sheetX(s, 1, u), sheetY(s, 1, u) + 0.055 * k * Math.sin(PI * s) * hEnv(u)],
    width: u => 0.17 * k * crestW(u), taper: s => Math.sin(PI * s) ** 0.45,
    color: ['primary', 'core', 'accent', 'core', 'primary'], alpha: crestA, glow: 0.62,
  });
  for (const gv of [0.3, 0.52, 0.74]) {
    fx.ribbon({
      name: 'crest', dur: DUR, segments: 14,
      path: (s, u) => {
        const ss = 0.14 + 0.86 * s;
        return [sheetX(gv, ss, u), sheetY(gv, ss, u)];
      },
      width: u => 0.068 * k * crestW(u), taper: s => Math.sin(PI * s) ** 0.6,
      color: ['accent', 'core', 'core', 'primary'], alpha: crestA, glow: 0.72,
    });
  }

  fx.ribbon({
    name: 'paddle', dur: DUR, segments: 2,
    path: (s, u) => paddlePt(0.04 + 0.55 * s, 0, u),
    width: u => 0.09 * k * exit(u), taper: s => 0.82 + 0.18 * s,
    color: ['secondary', 'primary'], alpha: paddleA, glow: 0.05,
  });
  fx.ribbon({
    name: 'paddle', dur: DUR, segments: 14,
    path: (s, u) => paddlePt(0.58 + 0.44 * s, 0, u),
    width: u => blade * exit(u), taper: s => bladeTaper(s),
    color: ['secondary', 'primary', 'accent', 'primary'], alpha: paddleA, glow: 0.08,
  });
  fx.ribbon({
    name: 'paddle', dur: DUR, segments: 10,
    path: (s, u) => paddlePt(0.62 + 0.38 * s, -0.27 * blade, u),
    width: u => blade * 0.24 * exit(u), taper: s => Math.sin(PI * s) ** 0.5,
    color: ['primary', 'core', 'primary'], alpha: paddleA, glow: 0.24,
  });

  // Droplets thrown off the lip, and a small patter as the sheet drops back.
  const kick = p.kick * k;
  const emitFrom: Vec2 = [0.05 * k + 0.12 * W, 0.82 * H];
  const emitTo: Vec2 = [0.05 * k + 0.72 * W + 0.4 * curl, 0.88 * H];
  fx.sprites({
    name: 'drops', at: 0.1, emit: 0.32, sprite: 'mote',
    count: Math.round(p.drops * fx.intensity),
    from: { shape: 'line', from: emitFrom, to: emitTo },
    dir: 1.42, spread: 1.0,
    speed: [kick * (calm ? 0.28 : 0.48), kick * (calm ? 0.6 : 1.02)],
    gravity: 6.2 * k, drag: 0.35, life: [0.5, 0.9],
    size: [0.05 * k, 0.1 * k],
    sizeOver: keys([0, 0.45], [0.2, 1], [0.8, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.72, 1], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.38,
  });
  fx.sprites({
    name: 'drops', at: 0.54, emit: 0.18, sprite: 'mote',
    count: Math.round(p.drops * 0.4 * fx.intensity),
    from: { shape: 'line', from: [0.05 * k + 0.12 * W, 0.54 * H], to: [0.05 * k + 0.78 * W + 0.3 * curl, 0.5 * H] },
    dir: -PI / 2, spread: 1.1,
    speed: [0.12 * k, 0.55 * k * (calm ? 0.6 : 1)],
    gravity: 5.4 * k, drag: 0.2, life: [0.3, 0.56],
    size: [0.036 * k, 0.074 * k],
    sizeOver: keys([0, 0.5], [0.2, 1], [0.8, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.7, 1], [1, 0]),
    color: ['primary', 'core', 'accent'], glow: 0.34,
  });

  fx.feel({ shake: calm ? 0 : 0.09 });
  fx.sound('splash', { at: 0.04, volume: 0.75, pitch: 0.9 });
  fx.sound('splash', { at: 0.48, volume: 0.42, pitch: 1.16 });
}

export default defineEffect({
  id: 'water.paddle-splash-sheet',
  title: 'Paddle splash sheet',
  category: 'water',
  kind: 'liquid',
  objects: ['paddle'],
  elemental: true,
  use: 'Place at the waterline under a paddle stroke when the blade throws a broad swaying sheet of water and lets it fall back.',
  find: {
    en: ['paddle splash sheet swaying', 'oar throws a wall of water', 'canoe paddle splash curtain', 'rowing blade water sheet'],
    zh: ['船桨拨起摇摆水幕', '桨叶甩出水帘', '划桨溅起大片水花', '摇摆的水面水幕'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DUR,
  extent: 2.35,
  extentMax: 3.35,
  center: [0.6, 0.95],
  params: {
    width: { default: 1.7, min: 0.9, max: 2.1, about: 'Breadth of the sheet at the waterline, in units.' },
    height: { default: 1.65, min: 1, max: 2.35, about: 'How high the sheet rises, in units.' },
    sway: { default: 0.55, min: 0.2, max: 0.8, about: 'How far the crest swings from side to side, in units.' },
    sways: { default: 1.5, min: 0.6, max: 2.6, about: 'Whole back-and-forth swings the sheet makes before it falls.' },
    curl: { default: 0.55, min: 0.15, max: 0.85, about: 'How far the top of the sheet curls forward, in units.' },
    drops: { default: 30, min: 8, max: 48, about: 'Number of droplets thrown off the crest.' },
    kick: { default: 2.2, min: 1.2, max: 3, about: 'Speed in units per second the sprayed droplets leave the crest.' },
    ripple: { default: 1.15, min: 0.6, max: 1.8, about: 'Outward reach of the rings on the water, in units.' },
    blade: { default: 0.36, min: 0.24, max: 0.52, about: 'Breadth of the paddle blade, in units.' },
  },
  variants: {
    surging: {
      about: 'A tall, wide sheet curled hard forward and swinging fast with a heavy spray.',
      params: { width: 2.1, height: 2.2, sway: 0.64, sways: 2.3, curl: 0.82, drops: 42, kick: 2.85, ripple: 1.5 },
      speed: 1.12,
    },
    slender: {
      about: 'A narrow tall ribbon of water that sways slowly and sheds only a few drops.',
      params: { width: 1, height: 2.05, sway: 0.26, sways: 0.9, curl: 0.34, drops: 11, kick: 1.55, ripple: 0.8, blade: 0.28 },
      speed: 0.88,
    },
    icy: {
      about: 'A pale ice-blue sheet with small bright droplets and wide rings, for cold water.',
      colors: ['#8fe6ff', '#2f7fc4', '#e8fbff', '#ffffff'],
      params: { width: 1.45, height: 1.8, sway: 0.34, sways: 1.1, drops: 16, kick: 1.8, ripple: 1.45 },
    },
    heavy: {
      about: 'A low, broad wall of green water that curls over slowly, for a deep swell.',
      colors: ['#3d8f7a', '#1f5548', '#9df0c8', '#e8fff4'],
      params: { width: 2.1, height: 1.25, sway: 0.5, sways: 0.8, curl: 0.85, drops: 34, kick: 2.8, ripple: 1.75, blade: 0.5 },
      speed: 0.82,
    },
  },
  build(fx) {
    splash(fx, false);
  },
  reduced(fx) {
    splash(fx, true);
  },
});
