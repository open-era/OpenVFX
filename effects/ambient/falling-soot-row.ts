import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';

type Controls = 'count' | 'span' | 'radius' | 'drop' | 'stagger' | 'wake' | 'pellet';

function shower(fx: Fx<Controls>, calm: boolean) {
  const { count, span, radius, drop, stagger, wake, pellet } = fx.p;
  const n = Math.round(count);
  const gravity = drop * (calm ? 0.55 : 2);
  const swell = keys([0, 0.06], [0.12, 0.8], [0.34, 1], [0.7, 0.93], [0.88, 0.55], [1, 0]);

  // Keep the theme's hue in the reflected light on the soot.
  const shade = (part: string, light: number) => {
    const strength = fx.recoloured(part) ? 1 : light;
    return (p: Particle) => {
      const exposure = strength * (0.87 + 0.13 * p.r[0]);
      const grey = Math.max(...p.rgb) * (strength === 1 ? 0 : 0.65);
      const tint = strength === 1 ? 1 : 0.35;
      for (const i of [0, 1, 2] as const) p.rgb[i] = (p.rgb[i] * tint + grey) * exposure;
    };
  };

  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const x = (t - 0.5) * span;
    const at = t * stagger + fx.rand.range(0, 0.025);
    const r = radius * (1 + fx.look.edge * 0.49) * fx.rand.range(0.89, 1.07) * Math.pow(fx.intensity, 0.16);
    const side = fx.rand.sign();
    const life = fx.rand.range(0.94, 1);
    // The row drops from the underside of a ledge: it runs slightly across the depth of the scene,
    // with each puff jittered a little along that line.
    const z = (t - 0.5) * span * 0.11 + fx.rand.range(-0.35, 0.35) * r;
    const from = { shape: 'disc', at: [x, 0], r: r * 0.29 } as const;

    // Lighter fragments lag behind the dense centre and peel away as it drops.
    fx.sprites({
      name: 'wisps', at, sprite: 'puff', count: 8 * fx.intensity,
      from, flight: { from3d: { shape: 'sphere', at: [x, 0, z], r: r * 0.29 }, tilt: 0.34, dragZ: 1.8, flowZ: r * 0.62 },
      speed: [0.09, 0.32], gravity: gravity * wake, life: [0.62, 0.96],
      size: [0.3 * r, 0.68 * r], sizeOver: swell, spin: [-2, 2],
      color: 'accent', glow: 0, alphaOver: fade(0.18, 0.4), each: shade('wisps', 0.71),
    });
    fx.sprites({
      name: 'billows', at, sprite: 'disc', count: 5 * fx.intensity,
      from, flight: { from3d: { shape: 'sphere', at: [x, 0, z], r: r * 0.29 }, tilt: 0.28, dragZ: 1.4, flowZ: r * 0.46 },
      speed: [0.03, 0.14], gravity, life,
      size: [0.53 * r, 0.81 * r], sizeOver: swell, spin: [-1.5, 1.5],
      color: 'secondary', glow: 0, alphaOver: fade(0.07, 0.19), each: shade('billows', 0.21),
    });
    fx.sprites({
      name: 'folds', at, sprite: 'disc', count: 3 * fx.intensity,
      from: { shape: 'disc', at: [x + side * 0.25 * r, r * 0.28], r: r * 0.24 },
      flight: { from3d: { shape: 'sphere', at: [x + side * 0.25 * r, r * 0.28, z + side * 0.16 * r], r: r * 0.24 }, tilt: 0.3, dragZ: 1.8, flowZ: r * 0.42 },
      gravity, life: life * 0.93, speed: [0.04, 0.12],
      size: [0.34 * r, 0.57 * r], sizeOver: swell, spin: [-2, 2],
      color: 'primary', glow: 0, alphaOver: fade(0.12, 0.22), each: shade('folds', 0.44),
    });
    fx.sprites({
      name: 'pellets', at, sprite: 'disc', count: fx.intensity,
      from: { shape: 'point', at: [x, -r * 0.27] }, gravity, life,
      flight: { from3d: { shape: 'sphere', at: [x, -r * 0.27, z], r: 0 }, tilt: 0.22, dragZ: 2.4, flowZ: r * 0.2 },
      size: r * 0.37, aspect: pellet, rot: Math.PI / 2, sizeOver: swell,
      color: 'accent', glow: 0, alphaOver: fade(0.07, 0.15), each: shade('pellets', 0.15),
    });
  }
  fx.sound('whoosh', { at: 0.07, volume: 0.36 });
}

export default defineEffect({
  id: 'ambient.falling-soot-row',
  title: 'Falling row of soot puffs',
  category: 'ambient',
  use: 'Play at the middle of a shaken ledge to drop a row of dark smoke puffs from its underside.',
  find: {
    en: ['falling dark puffs in row', 'line of black smoke clouds', 'soot clumps dropping', 'ash shower'],
    zh: ['一排黑烟下落', '掉落的烟团', '烟灰簌簌落下'],
  },
  events: ['land'],
  timing: 'once',
  duration: 1.23,
  extent: 2.35,
  extentMax: 2.95,
  center: [0, -1.25],
  kind: 'vapour',
  objects: [],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of puffs along the row.' },
    span: { default: 3.6, min: 2.7, max: 4.6, about: 'Distance between the outer puffs.' },
    radius: { default: 0.34, min: 0.23, max: 0.44, about: 'Width of each cloud from its centre.' },
    drop: { default: 3.1, min: 1.6, max: 4, about: 'Distance the densest soot falls in one second.' },
    stagger: { default: 0.07, min: 0, max: 0.2, about: 'Delay across the row in seconds, with 0 for simultaneous release.' },
    wake: { default: 0.56, min: 0.25, max: 0.86, about: 'Fraction of the descent followed by loose wisps.' },
    pellet: { default: 1, min: 0.7, max: 2.5, about: 'Length of the dense pellet relative to its width.' },
  },
  variants: {
    paintShells: {
      about: 'Falling gold shells puff blue and pink paint behind them.',
      colors: ['#38cbff', '#2963d4', '#ff458c'],
      parts: { pellets: { colors: ['#ffd559'], sprite: 'square' }, wisps: { sprite: 'disc' } },
      params: { pellet: 2.45, count: 4, wake: 0.36, stagger: 0.16 },
    },
    cinders: {
      about: 'A narrow trio of heavy charcoal clumps sheds glowing embers.',
      params: { count: 3, radius: 0.43, span: 2.7, drop: 3.8 },
      parts: { wisps: { colors: '#ff8430', sprite: 'diamond' } },
    },
    frost: {
      about: 'A slow fringe of powdery snow drifts off an icy roof.',
      params: { count: 7, radius: 0.26, drop: 2.1, wake: 0.73 },
      colors: ['#e9fbff', '#76acd4', '#b7fbfc'], speed: 0.76,
    },
  },
  build(fx) { shower(fx, false); },
  reduced(fx) { shower(fx, true); },
});
