import { bump, clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { ironBed, sandSheet } from '../../shapes/sand-over-iron.ts';

export default defineEffect({
  id: 'earth.sand-over-iron',
  title: 'Fine sand sifting over iron',
  category: 'earth',
  use: 'Place at the centre of a metal plate when a gust sweeps a thin layer of sand across it and over the far edge.',
  find: {
    en: ['fine sand sifting over iron', 'sand sliding across a metal plate', 'windblown grit on steel', 'dust skimming a riveted surface'],
    zh: ['细沙拂过铁板', '铁板上的流沙', '风吹沙粒掠过金属表面', '钢板上的沙尘'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.8, extent: 2.35, extentMax: 3.15,
  kind: 'grains', objects: ['iron'],
  params: {
    radius: { default: 2.05, min: 1.4, max: 2.65, about: 'Half the width of the work surface in units, including the sweep.' },
    depth: { default: 0.64, min: 0.46, max: 0.88, about: 'Depth of the foreshortened plate relative to its width.' },
    thickness: { default: 0.2, min: 0.1, max: 0.34, about: 'Thickness of the exposed iron lip beneath the sand.' },
    spread: { default: 0.43, min: 0.22, max: 0.54, about: 'How much of the surface the sand covers from front to back.' },
    curl: { default: 0.075, min: 0.02, max: 0.15, about: 'Sideways wander of the wind-combed lanes of sand.' },
    count: { default: 185, min: 70, max: 310, about: 'Number of individual grains skipping over the surface.' },
    grain: { default: 1, min: 0.65, max: 1.5, about: 'Size of the grains in the drifts and along the loose edge.' },
    speed: { default: 1, min: 0.8, max: 1.28, about: 'Speed of the gust across the plate.' },
  },
  variants: {
    sprinkle: { about: 'A narrow trickle of fine sand moves slowly over a deep slab.', params: { count: 82, grain: 0.72, spread: 0.24, speed: 0.83, depth: 0.8 } },
    scouring: { about: 'A broad, fast sheet of coarse grit scours the iron edge.', params: { speed: 1.25, count: 288, grain: 1.35, spread: 0.54, curl: 0.13 }, speed: 1.12 },
    rust: { about: 'Coppery dust crosses a pitted red iron step with a thick front edge.', colors: ['#db7c38', '#672e24', '#ffce7a', '#ead3b4'], params: { thickness: 0.33, depth: 0.51, curl: 0.04 } },
    solarPanel: {
      about: 'A fast gust fans pale dust off a deep blue glossy solar panel.',
      params: { radius: 2.4, depth: 0.54, thickness: 0.11, spread: 0.38, curl: 0.04, count: 220, grain: 0.8, speed: 1.2 },
      parts: {
        iron: { colors: ['#1b5fb0', '#061631', '#6fccff'] },
        drifts: { colors: ['#d6d6d2', '#7d7d7a', '#f4f4f1'] },
        grains: { colors: ['#d6d6d2', '#7d7d7a', '#f4f4f1'] },
      },
    },
  },
  build(fx) {
    const { radius, depth, thickness, spread, curl, count, grain, speed } = fx.p as Record<
      'radius' | 'depth' | 'thickness' | 'spread' | 'curl' | 'count' | 'grain' | 'speed', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const h = r * depth;
    const seed = fx.rand.angle();
    const calm = fx.reduced;
    const settle = Math.min(0.76, 0.69 / speed);
    const open = keys([0, 0], [0.11, 1], [settle, 1], [settle + 0.08, 0.92], [settle + 0.2, 0]);
    const travel = (u: number) => {
      const t = clamp01((u - 0.07) * speed / 0.73);
      return (calm ? 0.42 : 1) * (3.18 * (0.65*t + 0.35*ease.outCubic(t)) - 1.56);
    };
    const size = [(u: number) => r * open(u), (u: number) => h * open(u)] as const;
    fx.shape(ironBed, {
      name: 'iron', dur: fx.duration, size, color: 'secondary', color2: fx.recoloured('iron') ? 'accent' : 'core', color3: 'primary', glow: 0,
      p: { depth: thickness, neutral: fx.recoloured('iron') ? 0 : 1, gleam: u => 0.23 + 0.26*travel(u) },
    });
    fx.shape(sandSheet, {
      name: 'drifts', dur: fx.duration, size, color: fx.recoloured('drifts') ? 'primary' : 'gold', color2: 'accent', color3: 'core', glow: 0,
      p: { bank: spread, travel, curl, seed, grit: 1 / grain },
    });
    // Loosen grains along successive sections of the advancing front rather than emitting at a spout.
    for (let i = 0; i < 9; i++) {
      const u = 0.07 + (0.06 + 0.045*i)/speed;
      const x = r * Math.max(-0.78, Math.min(0.77, travel(u) + 0.15));
      const y = -curl * h * Math.sin(4.6*x/r - 2.1*travel(u) + seed);
      const v = r * speed * (calm ? 0.29 : 0.94);
      const s = grain * r * 0.019 / fx.look.chunk;
      fx.sprites({
        name: 'grains', sprite: 'mote', at: u * fx.duration, emit: 0.15 / speed,
        count: count * fx.intensity / 9, life: [0.17, 0.36],
        from: { shape: 'box', w: r*0.38, h: h*spread*1.9, at: [x, y] },
        dir: 0.05, spread: 0.48, speed: [v*0.42, v], drag: 1.6, gravity: h*0.92,
        size: [s*0.56, s*1.26], sizeOver: bump(0.22), aspect: [1, 1.45],
        color: ['core', fx.recoloured('grains') ? 'primary' : 'gold', 'accent'], glow: 0,
      });
    }
    fx.sound('hit', { at: 0.13, volume: 0.14, pitch: 1.3 });
  },
});
