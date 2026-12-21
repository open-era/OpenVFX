import { defineEffect, keys, TAU } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { silverBank, skySearchlight } from '../../shapes/twin-cloud-searchlights.ts';

export default defineEffect({
  id: 'light.twin-cloud-searchlights',
  title: 'Twin searchlights over clouds',
  category: 'light', kind: 'sky', objects: ['stars', 'clouds', 'nearClouds'],
  use: 'Place in the night sky above a premiere or victory parade to sweep two searchlights over a bank of clouds.',
  find: {
    en: ['twin spotlights cross over clouds', 'crossing searchlights in the night sky', 'two beams sweeping above the clouds', 'premiere sky lights'],
    zh: ['两束探照灯在云海上交叉', '夜空交叉光柱', '双聚光灯扫过云层', '首映式探照灯'],
  },
  events: ['victory'], timing: 'sustained', duration: 4, release: 0.7, attack: 0.35,
  extent: 2.4, extentMax: 2.85,
  params: {
    spacing: { default: 1.18, min: 0.84, max: 1.5, about: 'Distance of each light source from the middle of the cloud bank.' },
    reach: { default: 3.55, min: 2.9, max: 4.05, about: 'Height reached by each beam from its source.' },
    spread: { default: 0.51, min: 0.29, max: 0.68, about: 'Half width of a beam at the far end.' },
    sweep: { default: 0.68, min: 0.2, max: 1, about: 'Distance each beam swings either side of its resting aim.' },
    depth: { default: 0.84, min: 0.53, max: 1.08, about: 'Thickness of the cloud banks and height of their billows.' },
    span: { default: 2.27, min: 1.96, max: 2.72, about: 'Half span of the cloud deck.' },
    stars: { default: 23, min: 8, max: 45, about: 'Number of stars twinkling per second above the cloud tops.' },
  },
  variants: {
    premiere: { about: 'Wide champagne beams sweep a dense star field for an opening night.', colors: ['#ffc762', '#654b88', '#fff0ab'], params: { spread: 0.65, stars: 42, sweep: 0.92 } },
    patrol: { about: 'Narrow cold beams scan rapidly above a thin ridge of cloud.', speed: 1.55, colors: ['#83caff', '#353780', '#88efed'], params: { spread: 0.29, depth: 0.56, sweep: 1, spacing: 1.43 } },
    overcast: { about: 'Slow pink shafts shine out of deep cloud on a starless night.', speed: 0.62, colors: ['#d178bd', '#44337a', '#ffaca0'], parts: { stars: { off: true } }, params: { depth: 1.08, reach: 3, sweep: 0.28, span: 2.69 } },
  },
  build(fx) {
    const { spacing, reach, spread, sweep, depth, span, stars } = fx.p as Record<'spacing' | 'reach' | 'spread' | 'sweep' | 'depth' | 'span' | 'stars', number>;
    const phase = TAU * fx.rand.next();
    const calm = fx.reduced ? 0.12 : 1;
    const power = Math.sqrt(fx.intensity);
    const base = -1.34;
    const shut = keys([0, 1], [0.46, 0], [1, 0]);
    const settle = keys([0, 1], [0.25, 0.96], [0.82, 0], [1, 0]);
    const aim = (u: number) => 1.06 + calm * sweep * Math.cos(TAU * u + phase);
    for (const x of [-1.36, 0, 1.36]) {
      const y = 0.68 + 0.15 * fx.rand.next();
      fx.sprites({
        name: 'stars', sprite: 'mote', rate: stars * fx.intensity / 3, life: 2,
        from: { shape: 'box', at: [x, y], w: 1.34, h: 2.55 },
        flight: { from3d: { shape: 'sphere', at: [x, y, -1.1], r: 0.95 } },
        speed: 0, size: [0.024, 0.063], sizeOver: u => Math.sin(Math.PI * u),
        color: ['primary', 'core', 'accent'], glow: 0.85, close: { size: shut },
      });
    }
    fx.volume({
      name: 'clouds', material: 'smoke', fallback: silverBank, pos: [0, -1.13],
      size: [span, depth], thickness: 0.42, density: 1.55, flow: calm * 0.08,
      color: 'secondary', color2: 'primary', color3: 'core', close: { size: settle },
      p: { phase, drift: u => 0.033 * calm * Math.sin(TAU * u), lamp: u => (spacing - (spacing + aim(u)) * 0.16) / span },
    });
    for (const side of [-1, 1]) {
      const name = side < 0 ? 'leftBeam' : 'rightBeam';
      const color = side < 0 ? 'primary' : 'accent';
      const box = Math.max(spacing + 0.12, 1.15 + sweep * calm + spread * power);
      fx.shape(skySearchlight, {
        name, pos: [0, base + reach / 2], size: [box, reach / 1.8],
        color, color2: 'core', color3: 'secondary', glow: 0.82,
        p: { foot: side * spacing / box, tip: u => -side * aim(u) / box, width: spread * power / box },
        close: { p: { width: shut }, alpha: shut },
      });
      fx.shape(glow, {
        name, pos: [side * spacing, base], size: [0.59 * power, 0.44 * power],
        color, color2: 'core', glow: 0.9, close: { size: shut },
      });
    }
    fx.volume({
      name: 'nearClouds', material: 'smoke', fallback: silverBank, pos: [0, -1.13 - 0.57 * depth],
      size: [span * 0.93, depth * 0.78], thickness: 0.58, density: 1.8, flow: calm * 0.13,
      color: 'secondary', color2: 'primary', color3: 'accent', close: { size: shut },
      p: { phase: phase + 2.48, drift: u => 0.043 * calm * Math.cos(TAU * u), lamp: spacing / (span * 0.93) },
    });
    fx.sound('sweep', { volume: 0.28, pitch: 0.76 });
  },
});
