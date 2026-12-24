import { clamp01, defineEffect } from '../../core/index.ts';
import { mudBasin } from '../../shapes/mud-basin.ts';

function progress(u: number, start: number, end: number) {
  const t = clamp01((u - start) / (end - start));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'water.muddy-puddle-drain',
  title: 'Dirty puddles merge then drain',
  category: 'water',
  use: 'Place at a floor drain when separate pools of muddy runoff join and swirl down the opening.',
  find: {
    en: ['dirty puddles merge then drain', 'muddy pools join', 'silty runoff', 'draining muddy water', 'sludge swirling down a drain'],
    zh: ['脏水洼汇合后排干', '泥水汇流', '积水排空', '泥浆漩涡', '污水流入地漏'],
  },
  events: ['water.splash'], timing: 'once', duration: 2.8, extent: 2.5, extentMax: 3.3,
  kind: 'liquid', objects: [], elemental: true,
  params: {
    radius: { default: 2.5, min: 1.6, max: 3.3, about: 'Half span of the basin on the ground.' },
    depth: { default: 0.72, min: 0.48, max: 0.96, about: 'Front to back span as a fraction of the basin width.' },
    spread: { default: 1, min: 0.86, max: 1.12, about: 'Separation of the four initial puddles.' },
    roughness: { default: 0.09, min: 0.025, max: 0.14, about: 'Irregularity of the muddy banks.' },
    grit: { default: 7, min: 4, max: 11, about: 'Number of sediment cells per basin radius.' },
    mergeTime: { default: 0.45, min: 0.32, max: 0.56, about: 'Fraction of the play before all banks are submerged.' },
    spin: { default: 3.7, min: 1, max: 6.2, about: 'Turn of the suspended grit in radians as the pool empties.' },
  },
  variants: {
    clay: {
      about: 'Heavy red clay creeps together in a broad pool with coarse clumps.',
      colors: ['#be612d', '#5b3026', '#f1ab65', '#ffe6bd'], speed: 0.78,
      params: { depth: 0.88, mergeTime: 0.55, grit: 4.5, spin: 1.3 },
    },
    gutter: {
      about: 'A shallow ribbon of street grime drains quickly after a shower.',
      colors: ['#809c9e', '#35435b', '#b8a16f', '#d2f5eb'], speed: 1.35,
      params: { depth: 0.48, spread: 1.1, grit: 10, mergeTime: 0.33 },
    },
    bog: {
      about: 'A ragged green bog closes around a tight whorl of peat.',
      colors: ['#8f9e41', '#344225', '#c8b455', '#fff5bb'],
      params: { roughness: 0.14, radius: 2.9, spread: 0.87, spin: 5.8 },
    },
    clearInward: {
      about: 'A smooth sheet of murky grey-brown water clears evenly from its rim inward into a still central drain.',
      colors: ['#7c6842', '#332b1f', '#cdbd93', '#f2ead6'], speed: 0.85,
      params: { radius: 3, depth: 0.8, spread: 0.94, roughness: 0.025, grit: 5.5, mergeTime: 0.32, spin: 1 },
    },
  },
  build(fx) {
    const { radius, depth, spread, roughness, grit, mergeTime, spin } = fx.p as Record<
      'radius' | 'depth' | 'spread' | 'roughness' | 'grit' | 'mergeTime' | 'spin', number>;
    const phase = fx.rand.angle();
    const start = mergeTime + 0.09;
    const join = (u: number) => progress(u, 0.12, mergeTime);
    const suction = (u: number) => progress(u, start, 0.96);
    const current = (u: number) => progress(u, mergeTime - 0.035, start + 0.14);
    const turn = (u: number) => (fx.reduced ? 0.12 : 1) * spin * progress(u, mergeTime, 0.93);
    const span = (u: number) => radius * Math.sqrt(fx.intensity) * (0.74 + 0.26 * progress(u, 0, 0.18)) * (1 - suction(u));
    const basin = {
      space: 'ground' as const, dur: fx.duration, glow: 0,
      size: [span, (u: number) => depth * span(u)] as const,
    };
    const surface = { phase, spread, rough: roughness, grit, join, suction: current, turn };
    fx.shape(mudBasin, {
      ...basin, name: 'water', color: fx.recoloured('water') || fx.look.element ? 'primary' : 'gold',
      color2: 'secondary', color3: 'accent', p: { ...surface, pass: 0 },
    });
    fx.shape(mudBasin, {
      ...basin, name: 'silt', color: 'accent', color2: 'secondary', color3: 'primary', p: { ...surface, pass: 1 },
    });
    fx.shape(mudBasin, {
      ...basin, name: 'reflections', color: 'primary', color2: 'core', p: { ...surface, pass: 2 },
    });
    fx.sound('splash', { at: fx.duration * mergeTime * 0.73, volume: 0.26, pitch: 0.74 });
    fx.sound('bubble', { at: fx.duration * (start + 0.18), volume: 0.34, pitch: 0.85 });
    fx.sound('drip', { at: fx.duration * 0.91, volume: 0.2 });
  },
});
