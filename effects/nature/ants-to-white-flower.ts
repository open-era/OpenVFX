import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { forager, nectarButton, nectarPetals } from '../../shapes/ants-to-white-flower.ts';

export default defineEffect({
  id: 'nature.ants-to-white-flower',
  title: 'Ants marching to a white flower',
  category: 'nature',
  use: 'Place the flower at a nectar source to draw a winding file of foragers up from the lower left.',
  find: {
    en: ['ants marching to white flower', 'ants crawling onto a daisy', 'single file ant trail', 'foragers collecting nectar', 'insects on petals'],
    zh: ['蚂蚁排队爬向白花', '蚂蚁行军', '蚁群采蜜', '蚂蚁爬上雏菊', '蚂蚁队伍'],
  },
  events: ['buff.regen'],
  kind: 'flock', objects: ['petals', 'pollen'],
  timing: 'loop', duration: 5, attack: 0, release: 0.6,
  center: [-1.48, -1.1], extent: 3.05, extentMax: 3.55,
  params: {
    count: { default: 5, min: 3, max: 8, about: 'Number of ants along the route, rounded to whole insects.' },
    size: { default: 0.52, min: 0.34, max: 0.62, about: 'Ant half-length including feelers, limited by the spacing in a busy file.' },
    bend: { default: 0.61, min: 0.16, max: 0.93, about: 'Sideways sweep of the winding approach in units.' },
    stride: { default: 15, min: 8, max: 21, about: 'Full leg cycles per trip, rounded to whole steps.' },
    radius: { default: 1.21, min: 0.86, max: 1.55, about: 'Radius of the open flower in units.' },
    petals: { default: 9, min: 5, max: 13, about: 'Number of petals around the flower, rounded to a whole number.' },
    heart: { default: 0.34, min: 0.24, max: 0.46, about: 'Width of the pollen button relative to the bloom.' },
  },
  variants: {
    scouts: { about: 'Four large scouts take a leisurely detour to a small wildflower.', speed: 0.72,
      params: { count: 4, size: 0.52, bend: 0.91, radius: 0.9, petals: 5 } },
    harvest: { about: 'A busy rust-red column takes a direct route to a broad daisy.', speed: 1.24,
      params: { count: 8, size: 0.34, bend: 0.19, radius: 1.46, petals: 13 },
      parts: { ants: { colors: ['#8d311a', '#ff8143', '#ffdf99'] } } },
    nightGarden: { about: 'Blue foragers cross a violet bloom with a luminous amber heart.',
      params: { count: 5, heart: 0.45, petals: 7, stride: 10 },
      colors: ['#c68aff', '#3f55c1', '#83efff'], parts: { pollen: { colors: '#ffb531' } } },
  },
  build(fx) {
    const { count, size, bend, stride, radius, petals, heart } = fx.p as Record<'count' | 'size' | 'bend' | 'stride' | 'radius' | 'petals' | 'heart', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const turn = fx.rand.next() * TAU;
    const sway = (u: number) => Math.sin(TAU * u + turn);
    const bloom = (u: number) => radius * k * (1 + (calm ? 0.006 : 0.032) * sway(u));
    const close = { size: keys([0, 1], [0.24, 1], [0.88, 0]) };
    const petalLayers: readonly [number, number, number][] = [
      [-0.52, 0.86, 0.26],
      [-0.35, 0.94, 0.36],
      [-0.18, 0.985, 0.44],
      [0, 1, 0.5],
    ];
    for (const [z, scale, cupBias] of petalLayers) {
      fx.shape(nectarPetals, {
        name: 'petals', pos: [0, 0, z], facing: 'upright',
        size: u => bloom(u) * scale, rot: u => turn + (calm ? 0 : 0.055 * sway(u)),
        color: fx.recoloured('petals') ? 'primary' : 'core',
        color2: fx.recoloured('petals') ? 'secondary' : 'primary', color3: 'secondary', glow: 0,
        p: { petals: Math.round(petals), cup: u => cupBias + 0.36 * sway(u), sheen: fx.recoloured('petals') ? 0 : 0.96 }, close,
      });
    }

    // Resolve the path in a diagonal basis so the insects turn with the slope and climb forward onto the raised bloom.
    const n = Math.round(count);
    const seed = fx.rand.next();
    const reach = 5.28;
    const curve = bend * (0.93 + 0.14 * fx.rand.next());
    for (let i = 0; i < n; i++) {
      const start = (i + 0.45 + 0.18 * (fx.rand.next() - 0.5)) / n;
      const phase = TAU * (seed + fx.rand.next());
      const spacing = 0.51 * reach / n;
      const length = k * (size - 0.8 * Math.max(0, size - spacing)) * (0.91 + 0.13 * fx.rand.next());
      const travel = (u: number) => (start + (calm ? 0.008 * Math.sin(TAU * u + phase) : u)) % 1;
      const step = (u: number) => Math.sin(phase + TAU * u * (calm ? 2 : Math.round(stride)));
      fx.shape(forager, {
        name: 'ants', facing: 'camera', color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
        pos: u => {
          const t = travel(u);
          const along = (t - 1) * reach;
          const across = curve * Math.sin(TAU * t) + (calm ? 0 : 0.018 * step(u));
          const depth = 0.34 + 0.62 * (1 - t) + 0.28 * Math.sin(TAU * t) * (1 - t);
          return [k * (0.8 * along - 0.6 * across), k * (0.6 * along + 0.8 * across), k * depth];
        },
        rot: u => 0.6435 + Math.atan(TAU * curve * Math.cos(TAU * travel(u)) / reach),
        size: u => length * ease.smooth(clamp01(Math.min(travel(u) / 0.085, (1 - travel(u)) / 0.09))),
        p: { stride: u => (calm ? 0.16 : 1) * step(u), reach: 1 },
        close: { size: keys([0, 1], [0.48, 0]) },
      });
    }
    const pollenLayers: readonly [number, number][] = [
      [0.09, 0.9],
      [0.19, 0.975],
      [0.29, 1],
    ];
    for (const [z, scale] of pollenLayers) {
      fx.shape(nectarButton, {
        name: 'pollen', pos: [0, 0, z], facing: 'upright',
        size: u => bloom(u) * heart * scale, rot: turn,
        color: fx.recoloured('pollen') ? 'accent' : 'gold', color2: 'secondary', color3: 'core', glow: 0,
        p: { grains: Math.round(petals) + 3 }, close,
      });
    }
    fx.sound('whoosh', { volume: 0.08 });
  },
});
