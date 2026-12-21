import { defineEffect, keys } from '../../core/index.ts';
import { bevelCatch, facetFlare } from '../../shapes/scattered-hardware-glints.ts';

// Reflection sites, in catch order rather than a sweep. Coordinates are right and away.
const sites = [
  [-0.32, 0.22], [0.75, -0.48], [-0.78, -0.65], [0.47, 0.75],
  [-0.91, 0.54], [0.1, -0.8], [0.96, 0.18], [-0.19, 0.93],
] as const;

export default defineEffect({
  id: 'light.scattered-hardware-glints', title: 'Scattered hardware glints', category: 'light',
  use: 'Centre on a patch of small metal fittings when several screw rims catch the light at different moments.',
  find: {
    en: ['scattered highlights on small hardware', 'scattered hardware glints', 'screw head reflections', 'tiny flashes on metal fittings', 'rivet glints'],
    zh: ['小五金件上散落的高光', '螺丝头反光', '铆钉闪光', '金属零件闪烁'],
  },
  events: ['pickup.item', 'item.drop'], timing: 'once', duration: 1.6,
  extent: 1.95, extentMax: 2.65, kind: 'glints', objects: ['edges'],
  params: {
    count: { default: 7, min: 5, max: 8, about: 'Number of separate places where the metal catches light.' },
    spread: { default: 1.29, min: 1, max: 1.7, about: 'Distance between the centre and outer fittings.' },
    radius: { default: 0.225, min: 0.14, max: 0.25, about: 'Radius of the reflected edges on each fitting.' },
    bevel: { default: 0.215, min: 0.1, max: 0.26, about: 'Thickness of the reflected strips relative to the head.' },
    reach: { default: 0.49, min: 0.29, max: 0.65, about: 'Length of the long glint ray from the bright point.' },
    cross: { default: 0.63, min: 0.32, max: 0.92, about: 'Length of the cross ray relative to the main streak.' },
    linger: { default: 0.47, min: 0.32, max: 0.65, about: 'Seconds for a reflection to crest and recede.' },
  },
  variants: {
    brass: { about: 'Broad warm reflections linger on a few large brass fittings.', colors: ['#e59a42', '#985422', '#ffda80', '#fff5cf'], params: { count: 5, radius: 0.25, linger: 0.65, bevel: 0.24 } },
    steel: { about: 'Cool narrow streaks skim a wide scatter of polished steel screws.', colors: ['#8abbe2', '#4f6e9f', '#aaf1ff', '#f2ffff'], params: { spread: 1.6, cross: 0.32, reach: 0.65, linger: 0.38 } },
    fine: { about: 'A close cluster of small blued rivets catches short, nearly equal rays.', colors: ['#438bce', '#34478e', '#40c2bf', '#ffe89c'], params: { count: 8, radius: 0.2, spread: 1.03, reach: 0.37, cross: 0.9 }, parts: { flecks: { off: true } } },
  },
  build(fx) {
    const { count, spread, radius, bevel, reach, cross, linger } = fx.p as Record<
      'count' | 'spread' | 'radius' | 'bevel' | 'reach' | 'cross' | 'linger', number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const turn = fx.rand.range(-0.27, 0.27);
    const rise = keys([0, 0], [0.14, 0.88], [0.32, 1], [0.57, 0.77], [0.85, 0.19], [1, 0]);
    const flecks = [];
    for (let i = 0; i < n; i++) {
      const [right, away] = sites[i]!;
      const x = (right + fx.rand.range(-0.06, 0.06)) * spread * k;
      const y = (away + fx.rand.range(-0.07, 0.07)) * spread * k;
      const r = radius * fx.rand.range(0.8, 1.13) * k;
      const rot = fx.rand.range(-1.5, 1.5);
      const angle = turn + fx.rand.range(0.5, 2.45);
      const at = 0.09 + (i + fx.rand.range(0, 0.34)) / n * (1.43 - linger);
      const body = keys([0, 0], [0.09 + 0.19 * at, 1], [0.49 + 0.24 * at, 1], [0.77 + 0.16 * at, 0]);
      const ray = reach * fx.rand.range(0.8, 1.1) * k * (fx.reduced ? 0.65 : 1);
      const roll = fx.reduced ? 0 : 0.84;
      const peak = (u: number) => rise(Math.min(1, Math.max(0, (u * fx.duration - at) / linger)));
      fx.shape(bevelCatch, {
        name: 'edges', space: 'ground', pos: [x, y], rot, dur: fx.duration,
        size: u => 1.32 * r * body(u), color: 'primary', color2: 'secondary', color3: 'accent',
        alpha: u => body(u) * (0.86 + 0.14 * peak(u)), glow: 0.34,
        p: { width: bevel, phase: u => angle - rot + roll * (peak(u) - 0.6), shine: peak },
      });
      const px = x + r * 0.71 * Math.cos(angle);
      const py = y + r * 0.71 * Math.sin(angle);
      fx.shape(facetFlare, {
        name: 'glints', space: 'ground', at, dur: linger,
        pos: u => [x + r * 0.71 * Math.cos(angle + (u - 0.32) * roll), y + r * 0.71 * Math.sin(angle + (u - 0.32) * roll)],
        size: u => ray * rise(u), rot: u => turn + roll * (u - 0.32) * 0.5,
        color: 'core', color2: 'primary', color3: 'accent', glow: 0.89,
        p: { width: bevel * 0.63, cross },
      });
      flecks.push({ px, py, r, at, ray });
    }
    for (const { px, py, r, at, ray } of flecks) {
      fx.sprites({
        name: 'flecks', space: 'ground', at: at + linger * 0.24, count: 3 * fx.intensity,
        from: { shape: 'disc', at: [px, py], r: r * 0.38 },
        flight: { from3d: { shape: 'sphere', at: [px, py, r * 0.23], r: r * 0.19 }, tilt: 0.56, dragZ: 4 },
        sprite: 'flare', life: [linger * 0.26, linger * 0.55], speed: [0.4 * ray, 1.9 * ray], drag: 4,
        size: [r * 0.19, r * 0.4], sizeOver: rise, color: ['core', 'accent', 'primary'], glow: 0.75,
      });
    }
    fx.sound('sparkle', { at: 0.09 + linger * 0.32, volume: 0.19, pitch: 1.28 });
  },
});
