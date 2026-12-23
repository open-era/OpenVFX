import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dewBlade, dewLens, dewStar } from '../../shapes/nature-leaf-dew-lenses.ts';

type Param = 'count' | 'breadth' | 'radius' | 'zoom' | 'tilt' | 'shine' | 'ripen';
const duration = 2;

// In blade coordinates, with the petiole at the left.
const sites = [
  [-0.09, -0.005, 0.226], [0.35, -0.095, 0.118], [-0.49, 0.10, 0.104],
  [0.205, 0.221, 0.077], [-0.354, -0.232, 0.071], [0.589, 0.077, 0.059],
  [-0.64, -0.075, 0.047], [0.122, -0.24, 0.048],
] as const;

function paint(fx: Fx<Param>, calm: boolean) {
  const { count, breadth, radius, zoom, tilt, shine, ripen } = fx.p;
  const angle = tilt + 0.16 * (fx.rand.next() - 0.5);
  const span = 2.15 * Math.sqrt(fx.intensity);
  const open = (u: number) => span * ease.outCubic(clamp01(u / 0.18))
    * ease.inOut(clamp01((0.94 - u) / 0.215));
  const layer = { dur: duration, rot: angle, glow: 0 } as const;
  const palette = { color: 'primary', color2: 'secondary', color3: 'accent' } as const;
  fx.shape(dewBlade, {
    ...layer, ...palette, name: 'leaf', size: [open, u => open(u) * 0.69], p: { breadth },
  });

  for (let i = 0; i < Math.round(count); i++) {
    const [sx, sy, fraction] = sites[i]!;
    const x = sx + (fx.rand.next() - 0.5) * 0.04;
    const y = sy * breadth;
    const start = 0.065 + 0.036 * i;
    const swollen = (u: number) => {
      const t = clamp01((u - start) / ripen);
      const wobble = calm ? 0 : 0.12 * Math.sin(9 * t) * (1 - t);
      return fraction * radius * (ease.outCubic(t) + wobble)
        * ease.out(clamp01((0.855 - u - i * 0.012) / 0.19));
    };
    const place = (u: number, dx = 0, dy = 0): [number, number] => [
      open(u) * ((x + dx) * Math.cos(angle) - (y + dy) * Math.sin(angle)),
      open(u) * ((x + dx) * Math.sin(angle) + (y + dy) * Math.cos(angle)),
    ];
    fx.shape(dewLens, {
      ...layer, ...palette, name: 'dew', pos: u => place(u), size: u => open(u) * swollen(u) * 1.35,
      p: { x, y, breadth, radius: swollen, zoom },
    });
    if (fraction >= 0.05) {
      const peak = start + ripen * 0.88 + (i % 3) * 0.031;
      const flare = keys([0, 0], [peak - 0.09, 0], [peak, 1], [peak + 0.14, 0], [1, 0]);
      fx.shape(dewStar, {
        name: 'glints', dur: duration, color: 'core', color2: 'primary', glow: 0.35,
        pos: u => place(u, -0.24 * swollen(u), 0.53 * swollen(u)),
        size: u => open(u) * swollen(u) * shine * (0.36 + (calm ? 0.18 : 1) * flare(u)),
        rot: u => calm ? 0 : 0.6 * (u - peak),
      });
    }
  }
  fx.sound('pop', { at: 0.14, volume: 0.18, pitch: 1.55 });
  fx.sound('sparkle', { at: duration * (0.065 + ripen * 0.88), volume: 0.36, pitch: 1.23 });
}

export default defineEffect({
  id: 'nature.leaf-dew-lenses',
  title: 'Dew drops magnifying a leaf',
  category: 'nature',
  use: 'Centre on a fresh sprout or herb pickup to show morning dew swelling over the leaf veins and catching sunlight.',
  find: {
    en: ['dew drops magnifying leaf', 'glinting dew drops on leaves', 'water beads enlarging veins', 'morning dew'],
    zh: ['叶片上的露珠', '露水放大叶脉', '闪亮的晨露'],
  },
  events: ['ui.select'],
  elemental: true,
  timing: 'once',
  duration,
  extent: 2.12,
  kind: 'drops',
  objects: ['leaf'],
  params: {
    count: { default: 5, min: 2, max: 8, about: 'How many drops condense on the blade.' },
    breadth: { default: 1, min: 0.84, max: 1.26, about: 'Breadth of the blade and spacing across it.' },
    radius: { default: 1, min: 0.68, max: 1.14, about: 'Radius of the dew beads relative to the leaf.' },
    zoom: { default: 2.3, min: 1.2, max: 3.6, about: 'Magnification of the veins under each bead.' },
    tilt: { default: 0.51, min: 0.12, max: 1.1, about: 'Angle of the tip above the horizontal in radians.' },
    shine: { default: 0.83, min: 0.38, max: 1.42, about: 'Length of each reflected sun star.' },
    ripen: { default: 0.27, min: 0.15, max: 0.4, about: 'Share of the play spent growing each drop before it glints.' },
  },
  variants: {
    morningGlints: {
      about: 'Bright stars travel across a broad green leaf covered in tiny morning drops.',
      colors: ['#77c94a', '#13544b', '#d2f882', '#fffceb'],
      params: { shine: 1.4, count: 8, breadth: 1.19, radius: 0.86 },
    },
    roseDawn: {
      about: 'White stars glint across pink beads of morning dew on a rose-tinted leaf.',
      colors: ['#ff83b1', '#93274e', '#ffb7d4', '#ffffff'],
      parts: { glints: { blend: 'add', saturation: 0.1, brightness: 1.8 } },
      speed: 0.88, params: { count: 6, tilt: 0.32, radius: 1.06, shine: 1.16, ripen: 0.31 },
    },
    macro: {
      about: 'Two large, slow beads bend the veins of a nearly horizontal blade.',
      speed: 0.72, params: { count: 2, tilt: 0.16, radius: 1.14, zoom: 3.5, ripen: 0.39 },
    },
    frost: {
      about: 'A narrow upright silver leaf catches cold blue points of light.',
      colors: ['#68cbe8', '#303876', '#cdfbff'], params: { tilt: 1.02, breadth: 0.86, shine: 0.54 },
    },
    clearLens: {
      about: 'Colourless glassy beads magnify tiny pale flecks across a washed-out leaf.',
      colors: ['#f7fffd', '#1b4048', '#d4f7ff', '#ffffff'],
      scale: 0.65,
      params: { count: 8, breadth: 1.12, radius: 0.72, zoom: 3.5, tilt: 0.22, shine: 0.42, ripen: 0.2 },
      parts: {
        leaf: { colors: ['#f7fffd', '#1b4048', '#d4f7ff'] },
        dew: { colors: ['#e8fcff', '#245a69', '#ffffff'] },
        glints: { colors: ['#ffffff', '#eaffff'], size: 0.65 },
      },
    },
    joiningDew: {
      about: 'Three large beads on a narrow leaf swell together until they touch and join into one drop.',
      params: { count: 3, breadth: 0.84, radius: 1.14, zoom: 3.5, tilt: 0.26, shine: 0.9, ripen: 0.34 },
      parts: { dew: { size: 1.85 } },
    },
    wetFront: {
      about: 'Clear beads swell one after another from the midrib outward, spreading a wet sheen along the leaf veins.',
      colors: ['#3f9e57', '#0b352b', '#a8f2c4', '#f4fffb'],
      speed: 0.78,
      params: { count: 8, breadth: 1.26, radius: 1.14, zoom: 3.6, tilt: 0.42, shine: 0.4, ripen: 0.4 },
      parts: {
        leaf: { colors: ['#3f9e57', '#0b352b', '#a8f2c4'] },
        dew: { colors: ['#b6ffe0', '#0f4a45', '#f4fffb'], brightness: 1.12, size: 1.12 },
        glints: { colors: ['#ffffff', '#d8fff0'], size: 0.5 },
      },
    },
  },
  build: fx => paint(fx, false),
  reduced: fx => paint(fx, true),
});
