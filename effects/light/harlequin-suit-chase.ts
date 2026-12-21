import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { harlequinCloth, harlequinCrest, harlequinLights, harlequinPool } from '../../shapes/harlequin-suit-chase.ts';

type Param = 'span' | 'count' | 'pace' | 'crest' | 'lit' | 'flicker' | 'sparkles' | 'sparks' | 'spill' | 'dwell';

const unit = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** End of the visible play; the last sliver is empty so no frame is drawn at the very end. */
const END = 0.985;

/** Shared by the normal and reduced-motion builds so parts, colours and sounds never drift apart. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { span, count, pace, crest, lit, flicker, sparkles, sparks, spill, dwell } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const S = span * k;
  const dur = fx.duration;
  const n = Math.max(2, Math.round(count));

  // Timeline in four stages (appear, chase, dwell, close) normalised to the play, so any pace and dwell fit.
  const C = calm ? 0.62 : 0.58 / Math.max(0.05, pace);
  const A = calm ? 0.14 : 0.10;
  const H = calm ? 0.08 : Math.max(0.04, dwell);
  const F = calm ? 0.16 : 0.155;
  const T = A + C + H + F;
  const uA = END * (A / T);
  const uB = END * ((A + C) / T);
  const uC = END * ((A + C + H) / T);

  // The chase front climbs the lozenge diagonal coordinate (arc + y) from below the hem to above the collar.
  const dMin = -0.78;
  const dMax = 2.60;
  const progress = (u: number) => ease.smooth(unit((u - uA) / Math.max(1e-4, uB - uA)));
  const front = (u: number) => dMin + (dMax - dMin) * progress(u);
  const appear = (u: number) => (u <= 0.006 ? 0 : ease.smooth(unit((u - 0.006) / Math.max(1e-4, uA - 0.006))));
  const closing = (u: number) => {
    const c = unit((END - u) / Math.max(1e-4, END - uC));
    return c <= 0.03 ? 0 : ease.smooth(c);
  };
  const env = (u: number) => appear(u) * closing(u);
  const soft = fx.look.edge > 0.2;
  const mark = soft ? 1 : 1 / Math.max(1, fx.look.chunk);

  const suitPos = (u: number): [number, number] => [0, S * env(u)];
  const suitSize: readonly [(u: number) => number, (u: number) => number] = [u => S * env(u), u => S * env(u)];

  // The pool of light on the floor, laid flat in 3D and squashed by a side-on 2D view.
  fx.shape(harlequinPool, {
    name: 'spill', space: 'ground', pos: [0, 0.02],
    size: [u => 0.82 * S * spill * env(u), u => 0.24 * S * spill * env(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.45,
    p: { radius: 0.86, bright: u => 0.28 + 0.72 * progress(u) },
  });

  // The object: the 3D jester doublet, its sleeves and collar, in dark two-tone harlequin cloth.
  fx.shape(harlequinCloth, {
    name: 'suit', pos: suitPos, size: suitSize,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { cells: n },
  });

  // The lights: lozenges wake in diagonal order as the front climbs; the crest flashes them hot as it passes.
  fx.shape(harlequinLights, {
    name: 'diamonds', pos: suitPos, size: suitSize,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.72,
    p: {
      cells: n, front, lit: calm ? Math.min(1, lit * 0.9 + 0.08) : lit,
      flicker: calm ? 0 : flicker, crest: calm ? crest * 1.25 : crest,
    },
  });

  // The chasing crest: a bright curved band wrapping the body along the lozenge diagonal.
  fx.shape(harlequinCrest, {
    name: 'crest', pos: suitPos, size: suitSize,
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.8,
    p: { cells: n, front, crest: calm ? crest * 1.2 : crest },
  });

  // 3D glints drifting off the lit panels, emitted through a box around the torso volume.
  const emitStart = dur * uA * 0.85;
  const emitEnd = Math.min(dur * Math.max(uA + 0.05, uC - 0.04), dur - 0.54);
  const streamDur = Math.max(0.12, emitEnd - emitStart);
  fx.field({
    name: 'sparkles', at: emitStart, dur: streamDur, sprite: 'flare',
    rate: sparkles * fx.intensity, life: [0.30, 0.50],
    from3d: { shape: 'box', w: 1.52 * S, h: 1.42 * S, d: 0.58 * S, at: [0, 0.92 * S, 0.02 * S] },
    speed: 0, gravity: -0.75, drag: 0.8,
    size: [0.058 * k * mark, 0.115 * k * mark],
    sizeOver: keys([0, 0], [0.22, 1], [0.58, 0.86], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 1], [0.62, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.78, spin: [-1.6, 1.6],
    flow: { strength: 0.16, scale: 0.45, scroll: 0.9, z: 0.18 },
  });
  // A last puff of glints off the collar when the front finishes its climb.
  const burstAt = Math.min(dur * uB, dur - 0.46);
  fx.field({
    name: 'sparkles', at: burstAt, sprite: 'flare', count: Math.round(9 * fx.intensity),
    life: [0.24, 0.40],
    from3d: { shape: 'sphere', r: 0.44 * S, at: [0, 1.60 * S, 0.02 * S] },
    speed: [0.7 * S, 1.7 * S], gravity: -0.5, drag: 2.0,
    size: [0.06 * k * mark, 0.125 * k * mark],
    sizeOver: keys([0, 0], [0.18, 1], [0.6, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.6, 0.86], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.86, spin: [-2.2, 2.2],
  });

  // 3D sparks flung upward off the panels under the chase, then settling back down.
  fx.field({
    name: 'sparks', at: emitStart, dur: streamDur, sprite: 'spark',
    rate: sparks * fx.intensity, life: [0.28, 0.44],
    from3d: { shape: 'box', w: 1.34 * S, h: 1.34 * S, d: 0.42 * S, at: [0, 0.92 * S, 0.10 * S] },
    dir: Math.PI / 2, spread: 2.7, tilt: 0,
    speed: [0.28 * S, 0.95 * S], gravity: 1.25, drag: 1.4,
    size: [0.032 * k * mark, 0.062 * k * mark], aspect: [1.8, 3.0], rot: 'velocity',
    sizeOver: keys([0, 0.45], [0.18, 1], [0.65, 0.72], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.6, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.82,
  });

  // Sounds follow the front: ticks as it climbs, a chime and sparkle as it reaches the collar.
  const soundAt = (frac: number) => {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 16; i += 1) {
      const mid = (lo + hi) / 2;
      if (progress(mid) < frac) lo = mid;
      else hi = mid;
    }
    return hi * dur;
  };
  const tune = fx.rand.range(0.96, 1.06);
  fx.sound('whoosh', { at: 0.012, pitch: 0.78 * tune, volume: 0.22 });
  for (let i = 0; i < 6; i += 1) {
    fx.sound('tick', { at: soundAt(0.12 + 0.15 * i), pitch: (1.02 + 0.11 * i) * tune, volume: 0.15 + 0.012 * i });
  }
  fx.sound('chime', { at: soundAt(1), pitch: 1.06 * tune, volume: 0.30 });
  fx.sound('sparkle', { at: soundAt(1), pitch: 1.12 * tune, volume: 0.22 });
}

export default defineEffect({
  id: 'light.harlequin-suit-chase',
  title: 'Lights chase up a harlequin suit',
  category: 'light',
  use: 'Place on a character in a diamond-panelled suit when a power-up makes its lozenges light one by one from hem to collar.',
  find: {
    en: ['lights chase up harlequin suit', 'diamond suit lights climbing', 'jester suit lozenges lighting up', 'harlequin diamond pattern lighting in sequence', 'suit panels glowing upward'],
    zh: ['灯光沿丑角服向上追逐', '菱形格服装灯依次亮起', '小丑服菱形发光', '服装灯光向上攀升'],
  },
  events: ['pickup.powerup', 'pickup.item'],
  timing: 'once', duration: 1.9,
  extent: 1.3, extentMax: 1.7, center: [0, 0.86],
  kind: 'lamprow', objects: ['suit'],
  params: {
    span: { default: 0.86, min: 0.68, max: 1.04, about: 'Half-width of the suit in effect units.' },
    count: { default: 4, min: 3, max: 6, about: 'Diamond lozenges across the front of the suit, rounded to a whole number.' },
    pace: { default: 1, min: 0.65, max: 1.35, about: 'Speed of the chase, relative to the middle pace.' },
    crest: { default: 0.55, min: 0.25, max: 0.95, about: 'Width of the bright chase crest, in diamond widths.' },
    lit: { default: 0.78, min: 0.42, max: 1, about: 'Steady brightness of each diamond once the chase has lit it.' },
    flicker: { default: 0.45, min: 0, max: 1, about: 'How much diamonds along one diagonal light one after another; 0 lights a whole diagonal together.' },
    sparkles: { default: 40, min: 14, max: 70, about: 'Glints drifting off the suit per second.' },
    sparks: { default: 24, min: 6, max: 46, about: 'Spark streaks thrown upward per second.' },
    spill: { default: 1, min: 0.45, max: 1.3, about: 'Size of the light pool on the floor under the suit.' },
    dwell: { default: 0.2, min: 0.08, max: 0.3, about: 'Share of the play the fully lit suit holds before it sinks away.' },
  },
  variants: {
    rubyJester: {
      about: 'A crimson and plum suit with broad gold-trimmed lozenges lights slowly and holds its glow.',
      colors: ['#ff2740', '#4a0d55', '#ffc24a', '#fff3cf'],
      speed: 0.85, params: { count: 3, crest: 0.72, lit: 0.9, flicker: 0.3, dwell: 0.27, sparkles: 26 },
    },
    iceSprint: {
      about: 'A small icy-blue suit with a tight grid of lozenges lights in a fast narrow dart of light.',
      colors: ['#1fe4ff', '#1c3f9e', '#c2fff4'],
      speed: 1.22, params: { count: 6, pace: 1.32, crest: 0.32, lit: 0.66, flicker: 0.72, sparkles: 16, sparks: 10, spill: 0.7 },
    },
    goldMinstrel: {
      about: 'A bright amber suit lights in a sparkling staccato with plenty of glints and a wide floor spill.',
      colors: ['#ffb93a', '#7a2b18', '#ffe98a'],
      speed: 1.05, params: { count: 5, crest: 0.82, lit: 0.95, flicker: 0.95, sparkles: 52, sparks: 38, spill: 1.2, dwell: 0.14 },
    },
    bareChase: {
      about: 'The chasing diamond lights, crest and glints alone, to lay over a game’s own suit.',
      colors: ['#ff5fd2', '#6a1ea8', '#9ff7ff'],
      params: { count: 4, lit: 0.92 },
      parts: { suit: { off: true }, spill: { off: true } },
    },
  },
  build(fx) {
    make(fx, fx.reduced === true);
  },
});
