import { defineEffect } from '../../core/index.ts';
import { pedestalLathe, pedestalProfile } from '../../shapes/pedestal-silhouette.ts';

/** Point around a horizontal regular octagon in view space (right, height, depth), flat faces aligned with +-x and +-z. */
function octagonXZ(s: number, rFlat: number, y: number): [number, number, number] {
  const seg = Math.min(7, Math.floor(s * 8));
  const t = s * 8 - seg;
  const rc = rFlat / Math.cos(Math.PI / 8);
  const a0 = Math.PI / 8 + (seg * Math.PI) / 4;
  const a1 = a0 + Math.PI / 4;
  // Tiny vertical term keeps the 2D projected ribbon tangent well-defined on the x = const side faces.
  return [
    rc * (Math.cos(a0) + (Math.cos(a1) - Math.cos(a0)) * t),
    y + 0.008 * Math.sin(s * Math.PI * 2),
    rc * (Math.sin(a0) + (Math.sin(a1) - Math.sin(a0)) * t),
  ];
}

export default defineEffect({
  id: 'light.pedestal-silhouette',
  title: 'Faint glowing pedestal silhouette',
  category: 'light',
  use: 'Place at the centre of an empty relic stand to mark where a missing treasure belongs.',
  find: {
    en: ['faint glowing pedestal silhouette', 'ghostly plinth outline', 'empty relic stand', 'dim altar rim light', 'luminous stone podium'],
    zh: ['微光底座剪影', '幽光石台轮廓', '空置圣物台', '发光祭坛边缘'],
  },
  events: ['checkpoint'],
  timing: 'sustained', duration: 3, release: 0.56,
  extent: 1.52, extentMax: 1.95, center: [0, 1.08],
  kind: 'glow', objects: ['stone'], elemental: true,
  params: {
    radius: { default: 1.08, min: 0.76, max: 1.42, about: 'Half the width of the bottom step.' },
    height: { default: 2.16, min: 1.32, max: 2.68, about: 'Height from the lowest step to the back of the crown.' },
    waist: { default: 0.51, min: 0.38, max: 0.66, about: 'Width of the recessed shaft relative to the base.' },
    bevel: { default: 0.044, min: 0.024, max: 0.075, about: 'Thickness of the light tracing the bevels.' },
    falloff: { default: 0.27, min: 0.12, max: 0.42, about: 'Reach of the soft light around the silhouette.' },
    grooves: { default: 5, min: 3, max: 7, about: 'Number of light-catching cuts in the front of the stone.' },
    pulseRate: { default: 1, min: 1, max: 3, about: 'Breaths of light in one three-second cycle.' },
  },
  variants: {
    shrine: { about: 'A tall narrow votive stand edged in warm gold.', colors: ['#ffbf50', '#70353f', '#fff1ac'], params: { height: 2.64, waist: 0.41, radius: 0.86, grooves: 3 } },
    dais: { about: 'A broad low platform with a cool turquoise rim.', colors: ['#4bffd0', '#264a85', '#96efff'], params: { height: 1.36, radius: 1.39, waist: 0.65, grooves: 7 } },
    phantom: { about: 'A hollow violet trace marks a stand that has vanished.', parts: { stone: { off: true } }, colors: ['#c194ff', '#6c5aff', '#ff9ad7'], params: { falloff: 0.4, bevel: 0.062, pulseRate: 2 } },
  },
  build(fx) {
    const { radius, height, waist, bevel, falloff, grooves, pulseRate } = fx.p as Record<
      'radius' | 'height' | 'waist' | 'bevel' | 'falloff' | 'grooves' | 'pulseRate', number>;
    const box = Math.max(radius, height * 1.116 / 2.09) + falloff + 0.06;
    const phase = fx.rand.range(0, Math.PI * 2);
    const rate = Math.round(pulseRate) * Math.PI * 2;
    const profile = {
      span: radius / box, rise: height / (2.09 * box), waist, bevel: bevel / box,
      spread: falloff / box, grooves: Math.round(grooves),
    };
    const k = Math.sqrt(fx.intensity);
    const size = box * k;
    const h = height * k;
    const r = radius * k;
    const midY = 0.49 * h;
    const waistFaceZ = waist * r * 0.90 + 0.03 * k;
    const flat = fx.look.solid > 0;
    const close = flat
      ? { size: (u: number) => Math.pow(Math.max(0, 1 - u / 0.85), 2) }
      : { alpha: (u: number) => Math.pow(Math.max(0, 1 - u / 0.85), 2) };
    const ribbonClose = flat
      ? { size: (u: number) => Math.pow(Math.max(0, 1 - u / 0.85), 2), alpha: (u: number) => u >= 0.84 ? 0 : 1 }
      : close;
    const beat = (u: number) => 0.5 + 0.5 * Math.sin(rate * u + phase);

    // Upright outer silhouette aura.
    fx.shape(pedestalProfile, {
      name: 'aura', dur: 3, size, close, facing: 'upright', pos: [0, midY, 0],
      color: 'secondary', color2: 'primary', glow: 0.64,
      p: { ...profile, pass: 0, beat },
    });
    // Full-height 2D stone silhouette and outer rim bevel drawn behind the 3D lathe so they never slice across its front.
    fx.shape(pedestalProfile, {
      name: 'stone', dur: 3, size, close, facing: 'upright', pos: [0, midY, 0],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { ...profile, pass: 1 },
    });
    fx.shape(pedestalProfile, {
      name: 'rim', dur: 3, size, close, facing: 'upright', pos: [0, midY, 0],
      color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.48,
      p: { ...profile, pass: 2, beat },
    });
    // Solid 3D octagonal stone pedestal standing on the floor plane (0..height).
    fx.mesh({
      name: 'stone',
      geometry: pedestalLathe(radius / height, waist),
      dur: 3,
      size: h,
      rot: Math.PI / 8,
      variation: 0,
      close,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      rim: 0.72,
      emissive: 0.06,
      fallback: 'none',
    });
    // 3D glowing octagonal bands around base, step, crown and top table (flatten to horizontal edge lines in 2D).
    const bands: [number, number][] = [
      [0.935 * r, 0.025 * h],
      [0.935 * r, 0.11 * h],
      [0.895 * r, 0.81 * h],
      [0.89 * r, 0.962 * h],
    ];
    for (const [rBand, yBand] of bands) {
      fx.ribbon({
        name: 'rim', dur: 3, segments: 24, close: ribbonClose,
        width: u => bevel * (1.15 + 0.5 * beat(u)) * k,
        taper: () => 1,
        color: ['primary', 'accent', 'primary'],
        alpha: u => flat ? 1 : 0.72 + 0.25 * beat(u),
        glow: 0.72,
        path: (s) => octagonXZ(s, rBand, yBand),
      });
    }
    // Glowing diamond and flutes placed on the front flat octagonal waist face.
    fx.shape(pedestalProfile, {
      name: 'inlay', dur: 3, size, close, facing: 'upright', pos: [0, midY, waistFaceZ],
      color: 'primary', color2: 'accent', glow: 0.42,
      p: { ...profile, pass: 3, beat: u => beat(u - 0.1) },
    });
    fx.sound('sparkle', { volume: 0.18 });
  },
});
