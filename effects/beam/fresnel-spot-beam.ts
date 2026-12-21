import { bump, clamp01, defineEffect, ease, fade, fall, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { fresnelLens, spotCone } from '../../shapes/beam-fresnel-spot-beam.ts';

type Param = 'ringCount' | 'stepDepth' | 'lensGlow' | 'lensRadius' | 'beamLength' | 'beamSpread' | 'dustCount' | 'glints';

// Two seconds: exact whole frame counts in both 15 fps (toon: 30) and 12 fps (pixel: 24) so loops close cleanly.
const PERIOD = 2;
// Seconds the lamp takes to warm up sequentially from centre bullseye outward through every Fresnel glass step.
const WARMUP = 0.72;
// Seconds the lamp takes to cool down after stop(): outer rings dim inward first while the cone withdraws.
const RELEASE = 0.75;

/** Both normal and reduced-motion versions share one builder so they stay aligned. */
function make(fx: Fx<Param>, calm: boolean): void {
  const L = fx.p.lensRadius;
  const B = fx.p.beamLength;
  const spread = fx.p.beamSpread;
  const rings = Math.round(fx.p.ringCount);
  const depth = fx.p.stepDepth;
  const glowAmt = fx.p.lensGlow;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const seed = fx.rand.next();
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Lens quad sits at the origin (0, 0); spotlight cone extends from the tilted lens mouth outward along +x.
  const lensQuad = 1.24 * L;
  const coneHalfW = 0.56 * B;
  const coneHalfH = Math.max(1.02 * L, 0.82 * L + 0.54 * B * spread);
  // In spotCone, the lens mouth is at uv.x = -0.92, aligned cleanly with the 3/4 lens front face at x = 0.24 * L.
  const coneX = 0.92 * coneHalfW + 0.22 * L;

  const gentlePulse = calm ? 0.5 : pulse(1);
  const introAlpha = flat ? 1 : fade(0.12, 0);
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };

  // Close curves over the release (0 at stop, 1 at end):
  // 1. Beam cone withdraws first (0..0.52) while outer Fresnel steps cool down inward (0..0.72).
  const coneCloseReveal = keys([0, 1], [0.5, 0]);
  const coneCloseSize = flat
    ? (e: number): number => {
      const s = 1 - ease.in(clamp01(e / 0.52));
      return s < 0.22 ? 0 : s;
    }
    : keys([0, 1], [0.52, 0]);
  const lensCloseReveal = keys([0, 1], [0.68, 0]);
  const lensCloseSize = flat
    ? (e: number): number => {
      const s = e < 0.54 ? 1 : 1 - ease.in(clamp01((e - 0.54) / 0.3));
      return s < 0.24 ? 0 : s;
    }
    : keys([0, 1], [0.56, 1], [0.84, 0]);

  // Over a light backdrop, blending core/primary (yellow in toon/pixel) into accent (blue) turns green; keep clean.
  const glintPaint = fx.look.backdrop === 'light' ? 'accent' : (['core', 'accent', 'primary'] as const);
  const dustPaint = fx.look.backdrop === 'light' ? 'primary' : (['core', 'primary', 'accent'] as const);
  const glintScale = pix ? 0.68 : 1;

  // ---- Projected spotlight cone extending along +x behind the Fresnel lens bezel.
  const coneBase = { spread, glow: glowAmt, rings, rays: 1, seed };
  fx.shape(spotCone, {
    name: 'cone', loop: false, dur: WARMUP, pos: [coneX, 0], size: [coneHalfW, coneHalfH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.85 : 0.15,
    alpha: (u) => (u < 1 ? (flat ? 0.72 : 1) * ease.out(clamp01(u / 0.25)) : 0),
    p: { ...coneBase, reveal: ramp(0.08, 1, ease.outCubic) },
  });
  fx.shape(spotCone, {
    name: 'cone', at: WARMUP, pos: [coneX, 0], size: [coneHalfW, coneHalfH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.85 : 0.15,
    alpha: flat ? 0.72 : 1,
    p: { ...coneBase, reveal: 1 },
    close: flat
      ? { size: coneCloseSize, p: { reveal: coneCloseReveal } }
      : { size: coneCloseSize, alpha: keys([0, 1], [0.48, 0]), p: { reveal: coneCloseReveal } },
  });

  // ---- Soft atmospheric bloom hugging the Fresnel lens mouth (soft themes only).
  if (soft) {
    fx.shape(glow, {
      name: 'bloom', loop: false, dur: WARMUP, pos: [0.06 * L, 0],
      size: (u) => 1.55 * L * (0.45 + 0.55 * ease.outCubic(u)),
      color: 'primary', color2: 'core', glow: 1,
      alpha: (u) => 0.42 * clamp01(glowAmt * 0.75) * ease.out(u) * (u < 1 ? 1 : 0),
      p: { power: 1.85 },
    });
    fx.shape(glow, {
      name: 'bloom', at: WARMUP, pos: [0.06 * L, 0],
      size: (u) => 1.55 * L * (0.96 + 0.06 * (typeof gentlePulse === 'number' ? gentlePulse : gentlePulse(u))),
      color: 'primary', color2: 'core', glow: 1,
      alpha: (u) => (0.34 + 0.1 * (typeof gentlePulse === 'number' ? gentlePulse : gentlePulse(u))) * clamp01(glowAmt * 0.78),
      p: { power: 1.85 },
      close: { alpha: keys([0, 1], [0.55, 0.3], [0.82, 0]) },
    });
  }

  // ---- Fresnel lens housing & concentric stepped glass rings lighting in turn from centre outward.
  const lensBase = { rings, depth, glow: glowAmt, seed };
  const lensIntroSize = (u: number): number => lensQuad * (0.45 + 0.55 * ease.outBack(clamp01(u / 0.45)));
  fx.shape(fresnelLens, {
    name: 'lens', loop: false, dur: WARMUP, size: lensIntroSize,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.45,
    alpha: (u) => (u < 1 ? (typeof introAlpha === 'number' ? introAlpha : introAlpha(u)) : 0),
    p: { ...lensBase, reveal: ramp(0.06, 1, ease.outCubic), pulse: 0.5 },
  });
  fx.shape(fresnelLens, {
    name: 'lens', at: WARMUP, size: lensQuad,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.45,
    p: { ...lensBase, reveal: 1, pulse: gentlePulse },
    close: flat
      ? { size: lensCloseSize, p: { reveal: lensCloseReveal } }
      : { size: lensCloseSize, alpha: keys([0, 1], [0.58, 1], [0.84, 0]), p: { reveal: lensCloseReveal } },
  });

  // ---- Stage haze dust motes drifting slowly through the projected beam cone under subtle real gravity.
  const dustRate = fx.p.dustCount * n;
  const dustSizeOver = pix
    ? keys([0, 0.45], [0.18, 1], [0.76, 0.8], [1, 0])
    : keys([0, 0.3], [0.2, 1], [0.8, 0.75], [1, 0.15]);
  const dustAlphaOver = pix ? undefined : fade(0.15, 0.35);

  if (dustRate > 0) {
    fx.sprites({
      name: 'haze', sprite: 'mote', at: WARMUP * 0.45, rate: dustRate, life: [0.65, 1.0],
      from: { shape: 'box', w: B * 0.78, h: Math.min(coneHalfH * 1.15, L * 1.4 + B * spread * 0.4), at: [0.46 * B + 0.15 * L, 0.12] },
      dir: 0, spread: 1.2, speed: [0.18, 0.52], gravity: 0.85, drag: 0.5,
      size: [0.055, 0.095], sizeOver: dustSizeOver, alphaOver: dustAlphaOver,
      wobble: calm ? undefined : { amp: 0.09, freq: 1.2 },
      color: dustPaint, glow: 0.9, close: shrinkOut,
    });
  }

  // ---- Prism specular flares winking across the stepped Fresnel glass rings.
  const glintRate = fx.p.glints * n;
  if (glintRate > 0) {
    // Opening warm-up flare pulse as the bullseye catches.
    fx.sprites({
      name: 'glints', loop: false, at: 0.06, sprite: 'flare', count: Math.max(3, fx.p.glints * 0.5 * k), emit: 0.28,
      life: [0.24, 0.4], from: { shape: 'disc', r: 0.58 * L, at: [0.16 * L, 0] }, speed: [0.08, 0.3], drag: 2.5,
      size: [0.085 * Math.sqrt(L) * glintScale, 0.145 * Math.sqrt(L) * glintScale], sizeOver: bump(0.35),
      spin: calm ? 0 : [-1.8, 1.8], alphaOver: pix ? undefined : bump(0.35),
      color: glintPaint, glow: 1,
    });
    // Standing prism glints catching the concentric glass steps.
    fx.sprites({
      name: 'glints', sprite: 'flare', at: WARMUP * 0.5, rate: glintRate, life: [0.45, 1.0],
      from: { shape: 'disc', r: 0.64 * L, at: [0.16 * L, 0] }, speed: [0.04, 0.14], drag: 2,
      size: [0.08 * Math.sqrt(L) * glintScale, 0.135 * Math.sqrt(L) * glintScale],
      sizeOver: pix ? keys([0, 0.4], [0.35, 1], [0.75, 0.6], [1, 0]) : bump(0.4),
      alphaOver: pix ? undefined : bump(0.4), spin: calm ? 0 : [-1.2, 1.2],
      color: glintPaint, glow: 1, close: shrinkOut,
    });
    // Subtle filament wink on power-down.
    fx.sprites({
      name: 'glints', when: 'stop', at: 0.04, sprite: 'flare', count: Math.max(2, fx.p.glints * 0.35 * k), emit: 0.14,
      life: [0.22, 0.32], from: { shape: 'disc', r: 0.3 * L, at: [0.16 * L, 0] }, speed: [0.06, 0.22], drag: 2.5,
      size: [0.075 * Math.sqrt(L) * glintScale, 0.13 * Math.sqrt(L) * glintScale], sizeOver: keys([0, 0.8], [0.3, 1], [1, 0]),
      color: glintPaint, glow: 1,
    });
  }

  // ---- Dynamic stage spotlight illumination.
  fx.light({
    name: 'light', loop: false, dur: WARMUP, pos: [0.5 * B, 0], color: 'primary',
    intensity: ramp(0.15, 1.15 * clamp01(glowAmt * 0.85), ease.outCubic), radius: B * 1.45 + 1.2,
  });
  fx.light({
    name: 'light', at: WARMUP, pos: [0.5 * B, 0], color: 'primary',
    intensity: (u) => (0.95 + 0.15 * (typeof gentlePulse === 'number' ? gentlePulse : gentlePulse(u))) * clamp01(glowAmt * 0.85),
    radius: B * 1.45 + 1.2,
    close: { alpha: keys([0, 1], [0.55, 0.25], [0.8, 0]) },
  });

  // ---- Sound & subtle switch-on feel.
  fx.sound('charge', { volume: 0.42, pitch: 1.05 });
  fx.sound('portal', { loop: true, volume: 0.18, pitch: 1.35 });
  fx.sound('pop', { when: 'stop', volume: 0.32, pitch: 0.85 });
  if (!calm) {
    fx.feel({ shake: 0.025 });
  }
}

export default defineEffect({
  id: 'beam.fresnel-spot-beam',
  title: 'Fresnel Spot Beam',
  category: 'beam',
  kind: 'lightcast',
  objects: ['lens'],
  use: 'A stage Fresnel spotlight warms up step by step from its central glass bullseye outward, projecting a soft-edged beam cone with prism ring glints and drifting haze motes along +x.',
  find: {
    en: ['fresnel', 'spotlight', 'spot beam', 'stage light', 'lens rings', 'projector beam', 'searchlight', 'theatre lamp', 'beam cone'],
    zh: ['聚光灯', '菲涅尔透镜', '舞台灯光', '光束', '探照灯', '棱镜光环'],
  },
  events: ['objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: WARMUP,
  extent: 2.4,
  center: [1.05, 0],
  // At lensRadius 1.3, beamLength 4.2 and beamSpread 1.0, housing, cone and motes stay within 4.3 units of center.
  extentMax: 4.3,
  elemental: true,
  source: 'fresnel-spot-beam/fresnel-ring-step-bloom',
  params: {
    ringCount: { default: 6, min: 3, max: 10, about: 'Number of concentric stepped glass rings inside the Fresnel lens; rounded to a whole number.' },
    stepDepth: { default: 1, min: 0.3, max: 2, about: 'Sharpness and prism-edge contrast carved into each concentric glass step.' },
    lensGlow: { default: 1, min: 0.35, max: 2, about: 'Brightness and bloom intensity of the warmed Fresnel glass rings and spotlight cone.' },
    lensRadius: { default: 0.78, min: 0.45, max: 1.3, about: 'Radius of the circular Fresnel lamp housing and stepped glass face in units.' },
    beamLength: { default: 2.85, min: 1.1, max: 4.2, about: 'How far the projected spotlight cone reaches along +x in units.' },
    beamSpread: { default: 0.65, min: 0.2, max: 1, about: 'Opening width of the projected spotlight cone: 0.2 is a tight pin-spot, 1 a wide flood.' },
    dustCount: { default: 14, min: 0, max: 36, about: 'Stage haze dust motes drifting slowly through the spotlight beam per second; 0 for none.' },
    glints: { default: 8, min: 0, max: 24, about: 'Prism specular flares winking across the stepped Fresnel lens rings per second; 0 for none.' },
  },
  variants: {
    warmTungsten: {
      about: 'A classic theatre tungsten Fresnel: warm amber-gold rings, soft golden beam haze and slow warm-up.',
      colors: ['#ffc857', '#a84b14', '#ffe5a3'], speed: 0.85,
      params: { ringCount: 7, lensGlow: 1.3, beamSpread: 0.65, dustCount: 18 },
    },
    pinSpot: {
      about: 'A tight cyan follow-spot: compact housing, deep four-ring lens, narrow intense shaft and bold prism glints.',
      colors: ['#4ce8ff', '#16388a', '#d4faff'],
      params: { lensRadius: 0.55, ringCount: 4, stepDepth: 1.7, beamLength: 3.6, beamSpread: 0.22, glints: 18 },
    },
    stageFlood: {
      about: 'A wide theatre wash light: large ten-ring Fresnel lens, broad magenta-violet flood cone and thick stage haze.',
      colors: ['#ff5ca8', '#52147a', '#ffd166'],
      params: { lensRadius: 1.15, ringCount: 10, beamSpread: 0.95, lensGlow: 1.6, dustCount: 30 },
    },
    bareLens: {
      about: 'A crisp warming Fresnel lamp face with deep stepped glass rings, strong prism glints and no floating dust.',
      params: { dustCount: 0, beamLength: 1.4, stepDepth: 1.6, glints: 16 }, volume: 0.6,
    },
    spotlitBulb: {
      about: 'An external spotlight beam sweeping in from the left to catch a large smooth glass bulb face, sparkling with prism glints and cool white bloom.',
      colors: ['#dff2ff', '#3f5f96', '#ffffff'],
      params: { lensRadius: 0.95, ringCount: 3, stepDepth: 0.55, lensGlow: 1.55, beamLength: 3.2, beamSpread: 0.75, dustCount: 12, glints: 24 },
      parts: { cone: { offset: [-2.1, 0] }, haze: { offset: [-2.0, 0] } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
