import { defineEffect, ease } from '../../core/index.ts';
import { buildBossSolid, buildPetalSolid, woodPetal } from '../../shapes/carved-wood-petals.ts';

export default defineEffect({
  id: 'light.carved-wood-petals',
  title: 'Carved wooden petals catching light',
  category: 'light',
  use: 'Center on a wooden flower ornament when a door unlocks or a sunbeam finds its carved edges.',
  find: {
    en: ['carved wooden petals catching light', 'sunlight across a wood carving', 'wood grain flower gleam', 'polished timber rosette', 'beveled petal highlights'],
    zh: ['木雕花瓣反光', '阳光掠过木雕', '木纹花饰', '雕花边缘高光'],
  },
  events: ['checkpoint', 'ui.confirm'],
  kind: 'sweep',
  objects: ['petals', 'boss'],
  timing: 'once', duration: 2.4, extent: 1.95, extentMax: 2.65,
  params: {
    radius: { default: 1.85, min: 1.1, max: 2.55, about: 'Radius of the carving in world units.' },
    count: { default: 8, min: 5, max: 12, about: 'Number of petals cut around the central button.' },
    fullness: { default: 0.88, min: 0.55, max: 0.98, about: 'Petal breadth as a share of its wedge.' },
    grain: { default: 7, min: 3, max: 13, about: 'Spacing of the growth rings, in bands per radius.' },
    bevel: { default: 0.25, min: 0.12, max: 0.46, about: 'Share of each petal cut away along its flanks.' },
    beam: { default: 0.32, min: 0.16, max: 0.58, about: 'Half width of the passing sunbeam in flower radii.' },
    travel: { default: 0.62, min: 0.4, max: 0.78, about: 'Fraction of the play taken by the light crossing the wood.' },
    button: { default: 0.19, min: 0.13, max: 0.29, about: 'Radius of the turned center relative to the flower.' },
  },
  variants: {
    cherry: { about: 'A five-petal cherrywood carving for a small latch.', colors: ['#dd8452', '#6c2419', '#ffcd83'], params: { count: 5, radius: 1.45, fullness: 0.97, grain: 4 } },
    sunwheel: { about: 'A many-rayed wheel with deep cuts and a brisk narrow glint.', params: { count: 12, fullness: 0.67, beam: 0.18, travel: 0.42, bevel: 0.39 } },
    whiteOak: { about: 'Soft light lingers on a broad pale oak ornament.', colors: ['#f3c888', '#96633e', '#fff3ca'], params: { radius: 2.35, button: 0.27, grain: 10, beam: 0.52, travel: 0.77 }, speed: 0.8 },
  },
  build(fx) {
    const { radius, count, fullness, grain, bevel, beam, travel, button } = fx.p as Record<
      'radius' | 'count' | 'fullness' | 'grain' | 'bevel' | 'beam' | 'travel' | 'button', number>;
    const cut = fx.rand.range(-0.3, 0.3);
    const slope = fx.rand.range(0.22, 0.56);
    const base = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => base * ease.outCubic(Math.min(1, u / 0.16)) * ease.smooth(Math.min(1, (1 - u) / 0.23));
    const pass = (u: number) => fx.reduced ? 0.12 : Math.max(-1, Math.min(1, (u - 0.48) * 2 / travel)) * (1.06 + beam);
    const p = { count: Math.round(count), fullness, grain, bevel, beam, button, cut, slope, pass,
      strength: (u: number) => fx.reduced ? 0.38 + 0.3 * Math.sin(Math.PI * u) : 1 };
    const common = { size, dur: 2.4, facing: 'upright' as const };
    const wood = fx.recoloured('petals') ? 'primary' : 'gold';
    const bossColor = fx.recoloured('boss') ? 'primary' : 'gold';
    fx.mesh({
      name: 'petals', dur: 2.4, size, rot: 0, variation: 0,
      geometry: buildPetalSolid(count, fullness, cut, button),
      color: wood, color2: 'secondary', color3: 'accent', rim: 0.35, emissive: 0.04, fallback: 'none',
    });
    fx.shape(woodPetal, { ...common, name: 'petals', pos: (u) => [0, 0, 0.078 * size(u)], color: wood,
      color2: 'secondary', color3: 'accent', glow: 0, p: { ...p, layer: 0, stained: fx.recoloured('petals') ? 1 : 0 } });
    fx.mesh({
      name: 'boss', dur: 2.4, size, pos: [0, -0.055 * base, 0], rot: 0, variation: 0,
      geometry: buildBossSolid(button),
      color: bossColor, color2: 'secondary', color3: 'accent', rim: 0.4, emissive: 0.05, fallback: 'none',
    });
    fx.shape(woodPetal, { ...common, name: 'boss', pos: (u) => [0, 0, 0.125 * size(u)], color: bossColor,
      color2: 'secondary', color3: 'accent', glow: 0, p: { ...p, layer: 1 } });
    fx.shape(woodPetal, { ...common, name: 'sunlight', pos: (u) => [0, 0, 0.09 * size(u)], color: fx.recoloured('sunlight') ? 'secondary' : 'gold',
      color2: 'primary', color3: 'core', glow: 0.45, p: { ...p, layer: 2 } });
    fx.shape(woodPetal, { ...common, name: 'glints', pos: (u) => [0, 0, 0.1 * size(u)], color: fx.recoloured('glints') ? 'accent' : 'light', color2: 'core', color3: 'primary',
      glow: 0.85, p: { ...p, layer: 3 } });
    fx.sound('sparkle', { at: 2.4 * (0.48 - travel * 0.26), pitch: 0.8, volume: 0.28 });
  },
});
