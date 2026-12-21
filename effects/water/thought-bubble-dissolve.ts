import { defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { rippleCrest, thoughtCloud } from '../../shapes/thought-bubble-dissolve.ts';

type Params =
  | 'balloonSize'
  | 'lobes'
  | 'puff'
  | 'squash'
  | 'ripples'
  | 'reach'
  | 'gap'
  | 'crest'
  | 'wobble'
  | 'bubbles'
  | 'rise'
  | 'droplets';

const DUR = 2;
const CLOUD_DUR = 1.5;
// Seconds: the balloon squishes into the water and the first ripple starts.
const CONTACT = 0.98;

/** Shared builder for the plain and reduced-motion plays. */
function make(fx: Fx<Params>): void {
  const p = fx.p as Record<Params, number>;
  const calm = fx.reduced;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const seed = fx.rand.next();
  const cloudSize = p.balloonSize * k;
  // Float the balloon just above the water surface.
  const baseY = 0.03 + 0.84 * cloudSize;
  const reach = p.reach * k * (calm ? 0.86 : 1);

  // -- Soft underwater light pooled under the surface (soft styles only). --
  if (fx.look.edge > 0.2) {
    fx.shape(glow, {
      name: 'ripples', space: 'ground', at: CONTACT - 0.04, dur: 0.78, size: reach * 0.68,
      color: 'accent', color2: 'secondary',
      alpha: keys([0, 0], [0.12, 0.55], [0.46, 0.4], [0.84, 0.12], [1, 0]),
      glow: 0.32, p: { radius: ramp(0.35, 1, ease.out), power: 2.4 },
    });
  }

  // -- Underwater ripples spreading across the water surface from the contact point. --
  const n = Math.round(p.ripples);
  const R = reach / 0.9;
  const crestCurve = keys([0, 0.7], [0.14, 1.15], [0.5, 0.9], [1, 0.55]);
  const fadeCurve = keys([0, 1], [0.66, 1], [0.82, 0.74], [0.93, 0.3], [1, 0]);
  for (let i = 0; i < n; i++) {
    const at = CONTACT + i * p.gap;
    const dur = Math.min(0.95, DUR - 0.07 - i * 0.02 - at);
    if (dur >= 0.14) {
      fx.shape(rippleCrest, {
        name: 'ripples', space: 'ground', at, dur, size: R,
        color: i % 2 ? 'primary' : 'accent', color2: i % 2 ? 'accent' : 'primary', color3: 'core',
        alpha: fadeCurve,
        glow: Math.max(0.1, 0.24 - i * 0.04),
        p: {
          radius: ramp(0.08, 0.84, ease.out),
          width: u => p.crest * 0.9 * crestCurve(u),
          wobble: p.wobble * (calm ? 0.4 : 1),
          glow: Math.max(0.16, 0.58 - i * 0.09),
        },
      });
    }
  }

  // -- Thought balloon: puffs in, bobs, then squishes flat and frays away. --
  const grow = keys([0, 0.35], [0.14, 1.06], [0.22, 1], [0.56, 1], [0.66, 1.03], [0.82, 0.7], [0.93, 0.32], [0.965, 0]);
  const dissolve = keys([0, 0], [0.54, 0], [0.66, 0.16], [0.78, 0.44], [0.88, 0.74], [0.96, 1]);
  const flatten = keys([0, 0], [0.56, 0], [0.66, 0.5], [0.78, 0.34], [0.89, 0.88], [0.96, 0.74]);
  const jiggle = keys([0, -0.16], [0.1, 0.12], [0.22, -0.07], [0.38, 0.06], [0.52, -0.03], [0.6, 0]);
  const sink = keys([0, 0], [0.56, 0], [0.72, 0.55], [0.96, 1]);
  const squishAt = (u: number): number =>
    Math.max(-1.2, Math.min(1.2, p.squash * (flatten(u) + (calm ? 0 : jiggle(u)))));
  const cloudPos = (u: number): [number, number] => {
    const t = u * CLOUD_DUR;
    const sway = calm ? 0 : 0.045 * Math.sin(TAU * 0.85 * t + phase);
    const bob = calm ? 0.015 : 0.03 * Math.sin(TAU * 1.3 * t + phase * 0.7);
    return [sway, baseY + bob - sink(u) * 0.24 * cloudSize];
  };
  fx.shape(thoughtCloud, {
    name: 'balloon', dur: CLOUD_DUR, pos: cloudPos,
    size: u => cloudSize * grow(u),
    rot: u => (calm ? 0 : 0.035 * Math.sin(TAU * 0.7 * u * CLOUD_DUR + phase)),
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.15,
    p: {
      radius: 0.82, lobes: Math.round(p.lobes), puff: p.puff,
      squish: squishAt, dissolve, seed,
    },
  });

  // -- Thought trail: small beads drifting down from the balloon toward the water. --
  const beadMark: readonly [number, number, number][] = [
    [-0.88, -0.36, 0.21],
    [-1.08, -0.56, 0.155],
    [-1.22, -0.74, 0.105],
  ];
  const beadGrow = keys([0, 0.25], [0.24, 1.1], [0.36, 1], [0.58, 1], [0.76, 0.72], [0.92, 0.3], [1, 0]);
  for (const [i, bead] of beadMark.entries()) {
    const [ox, oy, rad] = bead;
    const at = i * 0.06;
    const dur = 1.04 - i * 0.045;
    fx.shape(disc, {
      name: 'balloon', at, dur,
      pos: u => {
        const t = u * dur + at;
        const drift = calm ? 0 : 0.022 * Math.sin(TAU * 0.9 * t + phase + i);
        return [ox * cloudSize + drift, baseY + oy * cloudSize + (calm ? 0 : 0.018 * Math.sin(TAU * 1.2 * t + phase * 1.3 + i))];
      },
      size: u => rad * cloudSize * beadGrow(u),
      color: 'primary', color2: 'core', glow: 0.15,
      p: { radius: 0.62, hole: -0.1, bloom: 0 },
    });
  }

  // -- Bubbles rising through the water in three dimensions. --
  const bubbleCount = Math.round(p.bubbles * fx.intensity);
  fx.field({
    name: 'bubbles', at: CONTACT - 0.06, emit: 0.42, sprite: 'mote', count: bubbleCount,
    life: [0.4, 0.62],
    from3d: { shape: 'sphere', at: [0, 0.12, 0], r: 0.46 * Math.min(1.35, cloudSize) },
    speed: [0.22, 1.05], gravity: -p.rise, drag: 1.15,
    size: [0.058 * k, 0.13 * k],
    sizeOver: keys([0, 0.3], [0.16, 1], [0.7, 0.94], [0.9, 0.58], [1, 0.14]),
    color: ['core', 'accent', 'primary'],
    alphaOver: keys([0, 0], [0.1, 0.95], [0.72, 0.85], [1, 0]),
    glow: 0.62,
    flow: { strength: 0.16, scale: 0.55, scroll: 0.9, z: 0.12 },
  });

  // -- Droplets shaken loose from the balloon, arcing down into the water. --
  const dropCount = Math.round(p.droplets * fx.intensity);
  fx.sprites({
    name: 'droplets', at: CONTACT + 0.04, emit: 0.28, sprite: 'mote', count: dropCount,
    from: { shape: 'disc', r: 0.58 * cloudSize, at: [0, baseY] },
    flight: { from3d: { shape: 'sphere', at: [0, baseY, 0], r: 0.58 * cloudSize }, tilt: 0.18, dragZ: 0.5 },
    life: [0.32, 0.56], speed: [0.25, 0.95], gravity: 4.6, drag: 0.5,
    size: [0.042 * k, 0.086 * k], aspect: [1, 1.3],
    sizeOver: keys([0, 0.5], [0.2, 1], [0.72, 0.8], [1, 0.18]),
    velocityStretch: { amount: 0.32, max: 2.2 },
    color: ['core', 'accent', 'primary'],
    alphaOver: keys([0, 0], [0.1, 1], [0.72, 0.9], [1, 0]),
    glow: 0.65,
  });

  fx.sound('splash', { at: CONTACT, volume: 0.52, pitch: 1.18 });
  fx.sound('pop', { at: CONTACT + 0.04, volume: 0.36, pitch: 1.32 });
  fx.sound('bubble', { at: CONTACT + 0.2, volume: 0.38, pitch: 1.08 });
  fx.sound('bubble', { at: CONTACT + 0.44, volume: 0.26, pitch: 1.22 });
}

export default defineEffect({
  id: 'water.thought-bubble-dissolve',
  title: 'Thought bubble fading into ripples',
  category: 'water',
  use: 'Play where a thought balloon bursts under water or a mind clears: the balloon squishes away and dissolves into spreading ripples and rising bubbles.',
  find: {
    en: ['thought bubble fading underwater ripples', 'thought balloon dissolving into water ripples', 'idea washing away underwater', 'bubble deflating into ripples', 'mind clearing ripple dissolve'],
    zh: ['思考泡泡消散水下涟漪', '气泡虚化水下波纹', '念头消散水波', '想法气泡融入涟漪', '气泡压扁散开波纹'],
  },
  events: ['water.splash', 'enemy.lost'],
  timing: 'once',
  duration: DUR,
  extent: 2.1,
  extentMax: 2.75,
  center: [0, 0.4],
  kind: 'rings',
  objects: ['balloon'],
  elemental: true,
  params: {
    balloonSize: { default: 1, min: 0.7, max: 1.35, about: 'Half-size of the thought balloon in units.' },
    lobes: { default: 7, min: 5, max: 9, about: 'Number of rounded puffs around the balloon rim.' },
    puff: { default: 0.32, min: 0.16, max: 0.46, about: 'Depth of the scalloped puffs around the balloon.' },
    squash: { default: 1, min: 0.35, max: 1.6, about: 'How flat the balloon squishes as it deflates.' },
    ripples: { default: 3, min: 2, max: 5, about: 'Number of ripples spreading across the water.' },
    reach: { default: 1.75, min: 1.3, max: 2.4, about: 'Furthest radius the ripples reach in units.' },
    gap: { default: 0.14, min: 0.1, max: 0.16, about: 'Seconds between one ripple and the next.' },
    crest: { default: 0.07, min: 0.045, max: 0.11, about: 'Thickness of each ripple crest as a share of its reach.' },
    wobble: { default: 0.012, min: 0.003, max: 0.03, about: 'How much the ripple outline wavers.' },
    bubbles: { default: 24, min: 10, max: 46, about: 'Bubbles rising from the water as the thought fades.' },
    rise: { default: 1.9, min: 0.9, max: 2.8, about: 'How strongly the bubbles float upward.' },
    droplets: { default: 18, min: 6, max: 36, about: 'Droplets shaken loose from the balloon as it dissolves.' },
  },
  variants: {
    calm: {
      about: 'A small, slow thought sinks quietly into two soft rings with few bubbles.',
      colors: ['#8fe3ff', '#2b6f9b', '#f4fbff'], speed: 0.8,
      params: { balloonSize: 0.82, ripples: 2, reach: 1.55, gap: 0.12, bubbles: 10, droplets: 8, squash: 0.6, crest: 0.055, wobble: 0.006 },
    },
    deepSea: {
      about: 'A huge deep-ocean thought bursts into wide heavy rings and a column of bubbles.',
      colors: ['#4ff2cf', '#0c4f74', '#c9fff4'],
      params: { balloonSize: 1.3, lobes: 9, puff: 0.44, reach: 2.2, gap: 0.15, bubbles: 44, droplets: 34, rise: 2.7, crest: 0.09, wobble: 0.02 },
    },
    inkBlot: {
      about: 'A dark ink thought drains into three thin rings with no bubbles or droplets.',
      colors: ['#43507a', '#161b33', '#e6ecff'],
      parts: { bubbles: { off: true }, droplets: { off: true } },
      params: { balloonSize: 1.12, puff: 0.4, crest: 0.055, ripples: 3, squash: 1.25 },
    },
  },
  build(fx) {
    make(fx);
  },
  reduced(fx) {
    make(fx);
  },
});
