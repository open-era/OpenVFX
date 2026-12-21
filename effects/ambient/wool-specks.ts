import { defineEffect, keys } from '../../core/index.ts';
import { stockingStitch, woolGlint } from '../../shapes/wool-specks.ts';

type Controls = 'width' | 'height' | 'stitches' | 'loft' | 'count' | 'radius' | 'linger' | 'spill';

export default defineEffect({
  id: 'ambient.wool-specks',
  title: 'Faintly glowing specks on wool',
  category: 'ambient',
  use: 'Center on a knitted garment to let tiny lights breathe in the yarn, hiding the swatch when the garment has its own art.',
  find: {
    en: ['faintly glowing specks on wool', 'soft light caught in yarn', 'tiny lights on knitted fabric', 'glimmering wool fibers'],
    zh: ['羊毛上微微发光的光点', '毛线里的微光', '针织物上的小光点', '发光的羊毛纤维'],
  },
  events: ['ambient.fireflies'],
  kind: 'glints',
  objects: ['knit'],
  timing: 'loop', duration: 4, attack: 0, release: 0.65,
  extent: 2.3, extentMax: 2.95,
  params: {
    width: { default: 2.1, min: 1.5, max: 2.6, about: 'Half-width of the knit and its field of lights.' },
    height: { default: 1.55, min: 1.05, max: 2.1, about: 'Half-height of the field on the fabric.' },
    stitches: { default: 9, min: 6, max: 14, about: 'Number of knit columns across the fabric.' },
    loft: { default: 0.94, min: 0.73, max: 1.22, about: 'Fullness of the yarn in each stitch.' },
    count: { default: 10, min: 5, max: 13, about: 'Number of specks tucked into the wool.' },
    radius: { default: 0.19, min: 0.14, max: 0.26, about: 'Reach of a speck including the surrounding light.' },
    linger: { default: 2.3, min: 1, max: 5, about: 'Sharpness of each pulse; lower values hold the glow longer.' },
    spill: { default: 0.53, min: 0.28, max: 0.72, about: 'Distance the light bleeds into nearby fibers.' },
  },
  variants: {
    cashmere: { about: 'Fine cashmere with a few lingering pearl lights.', params: { stitches: 14, count: 9, linger: 1.2 }, colors: ['#ddaaa1', '#843f58', '#ffd69d'] },
    nightScarf: { about: 'A narrow midnight scarf dusted with icy blue pinpoints.', params: { width: 2.55, height: 1.06, radius: 0.15, count: 12 }, colors: ['#5694cb', '#292d65', '#95f6ee'] },
    emberKnit: { about: 'Large copper flecks glimmer slowly on a chunky winter knit.', params: { stitches: 6, loft: 1.19, radius: 0.25, count: 13 }, speed: 0.65, colors: ['#ec864c', '#722e40', '#ffdc82'] },
    amberStack: { about: 'Brighter amber lights build and linger over a wide chunky knit.', params: { width: 2.45, height: 1.85, stitches: 7, loft: 1.12, count: 13, radius: 0.25, linger: 1, spill: 0.72 }, speed: 0.75, intensity: 1.3, glow: 2.2, colors: ['#ffb000', '#7a3806', '#ffe28a'] },
  },
  build(fx) {
    const { width, height, stitches, loft, count, radius, linger, spill } = fx.p as Record<Controls, number>;
    const columns = Math.round(stitches);
    const rows = Math.max(4, Math.round(columns * height / width));
    const close = keys([0, 1], [0.32, 1], [0.85, 0]);
    const threads = ['secondary', 'primary', 'accent'] as const;
    const dye = fx.recoloured('knit') ? 1 : 0;
    for (const [band, color] of threads.entries()) {
      fx.shape(stockingStitch, {
        name: 'knit', size: [width, height], color, color2: band === 1 ? 'secondary' : 'primary',
        glow: 0, p: { columns, rows, loft, fuzz: 0.046 * loft, band, dye }, close: { size: close },
      });
    }

    // Visit both sides of each stitch in a shuffled order without picking the same loop twice.
    const seats: [number, number][] = [];
    for (let i = -Math.floor((columns - 1) / 2); i <= (columns - 1) / 2; i++) {
      for (let j = -Math.floor((rows - 1) / 2); j <= (rows - 1) / 2; j++) {
        for (const side of [-1, 1]) {
          const x = (i + side * fx.rand.range(0.18, 0.31)) * 1.72 / columns;
          const y = (j + fx.rand.range(-0.29, 0.29)) * 1.72 / rows;
          seats.push([width * (x + 0.024 * Math.sin(4 * y)), height * (y + 0.055 * Math.sin(3.4 * x + 0.7))]);
        }
      }
    }
    const total = Math.min(seats.length, Math.round(count * Math.sqrt(fx.intensity)));
    const start = fx.rand.angle();
    for (let i = 0; i < total; i++) {
      const pick = fx.rand.int(seats.length);
      const [x, y] = seats[pick]!;
      seats[pick] = seats[seats.length - 1]!;
      seats.pop();
      const large = i % 3 === 0;
      const r = radius * fx.rand.range(0.82, 1.15) * (large ? 1.22 : 0.85);
      const phase = large ? start + 2 * Math.PI * (i / 3) / Math.ceil(total / 3) : fx.rand.angle();
      const cycles = fx.reduced ? 1 : large ? 2 : 1 + fx.rand.int(3);
      const shine = (u: number) => {
        const wave = 0.5 + 0.5 * Math.cos(phase + 2 * Math.PI * cycles * u);
        return fx.reduced ? 0.5 + 0.14 * wave : 0.16 + 0.84 * wave ** linger;
      };
      fx.shape(woolGlint, {
        name: large ? 'pearls' : 'flecks', pos: [x, y], size: u => r * (0.74 + 0.26 * shine(u)),
        color: large ? 'accent' : 'primary', color2: fx.look.backdrop === 'light' && !fx.recoloured(large ? 'pearls' : 'flecks') ? 'light' : 'core',
        color3: large ? 'primary' : 'accent',
        glow: 0.52, p: { shine, spread: spill }, close: { size: keys([0, 1], [0.32, 0]) },
      });
    }
    fx.sound('sparkle', { volume: 0.09, pitch: 0.86 });
  },
});
