import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Curve, Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { shrinkOutline, shrinkWell } from '../../shapes/shrink-echo.ts';

type Params =
  | 'radius' | 'echoes' | 'arms' | 'outline' | 'flicker' | 'flickerDepth'
  | 'spin' | 'twist' | 'hole' | 'motes' | 'sparks';

// One play lasts 1.6 s. The portal holds its size for a beat, then rushes shut over COLLAPSE seconds, stamping an
// afterimage outline at each flicker; each echo is smaller than the one before and flickers out one by one.
const DURATION = 1.6;
// Beat before the collapse begins, so the opening flash and ground ripple can read.
const OPEN = 0.06;
// Seconds the portal takes to shrink from full size to a point.
const COLLAPSE = 1.02;
// When the portal pinches out and the spark burst leaves its centre.
const SHUT = OPEN + COLLAPSE;
// Every echo, ripple and spark is gone by here; the last tenth of a second is quiet.
const END = 1.5;
// Ring radius inside the outline quad (the shape's radius parameter), leaving margin for the soft halo.
const DISC = 0.8;
// The fallback ring's radius inside its quad, and the torus ring3 radius per unit mesh size.
const RING = 0.9;
const TORUS = 0.92;

/** Deterministic 0..1 hash of a step index and phase (no Math.random, no module state). */
const hash = (n: number, phase: number): number => {
  const x = Math.sin(n * 127.1 + phase * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Radius of the portal as a share of its full radius at time t (seconds): full during the beat, then rushing shut. */
const ratioAt = (t: number): number => {
  if (t <= OPEN) return 1;
  if (t >= SHUT) return 0;
  return 1 - ((t - OPEN) / COLLAPSE) ** 1.5;
};

/**
 * Flickering light level 0..1 at time t: a bright burst that decays each step, and some steps that barely light.
 * depth 0 holds it steady at 1.
 */
function flickerAt(t: number, rate: number, depth: number, phase: number): number {
  if (depth <= 0 || rate <= 0) return 1;
  const x = t * rate + phase;
  const step = Math.floor(x);
  const frac = x - step;
  const pulses = hash(step, phase) < 0.68 ? 1 : 0.28;
  const decay = 0.45 + 0.55 * Math.exp(-frac * 2.4);
  return clamp01(1 - depth * (1 - pulses * decay));
}

/** Sparks shrink away over the last three quarters of their flight. */
const fallSize: Curve = (u) => (u < 0.25 ? 1 : 1 - ease.out((u - 0.25) / 0.75));

/** Both versions share one builder; `calm` is the reduced-motion one: no swirl, no strobe, a steady light. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const quad = R / DISC;
  const echoes = Math.max(2, Math.round(fx.p.echoes));
  const arms = Math.max(1, Math.round(fx.p.arms));
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const spin = calm ? 0 : fx.p.spin;
  const freq = calm ? 0 : fx.p.flicker;
  const depth = calm ? 0 : fx.p.flickerDepth;
  const phase = fx.rand.next();
  const lineW = 0.08 * fx.p.outline;
  const glowAmt = soft ? 0.62 : 0.12;
  const wellGlow = soft ? 0.08 : 0.05;
  const mainLevel = (u: number): number => flickerAt(u * SHUT, freq, depth, phase);
  // Soft themes let the body flicker by alpha; flat themes keep it solid and flicker by width, colour and scale.
  const mainAlpha: Curve = (u) => (flat ? 1 : 0.4 + 0.6 * mainLevel(u));
  const mainSize = (u: number): number => quad * ratioAt(u * SHUT);

  // ---- 1. The portal itself, on the floor: a swirling well, its outline, and a raised torus rim in 3D.
  fx.shape(shrinkWell, {
    name: 'portal', space: 'ground', dur: SHUT,
    size: mainSize,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: wellGlow, alpha: mainAlpha,
    p: { radius: DISC, hole: fx.p.hole, arms, twist: fx.p.twist, spin, phase, turn: 0, level: mainLevel, depth: 1 },
  });
  fx.shape(shrinkOutline, {
    name: 'portal', space: 'ground', dur: SHUT,
    size: mainSize,
    color: 'core', color2: 'secondary', color3: 'accent',
    glow: glowAmt, alpha: mainAlpha,
    p: {
      radius: DISC, width: (u) => lineW * (0.84 + 0.24 * mainLevel(u)),
      inner: 1.1, ghost: 0.75, hole: fx.p.hole, arms, twist: fx.p.twist, spin, phase, turn: 0, level: mainLevel,
    },
  });
  // A raised ring3 torus follows the rim on the floor in 3D hosts; its plain ring fallback carries flat hosts.
  fx.mesh({
    name: 'portal', geometry: 'ring3', dur: SHUT,
    size: (u) => (quad * DISC / TORUS) * ratioAt(u * SHUT),
    count: 1, variation: 0,
    color: 'primary', color2: 'core', color3: 'accent',
    alpha: mainAlpha, emissive: soft ? 0.8 : 0.3, rim: 0.9,
    fallback: {
      shape: ring,
      spec: {
        dur: SHUT, size: (u) => (R / RING) * ratioAt(u * SHUT),
        color: 'primary', color2: 'core', glow: glowAmt, alpha: mainAlpha,
        p: { radius: RING, width: 0.12 * fx.p.outline, bloom: soft ? 1 : 0.2 },
      },
    },
  });

  // ---- 2. Afterimage outlines: one stamp each as the portal shrinks, progressively smaller, each flickering at
  // its own pace. The ghost vortex inside each echo draws in from its rim, so by the end only the outline remains.
  for (let i = 0; i < echoes; i += 1) {
    // Stamps run from just after the collapse begins to near its end, so radii step down evenly.
    const share = 0.07 + 0.85 * (i / Math.max(1, echoes - 1));
    const t0 = OPEN + COLLAPSE * share;
    const r0 = R * ratioAt(t0);
    const life = Math.max(0.22, END - t0);
    const ph = fx.rand.next();
    const rateK = freq * (0.85 + 0.4 * fx.rand.next());
    const quadK = r0 / DISC;
    const lvl = (u: number): number => flickerAt(t0 + u * life, rateK, depth, ph);
    const pinch = (u: number): number => 1 - ease.in(clamp01((u - 0.84) / 0.16));
    const fadeK = fade(0.04, 0.18);
    fx.shape(shrinkOutline, {
      name: 'echoes', space: 'ground', at: t0, dur: life,
      size: (u) => quadK * (1 - 0.1 * u) * pinch(u),
      color: 'core', color2: 'secondary', color3: 'accent',
      glow: soft ? 0.78 : 0.12,
      alpha: flat ? 1 : (u) => fadeK(u) * (0.55 + 0.45 * lvl(u)),
      p: {
        radius: DISC, width: (u) => lineW * (0.86 + 0.22 * lvl(u)),
        inner: 1.1,
        ghost: (u) => 0.85 * (1 - clamp01(u / 0.55)) ** 1.5,
        hole: fx.p.hole, arms, twist: fx.p.twist, spin, phase, turn: spin * t0,
        level: lvl,
      },
    });
  }

  // ---- 3. Ground ripples: one across the floor as the portal snaps open, one as it pinches out.
  const rippleFade = (u: number): number => {
    if (pix) return u < 0.82 ? 1 : 0;
    if (flat) return 1;
    return u <= 0.18 ? 1 : 1 - ease.out((u - 0.18) / 0.82);
  };
  fx.shape(ring, {
    name: 'ripple', space: 'ground', dur: 0.44,
    size: R * 1.25,
    color: 'primary', color2: 'core', glow: soft ? 0.9 : 0.15, alpha: rippleFade,
    p: { radius: ramp(0.34, 0.92, ease.outCubic), width: ramp(0.2, 0, ease.out), bloom: soft ? 0.9 : 0 },
  });
  fx.shape(ring, {
    name: 'ripple', space: 'ground', at: SHUT - 0.04, dur: 0.4,
    size: R * 1.0,
    color: 'primary', color2: 'core', glow: soft ? 0.9 : 0.15, alpha: rippleFade,
    p: { radius: ramp(0.14, 0.88, ease.outCubic), width: ramp(0.22, 0, ease.out), bloom: soft ? 0.9 : 0 },
  });

  // ---- 4. Motes of light filling a low 3D volume over the portal, spiralling in and rising as they fade.
  const moteCount = Math.round(fx.p.motes * fx.intensity);
  if (moteCount > 0) {
    fx.field({
      name: 'motes', sprite: 'mote', count: moteCount, emit: 0.72, life: [0.44, 0.68],
      from3d: { shape: 'box', w: R * 2.0, h: 0.8, d: R * 2.0, at: [0, 0.42, 0] },
      dir: Math.PI / 2, spread: 2.7, speed: [0.05, 0.4], drag: 1.0,
      gravity: -1.1,
      orbit: calm ? 0 : [2.4, 4.4],
      pull: { to: [0, 0], over: (u) => u ** 1.25 },
      size: [0.055, 0.105],
      sizeOver: pix ? keys([0, 0.5], [0.15, 1], [1, 0]) : keys([0, 0.12], [0.15, 1], [1, 0.25]),
      alphaOver: pix ? undefined : fade(0.05, 0.32),
      color: ['core', 'primary', 'accent'], glow: soft ? 1 : 0.15,
    });
  }

  // ---- 5. Sparks thrown out in 3D when the portal pinches shut, then falling under real gravity.
  const sparkCount = Math.round(fx.p.sparks * fx.intensity);
  if (sparkCount > 0) {
    fx.field({
      name: 'sparks', sprite: 'spark', at: SHUT - 0.02, count: sparkCount, emit: 0, life: [0.18, 0.32],
      from3d: { shape: 'sphere', r: 0.15, at: [0, 0.14, 0] },
      speed: [1.3, 3.4], gravity: 2.8, drag: 2.0,
      size: [0.04, 0.07], aspect: [2.4, 4], rot: 'velocity',
      sizeOver: fallSize, alphaOver: pix ? undefined : fade(0.02, 0.32),
      color: ['core', 'primary', 'secondary'], glow: soft ? 1 : 0.15,
    });
  }

  // ---- Light on the floor, flickering with the portal while it shrinks, then gone at the pinch.
  fx.light({
    name: 'portal', color: 'primary', pos: [0, 0.35], radius: Math.max(2, R * 3.4),
    intensity: (u) => {
      const t = u * DURATION;
      if (t >= SHUT) return 0;
      const lvl = calm ? 1 : flickerAt(t, freq, depth, phase);
      return 1.6 * lvl * clamp01((SHUT - t) / 0.18);
    },
  });

  fx.feel({ at: SHUT - 0.02, shake: 0.06, zoom: 0.025 });
  fx.sound('portal', { volume: 0.7 });
  fx.sound('whoosh', { at: SHUT - 0.1, volume: 0.55 });
}

export default defineEffect({
  id: 'portal.shrinking-echo',
  title: 'Shrinking portal echoes',
  category: 'portal',
  use: 'A portal collapses shut, leaving a flickering series of progressively smaller afterimage outlines that pinch out one by one. Play it where a portal closes or a character vanishes through it.',
  find: {
    en: [
      'shrinking portal', 'portal closing', 'collapsing portal', 'portal afterimage', 'flickering portal',
      'shrinking outlines', 'closing gate', 'portal pinch', 'portal echoes', 'shrinking ring portal',
    ],
    zh: ['收缩传送门', '传送门关闭', '闪烁残影', '缩小轮廓', '传送门收缩', '残影闪现', '关闭传送门'],
  },
  events: ['teleport.out'],
  timing: 'once',
  duration: DURATION,
  extent: 1.75,
  extentMax: 3.3,
  elemental: true,
  kind: 'rings',
  objects: [],
  params: {
    radius: {
      default: 1.3, min: 0.6, max: 2.5,
      about: 'Radius of the portal outline in units; 1.3 is a doorway a character fits through.',
    },
    echoes: {
      default: 5, min: 3, max: 10,
      about: 'Afterimage outlines left behind as the portal shrinks; rounded to a whole number.',
    },
    arms: {
      default: 3, min: 1, max: 8,
      about: 'Number of spiral arms winding into the portal; rounded to a whole number.',
    },
    outline: {
      default: 1, min: 0.5, max: 2,
      about: 'Thickness of the glowing portal outline; 0.5 a fine line, 2 a broad rim.',
    },
    flicker: {
      default: 7, min: 2, max: 14,
      about: 'Flickers per second of the portal and its echoes; 2 a slow pulse, 14 a rapid strobe.',
    },
    flickerDepth: {
      default: 0.8, min: 0, max: 1,
      about: 'How deeply each flicker dims the light; 0 holds a steady glow, 1 cuts it almost dark.',
    },
    spin: {
      default: 1, min: -3, max: 3,
      about: 'Turns the vortex makes each second; negative turns the other way, 0 holds the swirl still.',
    },
    twist: {
      default: 5, min: 1, max: 12,
      about: 'How tightly the spiral arms wind: 1 nearly straight spokes, 12 a tight coil.',
    },
    hole: {
      default: 0.32, min: 0.12, max: 0.5,
      about: 'Size of the dark centre of the vortex, as a share of the portal radius.',
    },
    motes: {
      default: 28, min: 0, max: 80,
      about: 'Motes of light spiralling into the portal; 0 for none.',
    },
    sparks: {
      default: 16, min: 0, max: 48,
      about: 'Sparks thrown out when the portal pinches shut; 0 for none.',
    },
  },
  variants: {
    quiet: {
      about: 'A calm collapse: three echoes that linger without flicker, and no sparks.',
      params: { echoes: 3, flicker: 2.5, flickerDepth: 0.25, sparks: 0, motes: 18 },
    },
    overload: {
      about: 'An overloaded portal: nine echoes and a harsh rapid flicker in a hot orange palette.',
      colors: ['#ff8a1a', '#c2300a', '#ffe27a', '#fff0c8'],
      params: { echoes: 9, flicker: 13, flickerDepth: 1, outline: 1.35, motes: 56 },
    },
    ghost: {
      about: 'Pale phantom outlines only: the portal body, motes, sparks and ripples are gone, leaving a dim series of flickering outlines.',
      colors: ['#bcd8ff', '#4f6dff', '#eaf4ff', '#8fa8ff'],
      params: { outline: 0.8, flicker: 5, flickerDepth: 0.6, twist: 3 },
      parts: { portal: { off: true }, motes: { off: true }, sparks: { off: true }, ripple: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
