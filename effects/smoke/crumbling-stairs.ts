import { defineEffect, keys } from '../../core/index.ts';
import { stairTread } from '../../shapes/stair-tread.ts';

export default defineEffect({
  id: 'smoke.crumbling-stairs',
  title: 'Steps crumble into rising clouds',
  category: 'smoke',
  use: 'Place at the base height and horizontal midpoint of a vanishing staircase as the last climber leaves it.',
  find: {
    en: ['steps crumble into rising clouds', 'staircase dissolves into mist', 'breaking stair treads', 'stairs turn to clouds', 'vanishing stone steps'],
    zh: ['台阶碎裂化成升腾的云朵', '楼梯化雾', '石阶逐级崩解', '消失的阶梯'],
  },
  events: ['hit.heavy'],
  kind: 'vapour', objects: ['stairs'], elemental: true,
  timing: 'once', duration: 2.25,
  center: [0, 1.18], extent: 2.45, extentMax: 3.35,
  params: {
    steps: { default: 5, min: 3, max: 6, about: 'Number of treads in the flight.' },
    width: { default: 1.05, min: 0.78, max: 1.26, about: 'Half span of the cut stone slabs.' },
    rise: { default: 0.37, min: 0.29, max: 0.47, about: 'Height separating successive steps.' },
    cascade: { default: 0.82, min: 0.46, max: 0.96, about: 'Seconds for the fracture to reach the top step.' },
    chips: { default: 9, min: 4, max: 17, about: 'Number of loose chips thrown from each tread.' },
    cloudSize: { default: 0.36, min: 0.22, max: 0.49, about: 'Radius of the swelling cloud lobes.' },
    buoyancy: { default: 3.8, min: 2, max: 5.3, about: 'Upward acceleration of the clouds as they lift away.' },
  },
  variants: {
    frost: { about: 'Pale ice steps splinter in a sharp burst of cold mist.', colors: ['#99edff', '#3e65bb', '#dcfcff'], speed: 1.25, params: { chips: 17, cloudSize: 0.24, cascade: 0.55 } },
    sunset: { about: 'A long flight breaks into slow banks of apricot cloud.', colors: ['#ffba75', '#915080', '#ffe9af'], speed: 0.82, params: { steps: 6, cloudSize: 0.47, buoyancy: 2.5 } },
    foothold: { about: 'Three narrow footholds disappear in quick jets of vapour.', scale: 0.8, params: { steps: 3, width: 0.8, rise: 0.44, cascade: 0.49, buoyancy: 5 } },
  },
  build(fx) {
    const { steps, width, rise, cascade, chips, cloudSize, buoyancy } = fx.p as Record<
      'steps' | 'width' | 'rise' | 'cascade' | 'chips' | 'cloudSize' | 'buoyancy', number>;
    const n = Math.round(steps);
    const motion = fx.reduced ? 0.42 : 1;
    const k = Math.sqrt(fx.intensity);
    // Back to front: each lip meets the next slab's heel in the side projection.
    for (let i = n - 1; i >= 0; --i) {
      const x = (i - (n - 1) / 2) * 0.46 * width;
      const y = (i + 0.48) * rise;
      const z = ((n - 1) / 2 - i) * 0.19;
      const at = 0.21 + cascade * i / (n - 1);
      const dur = at + 0.16;
      const fault = fx.rand.range(0, 6);
      const radius = cloudSize * fx.rand.range(0.9, 1.09) * (fx.look.solid > 0 ? 1 : 1.48);
      fx.shape(stairTread, {
        name: 'stairs', dur, pos: [x, y], size: [width, rise * 0.76],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { fault, split: u => Math.max(0, 1 - (1 - u) * dur / 0.34) },
      });
      fx.mesh({
        name: 'rubble', at, dur: 0.44, geometry: 'chunks', pos: [x, -z, y],
        count: Math.ceil(0.48 * chips * fx.intensity), radius: width * 0.32,
        size: u => 0.14 * k * width * (1 - u * u), variation: 0.45,
        speed: 0.87 * motion, spin: 7 * motion, lift: 0.53 * motion, gravity: 5 * motion,
        color: 'primary', color2: 'secondary', color3: 'accent', fallback: 'none',
      });
      // A shallow pocket of vapour spreads along the break, then the crown overtakes it.
      fx.field({
        name: 'clouds', at, sprite: 'puff', count: (fx.look.solid > 0 ? 7 : 11) * fx.intensity, emit: 0.1, life: [0.66, 0.91],
        from3d: { shape: 'box', at: [x, y, z], w: 1.25 * width, h: rise * 0.47, d: 0.42 },
        speed: [0.06, 0.44 * motion], gravity: -buoyancy * motion, drag: 0.52,
        flow: { strength: 0.17 * motion, z: 0.15 * motion, scale: 0.39, scroll: 2.3 },
        size: [0.69 * radius * k, radius * k], sizeOver: keys([0, 0.1], [0.25, 0.92], [0.53, 1.14], [0.73, 1.02], [1, 0]),
        color: ['secondary', 'primary', 'accent'], alphaOver: keys([0, 0], [0.18, 0.88], [0.53, 0.8], [1, 0]), glow: 0.1,
      });
      fx.sprites({
        name: 'crests', at: at + 0.065, sprite: 'puff', count: 6 * fx.intensity, emit: 0.09, life: [0.57, 0.82],
        from: { shape: 'disc', at: [x, y + 0.12], r: width * 0.24 },
        flight: { from3d: { shape: 'sphere', at: [x, y + 0.12, z + 0.14], r: width * 0.24 }, flowZ: 0.15 * motion },
        speed: [0.09, 0.48 * motion], gravity: -1.28 * buoyancy * motion, drag: 0.43,
        size: [radius * 0.48 * k, radius * 0.82 * k], sizeOver: keys([0, 0], [0.32, 1.08], [0.6, 0.91], [1, 0]),
        color: ['primary', 'accent', 'core'], alphaOver: u => 0.84 * (1 - u * u), glow: 0.12,
      });
      fx.sprites({
        name: 'chips', at: at - 0.045, sprite: 'shard', count: chips * fx.intensity, life: [0.24, 0.53], emit: 0.12,
        from: { shape: 'box', at: [x, y], w: width * 1.23, h: rise * 0.5 },
        flight: { from3d: { shape: 'sphere', at: [x, y, z + 0.13], r: width * 0.39 }, dragZ: 1.2 },
        speed: [0.65 * motion, 1.75 * motion], spin: [-9 * motion, 9 * motion], drag: 1.2, gravity: 3.1 * motion,
        size: [0.051 * k, 0.104 * k], sizeOver: u => 1 - u * u, aspect: [1.1, 1.62],
        color: ['accent', 'secondary', 'primary'], glow: 0.08,
      });
      fx.sound('hit', { at, pitch: 0.67 + 0.1 * i, volume: 0.24 });
    }
    fx.feel({ at: 0.21, shake: 0.08 });
    fx.sound('whoosh', { at: 0.25, pitch: 0.77, volume: 0.34 });
  },
});
