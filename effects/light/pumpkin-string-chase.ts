import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { pumpkinFace, pumpkinPools } from '../../shapes/pumpkin-string-chase.ts';

type Params = 'count' | 'span' | 'sag' | 'size' | 'bow' | 'beats' | 'glowSize' | 'spread';

/** Two seconds: a whole number of drawings at 15 fps (30) and 12 fps (24), and a whole multiple of the 1 s mote life. */
const PERIOD = 2;
const RELEASE = 0.55;
/** Height of the two tied ends of the string above the floor. */
const TOP_Y = 3.1;
/** Local lathe height, in units of `size`, of the pumpkin equator and the stem tip. */
const BODY_MID = 0.34;
const STEM_TOP = 1.05;

/** Squat gourd with a short flared stem, turned around the up axis: one closed lathe solid. */
const PUMPKIN_PROFILE: readonly (readonly [number, number])[] = [
  [0.0, 0.0],
  [0.24, 0.01],
  [0.42, 0.07],
  [0.5, 0.18],
  [0.5, 0.32],
  [0.48, 0.46],
  [0.4, 0.6],
  [0.27, 0.71],
  [0.18, 0.76],
  [0.13, 0.8],
  [0.11, 0.9],
  [0.15, 0.98],
  [0.0, 1.05],
];
const PUMPKIN_SOLID = { kind: 'lathe', profile: PUMPKIN_PROFILE, segments: 10 } as const;

const frac = (x: number): number => x - Math.floor(x);

/** Point on the hanging string: x right, y up, z toward the viewer. */
function cordPoint(s: number, span: number, sag: number, bow: number): [number, number, number] {
  const arch = 4 * s * (1 - s);
  return [span * (s - 0.5), TOP_Y - sag * arch, bow * arch];
}

/** Chase brightness at place s along the string at layer time u: a wave of light travelling from end to end. */
function chasePulse(s: number, u: number, beats: number, phase0: number, spread: number, calm: boolean): number {
  if (calm) return 0.5 + 0.2 * Math.cos(TAU * (s + phase0));
  let d = s - (beats * u + phase0);
  d -= Math.round(d);
  const x = Math.max(0, 1 - Math.abs(d) / Math.max(spread, 0.02));
  return x * x;
}

/** Shared choreography for the full and the calm (reduced motion) builds. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, span, sag, size, bow, beats, glowSize, spread } = fx.p as Record<Params, number>;
  const n = Math.max(1, Math.round(count));
  const cycles = Math.max(1, Math.round(beats));
  const k = Math.sqrt(fx.intensity);
  const phase0 = fx.rand.next();
  const soft = fx.look.edge > 0.2;

  // On stop everything shrinks shut early and cleanly; the motes vanish fastest.
  const fold = keys([0, 1], [0.22, 1], [0.76, 0], [1, 0]);
  const dim = keys([0, 1], [0.25, 1], [0.7, 0.15], [1, 0]);
  const drop = keys([0, 1], [0.12, 1], [0.36, 0], [1, 0]);
  const shut = keys([0, 1], [0.18, 1], [0.72, 0], [1, 0]);
  const shutGlow = keys([0, 1], [0.15, 1], [0.7, 0], [1, 0]);
  const cordClose = { size: fold, alpha: keys([0, 1], [0.35, 1], [0.8, 0], [1, 0]) };

  const R = 0.5 * size;
  const stemTipLift = 0.02 * size;
  const lanterns = Array.from({ length: n }, (_, i) => {
    const s = (i + 0.5) / n;
    const [x, cordY, z] = cordPoint(s, span, sag, bow);
    const bottomY = cordY - STEM_TOP * size + stemTipLift;
    const centerY = bottomY + BODY_MID * size;
    return { s, x, z, bottomY, centerY };
  });

  // ---- 1. The string itself: a thin cord sagging between its two ends and bowing toward the viewer.
  fx.ribbon({
    name: 'cord',
    dur: PERIOD,
    segments: Math.max(14, n * 4),
    path: (s, u) => {
      const [x, y, z] = cordPoint(s, span, sag, bow);
      const sway = calm ? 0 : 0.02 * Math.sin(TAU * (u + s * 2));
      return [x, y + sway, z];
    },
    width: 0.075 * k,
    taper: (s) => 0.74 + 0.26 * Math.sin(Math.PI * s),
    color: ['secondary', 'primary', 'accent', 'primary', 'secondary'],
    alpha: 0.96,
    glow: soft ? 0.34 : 0.08,
    close: cordClose,
  });

  // ---- 2. The lanterns: solid turned gourds hanging under the cord (object), alternating two palette tones.
  // ---- 3. Their carved faces and halos: the chase of light passing from one gourd to the next (effect).
  for (const [i, l] of lanterns.entries()) {
    const bright = (u: number): number => {
      const p = chasePulse(l.s, u, cycles, phase0, spread, calm);
      return calm ? 0.55 + 0.14 * p : 0.16 + 0.84 * p;
    };
    const bob = (u: number): number => (calm ? 0 : 0.032 * size * bright(u));
    const even = i % 2 === 0;
    fx.mesh({
      name: 'lanterns',
      dur: PERIOD,
      geometry: PUMPKIN_SOLID,
      size,
      pos: (u) => [l.x, -l.z, l.bottomY + bob(u)],
      color: even ? 'secondary' : 'accent',
      color2: even ? 'primary' : 'secondary',
      color3: even ? 'accent' : 'primary',
      rim: 0.44,
      emissive: 0.16,
      close: { size: fold, alpha: shut },
      fallback: 'none',
    });
    fx.shape(pumpkinFace, {
      name: 'glow',
      dur: PERIOD,
      pos: (u) => [l.x, l.centerY + bob(u), l.z + 0.52 * size],
      facing: 'upright',
      size: glowSize,
      color: 'secondary',
      color2: 'primary',
      color3: 'core',
      glow: soft ? 0.86 : 0.22,
      p: { face: R / glowSize, pulse: bright },
      close: { size: fold, alpha: shutGlow, p: { pulse: dim } },
    });
  }

  // ---- 4. The chase spark riding the cord at the crest of the wave.
  const beadSize = 0.25 * k;
  fx.shape(disc, {
    name: 'chase',
    dur: PERIOD,
    pos: (u) => {
      const s = calm ? 0.5 : frac(cycles * u + phase0);
      const [x, y, z] = cordPoint(s, span, sag, bow);
      return [x, y + 0.035, z + 0.07];
    },
    size: (u) => beadSize * (0.84 + 0.16 * Math.cos(TAU * 2 * u + phase0 * TAU)),
    color: 'primary',
    color2: 'core',
    glow: 0.95,
    p: { radius: 0.55, hole: -0.1, bloom: 1 },
    close: { size: fold, alpha: keys([0, 1], [0.15, 1], [0.65, 0], [1, 0]) },
  });

  // ---- 5. Embers drifting up off the lantern row, born through the volume of the string.
  const midY = TOP_Y - sag * 0.62 - (STEM_TOP - BODY_MID) * size;
  fx.field({
    name: 'motes',
    dur: PERIOD,
    sprite: 'mote',
    rate: 14 * k,
    life: [0.5, 1],
    from3d: {
      shape: 'box',
      at: [0, midY, 0.5 * bow + 0.08 * size],
      w: span * 0.9,
      h: 1.15,
      d: 0.55 + bow + 0.2 * size,
    },
    speed: [0.06, 0.34],
    gravity: -0.22,
    gravityZ: 0.04,
    drag: 1.3,
    dragZ: 1.3,
    size: [0.03 * k, 0.07 * k],
    sizeOver: (u) => 0.7 + 0.3 * Math.sin(Math.PI * Math.min(1, u * 1.3)),
    alphaOver: keys([0, 0], [0.14, 1], [0.62, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent'],
    glow: 0.9,
    flow: { strength: 0.14, scale: 0.55, scroll: 0.7, z: 0.08 },
    close: { size: drop },
  });

  // ---- 6. Pools of lantern light on the floor beneath each pumpkin (space: 'ground').
  const poolR = 0.3 * size + 0.25 * glowSize;
  const hw = span * 0.4 + poolR * 1.25 + 0.08;
  const hh = 0.5 * bow + 0.97 * poolR + 0.06;
  fx.shape(pumpkinPools, {
    name: 'pools',
    dur: PERIOD,
    space: 'ground',
    pos: [0, -0.5 * bow],
    size: [hw, hh],
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    alpha: 1,
    glow: soft ? 0.42 : 0.05,
    p: { hw, hh, span, bow, count: n, phase: phase0, beats: cycles, spread, pool: poolR, calm: calm ? 1 : 0 },
    close: { alpha: keys([0, 1], [0.45, 1], [0.85, 0], [1, 0]), size: keys([0, 1], [0.7, 1], [1, 0]), p: { pool: fold } },
  });

  fx.sound('sparkle', { volume: 0.16, pitch: 1.18 });
}

export default defineEffect({
  id: 'light.pumpkin-string-chase',
  title: 'Chasing pumpkin string lights',
  category: 'light',
  use: 'Hang above a porch, doorway or party spot to show a strand of glowing jack-o-lanterns with lights chasing along the string.',
  find: {
    en: ['chasing lights along pumpkin string', 'glowing jack-o-lantern garland', 'pumpkin string lights chase', 'halloween lantern strand blinking', 'carved pumpkin lights in a row'],
    zh: ['南瓜灯串跑马灯', '万圣节南瓜灯串', '串灯追逐闪烁', '发光南瓜灯挂串'],
  },
  events: ['objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 3.35,
  extentMax: 4.45,
  center: [0, 1.2],
  kind: 'lamprow',
  objects: ['lanterns', 'cord'],
  elemental: true,
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Number of pumpkins hanging on the string.' },
    span: { default: 5.4, min: 4.8, max: 6.4, about: 'Distance in units between the two tied ends of the string.' },
    sag: { default: 1.05, min: 0.45, max: 1.5, about: 'Drop in units from the tied ends to the middle of the string.' },
    size: { default: 0.82, min: 0.64, max: 0.94, about: 'Width of each pumpkin in units; its height and stem scale with it.' },
    bow: { default: 0.55, min: 0, max: 1, about: 'How far in units the middle of the string bows toward the viewer.' },
    beats: { default: 2, min: 1, max: 4, about: 'Chase passes along the string every two seconds.' },
    glowSize: { default: 0.62, min: 0.45, max: 0.85, about: 'Reach of the warm halo around each lantern in units.' },
    spread: { default: 0.42, min: 0.2, max: 0.55, about: 'Width of the travelling light wave along the string, as a share of its length.' },
  },
  variants: {
    harvest: {
      about: 'A fat amber harvest string of big gourds lit by one slow, wide wave.',
      colors: ['#ffb02e', '#a8401a', '#ffe066', '#fff7d1'],
      params: { count: 4, span: 5.8, sag: 1.3, size: 0.94, spread: 0.48, beats: 1, glowSize: 0.82 },
    },
    midnight: {
      about: 'A long deep-violet strand with small quick pulses for a spooky night porch.',
      colors: ['#9b6bff', '#40218c', '#62f0ff', '#f2f0ff'],
      params: { count: 5, span: 6.4, sag: 0.9, size: 0.72, beats: 3, spread: 0.2, glowSize: 0.68, bow: 0.9 },
    },
    compact: {
      about: 'A short tight row of small pumpkins with a rapid four-beat chase.',
      colors: ['#ff6a8a', '#7a1f4d', '#ffd166', '#fff2d9'],
      params: { count: 3, span: 4.8, sag: 0.5, size: 0.68, beats: 4, spread: 0.24, glowSize: 0.5, bow: 0.2 },
    },
    bareLights: {
      about: 'Only the glowing carved faces and floor pools chase along where the pumpkins hang.',
      colors: ['#ffd27a', '#c0501c', '#ff8a3d', '#fffbe8'],
      params: { glowSize: 0.85, spread: 0.22, beats: 3 },
      parts: { lanterns: { off: true }, cord: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
