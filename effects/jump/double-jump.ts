import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { airRing } from '../../shapes/air-ring.ts';
import { disc, glow } from '../../shapes/basic.ts';

type Params = 'ringSize' | 'motes' | 'feathers' | 'puffs' | 'tilt' | 'ringWidth' | 'push' | 'ringTime';

const DOWN = -Math.PI / 2;
const DURATION = 0.62;

/** Shared builder for full and reduced-motion versions so both stay in sync. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const R = fx.p.ringSize * k;
  const tilt = fx.p.tilt;
  const push = (calm ? 0.55 : 1) * fx.p.push;
  const ringDur = calm ? Math.min(0.45, fx.p.ringTime * 1.25) : fx.p.ringTime;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;

  // ---- 1. Under-foot push-off flash: brief compressed air pop right where the second jump kicks off in mid-air.
  const flat = fx.look.solid > 0;
  if (soft) {
    fx.shape(glow, {
      name: 'flash', dur: 0.13, pos: [0, 0], size: [R * 0.82, R * 0.82 * tilt],
      color: 'primary', color2: 'core', glow: 1, alpha: keys([0, 0.9], [0.25, 0.65], [1, 0]), p: { power: 1.7 },
    });
  } else {
    fx.shape(disc, {
      name: 'flash', dur: 0.09, pos: [0, 0],
      size: [ramp(R * 0.52, 0, ease.in), ramp(R * 0.52 * tilt, 0, ease.in)],
      color: 'primary', color2: 'core', glow: 0.5, alpha: 1, p: { radius: 0.82, bloom: 0.35 },
    });
  }

  // ---- 2. The hero 3D circular air cushion ring hovering horizontally in mid-air under the feet.
  // Projects cleanly to a `tilt`-foreshortened ellipse in 2D while standing as a true circular ring in 3D space.
  const baseW = (soft ? 0.12 : 0.185 * Math.sqrt(chunk)) * fx.p.ringWidth;
  const ringZ = Math.sqrt(Math.max(0.05, 1 - tilt * tilt));
  const ringRad = ramp(0.26 * R, 1.05 * R, ease.outCubic);
  const ringWCurve = flat
    ? keys([0, baseW * 0.95], [0.16, baseW * 1.15], [0.64, baseW * 0.72], [0.8, 0], [1, 0])
    : keys([0, baseW * 0.9], [0.16, baseW * 1.12], [0.68, baseW * 0.65], [0.92, baseW * 0.14], [1, 0]);
  const ringFade = soft ? fall(0.6, ease.out) : keys([0, 1], [0.78, 1], [0.82, 0]);
  const makeRingLoop = (rScale: number) => (s: number, u: number): Vec3 => {
    const a = TAU * s;
    const r = ringRad(u) * rScale * (1 + 0.03 * Math.sin(a * 3));
    const sy = r * Math.sin(a);
    return [r * Math.cos(a), -0.02 + sy * tilt, -sy * ringZ];
  };
  // Brief initial ripple pop right at foot contact using airRing, paired with the expanding 3D circular air cushion.
  fx.shape(airRing, {
    name: 'ring', facing: 'upright', at: 0.01, dur: 0.065, pos: [0, -0.02, 0], size: [R * 0.58, R * 0.58 * tilt],
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.85,
    alpha: soft ? ramp(0.45, 0, ease.out) : keys([0, 1], [0.65, 1], [0.75, 0]),
    p: {
      radius: ramp(0.22, 0.74, ease.outCubic),
      width: keys([0, 0.16 * fx.p.ringWidth], [0.65, 0.08 * fx.p.ringWidth], [0.85, 0]),
      echo: 0.5,
      ripples: 3,
      bloom: soft ? 0.8 : 0.2,
    },
  });
  if (soft) {
    fx.ribbon({
      name: 'ring', at: 0.015, dur: ringDur, segments: 40,
      path: makeRingLoop(1),
      width: (u) => ringWCurve(u) * 1.45 * R,
      taper: () => 1,
      color: ['secondary', 'primary', 'secondary'],
      alpha: (u) => 0.45 * ringFade(u),
      glow: 0.95,
    });
  }
  fx.ribbon({
    name: 'ring', at: 0.015, dur: ringDur, segments: 40,
    path: makeRingLoop(1),
    width: (u) => ringWCurve(u) * 0.86 * R,
    taper: () => 1,
    color: ['primary', 'core', 'secondary', 'core', 'primary'],
    alpha: ringFade,
    glow: 0.95,
  });
  // Tight inner echo ripple trailing just inside the expanding cushion ring.
  const echoFade = soft ? keys([0, 0.72], [0.35, 0.58], [0.76, 0], [1, 0]) : keys([0, 1], [0.6, 1], [0.66, 0]);
  fx.ribbon({
    name: 'ring', at: 0.015, dur: ringDur * 0.82, segments: 32,
    path: makeRingLoop(0.64),
    width: (u) => ringWCurve(u) * 0.55 * R * (flat ? keys([0, 1], [0.64, 0.6], [0.72, 0])(u) : 1),
    taper: () => 1,
    color: ['secondary', 'core', 'primary'],
    alpha: echoFade,
    glow: 0.85,
  });

  // ---- 3. Downwash air streaks: punchy downward streams pushed straight beneath the feet.
  fx.sprites({
    name: 'downwash', at: 0.01, sprite: 'spark', count: (calm ? 5 : 10) * fx.intensity, emit: 0.04,
    life: [0.16, 0.28], from: { shape: 'line', from: [-R * 0.44, -0.04], to: [R * 0.44, -0.04] },
    dir: DOWN, spread: 0.62, speed: [4.0 * push, 6.8 * push], drag: 4.4, gravity: 3.2,
    size: [0.052, 0.082], aspect: [2.6, 4.4], sizeOver: keys([0, 0.45], [0.16, 1], [0.75, 0.6], [1, 0]),
    alphaOver: fade(0.05, 0.4),
    depthOffset: (p) => (p.r[3]! - 0.5) * R * 0.9 * (0.4 + 0.6 * p.u),
    color: ['core', 'primary', 'secondary'], glow: 0.95,
  });

  // ---- 4. Disturbed-air puffs billowing outward and downward from the rim of the air ring.
  if (fx.p.puffs >= 1) {
    fx.sprites({
      name: 'puffs', at: 0.02, sprite: 'puff', count: fx.p.puffs * fx.intensity, emit: 0.05,
      life: [0.24, 0.42], from: { shape: 'line', from: [-R * 0.65, -0.06], to: [R * 0.65, -0.06] },
      dir: DOWN, spread: 1.95, speed: [1.8 * push, 3.6 * push], drag: 3.4, gravity: 1.4,
      size: [0.095, 0.16], sizeOver: keys([0, 0.35], [0.2, 1], [0.74, 0.82], [1, 0]),
      rot: [0, TAU], spin: [-2.4, 2.4], alpha: soft ? 0.72 : 0.92, alphaOver: fade(0.06, 0.45),
      depthOffset: (p) => (p.r[3]! - 0.5) * R * 1.25 * (0.35 + 0.65 * p.u),
      color: ['primary', 'secondary'], glow: 0.45,
    });
  }

  // ---- 5. Light motes bursting down and out from the ring, drifting gently and fading before 0.6 s.
  fx.sprites({
    name: 'motes', at: 0.02, sprite: 'mote', count: fx.p.motes * fx.intensity, emit: 0.05,
    life: [0.28, 0.5], from: { shape: 'box', w: R * 1.1, h: R * 0.22 * tilt, at: [0, -0.05] },
    dir: DOWN, spread: 1.55, speed: [2.3 * push, 5.1 * push], drag: 2.2, gravity: 3.4,
    wobble: calm ? { amp: 0.04, freq: 2 } : { amp: 0.14, freq: 3.4 },
    size: [0.068, 0.118], sizeOver: keys([0, 0.32], [0.14, 1], [0.76, 0.8], [1, 0]),
    alphaOver: fade(0.05, 0.32),
    depthOffset: (p) => (p.r[3]! - 0.5) * R * 1.4 * (0.35 + 0.65 * p.u),
    color: ['core', 'primary', 'secondary'], glow: 1,
  });

  // ---- 6. Small fluttering feathers/petals tumbling out below the air cushion and drifting to a fade.
  if (fx.p.feathers >= 1) {
    fx.sprites({
      name: 'feathers', at: 0.02, sprite: 'petal', count: fx.p.feathers * fx.intensity, emit: 0.06,
      life: [0.32, 0.54], from: { shape: 'box', w: R * 1.0, h: R * 0.2 * tilt, at: [0, -0.07] },
      dir: DOWN, spread: 1.65, speed: [2.0 * push, 4.3 * push], drag: 2.3, gravity: 3.8,
      wobble: calm ? { amp: 0.06, freq: 1.8 } : { amp: 0.26, freq: 3.1 },
      size: [0.076, 0.12], aspect: [1.55, 2.2], rot: [0, TAU], spin: calm ? [-1.5, 1.5] : [-5.5, 5.5],
      sizeOver: keys([0, 0.28], [0.16, 1], [0.76, 0.84], [1, 0]),
      alphaOver: fade(0.06, 0.32),
      depthOffset: (p) => (p.r[3]! - 0.5) * R * 1.35 * (0.35 + 0.65 * p.u),
      color: ['core', 'secondary'], glow: 0.65,
    });
  }

  // Brief bright light under the feet for hosts with dynamic lighting.
  fx.light({ name: 'light', dur: ringDur, pos: [0, -0.04], color: 'primary', intensity: fall(0.12, ease.out), radius: R * 2.8 });

  // Crisp upward-pitched whoosh and light airy shimmer, plus subtle snappy kick.
  fx.sound('whoosh', { pitch: 1.25, volume: 0.65 });
  fx.sound('sparkle', { at: 0.04, pitch: 1.32, volume: 0.24 });
  fx.feel({ shake: 0.06, zoom: 0.015 });
}

export default defineEffect({
  id: 'jump.double-jump',
  title: 'Double jump',
  category: 'jump',
  kind: 'rings',
  objects: [],
  use: 'A character jumps a second time in mid-air: play it right under their feet as the second jump kicks off.',
  find: {
    en: ['double jump', 'air jump', 'mid-air jump', 'second jump', 'air ring', 'platformer jump', 'jump boost', 'flutter jump'],
    zh: ['二段跳', '空中跳跃', '踏空', '气环', '平台跳跃', '二连跳'],
  },
  events: ['jump'],
  timing: 'once',
  duration: DURATION,
  // Air ring sits at the origin and motes/feathers burst downward, so centre below the feet.
  center: [0, -0.45],
  extent: 1.78,
  // At ringSize 2.1, tilt 0.9 and push 1.7, the 3D ring and downward burst stay inside 3.1 units from center.
  extentMax: 3.1,
  elemental: true,
  source: 'platformers/second-push-air-ring',
  params: {
    ringSize: { default: 1.15, min: 0.55, max: 2.1, about: 'Horizontal radius of the flat air ring under the feet, in units.' },
    motes: { default: 14, min: 2, max: 36, about: 'How many light motes burst down and out from the ring.' },
    feathers: { default: 8, min: 0, max: 24, about: 'How many small fluttering feathers or petals drift out below the ring; 0 for none.' },
    puffs: { default: 8, min: 0, max: 20, about: 'How many soft puffs of disturbed air billow around the ring; 0 for none.' },
    tilt: { default: 0.42, min: 0.22, max: 0.9, about: 'Perspective tilt of the air ring: 0.22 is almost edge-on, 0.42 a side-view floor, 0.9 nearly round.' },
    ringWidth: { default: 1, min: 0.45, max: 2, about: 'Thickness of the rippling air ring, as a share of the usual width.' },
    push: { default: 1, min: 0.5, max: 1.7, about: 'How strongly the downward burst pushes motes, feathers and air streaks below the feet.' },
    ringTime: { default: 0.25, min: 0.16, max: 0.42, about: 'Seconds the flat air ring takes to ripple outward and dissolve.' },
  },
  variants: {
    angelic: {
      about: 'A heavenly winged leap: golden-white light with a wide ring, lush fluttering feathers and no air puffs.',
      colors: ['#fff2a6', '#ffd24a', '#ffffff'],
      params: { ringSize: 1.45, feathers: 20, motes: 18, puffs: 0, push: 0.9 },
    },
    jet: {
      about: 'A sharp thruster boost: fiery orange-gold downwash streaks and dense puffs with no feathers.',
      colors: ['#ff7a24', '#c22900', '#ffe478'],
      params: { ringSize: 0.95, ringWidth: 1.45, push: 1.55, puffs: 16, feathers: 0, motes: 12 },
      parts: { downwash: { size: 1.5, density: 1.8 } },
    },
    wind: {
      about: 'A crisp emerald gust: a wide, thin, fast-rippling air ring with billowing puffs and swirling light motes.',
      colors: ['#7dffcc', '#18a87a', '#e8fff6'],
      params: { ringSize: 1.7, ringWidth: 0.65, ringTime: 0.2, puffs: 14, motes: 22, feathers: 4 },
    },
    shadow: {
      about: 'A spectral mid-air step: deep violet ring and slow, sparse drifting diamond motes with no feathers or flash.',
      colors: ['#9b59ff', '#311066', '#e4ccff'],
      shapes: { mote: 'diamond' },
      speed: 0.8,
      params: { ringSize: 1.25, push: 0.75, motes: 16, feathers: 0, puffs: 6 },
      parts: { flash: { off: true } },
    },
    hop: {
      about: 'A tiny nimble air-hop: compact tight ring, gentle push and just a few crisp motes.',
      scale: 0.85,
      params: { ringSize: 0.85, ringWidth: 1.15, motes: 10, feathers: 4, puffs: 5, push: 0.72 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
