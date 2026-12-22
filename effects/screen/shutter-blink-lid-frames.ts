import { bump, clamp01, defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { apertureGlow, barrelRim, shutterBlades } from '../../shapes/screen-shutter-blink-lid-frames.ts';

type Params =
  | 'bladeCount'
  | 'closeSpeed'
  | 'rimGlow'
  | 'radius'
  | 'pinhole'
  | 'bladeCurve'
  | 'barrelWidth'
  | 'dust';

const DURATION = 1.05;
const OUTER = 0.82;
const RIM_R = 0.84;

/**
 * Mechanical shutter closure progress (0 = wide open at barrel rim, 1 = stopped down to pinhole).
 * Swings briskly inward, holds briefly at the polygonal pinhole, then swings back out in reverse order.
 */
function shutterClose(speed: number): (u: number) => number {
  const moveFrac = clamp01(0.42 / Math.sqrt(speed));
  const cEnd = Math.min(0.45, Math.max(0.2, moveFrac));
  const oStart = Math.max(cEnd + 0.1, 1 - cEnd);
  return (u) => {
    if (u < cEnd) return ease.inOut(clamp01(u / cEnd));
    if (u <= oStart) return 1;
    return 1 - ease.inOut(clamp01((u - oStart) / Math.max(0.08, 1 - oStart)));
  };
}

/** Shared builder for full and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const blades = Math.round(fx.p.bladeCount);
  const spd = fx.p.closeSpeed;
  const glowAmt = fx.p.rimGlow;
  const R = fx.p.radius;
  const pinhole = fx.p.pinhole;
  const curve = fx.p.bladeCurve;
  const barrelW = fx.p.barrelWidth;
  const dustCount = fx.p.dust;

  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const quad = R / RIM_R;
  const shut = shutterClose(spd);
  const baseAngle = fx.rand.angle();
  // Blades pivot smoothly inward as they close and swing back out in exact reverse order.
  const spinTurn = calm ? 0 : (TAU / blades) * 0.45;
  const spinCurve = (u: number): number => baseAngle + shut(u) * spinTurn;
  const apertureCurve = (u: number): number => OUTER + 0.03 - (OUTER + 0.03 - pinhole) * shut(u);

  // Crisp entry/exit envelope so flat themes never show thin ink hairlines or broken pixel rings.
  const frameEnv = keys([0, 0], [0.08, 1], [0.86, 1], [0.95, 0]);
  const flatRimScale = (u: number): number => {
    const v = keys([0, 0], [0.07, 0.75], [0.13, 1], [0.84, 1], [0.91, 0])(u);
    return flat && v < 0.55 ? 0 : v;
  };

  // ---- 1. Recessed machined lens barrel body behind the blades (strict back-to-front painter's order) ----
  const rimW = 0.062 * barrelW * Math.sqrt(chunk);
  const barrelP = {
    radius: RIM_R,
    width: (u: number) => rimW * flatRimScale(u),
    glow: glowAmt,
    sweep: calm ? 0.15 : (u: number) => shut(u) * 0.65 + u * 0.35,
    notches: blades,
  };
  const barrelSize = (u: number) => quad * (flat ? (0.95 + 0.05 * flatRimScale(u)) : 1);
  for (const dz of [-0.24, -0.12] as const) {
    fx.shape(barrelRim, {
      name: 'rim', dur: DURATION * 0.94,
      pos: [0, 0, dz * R], facing: 'upright', size: barrelSize,
      color: 'secondary', color2: 'primary', color3: 'secondary',
      glow: soft ? 0.18 : 0,
      alpha: flat ? 1 : keys([0, 0], [0.08, 0.52], [0.86, 0.52], [0.95, 0]),
      p: { ...barrelP, glow: glowAmt * 0.45 },
    });
  }

  // ---- 2. Curved overlapping brass shutter leaves (two upright layers for plate thickness) ----
  const bladeP = {
    blades,
    aperture: apertureCurve,
    outer: OUTER,
    curve,
    spin: spinCurve,
    glow: glowAmt,
  };
  fx.shape(shutterBlades, {
    name: 'blades', dur: DURATION * 0.94, pos: [0, 0, -0.07 * R], facing: 'upright', size: quad,
    color: 'secondary', color2: 'secondary', color3: 'primary',
    glow: 0,
    alpha: flat ? 1 : keys([0, 0], [0.06, 0.86], [0.88, 0.86], [1, 0]),
    p: { ...bladeP, glow: glowAmt * 0.35 },
  });
  fx.shape(shutterBlades, {
    name: 'blades', dur: DURATION * 0.94, pos: [0, 0, 0], facing: 'upright', size: quad,
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.24 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.06, 0.98], [0.88, 0.98], [1, 0]),
    p: bladeP,
  });

  // ---- 3. Glowing polygonal aperture edge framing the shrinking hexagon of light ----
  const apWidthBase = (0.038 + 0.015 * glowAmt) * Math.sqrt(chunk);
  fx.shape(apertureGlow, {
    name: 'aperture', dur: DURATION * 0.94, pos: [0, 0, 0.05 * R], facing: 'upright', size: quad,
    color: 'accent', color2: 'core', color3: 'primary',
    glow: soft ? 0.95 : 0.15,
    alpha: flat ? 1 : keys([0, 0], [0.1, 0.95], [0.86, 0.95], [1, 0]),
    p: {
      blades,
      aperture: apertureCurve,
      curve,
      spin: spinCurve,
      outer: OUTER,
      glow: (u) => glowAmt * (0.65 + 0.6 * shut(u)),
      width: (u) => {
        const ap = apertureCurve(u);
        if (flat && ap > OUTER - 0.03) return 0;
        const w = apWidthBase * (0.22 + 0.88 * shut(u)) * frameEnv(u);
        return flat && w < 0.016 ? 0 : w;
      },
    },
  });

  // ---- 4. Front machined circular lens barrel rings catching warm light as leaves swing past ----
  fx.shape(barrelRim, {
    name: 'rim', dur: DURATION * 0.94,
    pos: [0, 0, 0.04 * R], facing: 'upright', size: barrelSize,
    color: 'primary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.22 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.08, 0.56], [0.86, 0.56], [0.95, 0]),
    p: { ...barrelP, glow: glowAmt * 0.55 },
  });
  fx.shape(barrelRim, {
    name: 'rim', dur: DURATION * 0.94,
    pos: [0, 0, 0.14 * R], facing: 'upright', size: barrelSize,
    color: 'primary', color2: 'core', color3: 'accent',
    glow: soft ? 0.65 : 0.08,
    alpha: flat ? 1 : frameEnv,
    p: barrelP,
  });

  // ---- 5. Twin warm rim-catchlight sheen ribbons sweeping along the front lens barrel lip ----
  const sheenW = (0.054 + 0.026 * glowAmt) * Math.sqrt(barrelW) * Math.sqrt(chunk);
  for (let side = 0; side < 2; side += 1) {
    const startA = baseAngle + side * Math.PI + 0.35;
    fx.ribbon({
      name: 'sheen', dur: DURATION * 0.9,
      path: (s, u): [number, number, number] => {
        const sweepA = startA + (calm ? 0.25 : shut(u) * 1.75) + (s - 0.5) * 1.15;
        return [Math.cos(sweepA) * R * 0.99, Math.sin(sweepA) * R * 0.99, 0.17 * R];
      },
      head: (u) => clamp01(ease.out(Math.min(1, u * 2.2))),
      tail: (u) => (u < 0.54 ? 0 : ease.in(clamp01((u - 0.54) / 0.42))),
      width: (u) => sheenW * keys([0, 0], [0.16, 1], [0.72, 0.85], [0.95, 0])(u),
      taper: (s) => Math.sin(s * Math.PI),
      color: ['core', 'accent', 'primary'],
      alpha: flat ? keys([0, 1], [0.88, 1], [0.95, 0]) : keys([0, 0], [0.15, 0.92], [0.76, 0.85], [0.96, 0]),
      glow: soft ? 0.95 : 0.1,
      segments: 18,
    });
  }

  // ---- 6. Fine lens-hood grit and metallic glints puffed loose as the leaves snap shut and open ----
  if (dustCount > 0) {
    // Glint motes catching the warm aperture light as the blades swing inward.
    fx.sprites({
      name: 'dust', at: 0.1, sprite: 'mote', count: Math.max(3, dustCount * 0.6) * k, emit: 0.34,
      life: [0.24, 0.42], from: { shape: 'ring', r: R * 0.88 },
      speed: [0.28 * R, 0.78 * R], gravity: 2.2, drag: 2.6,
      wobble: { amp: calm ? 0.02 : 0.08, freq: 2.4 },
      size: [0.058 * Math.sqrt(R), 0.1 * Math.sqrt(R)],
      sizeOver: pix ? keys([0, 0.45], [0.2, 1], [0.74, 0.7], [1, 0]) : bump(0.32),
      alphaOver: pix ? undefined : fade(0.1, 0.42),
      color: ['core', 'accent', 'primary'], glow: soft ? 0.9 : 0.1,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.72 * R + 0.1 * R,
    });
    // Fine metallic grit puffs shaken off the barrel leaves when they reopen.
    fx.sprites({
      name: 'dust', at: 0.48, sprite: 'spark', count: Math.max(2, dustCount * 0.4) * k, emit: 0.16,
      life: [0.18, 0.34], from: { shape: 'ring', r: R * 0.56 },
      speed: [0.6 * R, 1.3 * R], gravity: 2.8, drag: 3.2,
      size: [0.055 * Math.sqrt(R), 0.09 * Math.sqrt(R)], aspect: [1.8, 3.0],
      sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.75, 0.65], [1, 0]) : fall(0.35),
      alphaOver: pix ? undefined : fall(0.45),
      color: ['secondary', 'primary', 'accent'], glow: soft ? 0.75 : 0,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.68 * R + 0.08 * R,
    });
  }

  // ---- 6. Warm lens aperture light ----
  fx.light({
    name: 'light', dur: DURATION * 0.94, color: 'accent',
    intensity: (u) => (0.35 + 0.85 * shut(u)) * glowAmt * frameEnv(u),
    radius: R * 2.2,
  });

  // ---- Crisp mechanical shutter click sounds & subtle feel ----
  fx.sound('whoosh', { pitch: 1.35, volume: 0.42 });
  fx.sound('pop', { at: 0.32 / Math.sqrt(spd), pitch: 1.5, volume: 0.55 });
  fx.sound('sweep', { at: DURATION * 0.64, pitch: 1.2, volume: 0.38 });
  if (!calm) {
    fx.feel({ at: 0.3 / Math.sqrt(spd), shake: 0.04, zoom: 0.015 });
  }
}

export default defineEffect({
  id: 'screen.shutter-blink-lid-frames',
  title: 'Shutter Blink Lid Frames',
  category: 'screen',
  kind: 'orbit',
  objects: ['blades', 'rim'],
  source: 'shutter-blink-lid-frames/brass-lensbarrel-leaf-close',
  use: 'Curved mechanical shutter leaves swing inward inside a lens barrel to a glowing polygonal pinhole and swing back out, for camera snapshots or blinking lens frames.',
  find: {
    en: ['shutter blink', 'camera shutter', 'lens aperture', 'iris blades', 'leaf shutter', 'brass lens', 'snapshot blink', 'hexagon aperture'],
    zh: ['快门眨眼', '相机快门', '光圈叶片', '镜头快门', '六边形光圈'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.2,
  extentMax: 3.6,
  elemental: true,
  params: {
    bladeCount: { default: 6, min: 4, max: 8, about: 'Number of curved overlapping shutter leaves (6 forms a hexagon); rounded to a whole number.' },
    closeSpeed: { default: 1, min: 0.55, max: 1.8, about: 'How briskly the leaves snap shut and hold before swinging back open; higher snaps faster and holds longer.' },
    rimGlow: { default: 1, min: 0.25, max: 2, about: 'Brightness of the warm light caught along the lens barrel rim and overlapping leaf edges.' },
    radius: { default: 1.45, min: 0.85, max: 2.35, about: 'Outer radius of the lens barrel and shutter blades in effect units.' },
    pinhole: { default: 0.2, min: 0.04, max: 0.44, about: 'Smallest polygonal opening left at peak close, as a share of the barrel radius.' },
    bladeCurve: { default: 0.22, min: 0, max: 0.45, about: 'Curvature of the overlapping shutter leaves: 0 is straight polygon blades, 0.45 strongly curved leaves.' },
    barrelWidth: { default: 1, min: 0.5, max: 2, about: 'Thickness of the machined circular lens barrel ring framing the shutter.' },
    dust: { default: 16, min: 0, max: 36, about: 'Fine lens-hood grit and warm glints puffed loose as the shutter blades swing; 0 for none.' },
  },
  variants: {
    brass: {
      about: 'An antique brass camera lens shutter with burnished gold leaves, deep bronze bevels and a bright amber rim.',
      colors: ['#d8a24a', '#6e471a', '#fff0a8'],
      params: { bladeCount: 6, rimGlow: 1.5, bladeCurve: 0.28 },
    },
    snapshot: {
      about: 'A fast steel camera shutter blink with eight straight leaves snapping nearly shut to a tiny pinhole.',
      colors: ['#9fb4cc', '#3b495c', '#e6f4ff'],
      params: { bladeCount: 8, closeSpeed: 1.7, pinhole: 0.06, bladeCurve: 0.05 },
      speed: 1.3,
    },
    cinema: {
      about: 'A wide theatrical projector shutter with a bold barrel, slow dramatic swing and heavy glowing rim catchlight.',
      params: { radius: 2.1, closeSpeed: 0.65, rimGlow: 1.8, barrelWidth: 1.6, dust: 28 },
      speed: 0.85,
    },
    diamond: {
      about: 'A vintage four-leaf box-camera shutter closing to a sharp glowing square with strongly curved leaves.',
      colors: ['#5ad2ff', '#1b4f8c', '#ffe066'],
      params: { bladeCount: 4, pinhole: 0.26, bladeCurve: 0.38, rimGlow: 1.4 },
    },
    clean: {
      about: 'A silent modern optical iris with fine barrel lines, no loose dust and muted shutter clicks.',
      params: { barrelWidth: 0.6, dust: 0, rimGlow: 0.7 },
      parts: { dust: { off: true } },
      volume: 0.4,
    },
    lidSweep: {
      about: 'Twin white glints sweep over a dark blue iris lid as it closes to a pinprick.',
      colors: ['#37587c', '#0b162e', '#5691ae'],
      speed: 0.78,
      params: { bladeCount: 5, bladeCurve: 0.35, closeSpeed: 0.8, pinhole: 0.05, rimGlow: 1.4, barrelWidth: 1.45, dust: 0 },
      parts: {
        blades: { size: 1.09 },
        sheen: { colors: ['#63ddff', '#acfbff', '#ffffff'], size: 2.2 },
        rim: { off: true },
        aperture: { colors: ['#295273', '#123554', '#6ac8ed'], size: 1.09 },
        light: { off: true },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
