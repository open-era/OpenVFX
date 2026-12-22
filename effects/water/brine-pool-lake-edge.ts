import { clamp01, defineEffect, ease, fade, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { brineHalocline, brinePoolBody, brineRippleFan } from '../../shapes/water-brine-pool-lake-edge.ts';

type Params =
  | 'shoreLength'
  | 'rippleSpacing'
  | 'fanSpread'
  | 'rippleSpeed'
  | 'waveLift'
  | 'shimmerFade'
  | 'poolDepth'
  | 'bubbles';

// Three seconds: a slow, hypnotic deep-sea internal wave period that is a whole number of drawings in stepped themes
// (45 at 15 fps toon, 36 at 12 fps pixel) and evenly divisible by particle max lives (1 s and 0.75 s).
const PERIOD = 3;
// Seconds the release takes after stop().
const RELEASE = 0.7;
// Shore normalized half-width inside each shape's quad, leaving margin at both ends for halos.
const SHORE_UV = 0.88;
const UP = Math.PI / 2;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** World-unit shoreline height matching SHORE_GLSL in shapes/water-brine-pool-lake-edge.ts. */
function rimYAt(nx: number, u: number, lift: number, speed: number, shimmer: number, phase: number): number {
  const nxC = Math.max(-1, Math.min(1, nx));
  const baseY = -0.06 - 0.16 * nxC * nxC - 0.09 * nxC + 0.04 * Math.sin(nxC * Math.PI + phase * TAU);
  const wPhase = nxC * 2.4 - TAU * speed * u + phase * TAU;
  const swell = (0.5 + 0.5 * Math.cos(wPhase)) ** 2;
  const farFlat = 1 - 0.58 * shimmer * smoothstep(-0.1, 0.92, nxC);
  const endTaper = smoothstep(1, 0.7, Math.abs(nx));
  return baseY + lift * swell * farFlat * endTaper;
}

/** Smooth close curve over the release: settles flat and vanishes cleanly before the end. */
function closeShore(flat: boolean): (e: number) => number {
  return (e) => {
    const s = 1 - ease.in(clamp01(e / 0.78));
    return flat && s < 0.16 ? 0 : s;
  };
}

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const L = fx.p.shoreLength;
  const spacing = fx.p.rippleSpacing;
  const spread = fx.p.fanSpread;
  // Whole integer cycles per 3 s period so every loop wraps with zero seam; 0 in calm reduced-motion mode.
  const speed = calm ? 0 : Math.round(fx.p.rippleSpeed);
  const lift = calm ? fx.p.waveLift * 0.45 : fx.p.waveLift;
  const shimmer = fx.p.shimmerFade;
  const depth = fx.p.poolDepth;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const quadW = L / SHORE_UV;
  // Shared vertical quad half-height centred at y = 0 across all three shapes so close(), scale and stretch never pull
  // the ripple fan, halocline and dense brine pool apart.
  const quadH = Math.max(depth * 1.15 + 0.34, spread + lift + 0.3) + 0.08;
  const shut = closeShore(flat);
  const flatten = ramp(1, 0, ease.out);
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };

  const shared = {
    shore: SHORE_UV,
    hy: quadH,
    cy: 0,
    lift,
    speed,
    shimmer,
    phase,
    solid: flat ? 1 : 0,
  };

  // ---- 1. Dense brine lake basin lying beneath the lifted shoreline boundary (flared front cutaway + receding back shelf).
  fx.shape(brinePoolBody, {
    name: 'brinePool',
    pos: [0, 0, -0.14],
    facing: [0, -0.62, 1],
    size: [quadW * 0.96, quadH * 0.92],
    alpha: flat ? undefined : 0.45,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.18,
    p: { ...shared, depth },
    close: { size: shut, p: { lift: flatten } },
  });
  fx.shape(brinePoolBody, {
    name: 'brinePool',
    pos: [0, 0, 0.04],
    facing: [0, 0.32, 1],
    size: [quadW, quadH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.22,
    p: { ...shared, depth },
    close: { size: shut, p: { lift: flatten } },
  });

  // ---- 2. Thin ripples fanning outward along the receding water surface and flattening into a far shimmer.
  if (!flat) {
    fx.shape(brineRippleFan, {
      name: 'rippleFan',
      pos: [0, 0, 0.02],
      facing: [0, 1.8, 1],
      size: [quadW, quadH],
      alpha: 0.38,
      color: 'primary',
      color2: 'accent',
      color3: 'core',
      glow: 0.65,
      p: {
        ...shared,
        spacing,
        spread,
        width: (0.036 + 0.012 * Math.min(chunk, 1.8)) / quadH,
      },
      close: { size: shut, p: { lift: flatten, spread: ramp(1, 0.2, ease.out) } },
    });
  }
  fx.shape(brineRippleFan, {
    name: 'rippleFan',
    pos: [0, 0, -0.02],
    facing: [0, 1.15, 1],
    size: [quadW, quadH],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: 0.82,
    p: {
      ...shared,
      spacing,
      spread,
      width: (0.036 + 0.012 * Math.min(chunk, 1.8)) / quadH,
    },
    close: { size: shut, p: { lift: flatten, spread: ramp(1, 0.2, ease.out) } },
  });

  // ---- 3. Sharp luminous halocline lip right on the boundary between dense brine and clear seawater.
  fx.shape(brineHalocline, {
    name: 'halocline',
    pos: [0, 0, 0.08],
    facing: [0, 0.42, 1],
    size: [quadW, quadH],
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: 0.92,
    p: {
      ...shared,
      width: (0.05 * Math.sqrt(chunk)) / quadH,
    },
    close: { size: shut, p: { lift: flatten } },
  });

  // ---- 4. Travelling internal wave crest ribbons riding along the lifted 3D shoreline ridge.
  const crestWidth = (0.1 + 0.14 * lift) * Math.sqrt(chunk);
  fx.ribbon({
    name: 'waveCrest',
    path: (s, u): Vec3 => {
      const span = calm ? 0.78 : 0.68;
      const center = calm ? 0 : -0.76 + 1.52 * u;
      const nx = Math.max(-0.9, Math.min(0.9, center + (s - 0.5) * span));
      const y = rimYAt(nx, u, lift, speed, shimmer, phase) + 0.015;
      return [nx * L, y, -y * 0.42 + 0.12 + 0.16 * Math.sin(s * Math.PI)];
    },
    width: calm ? crestWidth * 0.7 : (u) => crestWidth * (0.25 + 0.75 * Math.sin(u * Math.PI)),
    taper: (s) => Math.sin(s * Math.PI),
    color: ['accent', 'core', 'primary'],
    alpha: flat ? 1 : (u) => (calm ? 0.75 : 0.92 * Math.sin(u * Math.PI)),
    glow: 0.95,
    segments: 20,
    close: { size: keys([0, 1], [0.22, 0]), alpha: keys([0, 1], [0.22, 1], [0.24, 0]) },
  });
  fx.ribbon({
    name: 'waveCrest',
    path: (s, u): Vec3 => {
      const span = calm ? 0.78 : 0.68;
      const center = calm ? 0 : -0.76 + 1.52 * u;
      const nx = Math.max(-0.9, Math.min(0.9, center + (s - 0.5) * span));
      const y = rimYAt(nx, u, lift, speed, shimmer, phase) + 0.045;
      return [nx * L, y, -y * 0.82 - 0.16 + 0.12 * Math.sin(s * Math.PI)];
    },
    width: calm ? crestWidth * 0.45 : (u) => crestWidth * 0.58 * (0.25 + 0.75 * Math.sin(u * Math.PI)),
    taper: (s) => Math.sin(s * Math.PI),
    color: ['accent', 'core', 'primary'],
    alpha: flat ? 1 : (u) => (calm ? 0.42 : 0.52 * Math.sin(u * Math.PI)),
    glow: 0.72,
    segments: 20,
    close: { size: keys([0, 1], [0.22, 0]), alpha: keys([0, 1], [0.22, 1], [0.24, 0]) },
  });

  // ---- 5. Buoyant seep bubbles rising gently off the lifted brine boundary into clear seawater.
  const bubbleRate = fx.p.bubbles * 0.65 * fx.intensity;
  const bubbleSize = pix ? keys([0, 0.35], [0.15, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.25], [0.18, 1], [0.78, 0.85], [1, 0.15]);
  const bubbleAlpha = pix ? undefined : fade(0.14, 0.32);
  fx.sprites({
    name: 'seepBubbles',
    sprite: 'mote',
    rate: bubbleRate,
    life: [0.6, 1],
    from: { shape: 'line', from: [-L * 0.78, -0.02], to: [L * 0.72, -0.1] },
    depthOffset: (p) => (p.r[3] - 0.5) * 0.85 - 0.08,
    dir: UP,
    spread: 0.35,
    speed: calm ? [0.08, 0.18] : [0.22, 0.45],
    gravity: calm ? -0.5 : -1.55,
    drag: 1.45,
    wobble: calm ? undefined : { amp: 0.1, freq: 1.4 },
    size: [0.068, 0.125],
    sizeOver: bubbleSize,
    alphaOver: bubbleAlpha,
    color: ['core', 'accent', 'primary'],
    glow: 0.85,
    close: shrinkOut,
  });

  // ---- 6. Fine salt-crust grit / shimmering droplets stirred along the rim and settling back down.
  const gritRate = fx.p.bubbles * 0.35 * fx.intensity;
  fx.sprites({
    name: 'saltGrit',
    sprite: 'shard',
    rate: gritRate,
    life: [0.45, 0.75],
    from: { shape: 'line', from: [-L * 0.72, 0.04], to: [L * 0.58, -0.06] },
    depthOffset: (p) => (p.r[3] - 0.5) * 0.72 - 0.05,
    dir: UP,
    spread: 1.05,
    speed: calm ? [0.18, 0.38] : [0.5, 1.05],
    gravity: calm ? 1.0 : 2.5,
    drag: 1.05,
    size: [0.06, 0.105],
    aspect: [1.15, 1.85],
    sizeOver: pix ? keys([0, 0.4], [0.15, 1], [0.75, 0.75], [1, 0]) : keys([0, 0.3], [0.15, 1], [1, 0.25]),
    alphaOver: pix ? undefined : fade(0.1, 0.3),
    color: ['accent', 'primary'],
    glow: 0.65,
    close: shrinkOut,
  });

  // ---- 7. Ambient underwater light pulsing softly along the halocline shoreline.
  const breathe = pulse(1);
  fx.light({
    name: 'lakeLight',
    pos: [0, 0.15],
    color: 'primary',
    intensity: (u) => (calm ? 0.65 : 0.65 + 0.3 * breathe(u)),
    radius: L * 2.2 + 1.2,
    close: { alpha: keys([0, 1], [0.85, 0]) },
  });

  // ---- Stop settle: a tiny final shimmer lift of bubbles that finishes well before RELEASE ends.
  if (fx.p.bubbles > 0) {
    fx.sprites({
      name: 'seepBubbles',
      when: 'stop',
      sprite: 'mote',
      count: Math.max(2, Math.round(fx.p.bubbles * 0.4 * k)),
      emit: 0.14,
      life: [0.18, 0.28],
      from: { shape: 'line', from: [-L * 0.65, 0], to: [L * 0.65, -0.06] },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.75 - 0.06,
      dir: UP,
      spread: 0.4,
      speed: [0.25, 0.55],
      gravity: -1.1,
      drag: 1.5,
      size: [0.055, 0.095],
      sizeOver: keys([0, 1], [0.65, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.25),
      color: ['core', 'accent'],
      glow: 0.85,
    });
  }

  // ---- Subtle underwater internal-wave feel & deep-sea audio.
  fx.feel({ at: 0.15, shake: 0.04, zoom: 0.012 });
  fx.sound('rain', { loop: true, volume: 0.26, pitch: 0.62 });
  fx.sound('whoosh', { at: 0.1, volume: 0.32, pitch: 0.52 });
  fx.sound('sparkle', { when: 'stop', volume: 0.28, pitch: 0.72 });
}

export default defineEffect({
  id: 'water.brine-pool-lake-edge',
  title: 'Brine Pool Lake Edge',
  category: 'water',
  kind: 'reflect',
  source: 'brine-pool-lake-edge/brine-shore-ripple-fan',
  use: 'An abyssal brine lake shoreline where a slow internal wave lifts the dense halocline boundary and fans thin ripples into a far-end shimmer. Place it along an underwater lake rim or toxic pool edge and stop it when the area clears.',
  find: {
    en: [
      'brine pool',
      'brine lake',
      'halocline',
      'shoreline ripples',
      'ripple fan',
      'deep sea lake',
      'underwater shore',
      'internal wave',
      'brine shimmer',
    ],
    zh: ['盐水池', '卤水湖边缘', '深海盐湖', '盐跃层', '岸边涟漪', '内波微光'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.15,
  extent: 2.7,
  // At shoreLength 3.4, quadW reaches 3.86 units horizontally; fanSpread 1.85 + waveLift 0.62 keeps quadH under 2.9 vertically.
  extentMax: 4.1,
  elemental: true,
  params: {
    shoreLength: {
      default: 2.2,
      min: 1.2,
      max: 3.4,
      about: 'Half-length of the brine lake shoreline in units: 1.2 for a small pool rim, 3.4 for a wide shore.',
    },
    rippleSpacing: {
      default: 0.24,
      min: 0.13,
      max: 0.44,
      about: 'Spacing between the thin ripple ridges fanning along the shore: 0.13 for dense fine ripples, 0.44 for broad waves.',
    },
    fanSpread: {
      default: 1.15,
      min: 0.45,
      max: 1.85,
      about: 'How wide the shoreline ripple fan opens outward toward the far end, in units.',
    },
    rippleSpeed: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Internal wave and ripple cycles per 3 s loop; rounded to a whole number so the loop has no jump.',
    },
    waveLift: {
      default: 0.36,
      min: 0.1,
      max: 0.62,
      about: 'How high the slow internal wave lifts the sharp brine boundary above the shoreline, in units.',
    },
    shimmerFade: {
      default: 0.7,
      min: 0.15,
      max: 1,
      about: 'How strongly the fanning ripples flatten into a soft shimmer toward the far end of the shore.',
    },
    poolDepth: {
      default: 1.02,
      min: 0.45,
      max: 1.5,
      about: 'Depth of the dense brine basin below the shoreline boundary, in units.',
    },
    bubbles: {
      default: 14,
      min: 0,
      max: 36,
      about: 'Seep bubbles and salt grit rising and settling along the brine rim per second; 0 for none.',
    },
  },
  variants: {
    abyssal: {
      about: 'A deep-sea abyssal brine lake: glowing cyan halocline over dark indigo brine with a slow, broad internal swell.',
      colors: ['#2ae8d4', '#123a66', '#86fff2'],
      speed: 0.7,
      params: { rippleSpacing: 0.3, fanSpread: 1.45, waveLift: 0.44, poolDepth: 1.3 },
    },
    sulfurous: {
      about: 'A toxic hydrothermal brine seep: acidic chartreuse ripples racing fast over a bubbling mineral shore.',
      colors: ['#c6ff38', '#2a6b18', '#ffd23b'],
      glow: 1.3,
      params: { rippleSpacing: 0.15, rippleSpeed: 3, waveLift: 0.48, bubbles: 32 },
    },
    mirrorStill: {
      about: 'A calm glass-like halocline shore: barely lifted boundary, wide pearlescent far shimmer, and no salt grit.',
      colors: ['#9ce6ff', '#2c5c88', '#e8f8ff'],
      speed: 0.6,
      params: { waveLift: 0.12, fanSpread: 0.65, shimmerFade: 0.95, bubbles: 5 },
      parts: { saltGrit: { off: true } },
    },
    surge: {
      about: 'A heavy abyssal surge: wide shoreline, tall rolling internal wave, fast wide-fanned ripples and lively seep.',
      intensity: 1.3,
      params: { shoreLength: 3.1, fanSpread: 1.65, rippleSpeed: 4, waveLift: 0.56, bubbles: 26 },
    },
    compact: {
      about: 'A small brine puddle rim for tight ledges: short shore, shallow basin, fine ripples and no seep bubbles.',
      params: { shoreLength: 1.3, poolDepth: 0.55, fanSpread: 0.55, rippleSpacing: 0.17, bubbles: 0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
