import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { leafCrest, leafSprig } from '../../shapes/upward-leaf-wipe.ts';

type Control = 'radius' | 'pairs' | 'span' | 'fullness' | 'bend' | 'travel' | 'band' | 'arch' | 'glint';

export default defineEffect({
  id: 'nature.upward-leaf-wipe', category: 'nature', title: 'Leaves change color from bottom to top',
  use: 'Center on a plant when a change of season sweeps from its lowest leaves to its crown.',
  find: {
    en: ['leaves change colors upward wipe', 'foliage turning from bottom to top', 'autumn color sweep up a branch', 'rising leaf color wave', 'green leaves turning red'],
    zh: ['树叶自下而上变色', '向上擦拭换色', '秋色扫过枝叶', '绿叶逐片变红', '枝头换季'],
  },
  events: ['spawn'], timing: 'once', duration: 2.4, extent: 1.95, extentMax: 2.55,
  kind: 'sweep', objects: ['leaves'],
  params: {
    radius: { default: 1.95, min: 1.28, max: 2.55, about: 'Half-size of the sprig and its color wave in units.' },
    pairs: { default: 3, min: 2, max: 4, about: 'Pairs of side leaves below the single top leaf.' },
    span: { default: 0.78, min: 0.56, max: 0.83, about: 'Reach of the broadest leaves in sprig radii.' },
    fullness: { default: 1, min: 0.62, max: 1.12, about: 'Blade width relative to the spacing of the pairs.' },
    bend: { default: 0.067, min: 0.012, max: 0.1, about: 'Sideways curve of the main stem in sprig radii.' },
    travel: { default: 1.39, min: 0.84, max: 1.58, about: 'Seconds for the color front to sweep the sprig.' },
    band: { default: 0.23, min: 0.08, max: 0.43, about: 'Depth of the intermediate color behind the front in sprig radii.' },
    arch: { default: 0.16, min: -0.23, max: 0.32, about: 'Curvature of the wipe, positive when the center leads.' },
    glint: { default: 0.068, min: 0.034, max: 0.099, about: 'Size of the little reflections riding the color boundary.' },
  },
  variants: {
    frost: { about: 'A slow silver frost climbs a narrow spray of blue leaves.', colors: ['#105791', '#9edeef', '#e1fbff'],
      params: { pairs: 4, span: 0.57, fullness: 0.7, travel: 1.57, glint: 0.093 }, speed: 0.83 },
    spring: { about: 'A quick green flush revives a small twig with broad dry leaves.', colors: ['#975626', '#58bb38', '#e4ed71'],
      params: { pairs: 2, fullness: 1.1, radius: 1.45, arch: -0.22, travel: 0.9 }, speed: 1.16 },
    goldenHour: { about: 'A wide amber band turns a spreading branch gold without the glinting line.',
      colors: ['#25694f', '#eb9424', '#ffdc56'], params: { span: 0.83, band: 0.42, arch: 0.31, bend: 0.023 }, parts: { crest: { off: true } } },
  },
  build(fx) {
    const { radius, pairs, span, fullness, bend, travel, band, arch, glint } = fx.p as Record<Control, number>;
    const phase = fx.rand.angle();
    const dur = fx.duration;
    const R = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => R * ease.outCubic(clamp01(u / 0.14)) * ease.smooth(clamp01((0.96 - u) / 0.17));
    const progress = (u: number) => clamp01((dur * u - 0.32) / travel);
    const front = (u: number) => -1.01 + (2.02 + band) * progress(u);
    const p = { pairs: Math.round(pairs), span, fullness, bend, phase, front, band, arch };
    const leaf = fx.recoloured('leaves');
    const dye = fx.recoloured('pigment');
    // Identical dark slices behind the sprig give the leaves body in depth; they sit exactly behind the front leaf
    // outline, so 2D shows nothing of them. The pigment coat and the glints ride in front of the leaf surface.
    for (const z of [-0.22, -0.11]) {
      fx.shape(leafSprig, { name: 'leaves', dur, size, pos: [0, 0, z * radius], facing: 'upright',
        p, color: 'dark', color2: 'dark', color3: 'dark', glow: 0 });
    }
    fx.shape(leafSprig, { name: 'leaves', dur, size, pos: [0, 0, 0], facing: 'upright', p, color: leaf ? 'primary' : 'good',
      color2: leaf ? 'accent' : 'gold', color3: 'core', glow: 0 });
    fx.shape(leafSprig, { name: 'pigment', dur, size, pos: [0, 0, 0.04 * radius], facing: 'upright', p: { ...p, coat: 1 }, color: dye ? 'secondary' : 'bad',
      color2: dye ? 'accent' : 'gold', color3: 'core', glow: 0 });
    fx.shape(leafCrest, { name: 'crest', dur, size, pos: [0, 0, 0.1 * radius], facing: 'upright', p: { front, span, arch, phase, glint: fx.reduced ? glint * 0.55 : glint },
      color: fx.recoloured('crest') ? 'accent' : 'gold', color2: 'core', glow: fx.reduced ? 0 : 0.28,
      alpha: u => fx.look.solid > 0 ? 1 : ease.smooth(clamp01((front(u) + 0.96) / 0.24)) * ease.smooth(clamp01((0.95 - front(u)) / 0.21)) });
    fx.sound('sweep', { at: 0.32 + travel * 0.16, volume: 0.17, pitch: 1.05 });
  },
});
