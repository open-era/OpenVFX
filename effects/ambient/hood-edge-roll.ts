import { defineEffect } from '../../core/index.ts';
import { hoodTurn } from '../../shapes/ambient-hood-edge-roll.ts';

export default defineEffect({
  id: 'ambient.hood-edge-roll', title: 'Hood edge rolls outward', category: 'ambient',
  use: 'Center on a raised hood as its curved face opening turns back to show the lining.',
  find: {
    en: ['hood edge rolls outward', 'hood rim curls back', 'cloak hood lining turns out', 'rolled hood trim'],
    zh: ['兜帽边缘向外翻卷', '帽沿外翻', '斗篷兜帽露出内衬'],
  },
  timing: 'once', duration: 1.5, extent: 1.32, extentMax: 1.68,
  kind: 'peel', objects: ['hood', 'ties'], events: ['pickup.item'],
  params: {
    radius: { default: 1.28, min: 0.85, max: 1.65, about: 'Half size of the draped hood in scene units.' },
    opening: { default: 0.35, min: 0.28, max: 0.41, about: 'Width of the face opening before the cloth turns.' },
    travel: { default: 0.16, min: 0.09, max: 0.21, about: 'How far the rim rolls out over the crown.' },
    fullness: { default: 0.105, min: 0.065, max: 0.14, about: 'Thickness of the rolled cloth at the brow.' },
    rollTime: { default: 0.36, min: 0.22, max: 0.47, about: 'Fraction of the play spent turning each section of the rim.' },
    stitches: { default: 24, min: 12, max: 38, about: 'Number of running stitches around the curved binding.' },
  },
  variants: {
    winter: { about: 'A deep padded fold turns slowly on a large winter hood.', params: { radius: 1.5, fullness: 0.14, opening: 0.29, rollTime: 0.46 }, colors: ['#7794bc', '#293451', '#f6dda8'] },
    rainCape: { about: 'A narrow bright binding flips back quickly on a rain cape.', params: { travel: 0.2, fullness: 0.07, rollTime: 0.23, stitches: 34 }, colors: ['#ffc24f', '#974229', '#fff4a5'] },
    monk: { about: 'A small unfastened cowl with a broad opening and coarse stitching.', params: { radius: 0.96, opening: 0.4, stitches: 13 }, parts: { ties: { off: true } }, colors: ['#a5654f', '#482b40', '#d29863'] },
  },
  build(fx) {
    const { radius, opening, travel, fullness, rollTime, stitches } = fx.p as Record<
      'radius' | 'opening' | 'travel' | 'fullness' | 'rollTime' | 'stitches', number>;
    const lean = fx.rand.range(-0.085, 0.085);
    const phase = fx.rand.angle();
    const calm = fx.reduced;
    const scale = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => {
      const end = Math.min(1, Math.max(0, (u - 0.72) / 0.25));
      return scale * (1 - end * end * (3 - 2 * end));
    };
    const roll = (u: number) => {
      const t = Math.min(1, Math.max(0, (u - 0.075) / rollTime));
      const r = t * t * (3 - 2 * t);
      return calm ? 0.46 + 0.39 * t : r;
    };
    const pose = { size, dur: fx.duration, glow: 0, facing: 'upright' as const };
    const p = { opening, travel, fullness, stitches: Math.round(stitches), lean, phase,
      turn: (u: number) => (u - 0.075) / rollTime, calm: calm ? 1 : 0 };
    // Separate the cowl cavity, rolled lining cuff, stitched binding, and hanging drawstrings in z.
    fx.shape(hoodTurn, { ...pose, name: 'hood', pos: (u) => [0, 0, -0.08 * size(u)], color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, layer: 0 } });
    fx.shape(hoodTurn, { ...pose, name: 'turnback', pos: (u) => [0, 0, 0.055 * roll(u) * size(u)], color: 'accent', color2: 'secondary', color3: 'primary', p: { ...p, layer: 1 } });
    fx.shape(hoodTurn, { ...pose, name: 'binding', pos: (u) => [0, 0, (0.012 + 0.058 * roll(u)) * size(u)], color: 'primary', color2: 'accent', color3: 'core', p: { ...p, layer: 2 } });
    fx.shape(hoodTurn, { ...pose, name: 'ties', pos: (u) => [0, 0, (0.02 + 0.065 * roll(u)) * size(u)], color: 'accent', color2: 'secondary', color3: 'core', p: { ...p, layer: 3 } });
    fx.sound('hit', { at: fx.duration * (0.075 + rollTime * 0.87), volume: 0.075, pitch: 1.45 });
  },
});
