import { defineEffect, clamp01, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { webMat } from '../../shapes/white-web-mat.ts';

type Param = 'radius' | 'spokes' | 'turns' | 'thread' | 'height' | 'droop' | 'peel' | 'specks' | 'sway';
type V3 = [number, number, number];

const DURATION = 2.4;
const LEAN = 0.52;
const COS_LEAN = Math.cos(LEAN);
const SIN_LEAN = Math.sin(LEAN);
const SPOKE_COLORS: readonly (readonly Role[])[] = [
  ['core', 'primary', 'secondary'],
  ['primary', 'core', 'accent'],
  ['secondary', 'core', 'primary'],
];

function weave(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = p.radius * k;
  const N = Math.max(4, Math.round(p.spokes));
  const T = p.turns;
  const W = p.thread * k * (1 + 0.16 * fx.look.solid);
  const hy = p.height;
  const Rx = R * 0.94;
  const Ryv = Math.min(R * 0.8, (hy - 0.18) / COS_LEAN);
  const zC = -0.08 * R;
  const phase = fx.rand.range(0, TAU);
  const phase2 = fx.rand.range(0, TAU);
  const landRot = fx.rand.range(-0.4, 0.4);
  const landJit = fx.rand.range(0.87, 1.06);
  const jitA = fx.rand.range(-0.35, 0.35);
  const droop = R * p.droop * (calm ? 0.42 : 1);
  const swayAmp = R * p.sway * (calm ? 0.35 : 1);
  const LzC = -0.06 * R;
  const hubRest: V3 = [0, hy, R * 0.36];
  const hubLand: V3 = [0.05 * R * Math.sin(phase2), 0.09, LzC - 0.02 * R];
  const FLOOR = 0.065;

  const spokeAngle = (i: number) => phase + (i * TAU) / N + 0.1 * Math.sin(i * 2.3 + phase2);
  const wobble = (a: number) => 1 + 0.055 * Math.sin(3 * a + phase2) + 0.028 * Math.cos(5 * a - phase);
  // The web leans back at the top and comes forward at the bottom, with the hub bowed toward the viewer.
  const rimRest = (a: number): V3 => {
    const w = wobble(a);
    const c = Math.cos(a), s = Math.sin(a);
    return [Rx * c * w, hy + Ryv * COS_LEAN * s * w, zC + Ryv * SIN_LEAN * s * w];
  };
  const rimLand = (a: number): V3 => {
    const c = Math.cos(a), s = Math.sin(a);
    const spread = 1 + 0.12 * Math.cos(3 * a + landRot) + 0.06 * Math.sin(5 * a - landRot);
    return [
      Rx * 0.86 * c * spread * landJit,
      0.055 + 0.05 * R * (0.5 + 0.5 * Math.sin(4 * a + phase2)) * (0.35 + 0.65 * Math.abs(c)),
      LzC + R * 0.56 * s * (0.84 + 0.16 * Math.sin(2 * a + landRot)),
    ];
  };
  // Tension goes first: the silk bows down in the middle, then the hub and the rim anchors let go.
  const sagAt = (u: number) =>
    0.09 + ease.outCubic(clamp01((u - 0.02) / 0.2)) * (1 - ease.inOut(clamp01((u - 0.44) / 0.34)));
  const hubAt = (u: number) => (calm ? ease.smooth : ease.inCubic)(clamp01((u - 0.06) / 0.44));
  const relOf = (a: number) => 0.14 + p.peel * (0.5 + 0.5 * Math.sin(a + jitA));
  const rimAt = (a: number, u: number) => (calm ? ease.smooth : ease.in)(clamp01((u - relOf(a)) / 0.27));

  // One point on the web: angle `a` around the rim, `q` from the hub (0) to the rim (1).
  // Rest pose sags; landed pose is a crumpled heap on the floor; each point blends as its tension fails.
  const webPoint = (a: number, q: number, u: number): V3 => {
    const rr = rimRest(a);
    const sag = sagAt(u);
    const belly = 4 * q * (1 - q);
    const swayW = Math.max(0, sag - 0.09);
    const rx = lerp(hubRest[0], rr[0], q) + belly * swayAmp * swayW * Math.sin(2 * a + phase + 3.1 * u);
    const ry = Math.max(FLOOR, lerp(hubRest[1], rr[1], q) - belly * droop * sag);
    const rz = lerp(hubRest[2], rr[2], q) + belly * droop * 0.62 * sag;
    const rl = rimLand(a);
    const heap = Math.sin(Math.PI * q);
    const lx = lerp(hubLand[0], rl[0], q) + heap * R * 0.055 * Math.sin(q * 7.3 + a * 2 + phase) * Math.cos(a + 0.6);
    const ly = Math.max(
      0.055,
      lerp(hubLand[1], rl[1], q)
        + heap * R * (0.11 + 0.06 * Math.sin(3 * a + phase2)) * (0.55 + 0.45 * Math.cos(2 * a + landRot))
        + heap * R * 0.05 * Math.max(0, Math.sin(q * 9 + a * 3 + phase)),
    );
    const lz = lerp(hubLand[2], rl[2], q) + heap * R * 0.075 * Math.sin(q * 6.4 - a * 2 + phase);
    const m = (1 - q) * hubAt(u) + q * rimAt(a, u);
    return [lerp(rx, lx, m), Math.max(FLOOR, lerp(ry, ly, m)), lerp(rz, lz, m)];
  };
  const width = (u: number) => W * (1 - 0.25 * ease.smooth(clamp01((u - 0.84) / 0.11)));
  const sweep = (u: number) => ease.smooth(clamp01((u - 0.84) / 0.11));

  // Radial threads: each one a band in space from hub to rim.
  for (let i = 0; i < N; i += 1) {
    const a = spokeAngle(i);
    const color = SPOKE_COLORS[i % 3]!;
    fx.ribbon({
      name: 'spokes', segments: 10, glow: 0.28, width, tail: sweep, taper: () => 1, color,
      path: (s: number, u: number) => webPoint(a, s, u),
    });
  }

  // The spiral thread winds out from the hub, bowed inward between the spokes.
  const spiral = (s: number, u: number): V3 => {
    const a = phase + s * T * TAU;
    const qBase = 0.15 + 0.77 * Math.pow(s, 0.9);
    const pinch = Math.sin(N * 0.5 * (a - phase)) ** 2;
    const q = qBase * (1 - 0.3 * pinch);
    const pt = webPoint(a, q, u);
    const bow = R * 0.06 * pinch * (sagAt(u) / 1.09) * (calm ? 0.5 : 1);
    return [pt[0], pt[1] - bow * (0.55 + 0.45 * q), pt[2] + bow * 0.4];
  };
  fx.ribbon({
    name: 'spiral', segments: Math.max(32, Math.round(T * 18)), glow: 0.34, width, tail: sweep, taper: () => 1,
    color: ['core', 'primary', 'accent'], path: spiral,
  });

  // Contact mark: the fallen web spread flat on the floor as it lands.
  fx.shape(webMat, {
    name: 'mat', space: 'ground', pos: [0, -LzC],
    size: [
      keys([0, R * 0.62], [0.42, R * 0.62], [0.70, R * 1.08], [0.95, R * 0.94]),
      keys([0, R * 0.40], [0.42, R * 0.40], [0.70, R * 0.68], [0.95, R * 0.59]),
    ],
    color: 'secondary', color2: 'core', color3: 'primary',
    alpha: keys([0, 0], [0.42, 0], [0.60, 1], [0.82, 1], [0.94, 0]),
    glow: 0.26,
    p: {
      rays: N, turns: Math.max(2, T * 0.72), thick: Math.max(0.014, (W * 0.55) / R),
      tangle: 1 + p.sway * 2.2, seed: phase, spread: 0.86,
    },
  });

  // Loose specks of silk shake free through the whole volume and fall.
  fx.field({
    name: 'dust', sprite: 'mote', at: DURATION * 0.14, emit: DURATION * 0.4,
    count: Math.round(p.specks * fx.intensity),
    from3d: { shape: 'box', w: 1.6 * Rx, h: 1.45 * Ryv * COS_LEAN, d: 1.8 * Ryv * SIN_LEAN + 0.7 * R, at: [0, hy, R * 0.2] },
    life: [0.38, 0.82], speed: [0.05, 0.34], gravity: 2.3, drag: 0.9,
    size: [0.026 * k, 0.058 * k], sizeOver: (u: number) => 1 - u * u,
    alphaOver: (u: number) => 1 - u * u,
    color: ['core', 'primary', 'accent'], glow: 0.55,
  });

  fx.sound('whoosh', { at: DURATION * 0.12, pitch: 0.66, volume: 0.22 });
  fx.sound('sweep', { at: DURATION * 0.5, pitch: 1.25, volume: 0.16 });
}

export default defineEffect({
  id: 'ambient.white-web-collapse',
  title: 'White web collapsing downward',
  category: 'ambient',
  use: 'Place over the spot where a white web loses its hold and sags, tears free and falls to the floor.',
  find: {
    en: ['white web collapsing downward', 'collapsing white cobweb', 'sagging web falling down', 'white net drooping down', 'web losing tension and dropping'],
    zh: ['白色蛛网向下塌落', '白网垂落', '蛛网松垮坠落', '白色网幕塌下'],
  },
  events: ['spell.cast', 'spawn'],
  timing: 'once',
  duration: DURATION,
  center: [0, 1.0],
  extent: 2.0,
  extentMax: 2.2,
  kind: 'cord',
  objects: [],
  params: {
    radius: { default: 1.55, min: 1.15, max: 1.95, about: 'Half span of the web in world units.' },
    spokes: { default: 9, min: 6, max: 11, about: 'Number of radial threads from the hub.' },
    turns: { default: 4.2, min: 2.4, max: 5.6, about: 'Turns of the spiral thread wound round the hub.' },
    thread: { default: 0.052, min: 0.036, max: 0.074, about: 'Thickness of a silk thread in world units.' },
    height: { default: 1.7, min: 1.45, max: 2.15, about: 'Height of the hub above the floor.' },
    droop: { default: 0.42, min: 0.18, max: 0.68, about: 'How deeply the strands bow downward relative to the web radius.' },
    peel: { default: 0.28, min: 0.1, max: 0.4, about: 'Spread of time over which the rim anchors let go around the web.' },
    specks: { default: 60, min: 15, max: 110, about: 'Loose specks of silk shaken free as the web collapses.' },
    sway: { default: 0.16, min: 0.04, max: 0.3, about: 'Sideways sway of the falling web relative to its radius.' },
  },
  variants: {
    heavyRain: {
      about: 'A rain-soaked web sags deeply and sheds a dense trail of heavy white specks.',
      colors: ['#d6e9ff', '#7090cc', '#eef8ff', '#ffffff'],
      speed: 0.82,
      params: { droop: 0.62, specks: 104, thread: 0.06, peel: 0.36, sway: 0.2 },
    },
    tattered: {
      about: 'A threadbare torn web snaps loose quickly and drops in a rough white heap.',
      colors: ['#fff3dd', '#c7a374', '#fffaef', '#ffffff'],
      speed: 1.3,
      params: { turns: 2.4, spokes: 7, peel: 0.4, droop: 0.28, specks: 36, thread: 0.044 },
    },
    snapTaut: {
      about: 'A tight, dense web lets go all at once and collapses almost straight down.',
      colors: ['#ffffff', '#a8b6ff', '#e3ebff', '#f7f9ff'],
      scale: 0.82,
      speed: 1.5,
      params: { spokes: 11, turns: 5.2, droop: 0.22, peel: 0.11, sway: 0.06, thread: 0.046, specks: 80 },
    },
    longShroud: {
      about: 'A wide, slow veil of web drifts down in a soft shroud that lingers on the floor.',
      colors: ['#f0ecff', '#9286d2', '#fbf8ff', '#ffffff'],
      scale: 1.15,
      speed: 0.62,
      params: { turns: 5.4, droop: 0.62, sway: 0.28, specks: 96, radius: 1.7, height: 1.95 },
    },
  },
  build(fx) { weave(fx, false); },
  reduced(fx) { weave(fx, true); },
});
