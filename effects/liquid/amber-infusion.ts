import { defineEffect } from '../../core/index.ts';
import { infusionJar } from '../../shapes/amber-infusion.ts';

function smooth(a: number, b: number, t: number) {
  const v = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'liquid.amber-infusion',
  title: 'Jar liquid darkening to amber',
  category: 'liquid',
  use: 'Centre on a brewing slot to show a pale infusion turning deep amber as it steeps.',
  find: {
    en: ['jar liquid darkening to amber', 'tea steeping in glass', 'amber dye spreading in water', 'potion changing colour', 'tincture brewing'],
    zh: ['罐中液体逐渐变成琥珀色', '玻璃罐泡茶', '药水变色', '浸泡液颜色加深'],
  },
  events: ['pickup.item'],
  timing: 'once', duration: 3.6,
  extent: 1.65, extentMax: 2.15,
  kind: 'liquid', objects: ['glass', 'rim', 'reflections'],
  params: {
    size: { default: 1.6, min: 1, max: 2.1, about: 'Half-size of the glass jar and brew together.' },
    breadth: { default: 0.69, min: 0.51, max: 0.88, about: 'Width of the jar relative to its height.' },
    level: { default: 0.31, min: -0.18, max: 0.42, about: 'Height of the meniscus relative to the jar centre.' },
    steep: { default: 0.67, min: 0.41, max: 0.8, about: 'Fraction of the play when the last pale streak disappears.' },
    strength: { default: 0.83, min: 0.42, max: 1, about: 'Depth of the final amber tint.' },
    beads: { default: 5, min: 2, max: 8, about: 'Number of air pockets caught in the liquid.' },
    gleam: { default: 0.055, min: 0.025, max: 0.095, about: 'Width of the window reflections on the glass.' },
  },
  variants: {
    weakTea: { about: 'A low pool of lightly steeped tea in a wide preserving jar.', params: { breadth: 0.86, level: -0.13, strength: 0.46, beads: 2 }, speed: 0.8 },
    concentrate: { about: 'A small, tall sample turns dark very quickly.', params: { size: 1.18, breadth: 0.53, level: 0.41, steep: 0.43, strength: 1 }, speed: 1.3 },
    berry: { about: 'A frothy crimson cordial blooms slowly through the jar.', colors: ['#dc3454', '#651438', '#ffac82', '#fff4de'], params: { beads: 8, gleam: 0.08, steep: 0.78 } },
  },
  build(fx) {
    const { size, breadth, level, steep, strength, beads, gleam } = fx.p as Record<
      'size' | 'breadth' | 'level' | 'steep' | 'strength' | 'beads' | 'gleam', number>;
    const radius = size * Math.sqrt(fx.intensity);
    const scaleAt = (u: number) => smooth(0, 0.1, u) * (1 - smooth(0.82, 0.985, u));
    const rAt = (u: number) => radius * scaleAt(u);
    const jarDepth = breadth * 0.48;
    const body = { facing: 'upright' as const, glow: 0 };
    const layerAt = (t: number, zBias = 0) => {
      const sx = Math.sqrt(1 - t * t * 0.62);
      return {
        ...body,
        pos: (u: number): [number, number, number] => [0, 0, (-t * jarDepth + zBias) * rAt(u)],
        size: [(u: number) => rAt(u) * sx, rAt] as const,
      };
    };
    const phase = fx.rand.range(0, Math.PI * 2);
    const brew = (u: number) => smooth(0.12, steep, u);
    const shared = { breadth, level, brew, phase, strength, beads: Math.round(beads), gleam };
    const liquidT = [0.84, 0.72, 0.59, 0.45, 0.31, 0.16, 0];
    const rimT = [0.82, 0.64, 0.44, 0.22, 0];
    const custom = fx.recoloured('liquid');
    fx.shape(infusionJar, { ...layerAt(0), name: 'glass', color: 'primary', color2: 'secondary', color3: 'core', p: { ...shared, layer: 0 } });
    for (const t of liquidT) {
      fx.shape(infusionJar, { ...layerAt(t), name: 'liquid', color: custom ? 'primary' : 'gold', color2: 'secondary', color3: custom ? 'accent' : 'core', p: { ...shared, layer: 1, palette: custom ? 1 : 0 } });
    }
    fx.shape(infusionJar, { ...layerAt(0, 0.03), name: 'bubbles', color: 'accent', color2: 'primary', color3: 'core', p: { ...shared, layer: 2 } });
    for (const t of rimT) {
      fx.shape(infusionJar, { ...layerAt(t), name: 'rim', color: 'accent', color2: 'secondary', color3: 'core', p: { ...shared, layer: 3 } });
    }
    fx.shape(infusionJar, { ...layerAt(0, 0.05), name: 'reflections', color: 'primary', color2: 'accent', color3: 'core', p: { ...shared, layer: 4 } });
    fx.sound('hit', { volume: 0.08, pitch: 1.6 });
  },
});
