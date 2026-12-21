import { defineEffect } from '../../core/index.ts';
import { boneKnit } from '../../shapes/bone-knit.ts';

const duration = 2.2;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));

export default defineEffect({
  id: 'heal.bone-knit',
  title: 'Tissue filling a hairline bone crack',
  category: 'heal',
  use: 'Play at a fracture as new tissue bridges the split and hardens to a fine seam.',
  find: {
    en: ['tissue filling hairline bone crack', 'bone knit', 'fracture healing', 'soft callus formation', 'bone regeneration'],
    zh: ['组织填充骨裂', '骨折愈合', '骨痂形成', '骨骼再生'],
  },
  events: ['pickup.health'],
  timing: 'once', duration, extent: 1.72, extentMax: 2.2,
  kind: 'growth', objects: ['bone'],
  params: {
    length: { default: 1.6, min: 1.1, max: 2.05, about: 'Half length of the bone and its repair field.' },
    shaft: { default: 0.18, min: 0.14, max: 0.235, about: 'Thickness of the shaft relative to its length.' },
    gap: { default: 0.025, min: 0.015, max: 0.038, about: 'Width of the open fissure and the replacement tissue.' },
    bend: { default: 0.039, min: 0.017, max: 0.065, about: 'Depth of the teeth along the fracture.' },
    cells: { default: 11, min: 6, max: 18, about: 'Number of paired tissue buds along the break.' },
    swell: { default: 1, min: 0.5, max: 1.6, about: 'Height of the new callus before it settles.' },
    travel: { default: 1, min: 0.58, max: 1.22, about: 'Seconds for the repair to travel from end to end.' },
    count: { default: 7, min: 3, max: 13, about: 'Number of loose motes released at each closing section.' },
  },
  variants: {
    marrow: { about: 'A slower coral callus swells over a deep break in warm ivory bone.',
      colors: ['#eaae83', '#784653', '#f05062', '#fff4d9'], params: { swell: 1.5, cells: 7, gap: 0.036, travel: 1.21 } },
    quickSet: { about: 'A short fine crack seals rapidly with very little debris.',
      params: { travel: 0.59, bend: 0.02, count: 3, length: 1.2, gap: 0.017 }, speed: 1.25 },
    graft: { about: 'A dense row of bright cells binds a thick irregular shaft.',
      colors: ['#64cbbb', '#203467', '#82fa65', '#e1fff8'], params: { shaft: 0.225, bend: 0.063, cells: 17, count: 12 } },
  },
  build(fx) {
    const { length, shaft, gap, bend, cells, swell, travel, count } = fx.p as Record<
      'length' | 'shaft' | 'gap' | 'bend' | 'cells' | 'swell' | 'travel' | 'count', number>;
    const phase = fx.rand.range(0, 1);
    const rot = fx.rand.range(0.39, 0.57);
    const r = length * Math.sqrt(fx.intensity);
    const mote = r / Math.sqrt(fx.look.chunk);
    const start = 0.32;
    const size = (u: number) => r * (0.8 + 0.2 * smooth(u / 0.1)) * smooth((0.975 - u) / 0.17);
    const front = (u: number) => (u * duration - start) / travel;
    const p = { phase, shaft, gap, bend, cells: Math.round(cells), swell, front };
    const surface = { rot, size, dur: duration, glow: 0 };
    fx.shape(boneKnit, { ...surface, name: 'bone', color: 'primary', color2: 'accent', color3: 'secondary', p: { ...p, layer: 0 } });
    fx.shape(boneKnit, { ...surface, name: 'fracture', color: 'secondary', color2: 'ink', p: { ...p, layer: 1 } });
    fx.shape(boneKnit, { ...surface, name: 'tissue', color: 'secondary', color2: 'accent', color3: 'core', p: { ...p, layer: 2 } });

    // Place the releases along the curved face of the shaft, not on its centre plane.
    for (let i = 0; i < 7; i++) {
      const t = (i + 0.5) / 7;
      const x = (t - 0.5) * 0.92;
      const tooth = t * 4 + phase + 0.17 * Math.sin(t * 12 + phase * 6);
      const zig = (4 * Math.abs(tooth - Math.floor(tooth) - 0.5) - 1) * (0.83 + 0.24 * Math.cos(t * 17));
      const y = (t - 0.5) * 0.364 + bend * zig;
      const h = y * shaft / 0.18;
      const z = Math.sqrt(Math.max(0, shaft * shaft - h * h));
      fx.field({ name: 'motes', at: start + travel * t, count: count * fx.intensity, emit: 0.09,
        from3d: { shape: 'sphere', r: r * gap, at: [r * (x * Math.cos(rot) - h * Math.sin(rot)),
          r * (x * Math.sin(rot) + h * Math.cos(rot)), r * z] },
        sprite: 'mote', life: [0.23, 0.45], speed: [0.44 * r, 1.28 * r], drag: 2.4, dragZ: 1.8,
        size: [0.024 * mote, 0.048 * mote], sizeOver: u => (1 - u * u) * smooth(u * 7),
        color: ['core', 'accent', 'primary'], glow: 0.55 });
    }
    fx.sound('rise', { at: start, volume: 0.36, pitch: 1.12 });
    fx.sound('pop', { at: start + travel, volume: 0.22, pitch: 1.42 });
  },
});
