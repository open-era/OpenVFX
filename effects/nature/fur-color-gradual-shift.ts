import { defineEffect, ease } from '../../core/index.ts';
import { furBrush } from '../../shapes/fur-brush.ts';

export default defineEffect({
  id: 'nature.fur-color-gradual-shift',
  title: 'Gradual fur color shift',
  category: 'nature',
  use: 'Center on a furry tail as its coat changes color from the root on the left to the tip on the right.',
  find: {
    en: ['fur color gradual shift', 'fur slowly changing color', 'animal coat color transition', 'fox tail dye', 'pelt color change', 'seasonal fur transformation'],
    zh: ['毛色渐变', '皮毛缓慢变色', '动物换毛', '狐狸尾巴变色', '毛发染色'],
  },
  events: ['pickup.powerup'],
  timing: 'once', duration: 3, extent: 1.85, extentMax: 2.5,
  kind: 'sweep', objects: [],
  params: {
    radius: { default: 1.85, min: 1.15, max: 2.5, about: 'Half-size of the brush in world units.' },
    depth: { default: 0.37, min: 0.24, max: 0.48, about: 'Fullness of the undercoat relative to the brush radius.' },
    bend: { default: 0.16, min: 0.04, max: 0.27, about: 'Amount of curl along the length of the tail.' },
    locks: { default: 11, min: 6, max: 17, about: 'Number of combed locks from the spine to the fringe.' },
    blend: { default: 0.23, min: 0.11, max: 0.39, about: 'Softness of the moving boundary between the old and new coats.' },
    gloss: { default: 0.52, min: 0.18, max: 0.96, about: 'Width of the highlights on individual guard hairs.' },
    shift: { default: 0.61, min: 0.38, max: 0.68, about: 'Fraction of the play spent changing color before the final coat settles.' },
  },
  variants: {
    winter: { about: 'A thick russet tail slowly grows a snowy winter coat.', colors: ['#b5572e', '#dbe8fa', '#ffe2ae', '#ffffff'],
      params: { depth: 0.47, locks: 15, blend: 0.37, shift: 0.67 }, speed: 0.82 },
    sleek: { about: 'A sleek silver brush turns midnight blue in a narrow wave.', colors: ['#a7ccdf', '#392c74', '#549edb', '#e5fbff'],
      params: { depth: 0.25, bend: 0.06, gloss: 0.9, blend: 0.12, shift: 0.45 } },
    autumn: { about: 'Coarse curled locks turn from honey to chestnut with bright copper tips.', colors: ['#ffbe56', '#903321', '#f67934', '#fff0ac'],
      params: { locks: 6, bend: 0.25, gloss: 0.33, depth: 0.42 }, speed: 1.2 },
  },
  build(fx) {
    const { radius, depth, bend, locks, blend, gloss, shift } = fx.p as Record<
      'radius' | 'depth' | 'bend' | 'locks' | 'blend' | 'gloss' | 'shift', number>;
    const seed = fx.rand.next();
    const smooth = (x: number) => ease.smooth(Math.max(0, Math.min(1, x)));
    const r = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => r * smooth(u / 0.11) * smooth((0.98 - u) / 0.16);
    const change = (u: number) => Math.max(0, Math.min(1, (u - 0.11) / shift));
    const front = (u: number) => -blend - 0.15 + (1.2 + 2 * blend) * change(u);
    const curl = (u: number) => bend * (1 + (fx.reduced ? 0 : 0.14) * Math.sin(7 * u + 3 * seed));
    const k = Math.sqrt(fx.intensity);
    const zScale = (u: number) => (size(u) / (r || 1)) * k;
    const soft = fx.look.edge > 0.2;
    const coat = { dur: fx.duration, color: 'primary', color2: 'secondary', color3: 'accent', facing: 'upright' as const } as const;
    const p = { depth, bend: curl, locks, blend, gloss, front, seed };
    // Round the brush out behind the front slice so 45 deg shows a plush 3D tail with zero additive blow-out.
    const bodySlices = [
      { z: -0.36, s: 0.72 },
      { z: -0.315, s: 0.8 },
      { z: -0.27, s: 0.87 },
      { z: -0.225, s: 0.92 },
      { z: -0.18, s: 0.96 },
      { z: -0.135, s: 0.985 },
      { z: -0.09, s: 1 },
      { z: -0.045, s: 1 },
      { z: 0, s: 1 },
    ];
    for (const sl of bodySlices) {
      fx.shape(furBrush, {
        ...coat, name: 'undercoat', glow: 0,
        size: (u) => size(u) * sl.s,
        pos: (u) => [0, 0, sl.z * zScale(u)],
        p: { ...p, layer: 0 },
      });
    }
    const guardSlices = [
      { z: -0.14, s: 0.9 },
      { z: -0.04, s: 0.97 },
      { z: 0.04, s: 1 },
    ];
    for (const sl of guardSlices) {
      fx.shape(furBrush, {
        ...coat, name: 'guardHairs', glow: 0,
        size: (u) => size(u) * sl.s,
        pos: (u) => [0, 0, sl.z * zScale(u)],
        p: { ...p, layer: 1 },
      });
    }
    fx.shape(furBrush, {
      ...coat, name: 'sheen', color3: 'core', glow: 0, alpha: soft ? 0.48 : 1,
      size: (u) => size(u) * 0.96, pos: (u) => [0, 0, 0.065 * zScale(u)],
      p: { ...p, layer: 2 },
    });
    fx.shape(furBrush, {
      ...coat, name: 'sheen', color3: 'core', glow: 0.13,
      size, pos: (u) => [0, 0, 0.095 * zScale(u)],
      p: { ...p, layer: 2 },
    });
    fx.sound('sparkle', { at: fx.duration * (0.11 + shift * 0.48), pitch: 0.82, volume: 0.14 });
    fx.signal('shifted', fx.duration * (0.11 + shift));
  },
});
