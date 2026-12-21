import { defineEffect, keys } from '../../core/index.ts';

export default defineEffect({
  id: 'ambient.pollen-puff-ring',
  title: 'Pollen puffs in a circle',
  category: 'ambient',
  use: 'Place at the centre of a bloom to release a circle of airborne pollen clouds around it.',
  find: {
    en: ['pollen puffs in a circle', 'ring of pollen clouds', 'circular spore puff burst', 'flower dust wreath'],
    zh: ['环形花粉团', '一圈花粉喷散', '花粉云环', '孢子环形爆开'],
  },
  events: ['spawn'],
  elemental: true,
  timing: 'once', duration: 1.5,
  extent: 2.55, extentMax: 3.6,
  kind: 'vapour', objects: [],
  params: {
    count: { default: 9, min: 6, max: 12, about: 'Number of separate puffs around the circle.' },
    radius: { default: 1.35, min: 0.95, max: 1.9, about: 'Distance from the centre to each release point.' },
    puffSize: { default: 0.32, min: 0.2, max: 0.45, about: 'Size of the soft lobes in each pollen cloud.' },
    grains: { default: 12, min: 6, max: 19, about: 'Loose grains released from each puff.' },
    scatter: { default: 1.5, min: 0.7, max: 2.2, about: 'Speed at which the loose grains scatter.' },
    lift: { default: 1.2, min: 0.35, max: 2.1, about: 'Buoyancy of the airborne pollen.' },
    ripple: { default: 0.13, min: 0.02, max: 0.32, about: 'Seconds between the first and last puffs opening.' },
  },
  variants: {
    buttercup: { about: 'Six full golden puffs for a flower opening.', colors: ['#ffcc48', '#d87a20', '#fff5a0'],
      params: { count: 6, puffSize: 0.43, ripple: 0.03, grains: 17 } },
    fairyDust: { about: 'A wide, fine garland of mint and lilac dust for a woodland arrival.',
      colors: ['#80f8c2', '#9277dc', '#fff0bb'], params: { count: 12, radius: 1.8, puffSize: 0.22, scatter: 0.84 } },
    sporeWave: { about: 'A slow ripple of buoyant spores for a mushroom releasing its capful.',
      speed: 0.76, params: { ripple: 0.32, lift: 2, radius: 1.06, grains: 19, scatter: 2.1 } },
  },
  build(fx) {
    const { count, radius, puffSize, grains, scatter, lift, ripple } = fx.p as Record<
      'count' | 'radius' | 'puffSize' | 'grains' | 'scatter' | 'lift' | 'ripple', number>;
    const n = Math.round(count);
    const turn = 2 * Math.PI;
    const start = fx.rand.range(0, turn);
    const step = turn / n;
    // Keep neighbouring clouds distinct even on a tightly packed wreath.
    const softness = fx.look.edge;
    const spacing = radius * step;
    const fitted = puffSize / (1 + (puffSize / (0.42 * spacing)) ** 6) ** (1 / 6);
    const lobe = fitted * (1.06 + 0.38 * softness) / Math.sqrt(fx.look.chunk);
    for (let i = 0; i < n; i++) {
      const a = start + step * (i + fx.rand.range(-0.055, 0.055));
      const r = radius * fx.rand.range(0.96, 1.04);
      const centre: [number, number] = [r * Math.cos(a), r * Math.sin(a)];
      const at = ripple * i / (n - 1);
      const s = lobe * fx.rand.range(0.86, 1.12);
      const drift = fx.rand.range(0.55, 0.85);
      fx.sprites({
        name: 'puffs', at, sprite: 'puff', count: 5 * fx.intensity,
        from: { shape: 'disc', at: centre, r: s * 0.36 }, life: [0.66, 0.98],
        dir: a, spread: 2.3, speed: [0.28, drift], gravity: -lift, drag: 2.3,
        size: [s * 0.65, s], sizeOver: keys([0, 0.12], [0.24, 1], [0.58, 0.98], [1, 0]),
        color: ['primary', 'secondary'], alphaOver: keys([0, 0.65], [0.2, 0.9], [0.52, 0.76], [1, 0]), glow: 0.12,
      });
      fx.sprites({
        name: 'tufts', at: at + 0.035, sprite: 'puff', count: 4 * fx.intensity,
        from: { shape: 'disc', at: centre, r: s * 0.48 }, life: [0.37, 0.68],
        dir: a, spread: 3.6, speed: [0.32, drift + 0.22], gravity: -lift, drag: 2.1,
        size: [s * 0.3, s * 0.63], sizeOver: keys([0, 0.25], [0.23, 1], [0.5, 0.78], [1, 0]),
        color: ['accent', 'primary', 'accent'], alphaOver: keys([0, 0.8], [0.35, 0.95], [1, 0]), glow: 0.24,
      });
      fx.sprites({
        name: 'grains', at: at + 0.055, sprite: 'mote', count: grains * fx.intensity, emit: 0.06,
        from: { shape: 'disc', at: centre, r: s * 0.58 }, life: [0.62, 1.02],
        speed: [scatter * 0.36, scatter], drag: 1.9, gravity: -lift,
        size: [0.05, 0.088 + 0.034 * softness], sizeOver: keys([0, 0.22], [0.17, 1], [0.66, 0.92], [1, 0]),
        color: ['core', 'accent', 'secondary'], alphaOver: keys([0, 0.8], [0.52, 1], [1, 0]), glow: 0.42,
      });
    }
    fx.sound('whoosh', { pitch: 1.45, volume: 0.24 });
  },
});
