import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

function dance(calm: boolean) {
  return function build(fx: Fx) {
    const { radius, gap, sweep, height, wake, width, flecks } = fx.p as Record<
      'radius' | 'gap' | 'sweep' | 'height' | 'wake' | 'width' | 'flecks', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(-0.09, 0.09);
    const flat = fx.look.solid > 0;
    const close = { size: keys([0, 1], [0.18, 1.08], [0.76, 0], [1, 0]) };
    const vanish = keys([0, 1], [0.55, 0], [1, 0]);
    const recede = { size: vanish, alpha: vanish };
    const count = Math.round(flecks);
    const dust = Array.from({ length: count }, (_, i) => ({
      delay: wake * (0.22 + 0.86 * (i + fx.rand.next()) / count),
      drift: fx.rand.range(0.09, 0.22) * (i % 2 ? -1 : 1),
      size: flat ? fx.rand.range(0.051, 0.077) : fx.rand.range(0.04, 0.065),
    }));
    // Sample the same closed curve for both heads, the two wakes and their drifting flecks.
    for (const side of [-1, 1]) {
      const point = (u: number, offset = 0): [number, number] => {
        const t = TAU * (u + phase);
        const a = t + 0.12 * Math.sin(t);
        const bow = calm ? 0.45 + 0.06 * Math.cos(t) : 0.5 * (1 - Math.cos(a)) * (1 + 0.18 * Math.sin(a));
        return [side * k * (radius + gap + sweep * bow + offset * Math.cos(a)),
          k * (height * (calm ? 0.08 : 1) - offset) * Math.sin(a)];
      };
      const pos = (u: number) => point(u);
      const size = (u: number) => k * radius * (1 + (calm ? 0.025 : 0.08) * Math.cos(TAU * (u + phase)));
      if (!calm) {
        fx.ribbon({ name: 'wakes', segments: 36, width: width * k,
          path: (s, u) => point(u - wake * (1 - s)), taper: s => Math.pow(s, 0.58),
          color: ['secondary', 'secondary', 'primary'], glow: 0.35, close: recede });
        fx.ribbon({ name: 'threads', segments: 32, width: width * 0.46 * k,
          path: (s, u) => point(u - wake * (1 - s), width * 1.15 * Math.sin(Math.PI * s)),
          taper: s => Math.sin(Math.PI * s), color: ['primary', 'accent', 'accent'], glow: 0.36, close: recede });
        for (const f of dust) {
          fx.shape(disc, { name: 'flecks', pos: u => point(u - f.delay, f.drift),
            size: u => 1.4 * k * f.size * (0.78 + 0.22 * Math.cos(TAU * (u - f.delay * 3))),
            color: 'accent', color2: 'core', p: { radius: 0.58, hole: -0.2, bloom: 0 }, glow: 0.6, close: recede });
        }
      }
      if (!flat) {
        fx.shape(glow, { name: 'halos', pos, size: u => 2.45 * size(u), color: 'secondary', color2: 'primary',
          alpha: 0.72, glow: 0.85, p: { power: 2.1 }, close });
      }
      fx.shape(disc, { name: 'shells', pos, size: u => 1.46 * size(u), color: 'primary', color2: 'accent',
        p: { radius: 0.62, hole: -0.2, bloom: 0 }, glow: 0.26, close });
      fx.shape(disc, { name: 'pearls', pos: u => {
        const [x, y] = pos(u);
        return [x - side * size(u) * 0.09, y + size(u) * 0.12];
      }, size: u => 1.12 * size(u),
        color: fx.recoloured('pearls', true) ? 'primary' : 'core', color2: 'core',
        p: { radius: 0.61, hole: -0.2, bloom: 0 }, glow: 0.4, close });
    }
    fx.sound('shield', { volume: 0.32 });
  };
}

export default defineEffect({
  id: 'light.mirror-orbs',
  title: 'Mirrored pale orbs',
  category: 'light',
  use: 'Place the midpoint on a ward or linked pair to have two pale orbs trace matching arcs on opposite sides.',
  find: {
    en: ['two pale orbs mirroring paths', 'twin lights moving in symmetry', 'paired wisps with curved trails', 'mirrored orbiting pearls'],
    zh: ['双光球镜像运动', '两颗淡色光球', '对称飞舞的光点', '双生光球拖尾'],
  },
  events: ['shield.on', 'buff.defense'],
  timing: 'loop', duration: 3, release: 0.48,
  extent: 2.05, extentMax: 2.95,
  kind: 'orbit', objects: [], elemental: true,
  params: {
    radius: { default: 0.24, min: 0.16, max: 0.34, about: 'Size of each luminous pearl and its halo.' },
    gap: { default: 0.14, min: 0.06, max: 0.4, about: 'Clearance from the centre line as the orbs pass closest.' },
    sweep: { default: 1.02, min: 0.55, max: 1.38, about: 'How far each orb swings out to its side.' },
    height: { default: 0.93, min: 0.5, max: 1.4, about: 'Height of each arch above and below the midpoint.' },
    wake: { default: 0.32, min: 0.16, max: 0.48, about: 'Fraction of a lap left as a trail behind each orb.' },
    width: { default: 0.19, min: 0.11, max: 0.26, about: 'Breadth of the tail and the curl of its fine thread.' },
    flecks: { default: 3, min: 1, max: 4, about: 'Number of glints following each light.' },
  },
  variants: {
    fireflies: { about: 'Small golden lights flit quickly over short amber tails.', speed: 1.45, colors: ['#e79818', '#a23b0d', '#fdbe32'], params: { radius: 0.21, width: 0.17, wake: 0.23, flecks: 4 } },
    sentinels: { about: 'Large blue sentries drift slowly up and down either side of a tall ward.', speed: 0.66, colors: ['#75bcff', '#504dcc', '#bcfaff'], params: { height: 1.36, sweep: 0.56, radius: 0.33, gap: 0.34 } },
    silk: { about: 'Long rose ribbons curl across a low, wide arc for a linked spell.', colors: ['#ffa0cf', '#bd477f', '#ffe1bf'], params: { sweep: 1.36, height: 0.56, wake: 0.47, width: 0.21, flecks: 1 } },
    paleBows: { about: 'Two soft pale bows slowly swell and fade in place like a pair of fogbows.', speed: 0.22, colors: ['#e9f3ff', '#b4caff', '#ffd4ec'], saturation: 0.8, glow: 1.15, params: { radius: 0.16, gap: 0.1, sweep: 1.24, height: 0.92, wake: 0.48, width: 0.26, flecks: 1 } },
  },
  build: dance(false),
  reduced: dance(true),
});
