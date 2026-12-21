import { defineEffect, ease } from '../../core/index.ts';
import { floorBorder } from '../../shapes/floor-border.ts';

export default defineEffect({
  id: 'light.floor-border-brightening',
  title: 'Glowing floor border brightening', category: 'light', kind: 'rim', objects: [],
  use: 'Play at the centre of a checkpoint or platform as the light around its entire perimeter powers up.',
  find: {
    en: ['glowing floor border brightening', 'platform edge lighting up', 'illuminated floor perimeter', 'floor outline powering up'],
    zh: ['地板边框逐渐变亮', '平台边缘亮起', '地面周边灯带', '发光地面轮廓'],
  },
  events: ['checkpoint'], elemental: true, timing: 'once', duration: 1.6,
  extent: 3.2, extentMax: 4.55,
  params: {
    span: { default: 2.1, min: 1.45, max: 2.8, about: 'Half the width of the floor at its centre.' },
    depth: { default: 1.08, min: 0.7, max: 1.6, about: 'Distance from the centre to the far edge.' },
    perspective: { default: 0.18, min: 0, max: 0.26, about: 'How much wider the near edge appears; 0 for a top-down view.' },
    corner: { default: 0.18, min: 0.06, max: 0.46, about: 'Radius of the bends between adjoining strips.' },
    width: { default: 0.16, min: 0.095, max: 0.24, about: 'Width of the luminous strip at full power.' },
    spill: { default: 0.46, min: 0.2, max: 0.68, about: 'Reach of reflected light on the floor.' },
    rise: { default: 0.56, min: 0.31, max: 0.69, about: 'Fraction of the play spent building to full brightness.' },
    sheen: { default: 0.8, min: 0.15, max: 1, about: 'Strength of the travelling highlights on the edge.' },
  },
  variants: {
    landingStrip: { about: 'A wide amber border lights a shallow landing pad.', colors: ['#ff951c', '#d94416', '#ffe865'],
      params: { span: 2.8, depth: 0.78, width: 0.2, corner: 0.09, rise: 0.35 } },
    overhead: { about: 'A thin mint outline marks a square from directly above.', colors: ['#35efad', '#1387a3', '#cdff79'],
      params: { span: 1.5, depth: 1.5, perspective: 0, width: 0.11, spill: 0.25 } },
    softStart: { about: 'A wide violet glow builds slowly around rounded corners.', speed: 0.76, colors: ['#b881ff', '#623ee8', '#ff9ed5'],
      params: { corner: 0.46, rise: 0.68, width: 0.22, spill: 0.66, sheen: 0.24 } },
    blackoutSign: { about: 'A cold white-blue border stays lit around a flat board that goes completely dark inside.', colors: ['#6fd6ff', '#2b6bff', '#ffffff'],
      params: { span: 2.0, depth: 1.35, perspective: 0.1, corner: 0.08, width: 0.17, spill: 0.2, rise: 0.31, sheen: 0.5 },
      parts: { reflection: { off: true } } },
  },
  build(fx) {
    const { span, depth, perspective, corner, width, spill, rise, sheen } = fx.p as Record<
      'span' | 'depth' | 'perspective' | 'corner' | 'width' | 'spill' | 'rise' | 'sheen', number>;
    const flat = fx.look.solid > 0;
    const seed = fx.rand.next();
    const box = Math.max(span * (1 + perspective), depth) + spill + width * 1.3;
    const ground = { space: 'ground' as const, size: box * Math.sqrt(fx.intensity), dur: fx.duration };
    const charge = (u: number) => ease.smooth(Math.min(1, u / rise));
    const off = (u: number) => ease.smooth(Math.max(0, Math.min(1, (0.96 - u) / 0.26)));
    const rail = (u: number) => width / box * ((flat ? 0.65 : 0.36) + (flat ? 0.45 : 0.64) * charge(u)) * off(u);
    const border = {
      span: span / box, depth: depth / box, perspective, corner: corner / box,
      phase: (u: number) => seed + (fx.reduced ? 0 : 0.74 * charge(u)),
      highlights: (u: number) => sheen * (0.32 + 0.68 * charge(u)), power: charge,
    };
    // Light pools on the paving just inside the strip, leaving the playing area clear.
    fx.shape(floorBorder, { ...ground, name: 'reflection', color: 'secondary', color2: 'primary', color3: 'accent',
      glow: 0.66, alpha: u => off(u) * (flat ? 1 : 0.14 + 0.62 * charge(u)),
      p: { ...border, width: u => rail(u) * (1.25 + spill), inset: u => 0.34 * rail(u),
        spill: u => spill / box * (0.28 + 0.72 * charge(u)) * off(u) } });
    fx.shape(floorBorder, { ...ground, name: 'border', color: flat ? 'secondary' : 'primary', color2: flat ? 'primary' : 'accent', color3: 'core',
      glow: 0.42, alpha: u => off(u) * (flat ? 1 : 0.36 + 0.64 * charge(u)),
      p: { ...border, width: rail } });
    // The hot line arrives after the coloured casing has begun to brighten.
    fx.shape(floorBorder, { ...ground, name: 'filament', color: 'accent', color2: 'core', color3: 'core',
      glow: 0.94, alpha: u => off(u) ** 2 * charge(u) ** 2,
      p: { ...border, width: u => rail(u) * (flat ? 0.62 : 0.39) * charge(u), inset: u => -0.08 * rail(u) } });
    fx.sound('sweep', { pitch: 0.88, volume: 0.48 });
  },
});
