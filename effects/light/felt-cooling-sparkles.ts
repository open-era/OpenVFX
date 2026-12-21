import { defineEffect, keys } from '../../core/index.ts';
import { feltGlint, feltNap } from '../../shapes/felt-cooling-sparkles.ts';

export default defineEffect({
  id: 'light.felt-cooling-sparkles',
  title: 'Sparkles cooling on felt',
  category: 'light',
  use: 'Play at the spot where a prize lands on a felt table, leaving faint glints caught in the nap.',
  find: {
    en: ['faint sparkles cooling on felt', 'fading glints on cloth', 'felt table glitter', 'pinpricks of light dying out on fabric'],
    zh: ['毡布上渐熄的微光', '台呢上的闪光', '毛毡上冷却的火星', '布面星光消散'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.6,
  extent: 1.92, extentMax: 2.65,
  kind: 'glints', objects: ['felt', 'threads'], elemental: true,
  params: {
    radius: { default: 1.85, min: 1.2, max: 2.5, about: 'Half-width of the lit patch in table units.' },
    depth: { default: 0.56, min: 0.34, max: 0.85, about: 'Depth of the patch as a fraction of its width.' },
    count: { default: 10, min: 5, max: 12, about: 'Number of specks caught in the nap.' },
    size: { default: 0.27, min: 0.17, max: 0.38, about: 'Reach of the largest glints in table units.' },
    rays: { default: 0.92, min: 0.4, max: 1, about: 'Length of the four rays relative to the glowing grain.' },
    cooling: { default: 1.24, min: 0.74, max: 1.42, about: 'Seconds for the last glint to cool after it catches.' },
    pile: { default: 0.66, min: 0.2, max: 1, about: 'Prominence of the individual hairs in the reflected light.' },
    grain: { default: 21, min: 10, max: 36, about: 'Number of tufts across half the depth of the felt.' },
  },
  variants: {
    baize: { about: 'Small gold flecks fade across a wide green card table.', colors: ['#39a488', '#125643', '#ffbd56', '#fff5cc'], params: { count: 12, depth: 0.4, radius: 2.3, size: 0.21 } },
    stardust: { about: 'A few long silver glints linger on deep blue fabric.', colors: ['#5965bb', '#252454', '#93daff', '#f9faff'], params: { count: 7, size: 0.38, rays: 1, cooling: 1.42, depth: 0.76 } },
    cinders: { about: 'A tight scatter of orange pinpoints goes out quickly on rough cloth.', colors: ['#d85025', '#661c28', '#ff9c3e', '#ffe6ac'], params: { radius: 1.32, cooling: 0.8, rays: 0.5, grain: 12, pile: 1 } },
    moonlitSeabed: { about: 'Pale moonlit glints scatter and slowly fade across a wide, smooth underwater floor.', colors: ['#33929e', '#0c3340', '#bff7ec', '#f6fffc'], params: { radius: 2.5, depth: 0.62, count: 12, size: 0.25, rays: 0.78, cooling: 1.42, pile: 0.28, grain: 32 } },
  },
  build(fx) {
    const { radius, depth, count, size, rays, cooling, pile, grain } = fx.p as Record<
      'radius' | 'depth' | 'count' | 'size' | 'rays' | 'cooling' | 'pile' | 'grain', number>;
    const flat = fx.look.solid > 0;
    const pale = !flat && fx.look.backdrop === 'light';
    const n = Math.max(1, Math.round(count * Math.sqrt(fx.intensity) * (fx.reduced ? 0.72 : 1)));
    const phase = fx.rand.angle();
    const span = cooling + 0.12;
    const footprint = keys([0, 0], [0.09, 0.93], [0.22, 0.98], [0.42, 0.9], [0.64, 0.49], [0.8, 0.17], [0.91, 0]);
    // Keep the grain still as the edge of the grazing light draws back over it.
    fx.shape(feltNap, {
      name: 'felt', space: 'ground', dur: span, size: [radius, radius * depth],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      alpha: flat ? 1 : keys([0, 0], [0.09, pale ? 0.34 : 0.86], [0.44, pale ? 0.24 : 0.68], [0.81, pale ? 0.1 : 0.34], [1, 0]),
      p: { grain, pile, radius: footprint },
    });

    // Distribute the catches in equal areas; leave room for the longer central rays.
    for (let i = 0; i < n; i++) {
      const r = Math.sqrt((i + 0.25) / n);
      const angle = phase + i * 2.4 + fx.rand.range(-0.28, 0.28);
      const x = 0.72 * radius * r * Math.cos(angle);
      const y = 0.72 * radius * depth * r * Math.sin(angle);
      const at = fx.rand.range(0.01, 0.12) + 0.12 * r;
      const dur = cooling * (1 - 0.56 * r * r) * (i === 0 ? 1 : fx.rand.range(0.8, 1));
      const peak = fx.rand.range(0.1, 0.26);
      const width = size * fx.rand.range(0.74, 1.18) * (1.22 - 0.4 * r) * Math.sqrt(fx.intensity);
      const heat = keys([0, 0.2], [peak, 1], [peak + 0.2, 0.56], [0.8, i === 0 ? 0.4 : 0.12], [1, 0]);
      const swell = keys([0, 0], [peak, 1], [0.54, 0.82], [0.8, i === 0 ? 0.74 : 0.56], [1, 0]);
      // Only the three deepest catches throw enough light to pick out a whole thread.
      const slope = fx.rand.range(-0.36, 0.36);
      if (i < 3) fx.ribbon({
        name: 'threads', space: 'ground', at, dur: dur * 0.83,
        path: s => [x + (s - 0.5) * width * 1.7, y + width * (slope * (s - 0.5) - 0.08 * Math.sin(s * Math.PI))],
        width: u => width * (0.08 + pile * 0.14) * swell(u), taper: s => Math.sin(s * Math.PI),
        color: ['secondary', 'primary', 'accent', 'primary'], glow: 0.36,
      });
      fx.shape(feltGlint, {
        name: 'sparkles', space: 'ground', at, dur, pos: [x, y],
        size: u => width * swell(u), rot: fx.look.theme.pixel ? 0 : fx.rand.range(-0.3, 0.3),
        color: i % 3 === 0 ? 'secondary' : i % 3 === 1 ? 'accent' : 'primary',
        color2: i % 3 === 0 ? 'accent' : i % 3 === 1 ? 'primary' : 'secondary', color3: 'core',
        glow: pale ? 0 : 0.65, alpha: flat ? 1 : u => 0.35 + 0.57 * heat(u), p: { heat, rays },
      });
    }
    fx.sound('sparkle', { at: 0.1, volume: 0.13, pitch: 0.86 });
  },
});
