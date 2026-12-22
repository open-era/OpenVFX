import { defineEffect, ease } from '../../core/index.ts';
import { buildScoopBackSolid, buildScoopShaftSolid, snowScoop, spadeGrip, shovelRime } from '../../shapes/shovel-frost-slide.ts';

type Controls = 'width' | 'tilt' | 'cells' | 'split' | 'slide' | 'count' | 'chip' | 'gravity';

export default defineEffect({
  id: 'ice.shovel-frost-slide',
  title: 'Cracked frost sliding off a shovel',
  category: 'ice',
  use: 'Place at the middle of a tipped shovel’s cutting edge when a frozen crust cracks and slips off the blade.',
  find: {
    en: ['cracked frost slides off shovel', 'ice sheet slipping down a shovel blade', 'frozen crust breaking off a spade', 'snow shovel shedding ice'],
    zh: ['冰霜开裂滑下铲子', '雪铲上的冰层碎裂滑落', '铁锹边缘掉冰碴', '铲面霜壳剥落'],
  },
  events: ['hit.light'], timing: 'once', duration: 1.92, elemental: true,
  extent: 2.05, extentMax: 2.6, center: [-0.27, 0.36],
  kind: 'peel', objects: ['shovel'],
  params: {
    width: { default: 1.1, min: 0.79, max: 1.39, about: 'Half-width of the scoop and its coating.' },
    tilt: { default: 0.42, min: -0.38, max: 0.73, about: 'Inclination of the shovel from vertical in radians.' },
    cells: { default: 3.7, min: 2, max: 6, about: 'Number of frost plates across the blade.' },
    split: { default: 0.023, min: 0.009, max: 0.038, about: 'Width of the exposed metal between ice plates.' },
    slide: { default: 0.71, min: 0.43, max: 0.87, about: 'Seconds for the last frost to clear the lip.' },
    count: { default: 21, min: 9, max: 36, about: 'Number of broken plates with loose grains in proportion.' },
    chip: { default: 0.164, min: 0.091, max: 0.208, about: 'Radius of the largest falling chips.' },
    gravity: { default: 6.8, min: 3.6, max: 8.8, about: 'Downward acceleration of the released ice.' },
  },
  variants: {
    hardFreeze: { about: 'A thick glaze comes away slowly in a few large plates.', colors: ['#80d9ff', '#30497d', '#a9f6ff', '#f6ffff'], params: { cells: 2.1, chip: 0.204, count: 11, slide: 0.85, split: 0.014 } },
    powder: { about: 'Fine powder scatters from a wide snow scoop.', params: { width: 1.36, cells: 5.8, count: 36, chip: 0.094, gravity: 3.8, tilt: -0.33 }, parts: { grains: { size: 1.4 } } },
    quickScrape: { about: 'A narrow spade tips sharply and drops a shower of splinters.', params: { width: 0.82, slide: 0.44, tilt: 0.71, gravity: 8.6, split: 0.036 }, speed: 1.23 },
  },
  build(fx) {
    const { width, tilt, cells, split, slide, count, chip, gravity } = fx.p as Record<Controls, number>;
    const c = Math.cos(tilt), s = Math.sin(tilt);
    const place = (x: number, y: number): [number, number] => [x*c-y*s, x*s+y*c];
    const seed = fx.rand.range(0.1, 18);
    const motion = fx.reduced ? 0.46 : 1;
    const start = 0.34;
    const clear = start + slide;
    const show = (u: number) => 1 - ease.smooth(Math.max(0, Math.min(1, (u*fx.duration-clear-0.12)/0.51)));
    const tool = { name: 'shovel', dur: fx.duration, rot: tilt, facing: 'upright' as const, glow: 0, color: 'primary', color2: 'secondary', color3: 'accent' } as const;
    fx.mesh({
      name: 'shovel', dur: fx.duration, size: show, rot: 0, tilt: -tilt, variation: 0,
      geometry: buildScoopBackSolid(width),
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.35, emissive: 0.05, fallback: 'none',
    });
    fx.mesh({
      name: 'shovel', dur: fx.duration, size: show, rot: 0, tilt: -tilt, variation: 0,
      geometry: buildScoopShaftSolid(),
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.35, emissive: 0.05, fallback: 'none',
    });
    fx.shape(spadeGrip, { ...tool, pos: u => [...place(0, 1.69*show(u)), 0], size: [u => 0.42*show(u), u => 0.73*show(u)] });
    fx.shape(snowScoop, { ...tool, pos: u => [...place(0, 0.572*show(u)), 0.01], size: [u => width*show(u), u => 0.65*show(u)], p: { grain: seed } });

    // Cut the translating crust at the same local edge that emits loose plates.
    const offset = (u: number) => 0.62 - 1.18*Math.pow(Math.max(0, (u*clear-start)/slide), 1.45);
    fx.shape(shovelRime, {
      name: 'frost', dur: clear, rot: tilt, facing: 'upright', size: [width*0.87, 0.54],
      pos: u => [...place(0, offset(u)), 0.05 + 0.09*Math.max(0, (u*clear-start)/slide)],
      color: 'core', color2: 'accent', color3: 'primary', glow: 0,
      p: { grain: seed, cells, split, cut: u => -offset(u)/0.54, front: u => 1.65*(u*clear-0.075)/0.35 },
    });
    const release = start + slide*0.24;
    for (const fine of [false, true]) {
      const size = chip * (fine ? 0.36 : 1) / fx.look.chunk;
      const span = width * (fine ? 0.79 : 0.68);
      fx.sprites({
        name: fine ? 'grains' : 'plates', sprite: fine ? 'mote' : 'shard',
        at: release, emit: slide*0.72, count: count * (fine ? 2.1 : 1) * fx.intensity,
        from: { shape: 'line', from: place(-span,0), to: place(span,0) },
        life: fine ? [0.28,0.5] : [0.43,0.59], dir: tilt-Math.PI/2, spread: fine ? 1.7 : 0.56,
        speed: [0.78*motion, 1.44*motion], drag: fine ? 1.9 : 0.86, gravity: gravity*motion,
        rot: [-1.5,1.5], spin: [-6*motion,6*motion], size: [size*0.54,size], aspect: fine ? 1 : [1.18,1.85],
        depthOffset: pt => 0.09 + (pt.r[3] - 0.5) * (fine ? 1.05 : 0.8) * (0.25 + 0.75 * pt.u),
        sizeOver: u => Math.min(1,0.74+u*5)*(1-u**3), color: fine ? ['accent','primary'] : ['core','core','primary','accent'], glow: 0,
      });
    }
    fx.sound('hit', { at: 0.105, pitch: 1.65, volume: 0.37 });
    fx.sound('hit', { at: release, pitch: 1.22, volume: 0.19 });
  },
});
