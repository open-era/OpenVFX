import { defineEffect, ease } from '../../core/index.ts';
import { shelfVolume, shelfWood } from '../../shapes/sagging-bookshelf.ts';

const duration = 2.8;
const smooth = (t: number) => ease.smooth(Math.max(0, Math.min(1, t)));

export default defineEffect({
  id: 'destruction.sagging-bookshelf',
  title: 'Wooden shelf bending under books',
  category: 'destruction',
  use: 'Play at the midpoint of a shelf when a row of heavy books strains the wood between its brackets.',
  find: {
    en: ['wooden shelf bending under books', 'sagging bookshelf', 'loaded plank bows', 'bookcase under strain', 'heavy books weighing down shelf'],
    zh: ['木书架被书压弯', '书架下沉', '书本压弯搁板', '木板承重变形'],
  },
  events: ['hit.heavy', 'break.wood'],
  timing: 'once', duration, extent: 2.6, extentMax: 5.2,
  kind: 'deform', objects: ['brackets', 'books'],
  params: {
    span: { default: 2.6, min: 1.9, max: 3.1, about: 'Half span of the board and its load.' },
    count: { default: 9, min: 5, max: 12, about: 'Number of bound books across the board.' },
    height: { default: 0.64, min: 0.46, max: 0.8, about: 'Height of the tallest book in half spans.' },
    depth: { default: 0.137, min: 0.092, max: 0.2, about: 'Thickness of the wooden shelf in half spans.' },
    sag: { default: 0.38, min: 0.13, max: 0.52, about: 'Deflection of the loaded centre relative to the ends.' },
    loadTime: { default: 1.22, min: 0.66, max: 1.7, about: 'Seconds for the weight to fully bend the shelf.' },
    slip: { default: 0, min: 0, max: 1, about: 'Tilt and travel of the books toward the right edge; 0 keeps both ends level.' },
  },
  variants: {
    slidingBooks: {
      about: 'One support gives way and the volumes slide off the sloping board in succession.',
      params: { count: 7, sag: 0.13, slip: 1, span: 1.96, loadTime: 0.72, height: 0.54 },
      colors: ['#bf5537', '#243651', '#eca452', '#fff1bd'],
    },
    encyclopedias: {
      about: 'Five tall leather volumes put a deep bow in a thin oak shelf.',
      params: { count: 5, height: 0.8, depth: 0.1, sag: 0.51, loadTime: 0.85 },
      colors: ['#9e3b35', '#334e4b', '#dc9e50', '#ffedb1'],
    },
    pocketLibrary: {
      about: 'A short, sturdy pine board flexes slowly under a dozen pocket editions.',
      params: { span: 2, count: 12, height: 0.46, depth: 0.19, sag: 0.19, loadTime: 1.68 },
      colors: ['#369b93', '#424177', '#f4ba63', '#fff6d6'],
    },
  },
  build(fx) {
    const { span, count, height, depth, sag, loadTime, slip } = fx.p as Record<
      'span' | 'count' | 'height' | 'depth' | 'sag' | 'loadTime' | 'slip', number>;
    const calm = fx.reduced;
    const scale = span * Math.sqrt(fx.intensity);
    const radius = (u: number) => scale * smooth((0.975 - u) / 0.16);
    const load = (u: number) => smooth((u * duration - 0.1) / (loadTime - 0.1));
    const tilt = (u: number) => slip * 0.44 * load(u);
    const bend = (u: number) => {
      const t = Math.max(0, u * duration - loadTime);
      const flex = calm ? 0.44 + 0.39 * load(u) : load(u) * (1 + 0.105 * Math.sin(12 * t) * Math.exp(-3.5 * t));
      return sag * flex * (1 - 0.82 * slip * smooth((u - 0.3) / 0.49));
    };
    const wood = { sag: bend, tilt, depth, knot: fx.rand.range(-0.66, -0.14) };
    fx.shape(shelfWood, { name: 'brackets', facing: 'upright', pos: (u) => [0, 0, -0.16 * radius(u)], size: radius, dur: duration, glow: 0,
      color: 'primary', color2: 'secondary', color3: 'core', p: { ...wood, brackets: 1 } });
    fx.shape(shelfWood, { name: 'plank', facing: 'upright', pos: (u) => [0, 0, -0.08 * radius(u)], size: radius, dur: duration, glow: 0,
      color: 'secondary', color2: 'dark', color3: 'primary', p: wood });
    fx.shape(shelfWood, { name: 'plank', facing: 'upright', pos: (u) => [0, 0, 0.04 * radius(u)], size: radius, dur: duration, glow: 0,
      color: 'accent', color2: 'secondary', color3: 'core', p: wood });

    const n = Math.round(count);
    const widths = Array.from({ length: n }, () => fx.rand.range(0.78, 1.22));
    const unit = 1.54 / widths.reduce((sum, w) => sum + w, 0);
    const { gravity, wind, floor } = fx.look;
    const travel = slip * (calm ? 0.48 : 1.88) * Math.max(0, gravity);
    const start = 0.1 + loadTime / duration * 0.55;
    const run = 0.79 - start;
    let edge = -0.77;
    for (let i = 0; i < n; i++) {
      const width = widths[i]! * unit;
      const x0 = edge + width / 2;
      edge += width;
      const half = height * fx.rand.range(0.34, 0.5);
      const lean = fx.rand.range(-0.034, 0.034);
      const release = travel > 0 ? start + run * Math.sqrt((1 - x0) / travel) : 2;
      const air = (u: number) => Math.max(0, (u - release) * duration);
      const x = (u: number) => x0 + travel * Math.min(1, Math.max(0, (Math.min(u, release) - start) / run)) ** 2;
      const angle = (u: number) => lean - Math.atan(tilt(u) / 0.95) + 0.36 * bend(u) * x(u) - 4.5 * air(u);
      const size = (u: number) => radius(u) * smooth((0.42 - air(u)) / 0.19);
      const color = (['primary', 'secondary', 'accent', 'primary', 'accent', 'secondary'] as const)[i % 6]!;
      const bookZ = 0.06 + (fx.rand.next() - 0.5) * 0.14;
      const tumbleZ = (i % 2 === 0 ? 1 : -1) * 0.55;
      fx.shape(shelfVolume, {
        name: 'books', facing: 'upright', dur: duration, glow: 0, rot: angle,
        size: [u => size(u) * width * 0.51 * 1.18, u => size(u) * half * 1.16],
        pos: u => {
          const sx = x(u), t = air(u), r = radius(Math.min(u, release));
          const bx = r * (0.95 * sx + 0.68 * t) + wind * t * t * 0.5;
          const seat = (0.015 + 0.18 * width * Math.abs(sx) * bend(u)) * (1 - smooth(t / 0.1));
          const by = r * (-bend(u) * (1 - sx * sx) - tilt(u) * sx - seat - 0.38 * t) - gravity * 9 * t * t;
          const a = angle(u), h = half * size(u);
          const launch = angle(Math.min(u, release));
          const cy = by + h * Math.cos(launch);
          const bottom = h * Math.abs(Math.cos(a)) + width * size(u) * 0.46 * Math.abs(Math.sin(a));
          const bz = r * bookZ + r * tumbleZ * t;
          return [bx - h * Math.sin(launch), floor && t > 0 ? Math.max(floor.y + bottom, cy) : cy, bz];
        },
        color, color2: color === 'secondary' ? 'primary' : 'secondary', color3: 'core',
        p: { badge: fx.rand.next(), band: fx.rand.range(0.53, 0.74) },
      });
    }
    fx.sound('hit', { at: 0.12, volume: 0.22, pitch: 0.67 });
    fx.sound('hit', { at: loadTime, volume: 0.36, pitch: 0.43 });
    fx.feel({ at: loadTime, shake: 0.07 });
  },
});
