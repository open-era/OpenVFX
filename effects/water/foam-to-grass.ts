import { defineEffect, ease, keys } from '../../core/index.ts';
import { meadowBubble, meadowFoam, meadowTurf } from '../../shapes/foam-to-grass.ts';

function smooth(a: number, b: number, u: number) {
  return ease.smooth(Math.max(0, Math.min(1, (u - a) / (b - a))));
}

export default defineEffect({
  id: 'water.foam-to-grass',
  title: 'White foam fading to grass',
  category: 'water',
  use: 'Play at the waterline as a wave drains away and the wet grass springs back up.',
  find: {
    en: ['white foam fading to grass', 'receding froth reveals grass', 'bubbles dissolving on a grassy bank', 'surf draining from a meadow'],
    zh: ['白色泡沫褪去露出青草', '草地上的泡沫消散', '浪花退去露出草丛', '草岸退潮'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 2.4, extent: 2.05, extentMax: 2.75, center: [0, 0.23],
  kind: 'bubbles', objects: ['grass', 'turf'],
  params: {
    radius: { default: 1.72, min: 1.18, max: 2.25, about: 'Half span of the wet bank.' },
    depth: { default: 0.56, min: 0.37, max: 0.76, about: 'Depth of the wash relative to its width.' },
    cells: { default: 6, min: 3, max: 10, about: 'Number of foam cells across a radius.' },
    drain: { default: 0.58, min: 0.42, max: 0.71, about: 'Fraction of the play until the last patch of foam drains.' },
    pearls: { default: 8, min: 4, max: 11, about: 'Number of large bubbles riding the foam.' },
    tufts: { default: 10, min: 6, max: 14, about: 'Number of clumps of grass left by the wave.' },
    height: { default: 0.95, min: 0.59, max: 1.32, about: 'Height of the longest grass blades.' },
    bend: { default: 0.34, min: 0.16, max: 0.55, about: 'How far the outer leaves arch away from their roots.' },
  },
  variants: {
    marsh: { about: 'A slow retreat leaves tall, dark reeds in a deep marsh.', speed: 0.8,
      params: { height: 1.3, depth: 0.72, drain: 0.69, bend: 0.18 }, parts: { grass: { colors: ['#62be65', '#144f48', '#d7ee78'] } } },
    fizz: { about: 'A short fizz of fine white bubbles gives way to cropped grass.', speed: 1.35,
      params: { pearls: 11, cells: 10, height: 0.61, drain: 0.43, tufts: 14 } },
    dune: { about: 'A narrow strip of surf recedes through sparse golden dune grass.',
      params: { depth: 0.38, tufts: 6, bend: 0.52, cells: 4 }, parts: { grass: { colors: ['#d7b348', '#856033', '#fff197'] }, turf: { colors: '#b48942' } } },
  },
  build(fx) {
    const { radius, depth, cells, drain, pearls, tufts, height, bend } = fx.p as Record<
      'radius' | 'depth' | 'cells' | 'drain' | 'pearls' | 'tufts' | 'height' | 'bend', number>;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const span = fx.duration;
    const phase = fx.rand.range(0, 9);
    const wave = (x: number) => 0.12 + (drain - 0.12) * (0.5 + x * 0.43);
    const leaf = fx.recoloured('grass') ? 'primary' : 'good';
    const tip = fx.recoloured('grass') ? 'accent' : 'good';
    const roots = fx.recoloured('turf') ? 'primary' : 'good';
    const front = (u: number) => -1.35 + 2.74 * smooth(0.12, drain, u);
    fx.shape(meadowTurf, { name: 'turf', space: 'ground',
      size: [u => r * (1 - smooth(0.86, 0.96, u)), u => r * depth * (1 - smooth(0.86, 0.96, u))],
      color: roots, color2: 'secondary', color3: 'accent', glow: 0,
      p: { front: u => front(u) + 0.14, phase, close: u => 1.6 * smooth(0.77, 0.95, u) } });
    const n = Math.round(tufts);
    for (let i = 0; i < n; i++) {
      const x = ((i + fx.rand.range(0.18, 0.82)) / n - 0.5) * 1.55;
      const near = i % 2 === 1;
      const y = (near ? fx.rand.range(-0.56, -0.29) : fx.rand.range(0.01, 0.29)) * Math.sqrt(1 - x * x);
      const start = wave(x) - 0.075;
      const end = 0.896 + fx.rand.range(0, 0.018) - 0.082 * Math.abs(x) - 0.048 * Math.abs(y);
      const grow = (u: number) => smooth(0, 0.17, u * (end - start)) * (1 - smooth(end - start - 0.19, end - start, u * (end - start)));
      const root = x * r;
      const base = y * r * depth;
      for (let j = -1; j <= 1; j++) {
        const reach = height * k * fx.rand.range(0.74, 1.08) * (j === 0 ? 1 : 0.71) * (near ? 0.82 : 1);
        const lean = k * bend * (j * fx.rand.range(0.7, 1.22) + x * 0.33);
        const width = k * fx.rand.range(0.09, 0.16);
        const flutter = fx.rand.angle();
        fx.ribbon({ name: 'grass', at: start * span, dur: (end - start) * span, segments: 7, glow: 0, color: ['secondary', leaf, tip],
          width: u => width * grow(u), taper: s => (1 - s ** 1.5) * (0.74 + s),
          path: (s, u) => {
            const rise = grow(u);
            const sway = fx.reduced ? 0 : 0.06 * k * Math.sin(8 * u + flutter);
            return [root + s * s * (lean + sway) * rise, base + reach * rise * s * (1.22 - 0.22 * s)];
          },
        });
      }
    }
    const open = (u: number) => 0.44 + 0.56 * ease.outCubic(Math.min(1, u / 0.19));
    fx.shape(meadowFoam, { name: 'foam', space: 'ground', dur: span * drain,
      size: [u => r * open(u), u => r * depth * open(u)],
      color: fx.recoloured('foam') ? 'accent' : 'core', color2: 'primary', color3: 'secondary', glow: 0,
      p: { front: u => front(drain * u), cells, phase, reach: 0.86 },
    });
    for (let i = 0; i < Math.round(pearls); i++) {
      const a = fx.rand.angle();
      const dist = fx.rand.range(0.36, 0.91);
      const x = dist * Math.cos(a);
      const y = dist * Math.sin(a);
      const at = fx.rand.range(0.035, 0.12);
      const pop = wave(x) + fx.rand.range(0.045, 0.14);
      const size = r * fx.rand.range(0.045, 0.135);
      fx.shape(meadowBubble, { name: 'bubbles', at: span * at, dur: span * (pop - at),
        pos: u => [r * x * (0.8 + 0.2 * ease.out(u)), r * depth * y * (0.8 + 0.2 * ease.out(u))],
        size: u => size * smooth(0, 0.26, u) * (1 - smooth(0.7, 1, u)),
        color: 'core', color2: 'primary', color3: 'secondary', glow: 0 });
    }
    fx.field({ name: 'spray', sprite: 'mote', count: Math.round(pearls * 2 * fx.intensity),
      from3d: { shape: 'box', w: r * 1.45, h: 0.17 * k, d: depth * r, at: [0, 0.27 * k, 0] },
      at: 0.12, emit: span * drain * 0.63, life: [0.28, 0.56], speed: [0.7 * k, 2.5 * k],
      dir: Math.PI / 2, spread: 1.15, tilt: fx.rand.range(-0.35, 0.35), gravity: 5 * k, drag: 1.6,
      size: [0.043 * k, 0.09 * k], sizeOver: keys([0, 0.35], [0.24, 1], [1, 0]), color: ['core', 'primary', 'accent'], glow: 0.12 });
    fx.sound('water', { volume: 0.32 });
    fx.sound('bubble', { at: span * drain * 0.67, volume: 0.18 });
  },
});
