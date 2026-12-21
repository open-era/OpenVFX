import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { bedroomShell, bedProp, lampProp, nightstandProp } from '../../shapes/bedroom-flip.ts';

type Params = 'turn' | 'flipTime' | 'tilt' | 'count' | 'size' | 'rise' | 'spread' | 'draft' | 'dust';

const DEG = Math.PI / 180;

// Room-local furniture places around the room centre (the effect origin), in effect units.
const BED_AT: readonly [number, number] = [-1.42, -0.58];
const STAND_AT: readonly [number, number] = [0.45, -1.08];
const LAMP_AT: readonly [number, number] = [0.45, -0.35];
const BULB_AT: readonly [number, number] = [0.45, -0.31];

/**
 * Shared builder for the full and the reduced-motion version. The bedroom (wall, floor, window, picture, bed,
 * nightstand and lamp) starts upright, leans back a little, turns over around its centre and then shrinks away, while
 * its loose contents and dust break free and fall upward under a real upward gravity, with thin rising air streams.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { turn, flipTime, tilt, count, size, rise, spread, draft, dust } = fx.p;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;

  const lean = tilt * (calm ? 0.35 : 1);
  const flipSpan = flipTime * (calm ? 1.12 : 1);
  const start = 0.22;
  const phase = fx.rand.range(0, TAU);
  const leanPhase = fx.rand.range(0.85, 1.15);

  // Whole-room rotation around the origin, in radians: a short lean back, the flip, then a small settle wobble.
  const angle = (u: number): number => {
    const t = u * D;
    const leanEase = calm ? ease.smooth(clamp01(t / start)) : ease.outCubic(clamp01(t / start));
    const p = clamp01((t - start) / flipSpan);
    const turnEase = calm ? ease.smooth(p) : ease.inOut(p);
    let ang = -lean * DEG * leanEase * (1 - turnEase) + turn * DEG * turnEase;
    const settled = t - (start + flipSpan);
    if (!calm && settled > 0 && settled < 0.75) {
      ang += 0.032 * Math.sin(settled * 17 * leanPhase + phase * 0.15) * (1 - settled / 0.75);
    }
    return ang;
  };
  // Near the end the whole room and its furniture draw in toward the origin and disappear.
  const exitScale = (u: number): number => 1 - ease.inCubic(clamp01((u - 0.82) / 0.155));
  const place = (local: readonly [number, number], u: number): { pos: [number, number]; rot: number } => {
    const a = angle(u);
    const s = exitScale(u);
    const c = Math.cos(a);
    const sn = Math.sin(a);
    return { pos: [(local[0] * c - local[1] * sn) * s, (local[0] * sn + local[1] * c) * s], rot: a };
  };

  // ---- 1. The room shell: wall, floor, window and picture (object part) ----
  fx.shape(bedroomShell, {
    name: 'room', dur: D,
    pos: [0, 0], rot: angle,
    size: [(u) => 2.9 * exitScale(u), (u) => 1.85 * exitScale(u)],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0,
    p: { bloom: soft ? 1 : 0.35 },
  });

  // ---- 2. The bed, glued to the room (object part) ----
  fx.shape(bedProp, {
    name: 'bed', dur: D,
    pos: (u) => place(BED_AT, u).pos,
    rot: (u) => place(BED_AT, u).rot,
    size: [(u) => 1.15 * exitScale(u), (u) => 0.90 * exitScale(u)],
    color: 'secondary', color2: 'accent', color3: 'core',
    glow: 0,
    p: { bloom: soft ? 1 : 0.35 },
  });

  // ---- 3. The nightstand (object part) ----
  fx.shape(nightstandProp, {
    name: 'nightstand', dur: D,
    pos: (u) => place(STAND_AT, u).pos,
    rot: (u) => place(STAND_AT, u).rot,
    size: [(u) => 0.62 * exitScale(u), (u) => 0.52 * exitScale(u)],
    color: 'secondary', color2: 'accent', color3: 'core',
    glow: 0,
    p: { bloom: soft ? 1 : 0.35 },
  });

  // ---- 4. The table lamp on the nightstand and, on soft themes, its warm halo (object part) ----
  fx.shape(lampProp, {
    name: 'lamp', dur: D,
    pos: (u) => place(LAMP_AT, u).pos,
    rot: (u) => place(LAMP_AT, u).rot,
    size: [(u) => 0.42 * exitScale(u), (u) => 0.42 * exitScale(u)],
    color: 'accent', color2: 'primary', color3: 'core',
    glow: soft ? 0.5 : 0,
    p: { bloom: soft ? 1 : 0.35 },
  });
  if (soft) {
    const flicker = 0.88 + 0.12 * Math.sin(phase * 1.7);
    fx.shape(glow, {
      name: 'lamp', dur: D,
      pos: (u) => place(BULB_AT, u).pos,
      size: (u) => 1.34 * exitScale(u),
      color: 'accent', color2: 'core', glow: 0.9,
      alpha: (u) => 0.42 * flicker * (0.8 + 0.2 * Math.sin(u * 9 + phase))
        * ease.out(clamp01(u / 0.1)) * (1 - ease.in(clamp01((u - 0.78) / 0.18))),
      p: { power: 1.7 },
    });
  }

  // ---- 5. Loose contents breaking free and falling upward (real upward gravity) ----
  const riseK = rise * (calm ? 0.65 : 1);
  const spreadK = spread * (calm ? 0.55 : 1);
  const itemSize = size * k;
  const shardCount = Math.round(count * 0.62 * fx.intensity);
  const roundCount = Math.round(count * 0.38 * fx.intensity);
  // Angular things: books, frames, clocks, boxes.
  fx.sprites({
    name: 'contents', sprite: 'shard', at: 0.10, emit: 0.48,
    count: shardCount, life: [0.92, 1.45],
    from: { shape: 'box', w: 4.6, h: 1.25, at: [-0.15, -0.85] },
    dir: Math.PI / 2, spread: 0.84 * spreadK,
    speed: [0.36 * riseK, 1.00 * riseK], gravity: -1.25 * riseK, drag: 0.30,
    size: [0.135 * itemSize, 0.29 * itemSize], aspect: [1.15, 2.4],
    rot: [-Math.PI, Math.PI], spin: calm ? [-0.4, 0.4] : [-5.2, 5.2],
    sizeOver: keys([0, 0.65], [0.14, 1], [0.78, 0.85], [1, 0]),
    alpha: soft ? 0.95 : 1, alphaOver: fade(0.12, 0.42),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.6 : 0,
  });
  // Rounder things: cups, pillows, small odds and ends.
  fx.sprites({
    name: 'contents', sprite: 'mote', at: 0.15, emit: 0.40,
    count: roundCount, life: [0.90, 1.40],
    from: { shape: 'box', w: 4.15, h: 1.65, at: [-0.2, -0.35] },
    dir: Math.PI / 2, spread: 1.04 * spreadK,
    speed: [0.32 * riseK, 0.86 * riseK], gravity: -1.15 * riseK, drag: 0.32,
    size: [0.10 * itemSize, 0.20 * itemSize], aspect: [1, 1.5],
    rot: [-Math.PI, Math.PI], spin: calm ? [-0.3, 0.3] : [-3.4, 3.4],
    sizeOver: keys([0, 0.55], [0.16, 1], [0.78, 0.85], [1, 0]),
    alpha: 1, alphaOver: fade(0.14, 0.42),
    color: ['core', 'primary', 'accent'],
    glow: soft ? 0.7 : 0,
  });

  // ---- 6. Dust motes drifting upward through the whole room ----
  const dustCount = Math.round(dust * fx.intensity);
  fx.sprites({
    name: 'dust', sprite: 'mote', at: 0.10, emit: 0.85,
    count: dustCount, life: [0.85, 1.45],
    from: { shape: 'box', w: 5.2, h: 2.9, at: [0, 0.0] },
    dir: Math.PI / 2, spread: 1.15,
    speed: [0.12 * riseK, 0.44 * riseK], gravity: -0.55 * riseK, drag: 0.22,
    wobble: calm ? undefined : { amp: 0.16, freq: 1.1 },
    size: [0.05 * itemSize, 0.11 * itemSize], aspect: [1, 1.45],
    sizeOver: keys([0, 0.5], [0.18, 1], [0.8, 0.72], [1, 0]),
    alpha: 1, alphaOver: fade(0.16, 0.38),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.8 : 0,
  });

  // ---- 7. Thin rising air streams sweeping up through the room ----
  for (let i = 0; i < 4; i += 1) {
    const baseX = -2.05 + i * 1.35 + fx.rand.range(-0.16, 0.16);
    const ribPhase = fx.rand.range(0, TAU);
    const ribRate = fx.rand.range(0.85, 1.15);
    const streamDur = D * 0.78;
    fx.ribbon({
      name: 'updraft', at: 0.02 + i * 0.03, dur: streamDur,
      path: (s, u) => {
        const y = -2.10 + s * 4.45;
        const sway = Math.sin(s * 4.8 - u * 5.2 * ribRate + ribPhase) * (0.30 + 0.18 * s) * (calm ? 0.4 : 1);
        return [baseX + sway, y];
      },
      head: (u) => ease.outCubic(clamp01((u - 0.02) / 0.56)),
      tail: (u) => ease.inCubic(clamp01((u - 0.24) / 0.58)),
      width: (u) => 0.20 * draft * Math.sqrt(fx.intensity)
        * keys([0, 0], [0.08, 1], [0.60, 0.90], [0.82, 0], [1, 0])(u),
      taper: (s) => Math.pow(Math.sin(Math.PI * clamp01(s)), 0.7),
      color: ['accent', 'core', 'accent'],
      alpha: 1,
      glow: soft ? 0.75 : 0,
      segments: 16,
    });
  }

  // ---- 8. Sound and feel ----
  fx.sound('whoosh', { at: 0.12, pitch: 0.72, volume: 0.9 });
  fx.sound('rise', { at: 0.30, pitch: 0.85 });
  fx.sound('wind', { at: 0.46, pitch: 1.05, volume: 0.55 });
  fx.feel({ at: 0.18, shake: calm ? 0.05 : 0.16, zoom: calm ? 0.01 : 0.03 });
}

export default defineEffect({
  id: 'ambient.bedroom-flip-upward',
  title: 'Bedroom flips and falls upward',
  category: 'ambient',
  use: 'Play on a bedroom view for a dream twist, gravity anomaly or surreal scare: the whole room turns over while its furniture and loose contents fall upward.',
  find: {
    en: ['bedroom flips', 'bedroom flips upward', 'room flips upside down', 'bedroom falls upward', 'inverted bedroom', 'furniture floats upward', 'gravity flips bedroom', 'upside down room'],
    zh: ['卧室翻转', '房间倒转', '卧室物品向上飘', '失重卧室', '重力反转房间'],
  },
  events: ['spawn', 'level.start'],
  timing: 'once',
  duration: 2.8,
  extent: 3.8,
  kind: 'jolt',
  objects: ['room', 'bed', 'nightstand', 'lamp'],
  params: {
    turn: { default: 180, min: 90, max: 360, about: 'Degrees the whole bedroom rotates around its centre while it flips over.' },
    flipTime: { default: 1.05, min: 0.6, max: 1.7, about: 'Seconds the bedroom takes to turn over.' },
    tilt: { default: 5, min: 0, max: 14, about: 'Degrees the bedroom leans back before it flips; 0 for no lean.' },
    count: { default: 32, min: 12, max: 56, about: 'Loose contents that break free and fall upward.' },
    size: { default: 1, min: 0.6, max: 1.5, about: 'Size of the loose contents and the drifting dust motes.' },
    rise: { default: 1, min: 0.5, max: 1.6, about: 'Upward pull on the contents: higher lifts them further and faster.' },
    spread: { default: 1, min: 0.4, max: 1.8, about: 'Sideways fan of the contents falling upward: low keeps them in a narrow column, high throws them wide.' },
    draft: { default: 1, min: 0.3, max: 1.6, about: 'Width and presence of the rising air streams.' },
    dust: { default: 20, min: 6, max: 40, about: 'Dust motes drifting upward through the room.' },
  },
  variants: {
    zeroG: {
      about: 'A slow weightless lift: the room turns gently while many contents drift high and wide through thick rising air.',
      colors: ['#38bdf8', '#1e3a8a', '#0284c7'], speed: 0.8,
      params: { rise: 0.6, spread: 1.5, count: 40, draft: 1.4 },
    },
    spinout: {
      about: 'A full spinning flip that flings a wide storm of loose things up past the ceiling.',
      colors: ['#f97316', '#9a3412', '#c2410c'],
      params: { turn: 360, flipTime: 0.85, count: 40, spread: 1.8, rise: 1.2 },
    },
    sideways: {
      about: 'The bedroom only rolls onto its side while a handful of items float gently upward in thin air.',
      colors: ['#8b5cf6', '#4c1d95', '#6d28d9'], speed: 0.9,
      params: { turn: 90, tilt: 0, count: 12, rise: 0.8, draft: 0.5 },
    },
    nightStorm: {
      about: 'A fast midnight flip with dense curved air and a storm of tumbling contents.',
      colors: ['#6366f1', '#1e1b4b', '#4338ca'], speed: 1.2,
      params: { count: 48, flipTime: 0.7, draft: 1.6, spread: 1.4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
