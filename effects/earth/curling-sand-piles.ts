import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { sandFold } from '../../shapes/sand-fold.ts';

const smooth = (n: number) => ease.smooth(Math.min(1, Math.max(0, n)));

// Extruded solid piles: the sand fold's own silhouette (without the flat-only scroll lip) as an outline, cut in
// space. Coordinates are the card's uv units: up from the floor, right across the dune, so the size curve can carry
// the solid with the painted face as it flattens. The outline stays inside the opaque core of the painted shape for
// every age, variant and parameter, so in flat 2D hosts the solid stays hidden behind the sand drawing while
// three.js shows a real pile with thickness.
const DUNE_FRONT: readonly (readonly [number, number])[] = [
  [-0.7046, 0.1461], [-0.6301, 0.1344], [-0.5556, 0.1167], [-0.4811, 0.0979], [-0.4065, 0.0835], [-0.332, 0.0739],
  [-0.2575, 0.0666], [-0.183, 0.06], [-0.1085, 0.0534], [-0.034, 0.05], [0.0405, 0.0509], [0.115, 0.0551],
  [0.1895, 0.0619], [0.264, 0.0688], [0.3386, 0.0761], [0.4131, 0.0862], [0.4876, 0.0985], [0.5621, 0.1087],
  [0.5509, 0.1861], [0.4764, 0.2595], [0.4019, 0.3371], [0.3274, 0.42], [0.2529, 0.498], [0.1784, 0.5645],
  [0.1038, 0.6359], [0.0293, 0.7291], [-0.0452, 0.8339], [-0.1197, 0.9105], [-0.1942, 0.9059], [-0.2687, 0.826],
  [-0.3432, 0.7257], [-0.4177, 0.6219], [-0.4922, 0.507], [-0.5667, 0.3813],
];
const DUNE_BACK: readonly (readonly [number, number])[] = [
  [-0.6729, 0.2748], [-0.604, 0.2742], [-0.5351, 0.2705], [-0.4662, 0.2648], [-0.3972, 0.2623], [-0.3283, 0.2623],
  [-0.2594, 0.2595], [-0.1905, 0.2537], [-0.1215, 0.2502], [-0.0526, 0.2497], [0.0163, 0.2497], [0.0852, 0.2497],
  [0.1541, 0.251], [0.2231, 0.2554], [0.292, 0.2604], [0.3609, 0.2623], [0.4298, 0.2623], [0.4987, 0.2623],
  [0.4932, 0.3313], [0.4242, 0.4038], [0.3553, 0.4819], [0.2864, 0.559], [0.2175, 0.6257], [0.1486, 0.683],
  [0.0796, 0.7523], [0.0107, 0.846], [-0.0582, 0.9241], [-0.1271, 0.9496], [-0.1961, 0.94], [-0.265, 0.9016],
  [-0.3339, 0.8298], [-0.4028, 0.7407], [-0.4717, 0.6355], [-0.5407, 0.5133],
];
const DUNE_DEPTH = 0.42;
const DUNE_SOLIDS = {
  front: { kind: 'extrude' as const, outline: DUNE_FRONT, depth: DUNE_DEPTH, bevel: 0.045 },
  back: { kind: 'extrude' as const, outline: DUNE_BACK, depth: DUNE_DEPTH, bevel: 0.035 },
};

export default defineEffect({
  id: 'earth.curling-sand-piles',
  title: 'Curling sand piles flattening',
  category: 'earth',
  use: 'Place at ground level where a gust rolls the lips of three little dunes over and leaves a flat bed of sand.',
  find: {
    en: ['curling sand piles flattening', 'rolling sand crests', 'windblown dunes collapse', 'sand heaps spreading flat', 'sand curl settling'],
    zh: ['卷起的沙堆摊平', '沙丘卷曲塌落', '风吹沙堆', '沙粒铺平', '沙丘消散'],
  },
  events: ['land.heavy', 'break.stone'],
  timing: 'once', duration: 2.6, center: [0, 0.72], extent: 2.52, extentMax: 3.22,
  kind: 'grains', objects: [],
  params: {
    radius: { default: 1.12, min: 0.87, max: 1.39, about: 'Half-width of the central heap before the sand spreads.' },
    height: { default: 1.38, min: 0.94, max: 1.67, about: 'Height scale of the three wind-packed crests.' },
    curl: { default: 1, min: 0.68, max: 1.19, about: 'Length and thickness of the overhanging rolls.' },
    spread: { default: 1.38, min: 1.12, max: 1.62, about: 'Width multiplier as each foot fans out across the ground.' },
    settleTime: { default: 1.38, min: 0.98, max: 1.65, about: 'Seconds from the start of each curl to its final flat bed.' },
    count: { default: 75, min: 35, max: 140, about: 'Total loose grains shaken from the three lips.' },
    grainSize: { default: 0.043, min: 0.027, max: 0.067, about: 'Size of the windblown grains and the speckles in the sand.' },
  },
  variants: {
    desert: { about: 'Tall honey dunes roll over slowly with a fine shower of grit.',
      colors: ['#e6a955', '#904722', '#ffe7a1'], params: { height: 1.64, settleTime: 1.62, count: 130, grainSize: 0.032 } },
    wetSand: { about: 'Low compact banks of wet sand fold down quickly with few loose grains.',
      colors: ['#b29175', '#534447', '#f8d9ad'], params: { height: 0.98, curl: 0.71, spread: 1.12, count: 36, settleTime: 1.04 } },
    volcanic: { about: 'Wide charcoal ridges scatter coarse cinders as their deep curls break.',
      colors: ['#6d6170', '#302638', '#ed9968'], params: { radius: 1.33, curl: 1.18, grainSize: 0.065, spread: 1.57 } },
  },
  build(fx) {
    const { radius, height, curl, spread, settleTime, count, grainSize } = fx.p as Record<
      'radius' | 'height' | 'curl' | 'spread' | 'settleTime' | 'count' | 'grainSize', number>;
    const k = Math.sqrt(fx.intensity);
    const leave = (u: number) => smooth((0.98 - u) / 0.22);
    const quiet = fx.reduced;
    const grain = grainSize * k * (fx.look.solid > 0 ? 0.94 : 1.38);
    // Draw the two distant banks first; their slip faces peek above the near one.
    for (const side of [-1, 1, 0]) {
      const name = side === 0 ? 'frontDune' : 'backDunes';
      const offset = (side + fx.rand.range(-0.045, 0.045)) * radius * k;
      const base = side === 0 ? 0 : 0.1 * k;
      const w = radius * k * (side ? 0.78 : 1);
      const h = height * k * (side ? fx.rand.range(0.61, 0.79) : 1) * (quiet ? 0.76 : 1);
      const delay = (side + 1) * 0.135;
      const time = (u: number) => (u * fx.duration - delay) / settleTime;
      const flat = (u: number) => smooth((time(u) - 0.28) / 0.72);
      const halfHeight = (u: number) => h * (1 - 0.88 * flat(u)) * leave(u);
      const span = (u: number) => w * (1 + (spread - 1) * flat(u)) * Math.sqrt(leave(u));
      const x = (u: number) => (offset + w * 0.13 * flat(u)) * Math.sqrt(leave(u));
      const centre = (u: number) => base * (1 - 0.8 * flat(u)) * leave(u) + 0.72 * halfHeight(u);
      // The solid pile stands on the floor behind its painted face, and its size follows both card axes closely
      // enough that in flat hosts its silhouette always stays inside the opaque sand drawing.
      const solidSize = (u: number) => Math.min(halfHeight(u), 1.03 * span(u));
      const recol = fx.recoloured(name);
      fx.mesh({
        name, dur: fx.duration, variation: 0,
        geometry: side === 0 ? DUNE_SOLIDS.front : DUNE_SOLIDS.back,
        pos: [0, 0, side === 0 ? 0 : 0.02 * k],
        radius: x, size: solidSize,
        color: recol ? 'primary' : 'gold', color2: 'secondary', color3: 'accent',
        alpha: side === 0 ? 1 : (u: number) => (u <= 0.85 ? 1 : 0),
        rim: 0.28, emissive: 0.05,
        fallback: 'none',
      });
      fx.shape(sandFold, {
        name, dur: fx.duration, glow: 0,
        pos: u => [x(u), centre(u), DUNE_DEPTH / 2 * solidSize(u) + 0.012],
        facing: 'upright',
        size: [span, halfHeight], color: recol ? 'primary' : 'gold', color2: 'secondary', color3: 'accent',
        p: { roll: u => curl * (quiet ? 0.66 : 0.18 + 0.82*smooth(time(u)/0.44)),
          flat, twist: curl, grit: grainSize, facet: fx.rand.angle() },
      });
      // Each spill detaches from a successively lower section of the folding lip.
      for (let j = 0; j < 3; j++) {
        const at = delay + settleTime * (0.32 + j * 0.135);
        const u = (at + 0.035 * settleTime) / fx.duration;
        const y = base * (1 - 0.8 * flat(u)) + halfHeight(u) * (0.93 - j * 0.205);
        const life = Math.sqrt(2 * y / (10 * k + 0.001));
        fx.sprites({
          name: 'spill', sprite: 'disc', count: count * fx.intensity / 9, at, emit: 0.11 * settleTime,
          from: { shape: 'box', w: 0.17*w, h: 0.14*h, at: [x(u) + 0.37*span(u), y] },
          dir: 0.1, spread: 0.72, speed: [0.18*w, (quiet ? 0.56 : 1.12)*w], gravity: 10*k,
          life: [0.76*life, life], size: [0.53*grain, grain], sizeOver: keys([0, 0.3], [0.16, 1], [0.76, 0.89], [1, 0]),
          depthOffset: p => (p.r[3] - 0.5) * 0.46 * p.u,
          color: ['core', 'primary', 'secondary'], glow: 0,
        });
      }
      fx.sprites({
        name: 'skips', sprite: 'disc', count: count * fx.intensity * 0.21,
        at: delay + settleTime*0.64, emit: settleTime*0.28, life: [0.22, 0.38],
        from: { shape: 'box', w: w*0.48, h: k*0.09, at: [offset + 0.57*w*spread, 0.09*k] },
        dir: 0.51, spread: 0.73, speed: [0.51*w, (quiet ? 0.88 : 1.46)*w], gravity: 5*k,
        size: [grain*0.44, grain*0.9], sizeOver: fall(0.51, ease.smooth), glow: 0, color: ['accent', 'primary', 'secondary'],
        depthOffset: p => (p.r[3] - 0.5) * 0.3 * p.u,
      });
    }
    fx.sound('sweep', { at: 0.2*settleTime, volume: 0.26, pitch: 0.86 });
    fx.sound('heavy', { at: 0.76*settleTime, volume: 0.14, pitch: 1.23 });
  },
});
