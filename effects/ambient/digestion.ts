import { clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { bodyOutline } from '../../shapes/ambient-body-outline.ts';

type Params = 'stops' | 'pause' | 'glow' | 'thickness' | 'body' | 'wander' | 'pulse' | 'reach';

const DURATION = 3.4;
// The light sets off, reaches the end of the route, then its tail catches up and the outline fades.
const START = 0.35;
const END = 2.55;
const WIPE = 0.5;

/** When the light is where, worked out once from the parameters, so every layer agrees on the tour. */
interface Plan {
  /** Place of each stop along the route, 0 (the mouth) to 1 (the end). */
  stops: number[];
  arrive: number[];
  leave: number[];
  /** Pieces of the walk: from second t0 to t1 along the route from s0 to s1. */
  moves: { t0: number; t1: number; s0: number; s1: number }[];
}

function plan(fx: Fx<Params>): Plan {
  const n = Math.max(2, Math.round(fx.p.stops));
  const stops: number[] = [];
  for (let i = 0; i < n; i += 1) stops.push(lerp(0.12, 0.88, i / (n - 1)));
  const k = (END - START) / (1 + n * fx.p.pause);
  const arrive: number[] = [];
  const leave: number[] = [];
  const moves: Plan['moves'] = [];
  let t = START;
  let s = 0;
  for (let j = 0; j <= n; j += 1) {
    const next = j < n ? (stops[j] as number) : 1;
    const dt = (next - s) * k;
    moves.push({ t0: t, t1: t + dt, s0: s, s1: next });
    t += dt;
    s = next;
    if (j < n) {
      arrive.push(t);
      t += fx.p.pause * k;
      leave.push(t);
    }
  }
  return { stops, arrive, leave, moves };
}

/** Where along the route the light's head is at second t. */
function headAt(pl: Plan, t: number): number {
  if (t <= START) return 0;
  for (const m of pl.moves) {
    if (t < m.t1) return lerp(m.s0, m.s1, ease.inOut(clamp01((t - m.t0) / Math.max(1e-6, m.t1 - m.t0))));
  }
  return 1;
}

/** How much the light is dwelling at a stop at second t, 0 while it walks and 1 while it rests. */
function dwellAt(pl: Plan, t: number): number {
  let d = 0;
  for (let i = 0; i < pl.arrive.length; i += 1) {
    const a = pl.arrive[i] as number;
    const l = pl.leave[i] as number;
    d = Math.max(d, ease.smooth(clamp01((t - a) / 0.07)) * (1 - ease.smooth(clamp01((t - l) / 0.14))));
  }
  return d;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.body;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pl = plan(fx);
  const n = pl.stops.length;
  const wander = fx.p.wander;
  const glow = fx.p.glow;

  const depthPhase = fx.rand.range(-0.12, 0.12);
  /** The route: from the mouth down through the torso, bending gently from side to side and in depth. */
  const route = (s: number): [number, number, number] => [
    0.2 * S * wander * Math.sin(s * 9.4) * Math.sin(Math.min(1, s / 0.25) * (Math.PI / 2)),
    lerp(0.56 * S, -0.68 * S, s),
    S * (0.2 * Math.cos(s * Math.PI * 1.6 + depthPhase) + 0.18 * wander * Math.sin(s * 9.4 + 1.1) * Math.sin(Math.min(1, s / 0.25) * (Math.PI / 2))),
  ];
  const tailAt = (t: number): number => ease.inOut(clamp01((t - END) / WIPE));
  const head = (u: number): number => headAt(pl, u * DURATION);
  const tail = (u: number): number => tailAt(u * DURATION);
  const dwell = (u: number): number => dwellAt(pl, u * DURATION);
  // Everything is in place from the start and leaves at the end together with the wipe.
  const standing = keys([0, 0], [0.25 / DURATION, 1], [(END + WIPE - 0.1) / DURATION, 1], [(END + WIPE + 0.3) / DURATION, 0], [1, 0]);

  // ---- The outline: a plain head and torso that lights up around the light's head, brighter while it rests.
  fx.shape(bodyOutline, {
    name: 'outline', size: S, color: 'secondary', color2: 'accent', alpha: (u) => (flat ? 1 : 0.55 + 0.45 * standing(u)) * Math.min(1, standing(u) * 3),
    glow: 0.3,
    facing: 'upright',
    pos: [0, 0, 0],
    p: {
      width: 0.035 * (flat ? 1.3 : 1),
      at: (u) => route(head(u))[1] / S,
      lit: (u) => (0.4 + 0.6 * dwell(u)) * Math.min(1, head(u) * 6 + dwell(u)) * (u * DURATION < END + WIPE ? 1 : standing(u)),
      reach: fx.p.reach,
    },
  });

  // ---- The route: the light's soft halo and its bright core line, laid from the mouth as the head moves on.
  const lineWidth = fx.p.thickness;
  const endAlpha = keys([0, 1], [(END + WIPE - 0.05) / DURATION, 1], [(END + WIPE + 0.1) / DURATION, 0], [1, 0]);
  fx.ribbon({
    name: 'route', segments: 36, color: ['secondary', 'accent', 'accent'], glow: 0.9, alpha: (u) => 0.4 * endAlpha(u),
    path: (s) => route(s), head, tail, width: (u) => (lineWidth * 3.2 * glow) * (flat ? 0.7 : 1) * Math.min(1, head(u) * 8),
    taper: (s) => 0.35 + 0.65 * Math.sin(Math.PI * clamp01(s)) ** 0.5,
    close: { size: keys([0, 1], [0.4, 0]), alpha: keys([0, 1], [0.5, 1], [1, 0]) },
  });
  fx.ribbon({
    name: 'route', segments: 36, color: ['secondary', 'gold', 'core'], glow: 1, alpha: endAlpha,
    path: (s) => route(s), head, tail, width: (u) => lineWidth * Math.min(1, head(u) * 8),
    taper: (s) => 0.55 + 0.45 * s,
    close: { size: keys([0, 1], [0.4, 0]), alpha: keys([0, 1], [0.5, 1], [1, 0]) },
  });

  // ---- The stops: a node lit where the light rests, with a ring that opens round it, and a glow that stays
  // while the stop is dwelt on. A node goes out as the route's tail passes it.
  // Use sprites with depthOffset so Three.js places them in the same upright 3D basis as the ribbon while
  // 2D/WebGL2/lite skip z and never clip them against ortho2d.
  const stopDepth = (p: { readonly i: number }): number => route(pl.stops[Math.min(n - 1, p.i)]!)[2];
  const stopAt = (i: number, t: number) => {
    const idx = Math.min(n - 1, i);
    const a = pl.arrive[idx] as number;
    const s = pl.stops[idx] as number;
    const age = t - a;
    const tl = tailAt(t);
    const present = age >= 0 && tl < s ? 1 : 0;
    const [x, y] = route(s);
    const near = ease.smooth(clamp01((t - a) / 0.07)) * (1 - ease.smooth(clamp01((t - (pl.leave[idx] as number)) / 0.14)));
    const out = 1 - ease.smooth(clamp01((tl - (s - 0.08)) / 0.08));
    return { x, y, age, present, near, out, vis: present * out };
  };
  fx.sprites({
    name: 'stops', sprite: 'disc', count: n, emit: 0, dur: DURATION, life: DURATION, speed: 0, size: 1, alphaOver: 1, color: 'core', glow: 0.9,
    depthOffset: stopDepth,
    each(p) {
      const st = stopAt(p.i, p.age);
      p.x += st.x; p.y += st.y;
      p.size = S * (0.045 + 0.04 * st.near) * st.vis * (flat ? 1 : 0.8 + 0.2 * st.out);
      p.alpha = flat ? st.present : clamp01(st.vis);
    },
  });
  fx.sprites({
    name: 'stops', sprite: 'glow', count: n, emit: 0, dur: DURATION, life: DURATION, speed: 0, size: 1, alphaOver: 1, color: 'gold', glow: 1,
    depthOffset: stopDepth,
    each(p) {
      const st = stopAt(p.i, p.age);
      p.x += st.x; p.y += st.y;
      p.size = S * (0.1 + 0.1 * st.near) * glow * st.vis;
      p.alpha = clamp01(st.vis * (0.25 + 0.4 * st.near));
    },
  });
  if (!calm) {
    fx.sprites({
      name: 'stops', sprite: 'ring', count: n, emit: 0, dur: DURATION, life: DURATION, speed: 0, size: 1, alphaOver: 1, color: 'accent', glow: 0.8,
      depthOffset: stopDepth,
      each(p) {
        const st = stopAt(p.i, p.age);
        const show = st.present === 1 && st.age < 0.5;
        const o = show ? st.age / 0.5 : 0;
        p.x += st.x; p.y += st.y;
        p.size = show ? S * 0.2 * fx.p.pulse * k * Math.sin(Math.PI * clamp01(o)) ** 0.7 * Math.min(1, o * 12) : 0;
        p.alpha = show ? (flat ? 1 : clamp01(1 - o)) : 0;
      },
    });
  }

  fx.light({
    name: 'light', color: 'primary', radius: 2.6 * S,
    pos: [0, 0],
    intensity: (u) => (0.3 + 0.8 * dwell(u)) * standing(u),
  });
  fx.sound('sweep', { at: START - 0.05, volume: 0.5 });
  for (let i = 0; i < n; i += 1) fx.sound('sparkle', { at: pl.arrive[i] as number, pitch: 0.9 + 0.1 * i, volume: 0.35 });
  fx.sound('heal', { at: END, volume: 0.3 });
}

export default defineEffect({
  id: 'ambient.digestion',
  title: 'Route light',
  category: 'ambient',
  kind: 'trace',
  objects: ['outline'],
  use: 'A guided tour of a body: a soft gold line traces from the mouth down through the torso, pausing at each stop to light the outline. Play it over a character or a diagram for a health, nutrition or tutorial moment.',
  find: {
    en: ['digestion', 'metabolism', 'route', 'path of light', 'body tour', 'anatomy', 'stomach', 'nutrition', 'guided tour', 'organ stops', 'meal journey'],
    zh: ['消化', '新陈代谢', '路线', '人体', '光路', '营养', '胃', '引导'],
  },
  events: ['level.start', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 1.8,
  extentMax: 2.7,
  source: 'digestion/route-light-path',
  params: {
    stops: { default: 5, min: 3, max: 7, about: 'Stations the light pauses at along the route. Rounded to a whole number.' },
    pause: { default: 0.35, min: 0.1, max: 0.8, about: 'How long the light rests at each stop, compared with the walk between them.' },
    glow: { default: 1, min: 0.4, max: 2, about: 'Strength of the soft halo round the route and round each stop.' },
    thickness: { default: 0.1, min: 0.04, max: 0.16, about: 'Width of the bright line, in units.' },
    body: { default: 1.3, min: 0.9, max: 1.7, about: 'Half-height of the figure the route runs through, in units.' },
    wander: { default: 0.6, min: 0, max: 1.2, about: 'How far the route bends from side to side; 0 for a straight line down.' },
    pulse: { default: 1, min: 0.5, max: 1.5, about: 'Size of the ring that opens at each stop.' },
    reach: { default: 0.3, min: 0.12, max: 0.6, about: 'How far up and down the outline lights around the light, as a share of the figure.' },
  },
  variants: {
    quick: {
      about: 'A brisk tour with few stops and short pauses, for a repeated action.',
      params: { stops: 3, pause: 0.12 }, speed: 1.4,
    },
    leisurely: {
      about: 'A slow guided walk with many stops and long pauses.',
      params: { stops: 7, pause: 0.7, glow: 1.4 }, speed: 0.85,
    },
    jade: {
      about: 'A cool green route that winds widely, for a gentle healing or herbal feel.',
      colors: ['#3ee6a0', '#157a57', '#e8fff4'], params: { wander: 1.1, glow: 1.5, pulse: 1.4 },
    },
    ember: {
      about: 'A hot orange route with a thick line and big rings, as for a fiery metabolism boost.',
      colors: ['#ff7a2f', '#a3260b', '#ffe2b0'], params: { thickness: 0.14, glow: 1.8, pulse: 1.4, stops: 4 },
    },
    blueRoute: {
      about: 'A standalone glowing blue route line drawn smoothly from left to right with no body outline.',
      colors: ['#0077ff', '#0038b8', '#38b6ff'],
      scale: 1.15,
      params: { stops: 3, pause: 0.1, glow: 1.7, thickness: 0.135, body: 1.7, wander: 0.45 },
      parts: { outline: { off: true }, stops: { off: true }, route: { rotation: 1.85 } },
    },
    seaRoute: {
      about: 'A glowing cyan sea route line that winds across the frame, brightens, and fades away.',
      colors: ['#00d2ff', '#005f8a', '#9bf6ff'],
      scale: 1.15,
      intensity: 1.25,
      params: { stops: 3, pause: 0.1, glow: 1.55, thickness: 0.11, body: 1.65, wander: 0.5 },
      parts: { outline: { off: true }, stops: { off: true }, route: { rotation: 1.55 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
