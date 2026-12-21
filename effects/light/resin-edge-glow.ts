import { defineEffect, keys, TAU } from '../../core/index.ts';
import { resinCast } from '../../shapes/resin-cast.ts';

export default defineEffect({
  id: 'light.resin-edge-glow',
  title: 'Glowing translucent resin edge',
  category: 'light',
  use: 'Centre on a cast resin token to catch light in its bevel while it is selected.',
  find: {
    en: ['translucent resin edge glowing', 'edge lit epoxy casting', 'clear resin rim light', 'glowing acrylic bevel', 'polished resin with trapped bubbles'],
    zh: ['半透明树脂边缘发光', '环氧树脂透光', '亚克力边缘光', '树脂气泡高光'],
  },
  events: ['objective'],
  timing: 'sustained', duration: 3, release: 0.48,
  extent: 1.65, extentMax: 2.15,
  elemental: true, kind: 'glow', objects: ['resin', 'inclusions'],
  params: {
    radius: { default: 1.55, min: 1.05, max: 2.05, about: 'Half size of the mould including the halo.' },
    depth: { default: 0.17, min: 0.06, max: 0.28, about: 'Thickness of the pour relative to the mould.' },
    bevel: { default: 0.055, min: 0.028, max: 0.092, about: 'Width of the polished light-catching lip.' },
    tint: { default: 0.33, min: 0.13, max: 0.63, about: 'Pigment suspended in the clear face.' },
    bubbles: { default: 6, min: 2, max: 8, about: 'Number of air pockets trapped at different depths.' },
    sweep: { default: 1.85, min: 0.6, max: 3.05, about: 'Angular excursion of the moving reflection in radians.' },
    radiance: { default: 1.1, min: 0.68, max: 1.6, about: 'Light carried around the cut edge.' },
    flecks: { default: 12, min: 4, max: 26, about: 'Loose specks of light shed per second.' },
  },
  variants: {
    honey: { about: 'Thick amber with a broad honey-coloured rim and many air pockets.', colors: ['#ffb327', '#a33f09', '#ffed82'], params: { depth: 0.28, bevel: 0.083, bubbles: 8, tint: 0.47 } },
    seaGlass: { about: 'A thin sea-green casting with a narrow, quiet reflection.', colors: ['#1ad7bd', '#08678b', '#bcffde'], params: { depth: 0.08, bevel: 0.032, tint: 0.2, sweep: 0.7, flecks: 5 } },
    violetChip: { about: 'A small violet charm with bright flecks and a sweeping lilac glint.', colors: ['#b562ff', '#4a2799', '#ffc3fa'], params: { radius: 1.1, sweep: 2.95, radiance: 1.5, flecks: 22 } },
  },
  build(fx) {
    const { radius, depth, bevel, tint, bubbles, sweep, radiance, flecks } = fx.p as Record<'radius' | 'depth' | 'bevel' | 'tint' | 'bubbles' | 'sweep' | 'radiance' | 'flecks', number>;
    const phase = fx.rand.range(0, TAU);
    const size = radius * Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.18, 0.94], [0.65, 0.08], [0.76, 0]) };
    const lamp = (u: number) => 1.4 + sweep * (fx.reduced ? 0.12 : 1) * Math.sin(TAU*u + phase);
    const p = { phase, depth, bevel, tint, bubbles, lamp, radiance };
    fx.shape(resinCast, { name: 'resin', size, close, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.04, p: { ...p, layer: 0 } });
    fx.shape(resinCast, { name: 'rim', size, close, color: 'accent', color2: 'primary', color3: 'core', glow: 0.78, p: { ...p, layer: 1 } });
    fx.shape(resinCast, { name: 'inclusions', size, close, color: 'core', color2: 'accent', glow: 0.36, p: { ...p, layer: 2 } });
    for (const side of [-1, 1]) {
      const angle = phase * 0.5 + (side < 0 ? Math.PI : 0);
      const x = Math.cos(angle) * 0.56 * size;
      const y = Math.sin(angle) * 0.45 * size;
      fx.field({
        name: 'flecks', sprite: 'mote', rate: flecks * fx.intensity * 0.5, life: [0.3, 0.5],
        from: { shape: 'disc', at: [x, y], r: size*0.1 },
        from3d: { shape: 'sphere', at: [x, y, side*size*depth*0.35], r: size*0.1 },
        speed: [0.16*size, 0.48*size], drag: 1.2, dragZ: 0.55,
        size: [0.022*size, 0.045*size], sizeOver: keys([0, 0], [0.36, 1], [1, 0]),
        color: ['primary', 'core', 'accent'], glow: 0.86, close: { size: keys([0, 1], [0.32, 0]) },
      });
    }
    fx.sound('sparkle', { volume: 0.22, pitch: 1.1 });
  },
});
