import { defineEffect, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { chalkTread, mendingChalk } from '../../shapes/ambient-chalk-ring-repair.ts';

export default defineEffect({
  id: 'ambient.chalk-ring-repair',
  title: 'Chalk ring repairs after a footstep',
  category: 'ambient',
  use: 'Place at the centre of a chalk ward when a boot scuffs the near edge and the broken line draws itself closed.',
  find: {
    en: ['chalk ring repairs after footstep', 'self mending chalk circle', 'boot print breaks chalk line', 'scuffed ward redraws itself', 'restore smudged floor marking'],
    zh: ['踩过后粉笔圈自动修复', '脚印擦断粉笔线', '粉笔法阵重新闭合', '地面圆环自愈'],
  },
  events: ['checkpoint'],
  timing: 'once', duration: 2.2,
  extent: 2.52, extentMax: 3.66,
  kind: 'trace', objects: ['tips'],
  params: {
    radius: { default: 1.55, min: 1, max: 2.1, about: 'Radius of the chalk line in floor units.' },
    width: { default: 0.148, min: 0.095, max: 0.21, about: 'Main chalk stroke width as a fraction of the radius.' },
    grain: { default: 1, min: 0.35, max: 1.55, about: 'Roughness of the chalk edges and boot impression.' },
    gap: { default: 0.52, min: 0.36, max: 0.78, about: 'Half angle in radians wiped away by the step.' },
    printSize: { default: 0.55, min: 0.4, max: 0.69, about: 'Half length of the tread in circle radii.' },
    repair: { default: 0.67, min: 0.36, max: 0.9, about: 'Seconds for the two chalk tips to meet.' },
    crumbs: { default: 34, min: 12, max: 68, about: 'Loose grains kicked sideways by the sole.' },
  },
  variants: {
    playground: { about: 'A wide pink pavement stripe with a big footprint and a messy spray of dust.', colors: ['#ff94a9', '#b94c81', '#ffe6aa'], params: { width: 0.205, grain: 1.45, printSize: 0.68, gap: 0.71, crumbs: 61 } },
    quickStep: { about: 'A little toe scuff that closes almost immediately on a fine circle.', speed: 1.25, params: { radius: 1.12, width: 0.1, gap: 0.37, printSize: 0.41, repair: 0.38, crumbs: 14 } },
    saltWard: { about: 'A broad pale ward slowly gathers its scattered salt back into place.', colors: ['#ebe9d6', '#77999b', '#fff7d3'], params: { radius: 1.95, gap: 0.75, grain: 1.5, repair: 0.9, width: 0.18 } },
    streetSmudge: { about: 'Pastel sidewalk chalk with a wide boot-smeared gap, heavy loose powder and a slow mending line.', colors: ['#ffd95e', '#44b9e6', '#fff3d1'], speed: 0.85, parts: { footprint: { colors: ['#44b9e6', '#eaf7ff'] }, powder: { size: 1.25 } }, params: { radius: 1.4, width: 0.21, grain: 1.55, gap: 0.78, printSize: 0.69, repair: 0.9, crumbs: 68 } },
  },
  build(fx) {
    const { radius, width, grain, gap, printSize, repair, crumbs } = fx.p as Record<
      'radius' | 'width' | 'grain' | 'gap' | 'printSize' | 'repair' | 'crumbs', number>;
    const seed = fx.rand.range(0.1, 6);
    const tilt = fx.rand.range(-0.32, -0.12);
    const begin = 0.74;
    const joined = begin + repair;
    const dur = 2.13;
    const scar = keys([0, -0.08], [0.16, -0.08], [0.3, gap], [begin, gap],
      [begin + 0.24 * repair, 0.87 * gap], [joined, -0.06]);
    const fresh = keys([begin, 0], [begin + 0.1, 1], [joined, 1], [joined + 0.24, 0]);
    const wear = keys([0, -0.1], [0.81, -0.1], [0.91, 0.46], [0.99, 1.1]);
    fx.shape(mendingChalk, {
      name: 'chalk', space: 'ground', dur, size: 1.32 * radius,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { width, grain, seed, reach: gap, gap: u => scar(u * dur), fresh: u => fresh(u * dur), wear },
      alpha: fx.look.solid ? 1 : keys([0, 1], [0.82, 1], [1, 0]),
    });
    fx.shape(chalkTread, {
      name: 'footprint', space: 'ground', at: 0.17, dur: 0.72, pos: [0, -0.92 * radius], rot: tilt,
      size: u => printSize * radius * (fx.reduced ? 1 : 0.86 + 0.14 * Math.min(1, u * 6)),
      color: 'accent', color2: 'core', color3: 'secondary', glow: 0,
      p: { seed, grain, lift: keys([0, -0.77], [0.1, -1.2], [0.46, -1.2], [0.95, 1.22]) },
    });
    for (const side of [-1, 1]) {
      const kick = radius * (fx.reduced ? 0.44 : 1);
      fx.sprites({
        name: 'powder', space: 'ground', sprite: 'mote', count: 0.5 * crumbs * fx.intensity,
        at: 0.2, emit: 0.085, life: [0.21, 0.49],
        from: { shape: 'disc', at: [side * 0.16 * radius, -radius], r: 0.14 * radius },
        dir: side > 0 ? 0.2 : Math.PI - 0.2, spread: 1.55, speed: [1.1 * kick, 3.9 * kick], drag: 5,
        size: [0.018 * radius, 0.049 * radius], sizeOver: u => 1 - u * u,
        color: ['core', 'primary', 'secondary'], glow: 0,
      });
      // Each nib rides its own broken end; only the loose powder can drift in wind.
      const nib = (u: number) => radius * width * (fx.reduced ? 0.68 : 0.94) * Math.min(1, 8*u, 6*(1-u));
      fx.shape(disc, {
        name: 'tips', space: 'ground', at: begin, dur: repair + 0.025,
        pos: u => {
          const a = Math.max(0, scar(begin + u * (repair + 0.025)));
          return [side * radius * Math.sin(a), -radius * Math.cos(a)];
        },
        size: [u => 1.18 * nib(u), u => 0.68 * nib(u)],
        rot: u => side * Math.max(0, scar(begin + u * (repair + 0.025))),
        color: 'core', color2: 'accent', glow: 0.22, p: { radius: 0.8, hole: -0.1, bloom: 0.25 },
      });
    }
    fx.sound('hit', { at: 0.19, pitch: 0.74, volume: 0.22 });
    fx.sound('sweep', { at: begin, pitch: 0.83 / repair, volume: 0.24 });
  },
});
