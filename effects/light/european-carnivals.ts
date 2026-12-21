import { bump, defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

type Params = 'plumeLength' | 'swayArc' | 'feathers' | 'fan' | 'featherWidth' | 'curl' | 'steps' | 'shimmer' | 'glitter';

// Two seconds: whole steps and whole drawings in every stepped theme (30 in toon, 24 in pixel art).
const PERIOD = 2;
const DEG = Math.PI / 180;
// How much of a step the forward bend takes before the plume springs back.
const RISE = 0.2;
// How far the outer feathers lean toward the viewer over their length, in units per unit of plume length.
// The outer feathers sweep forward and the middle ones stay back, so the fan opens as a half-cone in space
// while its face-on projection keeps the original x and y exactly.
const WRAP_Z = 0.34;

/** The plume's bend over one step, w from 0 to 1: it leans forward fast, then rings back to upright and settles. */
function stride(w: number): number {
  if (w < RISE) return Math.sin((Math.PI / 2) * (w / RISE));
  const s = (w - RISE) / (1 - RISE);
  // Gone by the end of the step, so each step starts from rest.
  return Math.exp(-2.6 * s) * Math.cos(TAU * 0.62 * s) * (1 - ease.inOut(Math.max(0, (s - 0.7) / 0.3)));
}

/** Both versions share one builder; `calm` is the reduced-motion one: a small slow sway and a steady shimmer. */
function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const soft = fx.look.edge > 0.2;
  const L = fx.p.plumeLength;
  const n = Math.max(2, Math.round(fx.p.feathers));
  const steps = Math.max(1, Math.round(fx.p.steps));
  const arc = fx.p.swayArc * DEG * (calm ? 0.35 : 1);
  const fan = fx.p.fan;
  // Over a light background the hot core colour is drawn deep: the barb light is gold there.
  const hot: Role = fx.look.backdrop === 'light' ? 'gold' : 'core';

  // The step the plume is in: w runs 0..1 in each, `steps` of them in a period.
  const phase = (u: number, lag: number): number => {
    const x = u * steps + lag;
    return x - Math.floor(x);
  };
  const bendAt = (u: number, lag: number): number => (calm ? Math.sin(TAU * u * steps + lag * TAU) * 0.5 + 0.5 : stride(phase(u, -lag))) * arc;

  /**
   * One feather's centre line at place s (0 at the quill, 1 at the tip) and period time u: it starts at angle `a` from
   * upright, and its tangent turns steadily along its length by the resting curl plus the stride's bend, so the tip
   * leans furthest forward (+x). The integral of the tangent is worked out exactly.
   * Its depth toward the viewer grows with how far out in the fan it stands squared and with s, so the fan cups
   * forward around the head: outer feathers come forward, the middle ones stay back. x and y are untouched, so
   * the 2D view sees the same outline while the plume has real thickness from the side.
   */
  const feather = (a: number, lag: number) => (s: number, u: number): [number, number, number] => {
    const b = bendAt(u, lag);
    const lean = 0.3 * b;
    const k = fx.p.curl + 1.25 * b;
    const phi0 = a + lean;
    const t = a / (fan / 2);
    // The cup opens a little wider as the stride bows the plume forward, then settles back with it.
    const cup = 1 + 0.4 * (b / Math.max(1e-6, arc));
    const z = L * s * t * t * WRAP_Z * cup;
    if (Math.abs(k) < 1e-3) {
      return [L * s * Math.sin(phi0), L * s * Math.cos(phi0), z];
    }
    return [(L * (Math.cos(phi0) - Math.cos(phi0 + k * s))) / k, (L * (Math.sin(phi0 + k * s) - Math.sin(phi0))) / k, z];
  };
  const angle = (i: number): number => (n === 1 ? 0 : (i / (n - 1) - 0.5) * fan);
  // A feather is pointed at the quill, widest a third of the way up and pointed again at the tip.
  const shape = (s: number): number => Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, Math.max(0, s)), 0.62)), 0.75);
  const wide = 0.3 * fx.p.featherWidth * (pixel ? 1.25 : 1) * Math.sqrt(L / 2);

  // ---- The headband the quills are tucked into.
  fx.shape(disc, {
    name: 'band', dur: PERIOD, size: [(0.3 * Math.sqrt(fx.p.featherWidth) + 0.018 * n) / 0.7, 0.19], color: 'gold', color2: hot, glow: 0.2, p: { radius: 0.7, hole: 0, bloom: 0 },
    close: { size: keys([0, 1], [0.6, 0]) },
  });

  // ---- The feathers: a fan of curved ribbons, each a beat behind the one before it, deep at the quill and pale at the
  // tip. The colours are turned round from feather to feather, so a list of colours shows in every one.
  const mix: Role[][] = [
    ['secondary', 'primary', 'accent'],
    ['primary', 'accent', 'secondary'],
    ['accent', 'secondary', 'primary'],
  ];
  for (let i = 0; i < n; i++) {
    // The middle feathers are in front, the outer ones behind them.
    const j = i % 2 === 0 ? i / 2 : n - 1 - (i - 1) / 2;
    fx.ribbon({
      name: 'feathers', dur: PERIOD, path: feather(angle(j), j * 0.018), head: 1, tail: 0,
      width: wide * (0.85 + 0.3 * ((j * 5) % 3) / 2), taper: shape,
      color: mix[j % 3]!, alpha: 1, glow: 0.4, segments: 14,
      close: { size: keys([0, 1], [0.7, 0]), alpha: keys([0, 1], [0.7, 0]) },
    });
  }

  // ---- A quill down the middle of each feather, in the deep colour, so each reads as a feather and not a blade.
  for (let i = 0; i < n; i++) {
    fx.ribbon({
      name: 'quills', dur: PERIOD, path: feather(angle(i), i * 0.018), head: 0.92, tail: 0, width: Math.max(pixel ? 0.07 : 0.035, wide * 0.1),
      taper: (s) => 1 - 0.7 * s, color: 'secondary', alpha: 0.9, glow: 0.2, segments: 8, close: { size: keys([0, 1], [0.7, 0]), alpha: keys([0, 1], [0.7, 0]) },
    });
  }

  // ---- Light runs up the barbs with each step and fades as the stride ends.
  const run = (u: number): number => (calm ? 0.5 + 0.5 * Math.sin(TAU * u * steps) : phase(u, 0));
  for (let i = 0; i < n; i++) {
    const j = i % 2 === 0 ? i / 2 : n - 1 - (i - 1) / 2;
    const lag = j * 0.018;
    fx.ribbon({
      name: 'shimmer', dur: PERIOD, path: feather(angle(j), lag), head: (u) => Math.min(1, run(u) * 1.7),
      tail: (u) => Math.max(0, run(u) * 1.7 - 0.45), width: wide * 0.5 * Math.min(1.5, 0.5 + fx.p.shimmer * 0.5),
      taper: (s) => shape(s) ** 0.8, color: flat ? hot : [hot, 'gold'], alpha: (u) => (calm ? 0.85 : 1 - ease.inOut(Math.max(0, (run(u) - 0.45) / 0.5))),
      glow: 1, segments: 14, close: { size: keys([0, 1], [0.7, 0]), alpha: keys([0, 1], [0.7, 0]) },
    });
  }

  // ---- The tips catch the light as it arrives: a glow (a small disc in flat themes) on the middle feather's tip.
  const mid = feather(angle((n - 1) / 2), ((n - 1) / 2) * 0.018);
  const tipPlace = (u: number): [number, number, number] => mid(0.97, u);
  const arrive = (u: number): number => bump(0.55)(run(u)) * (calm ? 0.8 : 1);
  if (soft) {
    fx.shape(glow, {
      name: 'tips', dur: PERIOD, size: 0.55 * Math.sqrt(L / 2) * (0.6 + 0.4 * fx.p.shimmer), pos: tipPlace, color: 'primary', color2: hot, glow: 1,
      alpha: (u) => 0.75 * arrive(u), p: { power: 1.4 }, close: { alpha: fall(0) },
    });
  } else {
    fx.shape(disc, {
      name: 'tips', dur: PERIOD, size: (u) => 0.16 * (0.6 + 0.4 * fx.p.shimmer) * Math.sqrt(L / 2) * arrive(u), pos: tipPlace, color: 'primary', color2: hot, glow: 0.3,
      p: { radius: 0.7, hole: 0, bloom: 0 }, close: { size: keys([0, 1], [0.5, 0]) },
    });
  }
  fx.light({ name: 'tips', dur: PERIOD, color: 'primary', intensity: (u) => 0.1 + 0.6 * arrive(u), radius: 1.6 * L, pos: [0, 0.6 * L] });

  // ---- Glitter shaken loose from the plume with each step; lives are at most half a period.
  fx.sprites({
    name: 'glitter', sprite: 'flare', rate: fx.p.glitter * fx.intensity * (calm ? 0.5 : 1), life: [0.4, 0.9],
    from: { shape: 'box', w: 1.4 * Math.sin(Math.max(0.2, fan) / 2 + 0.3) * L / 1.6, h: 0.5 * L, at: [0.1 * L, 0.6 * L] }, speed: [0.05, 0.4],
    gravity: 0.6, drag: 1, size: [0.06, 0.13], sizeOver: flat ? keys([0, 0.6], [0.3, 1], [0.8, 0.6], [0.801, 0]) : bump(0.4),
    depthOffset: (p) => (p.r[3] - 0.5) * 0.7 * L * (0.35 + 0.65 * p.u),
    spin: calm || pixel ? 0 : [-2, 2], color: [hot, 'accent', 'primary', 'secondary'], glow: 1, close: { size: keys([0, 1], [0.4, 0]) },
  });

  fx.sound('sweep', { volume: 0.25 });
}

export default defineEffect({
  id: 'light.european-carnivals',
  title: 'Carnival plume',
  category: 'light',
  kind: 'strips',
  objects: ['band'],
  use: 'A tall feathered plume on a dancer or a hat: it bends forward with each step, springs back, and light runs up its barbs. Play it on the head of the character; it keeps time with a step a second.',
  find: {
    en: ['plume', 'feather plume', 'ostrich feathers', 'carnival hat', 'binche', 'feather sway', 'carnival', 'headdress'],
    zh: ['羽毛', '羽饰', '狂欢节', '羽毛帽', '头饰', '摆动'],
  },
  source: 'european-carnivals/plume-sway',
  events: ['buff.speed', 'buff.luck'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.4,
  extent: 1.9,
  center: [0, 1.2],
  // Length 3, bent 60 degrees and curled over, reaches about 3 units sideways and up.
  extentMax: 3.3,
  params: {
    plumeLength: { default: 2, min: 1.2, max: 3, about: 'Height of the plume in units; 2 is twice a character\'s width.' },
    swayArc: { default: 28, min: 5, max: 60, about: 'Degrees the plume bends forward at the step before it springs back.' },
    feathers: { default: 5, min: 3, max: 9, about: 'How many feathers in the plume. Rounded to a whole number.' },
    fan: { default: 0.8, min: 0.2, max: 1.4, about: 'How wide the feathers spread at the top, in radians across the fan.' },
    featherWidth: { default: 1, min: 0.6, max: 1.6, about: 'How broad each feather is; 1.6 is a full, fluffy plume.' },
    curl: { default: 0.6, min: -0.3, max: 1, about: 'How far the feathers droop forward at rest; negative bends them back, 1 curls them over.' },
    steps: { default: 2, min: 1, max: 4, about: 'Steps in every 2 s: 1 is a slow sway, 4 a quick prance. Rounded to a whole number.' },
    shimmer: { default: 1, min: 0.2, max: 2, about: 'How broad and bright the light that runs up the barbs is.' },
    glitter: { default: 3, min: 0, max: 10, about: 'Glints a second shaken off the plume; 0 for none.' },
  },
  variants: {
    stately: {
      about: 'A tall, slow plume with a deep bow and one long step every two seconds, for a procession.',
      params: { plumeLength: 2.6, swayArc: 40, steps: 1, feathers: 7, shimmer: 1.4 }, speed: 0.9,
    },
    prancing: {
      about: 'A short, bouncy plume stepping fast with a tight fan and plenty of glitter.',
      params: { plumeLength: 1.5, swayArc: 20, steps: 4, fan: 0.5, glitter: 8 },
    },
    rose: {
      about: 'A rose and gold plume, fluffy and full, for a festive hat.',
      colors: ['#ff7a9c', '#ffb347', '#fff1c9'], params: { featherWidth: 1.4, feathers: 8, curl: 0.6 },
    },
    quiet: {
      about: 'A thin, still plume that only shimmers, with no glitter and a small bend, for a distant dancer.',
      params: { swayArc: 8, glitter: 0, featherWidth: 0.7, feathers: 3 }, parts: { tips: { off: true } }, volume: 0.4,
    },
    settlingCurl: {
      about: 'A copper curl bobs forward, springs back and settles with a gentle sway.',
      colors: ['#ed8847', '#a3432c', '#ffcc79'],
      params: { plumeLength: 1.9, feathers: 4, featherWidth: 1.55, fan: 0.2, curl: 1, swayArc: 60, steps: 1, glitter: 0 },
      parts: { band: { off: true }, quills: { off: true }, shimmer: { off: true }, tips: { off: true } },
      speed: 1.25, glow: 0.2, volume: 0,
    },
    storm: {
      about: 'A dark, windswept plume that snaps hard on every step, lit by cold light.',
      colors: ['#5d6bff', '#2a2f7a', '#c8f1ff'], params: { swayArc: 55, curl: 0.9, steps: 3, shimmer: 1.8 }, speed: 1.1,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
