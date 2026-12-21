import { defineEffect, keys } from '../../core/index.ts';
import { meniscus } from '../../shapes/liquid-rainbow-rim.ts';

export default defineEffect({
  id: 'liquid.rainbow-rim',
  title: 'Rainbow rim on liquid',
  category: 'liquid',
  use: 'Place at the centre of a shallow spill to show a moving rainbow fringe where liquid meets the ground.',
  find: {
    en: ['rainbow rim along liquid edge', 'iridescent puddle', 'oil slick rainbow fringe', 'thin film interference', 'prismatic meniscus'],
    zh: ['液面边缘彩虹光', '油膜虹彩', '水洼彩色边缘', '薄膜干涉', '液体弯月面'],
  },
  events: ['weather.rain'],
  timing: 'loop', duration: 4, release: 0.6,
  extent: 2.1, extentMax: 2.9,
  kind: 'rim', objects: [],
  params: {
    radius: { default: 2.1, min: 1.2, max: 2.9, about: 'Half span of the pool in ground units including its moving edge.' },
    depth: { default: 0.61, min: 0.4, max: 0.94, about: 'Front to back span relative to the width.' },
    width: { default: 0.19, min: 0.09, max: 0.29, about: 'Width of the refracting lip relative to the pool radius.' },
    waviness: { default: 0.94, min: 0.24, max: 1.32, about: 'Strength of the larger lobes and small passing ripples.' },
    bands: { default: 0.9, min: 0.4, max: 1.65, about: 'Number of spectrum cycles across the film.' },
    drift: { default: 1, min: 0.25, max: 1.55, about: 'Travel of the reflected light as the surface rocks.' },
    gleam: { default: 1, min: 0.48, max: 1.8, about: 'Thickness of broken highlights on the lip and surface.' },
  },
  variants: {
    oilSlick: { about: 'Wide overlapping bands creep across a long slick.', params: { depth: 0.43, width: 0.28, bands: 1.5, drift: 0.56 }, speed: 0.65 },
    pearl: { about: 'A small round bead catches a thick pearly reflection.', params: { radius: 1.28, depth: 0.9, waviness: 0.28, gleam: 1.75, bands: 0.52 } },
    tide: { about: 'A broad rippling pool carries a fine fringe along its fast moving shore.', params: { radius: 2.6, width: 0.11, waviness: 1.29, drift: 1.48 }, speed: 1.35 },
  },
  build(fx) {
    const { radius, depth, width, waviness, bands, drift, gleam } = fx.p as Record<
      'radius' | 'depth' | 'width' | 'waviness' | 'bands' | 'drift' | 'gleam', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const time = (u: number) => Math.PI * 2 * u;
    const travel = fx.reduced ? 0.08 : drift;
    const common = {
      space: 'ground' as const, size: [r, r * depth] as const,
      close: { size: keys([0, 1], [0.14, 0.96], [0.57, 0.22], [0.76, 0]) },
    };
    const p = { phase, width, waviness, bands, gleam,
      drift: (u: number) => travel * (1.6 * Math.sin(time(u)) + 0.43 * Math.sin(2 * time(u) + phase)),
    };
    fx.shape(meniscus, { ...common, name: 'pool', color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...p, pass: 0 }, glow: 0 });
    fx.shape(meniscus, { ...common, name: 'rim', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...p, pass: 1, prism: fx.recoloured('rim') ? 0 : 1 }, glow: 0.08 });
    fx.shape(meniscus, { ...common, name: 'reflections', color: 'core', color2: 'secondary',
      p: { ...p, pass: 2 }, glow: 0.3 });
    fx.sound('pop', { volume: 0.16, pitch: 0.78 });
  },
});
